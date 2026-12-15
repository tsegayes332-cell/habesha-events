import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import { CheckCircle, Loader2, MailX } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || '';

// Signed links from newsletter emails land here with ?email=&token=. The visitor still has to
// press the button: some email scanners open links automatically, which must not unsubscribe anyone.
const Unsubscribe = () => {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const linkEmail = searchParams.get('email') || '';
  const token = searchParams.get('token') || '';
  const hasSignedLink = Boolean(linkEmail && token);

  const [email, setEmail] = useState(linkEmail);
  const [status, setStatus] = useState('idle'); // idle | sending | done | link_sent | error
  const [error, setError] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    setStatus('sending');
    setError('');
    try {
      await axios.post(`${API_URL}/api/newsletter/unsubscribe`, hasSignedLink ? { email: linkEmail, token } : { email });
      setStatus(hasSignedLink ? 'done' : 'link_sent');
    } catch (err) {
      setError(err.response?.data?.error || t('errors.connection_hint'));
      setStatus('error');
    }
  };

  const finished = status === 'done' || status === 'link_sent';

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 pt-32 pb-20">
      <Helmet>
        <title>{`${t('unsubscribe.title')} — Habesha Events`}</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <div className="habesha-card w-full max-w-lg p-6 sm:p-10 text-center bg-white/80">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-imperial-green/10 text-imperial-green">
          {finished ? <CheckCircle className="w-8 h-8" /> : <MailX className="w-8 h-8" />}
        </div>
        <h1 className="text-3xl font-playfair font-black text-imperial-green">
          {status === 'done' ? t('unsubscribe.done_title') : status === 'link_sent' ? t('unsubscribe.link_sent_title') : t('unsubscribe.title')}
        </h1>

        {status === 'done' && <p className="mt-4 text-charcoal/60">{t('unsubscribe.done_msg')}</p>}
        {status === 'link_sent' && <p className="mt-4 text-charcoal/60">{t('unsubscribe.link_sent_msg')}</p>}

        {!finished && (
          <form onSubmit={submit} className="mt-6 space-y-4 text-left">
            {hasSignedLink ? (
              <p className="text-center text-charcoal/70">
                {t('unsubscribe.confirm_msg')}
                <strong className="mt-1 block break-all">{linkEmail}</strong>
              </p>
            ) : (
              <>
                <p className="text-center text-charcoal/60">{t('unsubscribe.request_msg')}</p>
                <label htmlFor="unsubscribe-email" className="block text-[10px] font-black uppercase tracking-[0.2em] text-imperial-green/55">
                  {t('unsubscribe.email_label')}
                </label>
                <input
                  id="unsubscribe-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="habesha-input w-full"
                />
              </>
            )}
            {status === 'error' && (
              <div role="alert" className="text-center text-sm font-bold text-patriot-red">
                <p>{error}</p>
                {hasSignedLink && (
                  <Link
                    to={`/unsubscribe?email=${encodeURIComponent(linkEmail)}`}
                    onClick={() => {
                      setStatus('idle');
                      setError('');
                    }}
                    className="mt-2 inline-block text-imperial-green underline"
                  >
                    {t('unsubscribe.request_btn')}
                  </Link>
                )}
              </div>
            )}
            <button
              type="submit"
              disabled={status === 'sending'}
              className="btn-primary w-full rounded-full px-6 py-4 text-xs disabled:opacity-50"
            >
              {status === 'sending' ? (
                <Loader2 className="w-4 h-4 animate-spin mx-auto" />
              ) : hasSignedLink ? (
                t('unsubscribe.confirm_btn')
              ) : (
                t('unsubscribe.request_btn')
              )}
            </button>
          </form>
        )}

        <Link to="/" className="mt-8 inline-block text-xs font-black uppercase tracking-[0.2em] text-imperial-green/60 hover:text-imperial-green">
          {t('not_found.home')}
        </Link>
      </div>
    </div>
  );
};

export default Unsubscribe;
