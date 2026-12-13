import type { Metadata } from "next";
import { site } from "@/config/site";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = { title: "Grievance" };

export default function GrievancePage() {
  return (
    <LegalPage title="Grievance and complaints">
      <section>
        <h2>Who to write to</h2>
        <p>
          {site.grievanceOfficer}, {site.name}, {site.city}, Maharashtra, India.
          <br />
          Email: <a href={`mailto:${site.grievanceEmail}`}>{site.grievanceEmail}</a>
        </p>
        <p>Use this contact for a complaint about the site, a listing, or your personal data.</p>
      </section>

      <section>
        <h2>What to include</h2>
        <ul>
          <li>Your name and how we can reach you.</li>
          <li>The listing link or the page you are writing about.</li>
          <li>What went wrong, and when.</li>
          <li>What you want us to do.</li>
        </ul>
      </section>

      <section>
        <h2>What happens next</h2>
        <p>
          We send a ticket number within 2 working days. We aim to answer within 15 days, and within 30
          days at the latest. If we need more time, we tell you why.
        </p>
      </section>

      <section>
        <h2>Reports on a listing</h2>
        <p>
          A wrong or unsafe listing can be reported on its own page, with the button under the photos.
          That reaches the review team faster than email.
        </p>
      </section>
    </LegalPage>
  );
}
