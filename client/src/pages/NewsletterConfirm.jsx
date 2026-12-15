import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import { CheckCircle, Loader2, MailCheck } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || '';

// Opened from the newsletter confirmation email. The visitor presses the button to confirm:
// some email scanners open links automatically, which must not subscribe anyone.
const NewsletterConfirm = () => {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const email = searchParams.get('email') || '';
  const token = searchParams.get('token') || '';
  const [status, setStatus] = useState('idle'); // idle | sending | done | error
  const [error, setError] = useState('');

  const confirm = async () => {
    setStatus('sending');
    setError('');
    try {
      await axios.post(`${API_URL}/api/newsletter/confirm`, { email, token });
      setStatus('done');
    } catch (err) {
      setError(err.response?.data?.error || t('errors.connection_hint'));
      setStatus('error');
    }
  };

  const done = status === 'done';

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 pt-32 pb-20">
      <Helmet>
        <title>{`${t('newsletter_confirm.title')} — Habesha Events`}</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <div className="habesha-card w-full max-w-lg p-6 sm:p-10 text-center bg-white/80">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-imperial-green/10 text-imperial-green">
          {done ? <CheckCircle className="w-8 h-8" /> : <MailCheck className="w-8 h-8" />}
        </div>
        <h1 className="text-3xl font-playfair font-black text-imperial-green">
          {done ? t('newsletter_confirm.done_title') : t('newsletter_confirm.title')}
        </h1>

        {done ? (
          <p className="mt-4 text-charcoal/60">{t('newsletter_confirm.done_msg')}</p>
        ) : !email || !token ? (
          <p role="alert" className="mt-4 text-charcoal/60">{t('newsletter_confirm.invalid')}</p>
        ) : (
          <div className="mt-6 space-y-4">
            <p className="text-charcoal/70">
              {t('newsletter_confirm.message')}
              <strong className="mt-1 block break-all">{email}</strong>
            </p>
            {status === 'error' && <p role="alert" className="text-sm font-bold text-patriot-red">{error}</p>}
            <button
              type="button"
              onClick={confirm}
              disabled={status === 'sending'}
              className="btn-primary w-full rounded-full px-6 py-4 text-xs disabled:opacity-50"
            >
              {status === 'sending' ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : t('newsletter_confirm.button')}
            </button>
          </div>
        )}

        <Link to="/" className="mt-8 inline-block text-xs font-black uppercase tracking-[0.2em] text-imperial-green/60 hover:text-imperial-green">
          {t('not_found.home')}
        </Link>
      </div>
    </div>
  );
};

export default NewsletterConfirm;
