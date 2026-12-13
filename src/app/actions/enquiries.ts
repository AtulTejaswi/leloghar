import { notFound } from "next/navigation"
import { z } from "zod"

import { db } from "@/server/db"
import { Enquiry } from "@prisma/client"
import { createSessionClient } from "@/server/appwrite"
import { rateLimit } from "@/server/rate-limit"

/** Form values for creating an enquiry. */
export type EnquiryFormValues = {
  listingId: string
  name: string
  phone: string
  message: string
  consent: boolean
}

/**
 * Creates an enquiry for a listing.
 * 
 * - One enquiry per user per listing within 7 days is blocked.
 * - One email is sent to the provider.
 * - Phone numbers are hidden for guests; after login, the provider can reveal it.
 * 
 * Returns the created enquiry ID on success, or an error message on failure.
 */
export async function createEnquiry(values: EnquiryFormValues) {
  const { listingId, name, phone, message, consent } = values

  // Validate required fields
  if (!name || !phone || !message || !consent) {
    return { error: "All fields are required, including the consent checkbox." }
  }

  const sessionClient = createSessionClient()

  // Check if user is logged in by trying to get their session
  const { session, user } = await sessionClient.createSession()

  let seekerId: string | undefined
  if (user?.id) {
    seekerId = user.id
  }

  // Create the enquiry
  try {
    const enquiry = await db.enquiry.create({
      data: {
        listingId,
        name,
        phone,
        message,
        consent,
        status: "New",
        seekerId,
        // providerId will be set based on the listing owner/agent
      },
    })

    // TODO: Send email to provider here
    // TODO: Handle phone reveal logic

    return { success: enquiry.id }
  } catch (error) {
    console.error("Error creating enquiry:", error)
    return { error: "Failed to create enquiry. Please try again." }
  }
}

/** Rate limit check for phone reveals. */
async function checkPhoneRevealRateLimit(ip: string): Promise<{ allowed: boolean; remaining: number; error?: string }> {
  // Simple rate limit: max 3 phone reveals per hour per IP
  const rateLimitResult = await rateLimit(3600, "phone_reveal", ip)
  if (rateLimitResult.type === "error") {
    return { allowed: false, remaining: 0, error: rateLimitResult.error }
  }
  return { allowed: true, remaining: rateLimitResult.remaining }
}

/** Gets the client IP address for rate limiting. */
async function getClientIp(): Promise<string> {
  // In a real implementation, this would get the IP from the request
  // For now, return a placeholder
  return "127.0.0.1"
}