import type { Metadata } from "next";
import { site } from "@/config/site";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = { title: "Listing policy" };

export default function ListingPolicyPage() {
  return (
    <LegalPage title="Listing policy">
      <section>
        <h2>Who can post</h2>
        <p>
          An owner can post a property they own. An agent can post a property they are authorised to
          market, after we approve the agent account. One listing describes one property.
        </p>
      </section>

      <section>
        <h2>What a listing must have</h2>
        <ul>
          <li>The correct transaction type: sale or rent.</li>
          <li>A real locality in {site.city}. The exact address is not shown in public.</li>
          <li>A price in rupees. For rent, say whether it is per month or per year.</li>
          <li>
            An area with its type and unit. Carpet, built-up, super built-up and plot area are not the
            same, so say which one you mean.
          </li>
          <li>At least one photo of the property. Do not use a photo from another listing.</li>
          <li>A description that a person can read and check.</li>
        </ul>
        <p>Leave a field empty when you do not know the answer. Do not type 0 or a guess.</p>
      </section>

      <section>
        <h2>What we refuse</h2>
        <ul>
          <li>A property you do not own or cannot market.</li>
          <li>A property that is already sold or rented out.</li>
          <li>The same property posted more than once, or copied from another site.</li>
          <li>Photos that are not of the property, or that hide its real condition.</li>
          <li>A price that is not the real asking price, or a &quot;price on request&quot; trick.</li>
          <li>Any listing that asks for money before a visit, or that looks like a fraud.</li>
        </ul>
      </section>

      <section>
        <h2>Review and outcomes</h2>
        <p>
          A person checks every new listing. We may publish it, ask for a change, or refuse it with a
          reason. A live listing that changes its price, place, type or area goes back for review.
          We may pause or remove a listing that breaks this policy, and the owner is told why.
        </p>
      </section>

      <section>
        <h2>Verification tiers</h2>
        <p>We never show one vague &ldquo;Verified&rdquo; badge. Each label means one specific thing:</p>
        <ul>
          <li>
            <strong>Phone verified</strong> is about the poster&apos;s account: the phone number on the
            account was confirmed by OTP. It says nothing about the property.
          </li>
          <li>
            <strong>Reviewed</strong> means a person checked every new listing against this policy before
            it went live. It does not mean anyone visited the home.
          </li>
          <li>
            <strong>Physically verified</strong> means a Leloghar team member visited the property in
            person on a recorded date. The listing page shows &ldquo;Physically verified on &lt;date&gt;&rdquo;.
            The check is valid for six months. It is removed automatically when the price, place, property
            type or area changes, and the listing goes back for review.
          </li>
        </ul>
        <p>
          RERA numbers are shown as supplied by the poster. Leloghar does not verify RERA registration,
          title documents or ownership papers. A badge is not a guarantee; ask for the papers before you
          pay.
        </p>
      </section>

      <section>
        <h2>Freshness checks</h2>
        <p>
          Around day 20 and day 40 after a listing goes live, we email the owner a one-click link to confirm
          the home is still available. The page then shows &ldquo;Confirmed available&rdquo; with the date.
          If the second check gets no reply for 7 days, the listing pauses automatically. The owner can
          resume it or mark it sold or rented at any time.
        </p>
      </section>

      <section>
        <h2>Expiry</h2>
        <p>
          A listing stays live for 60 days. The owner can renew it. Mark it sold or rented as soon as
          that happens, so seekers do not call about a home that is gone.
        </p>
      </section>

      <section>
        <h2>Reports</h2>
        <p>
          Anyone can report a listing from its page. A report goes to the review team, who record what
          they did. False reports are not allowed.
        </p>
      </section>
    </LegalPage>
  );
}
