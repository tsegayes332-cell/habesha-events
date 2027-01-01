import { Link } from 'react-router-dom';
import LegalLayout, { LegalSection } from '../components/LegalLayout';
import { SUPPORT_EMAIL } from '../utils/config';

// This describes what the site's code does today. Update it whenever a new service receives
// visitors' data, and add the registered company name and street address once registered.
const PrivacyPolicy = () => (
  <LegalLayout
    title="Privacy Policy"
    description="What information Habesha Events collects, why, who it is shared with, and how to contact us about it."
  >
    <LegalSection title="Who we are">
      <p>
        Habesha Events (&ldquo;we&rdquo;, &ldquo;us&rdquo;), based in Addis Ababa, Ethiopia, runs this website, where people discover Ethiopian cultural
        events, organizers list their events, and visitors buy tickets. This policy explains what we collect when you
        use the site and what we do with it.
      </p>
    </LegalSection>

    <LegalSection title="What we collect">
      <ul>
        <li>
          <strong>When you buy a ticket:</strong> your name, email address and phone number, the event and number of
          tickets, and whether the payment succeeded. You enter your payment details (card or mobile money) on Chapa&rsquo;s
          payment page; we never see or store them.
        </li>
        <li>
          <strong>When you submit an event:</strong> your name and email address, the event details and the cover image
          you upload. Your email address is not shown on the public site.
        </li>
        <li>
          <strong>When you join the newsletter:</strong> your email address. We first email you a link to confirm
          it&rsquo;s really you.
        </li>
        <li>
          <strong>Site administrators:</strong> email address and password. Passwords are stored only as a secure hash.
        </li>
        <li>
          <strong>Usage information:</strong> anonymous statistics about which pages are visited, collected without
          cookies by Vercel Web Analytics. Like most websites, our servers also briefly process your IP address to
          deliver pages, keep security logs and stop abuse, such as too many requests from one address. For unpaid
          ticket orders and request limits we keep a scrambled code made from it, not the address itself.
        </li>
        <li>
          <strong>On your device:</strong> the site remembers your language choice in your browser&rsquo;s storage. We do
          not use advertising or tracking cookies.
        </li>
      </ul>
    </LegalSection>

    <LegalSection title="How we use it">
      <ul>
        <li>To process ticket purchases, email you your ticket and check it at the event entrance.</li>
        <li>To review and publish events, and to email organizers about their submissions.</li>
        <li>To send the newsletter, only if you signed up for it.</li>
        <li>To answer your questions, prevent fraud and keep the site secure.</li>
        <li>To understand, in aggregate, how the site is used so we can improve it.</li>
      </ul>
    </LegalSection>

    <LegalSection title="Who we share it with">
      <p>We do not sell your personal information. We share it only with the services that run the site for us:</p>
      <ul>
        <li><strong>Chapa</strong> processes ticket payments and receives your name, email, phone number and the amount.</li>
        <li><strong>Vercel</strong> hosts the website and provides the anonymous page statistics.</li>
        <li><strong>Our database provider</strong> stores the site&rsquo;s data.</li>
        <li><strong>Cloudinary</strong> stores event images.</li>
        <li><strong>Google (Gmail)</strong> delivers the emails we send you.</li>
        <li>
          <strong>Sentry</strong> receives technical details when something on the site goes wrong, such as the page
          and the error message, so we can fix it. We don&rsquo;t send it your payment details.
        </li>
      </ul>
      <p>We may also disclose information when the law requires it, or to protect people&rsquo;s safety.</p>
    </LegalSection>

    <LegalSection title="How long we keep it">
      <ul>
        <li>Ticket and payment records: as long as we need them for the event, our accounts and our legal obligations.</li>
        <li>Event submissions: while the event is listed, and afterwards as part of our event records.</li>
        <li>Newsletter: until you unsubscribe.</li>
      </ul>
    </LegalSection>

    <LegalSection title="Your choices and rights">
      <ul>
        <li>
          You can leave the newsletter at any time with the link in any newsletter email, or on
          our <Link to="/unsubscribe">unsubscribe page</Link>.
        </li>
        <li>
          You can ask to see, correct or delete the information we hold about you by emailing{' '}
          <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>. We will reply within 30 days. We may need to keep
          some records, such as completed payments, where the law requires it.
        </li>
      </ul>
    </LegalSection>

    <LegalSection title="Security">
      <p>
        The site uses encrypted connections (HTTPS), stores passwords only as secure hashes, and limits who can use the
        admin dashboard. No system is perfectly secure, so please contact us right away if you suspect a problem.
      </p>
    </LegalSection>

    <LegalSection title="Children">
      <p>
        Habesha Events is not intended for children under 13, and we do not knowingly collect their information.
      </p>
    </LegalSection>

    <LegalSection title="Changes to this policy">
      <p>
        If we change this policy, we will update the date at the top of this page. Significant changes will also be
        announced on the site.
      </p>
    </LegalSection>

    <LegalSection title="Contact">
      <p>
        Questions about your privacy: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>. See also
        our <Link to="/terms">Terms of Service</Link>.
      </p>
    </LegalSection>
  </LegalLayout>
);

export default PrivacyPolicy;
