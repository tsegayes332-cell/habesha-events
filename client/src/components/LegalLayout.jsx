import { Helmet } from 'react-helmet-async';
import { useTranslation } from 'react-i18next';

export const LEGAL_LAST_UPDATED = 'December 15, 2026';
export const SUPPORT_EMAIL = 'support@habeshaevents.com';

export const LegalSection = ({ title, children }) => (
  <section className="space-y-3">
    <h2 className="text-xl sm:text-2xl font-playfair font-black text-imperial-green">{title}</h2>
    <div className="space-y-3 text-charcoal/75 leading-relaxed [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5 [&_a]:font-bold [&_a]:text-imperial-green [&_a]:underline">
      {children}
    </div>
  </section>
);

// Legal text is written in English; Amharic visitors see a note saying so.
const LegalLayout = ({ title, description, children }) => {
  const { t, i18n } = useTranslation();

  return (
    <div className="px-4 pt-32 pb-20">
      <Helmet>
        <title>{`${title} — Habesha Events`}</title>
        <meta name="description" content={description} />
      </Helmet>
      <article lang="en" className="habesha-card mx-auto max-w-3xl space-y-10 bg-white/80 p-6 sm:p-10 md:p-14">
        <header className="space-y-3">
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-playfair font-black text-imperial-green">{title}</h1>
          <p className="text-sm text-charcoal/50">Last updated: {LEGAL_LAST_UPDATED}</p>
          {i18n.language?.startsWith('am') && (
            <p lang="am" className="rounded-2xl bg-gold/10 px-4 py-3 text-sm font-semibold text-charcoal/70">
              {t('legal.english_only')}
            </p>
          )}
        </header>
        {children}
      </article>
    </div>
  );
};

export default LegalLayout;
