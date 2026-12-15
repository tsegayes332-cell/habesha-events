import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useTranslation } from 'react-i18next';
import { Compass, Home, Search } from 'lucide-react';

// Used for unknown addresses, and by pages whose item (e.g. an event) doesn't exist.
const NotFound = ({ title, message }) => {
  const { t } = useTranslation();
  const heading = title || t('not_found.title');

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 pt-32 pb-20">
      <Helmet>
        <title>{`${heading} — Habesha Events`}</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <div className="max-w-lg w-full text-center">
        <p className="font-playfair font-black text-7xl sm:text-8xl text-gold/40 leading-none" aria-hidden="true">404</p>
        <div className="mx-auto mt-6 mb-8 flex h-16 w-16 items-center justify-center rounded-full bg-imperial-green/10 text-imperial-green">
          <Compass className="w-8 h-8" />
        </div>
        <h1 className="text-3xl sm:text-4xl font-playfair font-black text-imperial-green">{heading}</h1>
        <p className="mt-4 text-charcoal/60 leading-relaxed">{message || t('not_found.message')}</p>
        <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link to="/" className="btn-primary w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full px-6 py-4 text-xs">
            <Home className="w-4 h-4" />
            <span>{t('not_found.home')}</span>
          </Link>
          <Link to="/browse" className="btn-outline-gold w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full px-6 py-4 text-xs">
            <Search className="w-4 h-4" />
            <span>{t('not_found.browse')}</span>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
