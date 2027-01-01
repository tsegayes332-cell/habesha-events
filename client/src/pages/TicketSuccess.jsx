import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { AlertCircle, ArrowRight, CheckCircle, Clock3, Loader2, Share2, Ticket } from 'lucide-react';
import axios from 'axios';
import { Helmet } from 'react-helmet-async';
import { useTranslation } from 'react-i18next';
import { formatEthiopianDate, formatEthiopianTime } from '../utils/ethiopianCalendar';
import { SUPPORT_EMAIL } from '../utils/config';

const API_URL = import.meta.env.VITE_API_URL || '';
const POLL_INTERVAL_MS = 3000;
const MAX_CHECKS = 10;

const StatusCard = ({ icon: Icon, iconClass, title, message, children }) => (
  <div className="max-w-xl w-full text-center relative z-10 space-y-8">
    <div className={`inline-flex items-center justify-center p-8 rounded-full border ${iconClass}`}>
      <Icon className="w-16 h-16" />
    </div>
    <h1 className="text-4xl md:text-5xl font-playfair font-black text-imperial-green italic leading-tight">{title}</h1>
    {message && <p className="text-lg text-charcoal/60 font-medium">{message}</p>}
    {children}
  </div>
);

const TicketSuccess = () => {
  const [searchParams] = useSearchParams();
  const ticketCode = searchParams.get('code') || '';
  const { t, i18n } = useTranslation();
  const [ticket, setTicket] = useState(null);
  const [state, setState] = useState(ticketCode ? 'checking' : 'not_found');
  const [attempt, setAttempt] = useState(0);
  const [shareNote, setShareNote] = useState('');

  // Ask the server for the real payment status; it confirms with Chapa while pending.
  useEffect(() => {
    if (!ticketCode) return undefined;
    let cancelled = false;
    let timer;

    const check = async (count) => {
      try {
        const response = await axios.get(`${API_URL}/api/tickets/${encodeURIComponent(ticketCode)}`);
        if (cancelled) return;
        setTicket(response.data);
        if (response.data.status === 'paid') {
          setState('paid');
        } else if (['failed', 'refund_due', 'refunded'].includes(response.data.status)) {
          setState(response.data.status);
        } else if (count + 1 < MAX_CHECKS) {
          timer = setTimeout(() => check(count + 1), POLL_INTERVAL_MS);
        } else {
          setState('pending');
        }
      } catch (err) {
        if (cancelled) return;
        setState(err.response?.status === 404 ? 'not_found' : 'pending');
      }
    };

    check(0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [ticketCode, attempt]);

  const checkAgain = () => {
    setState('checking');
    setAttempt((value) => value + 1);
  };

  const handleShare = async () => {
    const eventUrl = ticket?.event
      ? `${window.location.origin}/events/${ticket.event.id}`
      : window.location.origin;
    const title = ticket?.event?.title || 'Habesha Events';

    if (navigator.share) {
      try {
        await navigator.share({ title, url: eventUrl });
      } catch {
        // The visitor closed the share sheet
      }
      return;
    }

    try {
      await navigator.clipboard.writeText(eventUrl);
      setShareNote(t('success.link_copied'));
    } catch {
      setShareNote(t('event.copy_failed'));
    }
    setTimeout(() => setShareNote(''), 2500);
  };

  const eventLink = ticket?.event ? `/events/${ticket.event.id}` : '/browse';

  let content;
  if (state === 'checking') {
    content = (
      <StatusCard
        icon={Loader2}
        iconClass="bg-gold/10 border-gold/30 text-gold [&>svg]:animate-spin"
        title={t('success.checking_title')}
        message={t('success.checking_msg')}
      />
    );
  } else if (state === 'pending') {
    content = (
      <StatusCard
        icon={Clock3}
        iconClass="bg-gold/10 border-gold/30 text-gold"
        title={t('success.pending_title')}
        message={t('success.pending_msg')}
      >
        {ticketCode && (
          <p className="font-mono text-sm text-charcoal/50 tracking-widest">{ticketCode}</p>
        )}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <button onClick={checkAgain} className="btn-primary">{t('success.check_again')}</button>
          <Link to={eventLink} className="btn-secondary">{t('success.back_to_event')}</Link>
        </div>
        <p className="text-charcoal/45 font-black text-xs uppercase tracking-[0.2em]">{t('success.contact_keepers', { email: SUPPORT_EMAIL })}</p>
      </StatusCard>
    );
  } else if (state === 'refund_due' || state === 'refunded') {
    content = (
      <StatusCard
        icon={AlertCircle}
        iconClass="bg-patriot-red/5 border-patriot-red/20 text-patriot-red"
        title={t(`success.${state}_title`)}
        message={t(`success.${state}_msg`)}
      >
        <p className="font-mono text-sm text-charcoal/50 tracking-widest">{ticketCode}</p>
        <Link to="/browse" className="btn-primary">{t('success.more_vibes')}</Link>
        <p className="text-charcoal/45 font-black text-xs uppercase tracking-[0.2em]">{t('success.contact_keepers', { email: SUPPORT_EMAIL })}</p>
      </StatusCard>
    );
  } else if (state === 'failed') {
    content = (
      <StatusCard
        icon={AlertCircle}
        iconClass="bg-patriot-red/5 border-patriot-red/20 text-patriot-red"
        title={t('success.failed_title')}
        message={t('success.failed_msg')}
      >
        <Link to={eventLink} className="btn-primary">{t('success.back_to_event')}</Link>
      </StatusCard>
    );
  } else if (state === 'not_found') {
    content = (
      <StatusCard
        icon={AlertCircle}
        iconClass="bg-patriot-red/5 border-patriot-red/20 text-patriot-red"
        title={t('success.not_found_title')}
        message={t('success.not_found_msg')}
      >
        <Link to="/browse" className="btn-primary">{t('success.more_vibes')}</Link>
        <p className="text-charcoal/45 font-black text-xs uppercase tracking-[0.2em]">{t('success.contact_keepers', { email: SUPPORT_EMAIL })}</p>
      </StatusCard>
    );
  } else {
    content = (
      <div className="max-w-3xl w-full text-center relative z-10 space-y-12">
        <div className="space-y-6">
          <div className="mb-10 inline-flex items-center justify-center p-8 bg-gold/10 border border-gold/30 rounded-full text-gold animate-bounce shadow-gold">
            <CheckCircle className="w-20 h-20" />
          </div>

          <h1 className="text-4xl sm:text-5xl md:text-7xl font-playfair font-black text-imperial-green italic leading-tight">{t('success.title')}</h1>
          <p className="text-xl text-charcoal/60 font-medium max-w-xl mx-auto italic">{t('success.subtitle')}</p>
        </div>

        <div className="habesha-card p-5 sm:p-10 md:p-16 border-gold/40 shadow-gold relative overflow-hidden bg-white/80 backdrop-blur-md">
          <div className="absolute top-0 right-0 w-40 h-40 bg-gold/5 rounded-full -mr-20 -mt-20"></div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-12 text-left">
            <div className="space-y-10">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.3em] text-imperial-green/60 mb-4">{t('success.voucher_code')}</p>
                <div className="flex items-center">
                  <div className="bg-habesha-white px-4 sm:px-8 py-4 rounded-button border-2 border-dashed border-gold/40 font-mono text-2xl sm:text-3xl font-black text-imperial-green tracking-wider sm:tracking-widest whitespace-nowrap select-all">
                    {ticket.ticket_code}
                  </div>
                </div>
              </div>

              {ticket.event && (
                <div className="space-y-1">
                  <p className="font-playfair font-black text-2xl text-charcoal">{ticket.event.title}</p>
                  <p className="text-sm text-charcoal/55 font-medium">
                    {formatEthiopianDate(ticket.event.start_date, i18n.language)} · {formatEthiopianTime(ticket.event.start_date, i18n.language)}
                  </p>
                  <p className="text-sm text-charcoal/55 font-medium">
                    {ticket.event.location_name}, {ticket.event.city} · ×{ticket.quantity}
                  </p>
                </div>
              )}

              <div className="space-y-6">
                <div className="flex items-center space-x-4 text-charcoal font-black uppercase tracking-[0.2em] text-xs">
                  <Ticket className="w-6 h-6 text-patriot-red" />
                  <span>{t('success.confirmed_voucher')}</span>
                </div>
                <p className="text-sm text-charcoal/55 leading-relaxed font-medium italic max-w-sm">
                  {t('success.voucher_note')}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-5 flex-shrink-0">
              <Link
                to="/browse"
                className="btn-primary flex items-center justify-center space-x-4 px-6 sm:px-10 h-[64px] font-playfair italic text-lg"
              >
                <span>{t('success.more_vibes')}</span>
                <ArrowRight className="w-6 h-6" />
              </Link>
              <button
                onClick={handleShare}
                className="btn-secondary flex items-center justify-center space-x-4 h-[64px] font-black text-xs uppercase tracking-widest"
              >
                <Share2 className="w-5 h-5" />
                <span>{shareNote || t('success.share')}</span>
              </button>
            </div>
          </div>
        </div>

        <p className="text-charcoal/45 font-black text-xs uppercase tracking-[0.3em]">
          {t('success.contact_keepers', { email: SUPPORT_EMAIL })}
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-habesha-white flex items-center justify-center py-32 px-4 relative overflow-hidden">
      <Helmet>
        <title>{t(state === 'paid' ? 'success.title' : `success.${state}_title`)} — Habesha Events</title>
      </Helmet>

      {/* Decorative Background Art */}
      <div className="absolute inset-0 bg-cross-pattern opacity-[0.12]"></div>
      <div className="absolute inset-0 bg-gradient-to-b from-habesha-white/0 via-habesha-white/80 to-habesha-white"></div>

      {content}
    </div>
  );
};

export default TicketSuccess;
