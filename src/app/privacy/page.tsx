import type { Metadata } from "next";
import Link from "next/link";
import { site } from "@/config/site";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = { title: "Privacy notice" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy notice">
      <section>
        <h2>Who runs this site</h2>
        <p>
          {site.name} is a property listing site for {site.city}, India. It is run by a small team in{" "}
          {site.city}. You can reach us at{" "}
          <a href={`mailto:${site.supportEmail}`}>{site.supportEmail}</a>.
        </p>
      </section>

      <section>
        <h2>What we collect</h2>
        <ul>
          <li>Your name, email address or mobile number, and a password. We store only a hash of the password.</li>
          <li>The listings you post: property details, description, photos and their order.</li>
          <li>Reports you send about a listing, and the reason you give.</li>
          <li>Technical data needed to keep an account safe: IP address, browser type and login times.</li>
        </ul>
        <p>We do not ask for card details. No payment is taken on this site at present.</p>
      </section>

      <section>
        <h2>Why we use it</h2>
        <ul>
          <li>To create and protect your account, and to let you log in.</li>
          <li>To show your listing to people who search.</li>
          <li>To review listings before they go live, and to handle reports.</li>
          <li>To answer you when you write to us, and to keep a record of moderation decisions.</li>
          <li>To stop spam, fraud and abuse.</li>
        </ul>
        <p>We do not sell your personal data and we do not run advertising trackers.</p>
      </section>

      <section>
        <h2>Who can see what</h2>
        <p>
          A published listing shows the property facts, the photos and the poster&apos;s name. Your
          email and phone number are not shown on a public page. When enquiry and phone features open,
          a phone number will be shown only to a logged-in user, and the reveal will be recorded.
        </p>
        <p>
          A small number of reviewers can see listing details, reports and account details. Every
          review action is written to an audit log.
        </p>
      </section>

      <section>
        <h2>How long we keep it</h2>
        <p>
          An account stays until you ask us to close it. We keep moderation records, including audit
          entries and status history, after a listing is closed or removed, because they explain why
          something happened. Photos of a deleted draft are removed from storage.
        </p>
      </section>

      <section>
        <h2>Cookies</h2>
        <p>
          We set one session cookie so you stay logged in, and one extra cookie for the admin second
          step. Both are needed for the site to work. We do not use advertising cookies.
        </p>
      </section>

      <section>
        <h2>Your rights</h2>
        <p>
          You can ask for a copy of your data, ask us to correct it, or ask us to close your account.
          Write to <a href={`mailto:${site.supportEmail}`}>{site.supportEmail}</a>. If you are not happy
          with our answer, use the{" "}
          <Link href="/grievance">grievance page</Link>.
        </p>
      </section>

      <section>
        <h2>Changes</h2>
        <p>
          If this notice changes in a way that matters, we will say so on the site before the change
          takes effect.
        </p>
      </section>
    </LegalPage>
  );
}
