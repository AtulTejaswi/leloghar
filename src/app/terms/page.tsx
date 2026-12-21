import type { Metadata } from "next";
import Link from "next/link";
import { site } from "@/config/site";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = { title: "Terms of use" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of use">
      <section>
        <h2>Using the site</h2>
        <p>
          By creating an account or using {site.name}, you agree to these terms. If you do not agree,
          do not use the site. You must be 18 or older, and able to enter a contract under Indian law.
        </p>
      </section>

      <section>
        <h2>Your account</h2>
        <ul>
          <li>Give correct details and keep your password private.</li>
          <li>You are responsible for what happens under your account.</li>
          <li>One person, one account. Agent status is given by us, not chosen at sign-up.</li>
          <li>We may suspend an account that breaks these terms or the listing policy, and we record why.</li>
        </ul>
      </section>

      <section>
        <h2>Listings</h2>
        <ul>
          <li>You may post only properties you own or are authorised to market.</li>
          <li>You must give accurate details, a real price, and photos of the property.</li>
          <li>Every new listing is checked by a person before it goes live. We may ask for changes, or refuse a listing.</li>
          <li>A listing expires after 60 days unless you renew it.</li>
          <li>You keep ownership of your photos and text. You allow us to show them on the site and in search results.</li>
        </ul>
        <p>
          Read the <Link href="/listing-policy">listing policy</Link> for what may and may not be posted.
        </p>
      </section>

      <section>
        <h2>What we do not promise</h2>
        <p>
          We list properties; we do not own them and we do not act as an agent for either side. We do not
          check title, ownership documents, or the truth of every detail. We never call a property
          &quot;verified&quot; or &quot;legally clear&quot;. Check a property yourself, and take legal
          advice before you pay anyone.
        </p>
        <p>
          The site is provided as it is. We try to keep it online and correct, but we do not promise
          uninterrupted service or that every listing is accurate.
        </p>
      </section>

      <section>
        <h2>Not allowed</h2>
        <ul>
          <li>Posting a property that is not yours to market, or a listing that is already sold or rented.</li>
          <li>Fake photos, fake prices, or a listing that hides a serious defect.</li>
          <li>Copying another person&apos;s listing, or posting the same property many times.</li>
          <li>Scraping the site, probing it for weaknesses, or trying to reach another person&apos;s account.</li>
          <li>Harassment, discrimination, or unlawful content.</li>
        </ul>
      </section>

      <section>
        <h2>Limits</h2>
        <p>
          To the extent the law allows, we are not liable for a loss that comes from a deal between a
          poster and a seeker, or from a listing that turns out to be wrong. Nothing in these terms
          removes a right you have under Indian consumer law.
        </p>
      </section>

      <section>
        <h2>Changes and law</h2>
        <p>
          We may change these terms. A material change is shown on the site before it applies. These
          terms follow the laws of India, and the courts at {site.city} have jurisdiction.
        </p>
      </section>
    </LegalPage>
  );
}
