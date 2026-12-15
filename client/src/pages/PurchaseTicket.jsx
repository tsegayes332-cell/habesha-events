import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ChevronLeft, ExternalLink, Loader2, ShieldCheck, Mail, User, Phone, Ticket, Calendar, MapPin } from 'lucide-react';
import axios from 'axios';
import { Helmet } from 'react-helmet-async';
import { Trans, useTranslation } from 'react-i18next';
import { formatEthiopianDate, formatEthiopianTime } from '../utils/ethiopianCalendar';

const API_URL = import.meta.env.VITE_API_URL || '';

const formatPrice = (value) => Number(value.toFixed(2)).toLocaleString('en-US');

const Notice = ({ title, message, children }) => (
  <div className="min-h-screen bg-habesha-white flex flex-col items-center justify-center p-4 text-center">
    <h2 className="text-3xl font-playfair font-black text-imperial-green mb-6 italic">{title}</h2>
    {message && <p className="text-charcoal/60 mb-10 max-w-md">{message}</p>}
    {children}
  </div>
);

const PurchaseTicket = () => {
  const { t, i18n } = useTranslation();
  const { id } = useParams();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [purchasing, setPurchasing] = useState(false);
  const [formData, setFormData] = useState({
    buyer_name: '',
    buyer_email: '',
    buyer_phone: '',
    quantity: 1
  });
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchEvent = async () => {
      try {
        const response = await axios.get(`${API_URL}/api/events/${id}`);
        setEvent(response.data);
      } catch (err) {
        console.error('Error fetching event:', err);
        setLoadError(t('purchase.load_error'));
      } finally {
        setLoading(false);
      }
    };
    fetchEvent();
  }, [id, t]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: name === 'quantity' ? Number(value) : value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setPurchasing(true);
    setError('');

    try {
      const response = await axios.post(`${API_URL}/api/tickets/purchase`, {
        event_id: id,
        ...formData
      });

      if (response.data.checkout_url) {
        window.location.href = response.data.checkout_url;
      } else {
        setError('Payment initialization failed. Please try again.');
        setPurchasing(false);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Payment initialization failed. Please try again.');
      setPurchasing(false);
    }
  };

  if (loading) return (
    <div className="min-h-screen bg-habesha-white flex items-center justify-center">
      <Loader2 className="w-12 h-12 text-gold animate-spin" />
    </div>
  );

  if (loadError || !event) {
    return (
      <Notice title={loadError || t('purchase.load_error')}>
        <Link to="/browse" className="btn-secondary">{t('purchase.back')}</Link>
      </Notice>
    );
  }

  const isEnded = new Date(event.end_date) < new Date();

  if (isEnded) {
    return (
      <Notice title={t('event.ended_title')} message={t('event.ended_message')}>
        <Link to={`/events/${id}`} className="btn-secondary">{t('purchase.back')}</Link>
      </Notice>
    );
  }

  if (event.is_free) {
    return (
      <Notice title={t('purchase.title')} message={t('purchase.subtitle')}>
        <Link to={`/events/${id}`} className="btn-secondary">{t('purchase.back')}</Link>
      </Notice>
    );
  }

  if (!event.ticket_price) {
    return (
      <Notice title={t('purchase.no_online')}>
        <div className="flex flex-col sm:flex-row gap-4">
          {event.ticket_url && (
            <a href={event.ticket_url} target="_blank" rel="noopener noreferrer" className="btn-primary gap-2">
              <ExternalLink className="w-4 h-4" />
              <span>{t('purchase.buy_from_organizer')}</span>
            </a>
          )}
          <Link to={`/events/${id}`} className="btn-secondary">{t('purchase.back')}</Link>
        </div>
      </Notice>
    );
  }

  if (event.ticket_capacity && event.tickets_sold >= event.ticket_capacity) {
    return (
      <Notice title={t('purchase.sold_out')} message={t('purchase.sold_out_msg')}>
        <Link to={`/events/${id}`} className="btn-secondary">{t('purchase.back')}</Link>
      </Notice>
    );
  }

  const price = event.ticket_price;
  const remaining = event.ticket_capacity ? event.ticket_capacity - event.tickets_sold : Infinity;
  const quantityOptions = Array.from({ length: Math.min(10, remaining) }, (_, index) => index + 1);

  return (
    <div className="min-h-screen bg-habesha-white pt-32 pb-20 px-4 md:px-8">
      <Helmet>
        <title>Secure Access — {event.title}</title>
      </Helmet>

      <div className="max-w-6xl mx-auto">
        <Link
          to={`/events/${id}`}
          className="inline-flex items-center space-x-2 text-imperial-green font-black uppercase tracking-widest text-xs mb-10 hover:translate-x-[-4px] transition-transform"
        >
          <ChevronLeft className="w-5 h-5" />
          <span>{t('event.back')}</span>
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-16">
          {/* Form Side */}
          <div className="lg:col-span-2">
            <form onSubmit={handleSubmit} className="habesha-card p-5 sm:p-10 md:p-16 space-y-10 sm:space-y-12 bg-white/80 backdrop-blur-md border-imperial-green/10 shadow-imperial">
              <div className="flex items-center gap-4 sm:gap-5 mb-4">
                <div className="bg-gold p-3 sm:p-4 rounded-xl shadow-gold shrink-0">
                  <Ticket className="w-6 h-6 sm:w-8 sm:h-8 text-white" />
                </div>
                <h1 className="text-3xl sm:text-4xl md:text-5xl font-playfair font-black text-imperial-green tracking-tight italic">{t('purchase.secure_access')}</h1>
              </div>

              {error && (
                <div className="p-4 bg-patriot-red/5 border border-patriot-red/20 rounded-button flex items-start space-x-3 text-patriot-red">
                  <ShieldCheck className="w-5 h-5 flex-shrink-0" />
                  <p className="font-bold text-sm uppercase tracking-widest">{error}</p>
                </div>
              )}

              <div className="space-y-8">
                <div className="space-y-3">
                  <label htmlFor="buyer_name" className="text-[10px] font-black uppercase tracking-[0.2em] text-imperial-green/60">{t('purchase.name_label')}</label>
                  <div className="relative">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-imperial-green/35" />
                    <input
                      required
                      type="text"
                      id="buyer_name"
                      name="buyer_name"
                      autoComplete="name"
                      maxLength={100}
                      value={formData.buyer_name}
                      onChange={handleChange}
                      placeholder="Enter your name"
                      className="habesha-input w-full pl-12 text-lg"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-3">
                    <label htmlFor="buyer_email" className="text-[10px] font-black uppercase tracking-[0.2em] text-imperial-green/60">{t('purchase.email_label')}</label>
                    <div className="relative">
                      <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-imperial-green/35" />
                      <input
                        required
                        type="email"
                        id="buyer_email"
                        name="buyer_email"
                        autoComplete="email"
                        value={formData.buyer_email}
                        onChange={handleChange}
                        placeholder="email@example.com"
                        className="habesha-input w-full pl-12"
                      />
                    </div>
                  </div>

                  <div className="space-y-3">
                    <label htmlFor="buyer_phone" className="text-[10px] font-black uppercase tracking-[0.2em] text-imperial-green/60">{t('purchase.phone_label')}</label>
                    <div className="relative">
                      <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-imperial-green/35" />
                      <input
                        required
                        type="tel"
                        id="buyer_phone"
                        name="buyer_phone"
                        autoComplete="tel"
                        maxLength={30}
                        value={formData.buyer_phone}
                        onChange={handleChange}
                        placeholder="09..."
                        className="habesha-input w-full pl-12"
                      />
                    </div>
                  </div>
                </div>

                <div className="p-5 sm:p-10 bg-cotton-cream rounded-card border border-imperial-green/10 flex flex-col md:flex-row items-center justify-between gap-6 sm:gap-10">
                  <div className="text-center md:text-left space-y-4">
                    <label htmlFor="quantity" className="block text-[10px] font-black uppercase tracking-[0.2em] text-imperial-green/60">{t('purchase.vouchers')}</label>
                    <div className="flex items-center space-x-4">
                      <select
                        id="quantity"
                        name="quantity"
                        value={formData.quantity}
                        onChange={handleChange}
                        className="bg-white px-5 sm:px-8 py-3 rounded-button border border-imperial-green/15 font-black text-2xl text-imperial-green focus:outline-none focus:border-gold cursor-pointer"
                      >
                        {quantityOptions.map(n => <option key={n} value={n}>{n}</option>)}
                      </select>
                      <span className="text-charcoal/50 font-bold">× ETB {formatPrice(price)}</span>
                    </div>
                  </div>
                  <div className="text-center md:text-right space-y-2">
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-imperial-green/60">{t('purchase.total')}</p>
                    <p className="text-3xl sm:text-5xl font-playfair font-black text-imperial-green break-words">ETB {formatPrice(price * formData.quantity)}</p>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={purchasing}
                  className="btn-primary w-full py-5 sm:py-6 text-lg sm:text-xl font-playfair italic shadow-gold min-h-[64px] sm:h-[80px] disabled:opacity-50"
                >
                  {purchasing ? (
                    <Loader2 className="w-8 h-8 animate-spin mx-auto" />
                  ) : (
                    <span>{t('purchase.manifest')}</span>
                  )}
                </button>
                <p className="text-center text-xs text-charcoal/55">
                  <Trans
                    i18nKey="purchase.agree"
                    components={{
                      terms: <Link to="/terms" className="font-bold text-imperial-green underline" />,
                      privacy: <Link to="/privacy" className="font-bold text-imperial-green underline" />,
                    }}
                  />
                </p>
              </div>
            </form>
          </div>

          {/* Event Summary Side */}
          <div className="lg:col-span-1">
            <div className="habesha-card overflow-hidden bg-white/80 sticky top-32 border-imperial-green/10">
              <div className="h-56 relative">
                {event.image_url ? (
                  <img
                    src={event.image_url}
                    alt={event.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-gold/20 to-imperial-green/20" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-charcoal/50 via-transparent to-transparent"></div>
              </div>

              <div className="p-8 space-y-8">
                <h3 className="text-2xl font-playfair font-black text-imperial-green italic leading-tight">{event.title}</h3>

                <div className="space-y-6">
                  <div className="flex items-start space-x-4">
                    <Calendar className="w-5 h-5 mt-1 text-patriot-red" />
                    <div>
                      <p className="font-playfair font-black text-charcoal text-lg">
                        {formatEthiopianDate(event.start_date, i18n.language)}
                      </p>
                      <p className="text-[10px] uppercase font-black tracking-[0.2em] text-charcoal/50 mt-1">
                        {t('event.starts')} {formatEthiopianTime(event.start_date, i18n.language)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start space-x-4">
                    <MapPin className="w-5 h-5 mt-1 text-patriot-red" />
                    <div>
                      <p className="font-playfair font-black text-charcoal text-lg leading-tight">{event.location_name}</p>
                      <p className="text-[10px] font-black uppercase tracking-[0.2em] text-charcoal/50 mt-1">{event.city}, Ethiopia</p>
                    </div>
                  </div>
                </div>

                <div className="pt-8 border-t border-imperial-green/10 space-y-4">
                  <div className="flex items-center space-x-3 text-imperial-green">
                    <ShieldCheck className="w-5 h-5" />
                    <span className="text-[10px] font-black uppercase tracking-[0.3em]">{t('purchase.protected')}</span>
                  </div>
                  <p className="text-[10px] text-charcoal/50 font-medium leading-relaxed italic">
                    {t('purchase.chapa_note')}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PurchaseTicket;
