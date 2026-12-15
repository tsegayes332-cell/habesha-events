import { Link } from 'react-router-dom';
import LegalLayout, { LegalSection, SUPPORT_EMAIL } from '../components/LegalLayout';

// REVIEW BEFORE LAUNCH: the refund rules under "Refunds and cancellations" are a sensible
// default, not a decision the owner has made. Confirm them (and the time limits), add your
// registered business name and address, and ideally have a lawyer read this page.
const Terms = () => (
  <LegalLayout
    title="Terms of Service"
    description="The rules for using Habesha Events, listing an event and buying tickets, including refunds."
  >
    <LegalSection title="About Habesha Events">
      <p>
        Habesha Events (&ldquo;we&rdquo;, &ldquo;us&rdquo;) lists Ethiopian cultural events and sells tickets for some of
        them. Events are organized by independent organizers, not by Habesha Events, unless we say otherwise. By using
        the site you agree to these terms.
      </p>
    </LegalSection>

    <LegalSection title="Using the site">
      <ul>
        <li>Use the site lawfully, and only for its intended purpose.</li>
        <li>Do not submit false or misleading events, spam, or content you don&rsquo;t have the right to share.</li>
        <li>Do not try to disrupt the site, access other people&rsquo;s data or get around its security.</li>
      </ul>
    </LegalSection>

    <LegalSection title="Listing an event">
      <ul>
        <li>You confirm that you are allowed to promote the event and that its details are accurate.</li>
        <li>
          You allow us to show the event details and image on the site and to use them to promote the event.
        </li>
        <li>We review every submission and may decline, edit for clarity, or remove any listing.</li>
        <li>
          You are responsible for running the event, including permits, safety and honoring the tickets sold for it.
        </li>
      </ul>
    </LegalSection>

    <LegalSection title="Buying tickets">
      <ul>
        <li>Prices are in Ethiopian birr (ETB). Payments are processed by Chapa.</li>
        <li>Your ticket is confirmed only after the payment has been verified. We then email you your ticket code.</li>
        <li>
          Your ticket code is your entry pass. Keep it private: each ticket can be checked in only once, so whoever
          shows the code first gets in.
        </li>
        <li>
          Tickets sold through an organizer&rsquo;s own link or website are sold by that organizer, under their terms.
        </li>
      </ul>
    </LegalSection>

    <LegalSection title="Refunds and cancellations">
      <ul>
        <li>If an event is cancelled, we will refund the ticket price to the original payment method within 14 days.</li>
        <li>
          If an event is postponed, your ticket stays valid for the new date. If you can&rsquo;t attend the new date,
          email us within 7 days of the announcement for a refund.
        </li>
        <li>Otherwise, tickets cannot be refunded or exchanged.</li>
      </ul>
      <p>
        To ask for a refund, email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> with your ticket code.
      </p>
    </LegalSection>

    <LegalSection title="Changes to events">
      <p>
        Organizers may change an event&rsquo;s details, such as performers or start time. We will try to let ticket
        holders know about significant changes by email.
      </p>
    </LegalSection>

    <LegalSection title="Our responsibility">
      <p>
        Organizers are responsible for their events, including their content, quality and safety. As far as the law
        allows, our responsibility to you for any ticket is limited to the amount you paid for it.
      </p>
    </LegalSection>

    <LegalSection title="Changes to these terms">
      <p>
        We may update these terms. The date at the top of this page shows when they last changed. Purchases are covered
        by the terms in force when you made them.
      </p>
    </LegalSection>

    <LegalSection title="Governing law">
      <p>These terms are governed by the laws of the Federal Democratic Republic of Ethiopia.</p>
    </LegalSection>

    <LegalSection title="Contact">
      <p>
        Questions about these terms: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>. See also
        our <Link to="/privacy">Privacy Policy</Link>.
      </p>
    </LegalSection>
  </LegalLayout>
);

export default Terms;
