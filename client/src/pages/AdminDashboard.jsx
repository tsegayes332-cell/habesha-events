import { useCallback, useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { useTranslation } from 'react-i18next';
import { formatEthiopianDate, formatEthiopianTime } from '../utils/ethiopianCalendar';
import {
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Copy,
  Download,
  Eye,
  EyeOff,
  LayoutDashboard,
  LogOut,
  Mail,
  Pencil,
  Search,
  Shield,
  Ticket,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import ErrorCard from '../components/ErrorCard';
import EditEventDialog from '../components/admin/EditEventDialog';
import SalesPanel from '../components/admin/SalesPanel';
import TeamPanel from '../components/admin/TeamPanel';

dayjs.extend(relativeTime);

const API_URL = import.meta.env.VITE_API_URL || '';

const ticketStatusClass = {
  paid: 'bg-imperial-green/10 text-imperial-green border-imperial-green/20',
  pending: 'bg-gold/15 text-[#9b6c00] border-gold/30',
  failed: 'bg-patriot-red/10 text-patriot-red border-patriot-red/20',
  refund_due: 'bg-patriot-red text-white border-patriot-red',
  refunded: 'bg-patriot-red text-white border-patriot-red',
};

// Door check: look up a ticket code and check it in once.
const TicketCheck = ({ onUnauthorized }) => {
  const [code, setCode] = useState('');
  const [ticket, setTicket] = useState(null);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const { i18n } = useTranslation();

  const request = async (method, path) => {
    const token = localStorage.getItem('adminToken');
    if (!token) {
      onUnauthorized();
      return null;
    }
    setBusy(true);
    setMessage(null);
    try {
      const response = await axios({
        method,
        url: `${API_URL}${path}`,
        headers: { Authorization: `Bearer ${token}` },
      });
      setTicket(response.data);
      return response.data;
    } catch (err) {
      const status = err.response?.status;
      if (status === 401 || status === 403) {
        onUnauthorized();
        return null;
      }
      if (err.response?.data?.ticket) setTicket(err.response.data.ticket);
      else if (method === 'get') setTicket(null);
      setMessage({ ok: false, text: err.response?.data?.error || 'Request failed. Please try again.' });
      return null;
    } finally {
      setBusy(false);
    }
  };

  const lookup = (event) => {
    event.preventDefault();
    const normalized = code.trim().toUpperCase();
    if (normalized) request('get', `/api/admin/tickets/${encodeURIComponent(normalized)}`);
  };

  const checkIn = async () => {
    const updated = await request('post', `/api/admin/tickets/${encodeURIComponent(ticket.ticket_code)}/check-in`);
    if (updated) setMessage({ ok: true, text: 'Checked in. Let them in!' });
  };

  const formatDateTime = (value) =>
    `${formatEthiopianDate(value, i18n.language)} · ${formatEthiopianTime(value, i18n.language)}`;

  return (
    <div className="editorial-panel rounded-[30px] p-6 md:p-8 space-y-8">
      <form onSubmit={lookup} className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-imperial-green/35" />
          <input
            value={code}
            onChange={(event) => setCode(event.target.value)}
            aria-label="Ticket code"
            autoComplete="off"
            spellCheck={false}
            placeholder="Ticket code, e.g. HE-AB12CD34EF"
            className="habesha-input w-full pl-12 py-4 text-base font-mono uppercase"
          />
        </div>
        <button type="submit" disabled={busy || !code.trim()} className="btn-primary rounded-2xl px-8 py-4 disabled:opacity-40">
          {busy ? 'Checking...' : 'Look up'}
        </button>
      </form>

      {message && (
        <p className={`text-sm font-bold ${message.ok ? 'text-imperial-green' : 'text-patriot-red'}`}>
          {message.text}
        </p>
      )}

      {ticket && (
        <div className="rounded-[24px] border border-imperial-green/10 bg-white p-6 space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-xl font-black text-charcoal">{ticket.ticket_code}</span>
            <span className={`inline-flex rounded-full border px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.18em] ${ticketStatusClass[ticket.status] || ticketStatusClass.pending}`}>
              {ticket.status.replace('_', ' ')}
            </span>
            {ticket.checked_in_at && (
              <span className="inline-flex rounded-full border border-charcoal/15 bg-charcoal/5 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-charcoal/70">
                Checked in {formatDateTime(ticket.checked_in_at)}
              </span>
            )}
          </div>

          {ticket.event && (
            <div>
              <div className="text-2xl font-playfair font-black text-imperial-green">{ticket.event.title}</div>
              <div className="mt-1 text-sm font-semibold text-charcoal/55">
                {formatDateTime(ticket.event.start_date)} · {ticket.event.location_name}, {ticket.event.city}
              </div>
            </div>
          )}

          {(ticket.status === 'refunded' || ticket.status === 'refund_due') && (
            <p role="alert" className="text-sm font-bold text-patriot-red">Not valid for entry: this payment was refunded or is awaiting a refund.</p>
          )}

          <div className="grid gap-3 sm:grid-cols-2 text-sm text-charcoal/70">
            <div><span className="font-black text-charcoal">Buyer:</span> {ticket.buyer_name}</div>
            <div><span className="font-black text-charcoal">Quantity:</span> {ticket.quantity}</div>
            <div><span className="font-black text-charcoal">Email:</span> {ticket.buyer_email}</div>
            <div><span className="font-black text-charcoal">Phone:</span> {ticket.buyer_phone}</div>
            <div><span className="font-black text-charcoal">Total:</span> ETB {ticket.total_price}</div>
          </div>

          {ticket.status === 'paid' && !ticket.checked_in_at && (
            <button
              onClick={checkIn}
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-2xl bg-imperial-green px-6 py-3 text-xs font-black uppercase tracking-[0.18em] text-white shadow-imperial disabled:opacity-40"
            >
              <Check className="w-4 h-4" />
              <span>Check in {ticket.quantity > 1 ? `(${ticket.quantity} people)` : ''}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};

// Excel and Sheets run cells starting with these characters as formulas.
const csvCell = (value) => {
  const text = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
};

// Newsletter subscribers: list, copy, export, remove.
const SubscribersPanel = ({ onUnauthorized }) => {
  const [subscribers, setSubscribers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [removing, setRemoving] = useState(null);
  const [copyNote, setCopyNote] = useState('');
  const { i18n } = useTranslation();

  const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem('adminToken')}` });

  const loadSubscribers = useCallback(async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API_URL}/api/admin/subscribers`, { headers: authHeaders() });
      setSubscribers(Array.isArray(response.data) ? response.data : []);
      setError('');
    } catch (err) {
      if (err.response?.status === 401 || err.response?.status === 403) {
        onUnauthorized();
        return;
      }
      setError('Failed to load subscribers. Please check your connection.');
    } finally {
      setLoading(false);
    }
  }, [onUnauthorized]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadSubscribers();
  }, [loadSubscribers]);

  const removeSubscriber = async (subscriber) => {
    if (!window.confirm(`Remove ${subscriber.email} from the newsletter list?`)) return;
    setRemoving(subscriber.id);
    try {
      await axios.delete(`${API_URL}/api/admin/subscribers/${subscriber.id}`, { headers: authHeaders() });
      setSubscribers((list) => list.filter((item) => item.id !== subscriber.id));
    } catch (err) {
      if (err.response?.status === 401 || err.response?.status === 403) {
        onUnauthorized();
        return;
      }
      window.alert(err.response?.data?.error || 'Failed to remove subscriber. Please try again.');
    } finally {
      setRemoving(null);
    }
  };

  const copyEmails = async () => {
    try {
      await navigator.clipboard.writeText(subscribers.map((item) => item.email).join(', '));
      setCopyNote('Copied');
    } catch {
      setCopyNote('Copy failed');
    }
    setTimeout(() => setCopyNote(''), 2000);
  };

  const downloadCsv = () => {
    const rows = [
      ['email', 'subscribed_at', 'unsubscribe_url'],
      ...subscribers.map((item) => [item.email, new Date(item.created_at).toISOString(), item.unsubscribe_url || '']),
    ];
    const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `newsletter-subscribers-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return <div className="editorial-panel h-40 skeleton-pulse rounded-[28px]" />;
  }
  if (error) {
    return <ErrorCard message={error} onRetry={loadSubscribers} />;
  }

  return (
    <div className="editorial-panel overflow-hidden rounded-[30px]">
      <div className="flex flex-col gap-4 border-b border-imperial-green/10 p-6 md:flex-row md:items-center md:justify-between">
        <div className="text-sm font-semibold text-charcoal/60">
          <span className="text-2xl font-playfair font-black text-imperial-green">{subscribers.length}</span>{' '}
          {subscribers.length === 1 ? 'subscriber' : 'subscribers'}
          <p className="mt-2 max-w-md text-xs font-medium text-charcoal/50">
            Include each person's unsubscribe link (the CSV's last column) in every newsletter. Anyone can also
            unsubscribe at {window.location.origin}/unsubscribe.
          </p>
        </div>
        {subscribers.length > 0 && (
          <div className="flex flex-wrap gap-3">
            <button
              onClick={copyEmails}
              className="inline-flex items-center gap-2 rounded-2xl border border-imperial-green/15 bg-white px-4 py-3 text-[11px] font-black uppercase tracking-[0.18em] text-imperial-green"
            >
              <Copy className="w-4 h-4" />
              <span>{copyNote || 'Copy emails'}</span>
            </button>
            <button
              onClick={downloadCsv}
              className="inline-flex items-center gap-2 rounded-2xl bg-imperial-green px-4 py-3 text-[11px] font-black uppercase tracking-[0.18em] text-white shadow-imperial"
            >
              <Download className="w-4 h-4" />
              <span>Download CSV</span>
            </button>
          </div>
        )}
      </div>

      {subscribers.length === 0 ? (
        <div className="px-6 py-16 text-center">
          <Mail className="mx-auto w-10 h-10 text-gold" />
          <h2 className="mt-5 text-3xl font-playfair font-black italic text-gold">No subscribers yet</h2>
          <p className="mt-3 text-sm text-charcoal/55">
            People who sign up with the newsletter form on the home page will appear here.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto no-scrollbar">
          <table className="w-full min-w-[560px] text-left">
            <thead className="border-b border-imperial-green/10 bg-imperial-green/4">
              <tr className="text-[10px] font-black uppercase tracking-[0.2em] text-imperial-green/55">
                <th className="px-6 py-4">Email</th>
                <th className="px-6 py-4">Signed up</th>
                <th className="px-6 py-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-imperial-green/8">
              {subscribers.map((subscriber) => (
                <tr key={subscriber.id} className="hover:bg-imperial-green/3 transition-colors">
                  <td className="px-6 py-4 text-sm font-semibold text-charcoal break-all">{subscriber.email}</td>
                  <td className="px-6 py-4 text-sm text-charcoal/55">
                    {formatEthiopianDate(subscriber.created_at, i18n.language)}
                    <span className="ml-2 text-charcoal/40">({dayjs(subscriber.created_at).fromNow()})</span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button
                      onClick={() => removeSubscriber(subscriber)}
                      disabled={removing === subscriber.id}
                      className="inline-flex items-center gap-2 rounded-2xl border border-patriot-red/15 bg-white px-4 py-2 text-[11px] font-black uppercase tracking-[0.18em] text-patriot-red disabled:opacity-40"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>{removing === subscriber.id ? 'Removing...' : 'Remove'}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

const AdminDashboard = () => {
  const [activeTab, setActiveTab] = useState('pending');
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState(null);
  const [editing, setEditing] = useState(null); // the event being edited
  const navigate = useNavigate();
  const { i18n } = useTranslation();

  const fetchEvents = useCallback(async () => {
    const token = localStorage.getItem('adminToken');

    if (!token) {
      navigate('/admin/login');
      return;
    }
    if (activeTab !== 'pending' && activeTab !== 'all') {
      setLoading(false);
      return;
    }
    setLoading(true);

    try {
      const endpoint = activeTab === 'pending' ? '/api/admin/events/pending' : '/api/admin/events/all';
      const response = await axios.get(`${API_URL}${endpoint}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setEvents(Array.isArray(response.data) ? response.data : []);
      setError('');
    } catch (err) {
      if (err.response?.status === 401 || err.response?.status === 403) {
        localStorage.removeItem('adminToken');
        navigate('/admin/login');
        return;
      }
      setError('Failed to fetch events. Please check your connection.');
    } finally {
      setLoading(false);
    }
  }, [activeTab, navigate]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchEvents();
  }, [fetchEvents]);

  const handleLogout = useCallback(() => {
    localStorage.removeItem('adminToken');
    navigate('/admin/login');
  }, [navigate]);

  const handleAction = async (id, action, event) => {
    const token = localStorage.getItem('adminToken');
    if (!token) {
      navigate('/admin/login');
      return;
    }

    if (action === 'delete') {
      const confirmed = window.confirm('Are you sure you want to permanently delete this event? This action cannot be undone.');
      if (!confirmed) return;
    }
    if (action === 'reject' && event?.status === 'approved') {
      const sold = event.tickets_sold > 0
        ? `\n\n${event.tickets_sold} ticket(s) are already sold. They stay valid and the buyers are not told. If the event is cancelled, refund them under Tickets.`
        : '';
      if (!window.confirm(`Hide "${event.title}" from the site and stop ticket sales? The organizer will be emailed.${sold}`)) return;
    }

    setActionLoading(id);
    try {
      if (action === 'delete') {
        await axios.delete(`${API_URL}/api/admin/events/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
      } else {
        await axios.put(
          `${API_URL}/api/admin/events/${id}/${action}`,
          {},
          { headers: { Authorization: `Bearer ${token}` } }
        );
      }
      await fetchEvents();
    } catch (err) {
      if (err.response?.status === 401 || err.response?.status === 403) {
        handleLogout();
        return;
      }
      window.alert(err.response?.data?.error || `Failed to ${action} event. Please try again.`);
    } finally {
      setActionLoading(null);
    }
  };

  const statusClass = (status) => {
    if (status === 'approved') return 'bg-imperial-green/10 text-imperial-green border-imperial-green/20';
    if (status === 'rejected') return 'bg-patriot-red/10 text-patriot-red border-patriot-red/20';
    return 'bg-gold/15 text-[#9b6c00] border-gold/30';
  };

  return (
    <div className="min-h-screen bg-habesha-white">
      <Helmet>
        <title>Admin Dashboard - Habesha Events</title>
      </Helmet>

      <nav className="sticky top-0 z-50 border-b border-imperial-green/10 bg-habesha-white/92 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 md:px-6 lg:px-8 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gold text-charcoal shadow-gold">
              <LayoutDashboard className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] font-black uppercase tracking-[0.24em] text-patriot-red">Control room</div>
              <div className="text-xl font-playfair font-black text-imperial-green">Habesha Admin</div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="hidden sm:inline-flex rounded-full px-4 py-3 text-[11px] font-black uppercase tracking-[0.18em] text-gold hover:text-imperial-green transition-colors"
            >
              Public Site
            </Link>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-2 rounded-2xl border border-gold/25 bg-white px-4 py-3 text-[11px] font-black uppercase tracking-[0.18em] text-gold hover:bg-gold hover:text-white transition-all"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 md:px-6 lg:px-8 py-12">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between mb-12">
          <div>
            <div className="section-kicker">Admin dashboard</div>
            <h1 className="mt-5 text-5xl md:text-7xl font-playfair font-black text-gold leading-[0.96]">
              {activeTab === 'tickets' ? 'Tickets' : activeTab === 'team' ? 'Team' : activeTab === 'subscribers' ? 'Newsletter' : 'Event Review'}
            </h1>
            <div className="mt-4 h-1 w-28 rounded-full bg-gold" />
          </div>

          <div className="editorial-panel rounded-[24px] p-2 w-full max-w-2xl">
            <div className="grid grid-cols-2 sm:flex sm:justify-between gap-2 sm:gap-1 [&_svg]:shrink-0">
              <button
                onClick={() => setActiveTab('pending')}
                className={`inline-flex items-center justify-center gap-2 rounded-2xl px-3 py-4 text-xs font-black uppercase tracking-[0.14em] transition-all ${activeTab === 'pending'
                    ? 'bg-gold text-charcoal shadow-gold'
                    : 'text-charcoal/60 hover:bg-imperial-green/5 hover:text-imperial-green'
                  }`}
              >
                <Clock3 className="w-4 h-4" />
                <span>Pending</span>
                {activeTab === 'pending' && events.length > 0 && (
                  <span className="rounded-full bg-charcoal px-2 py-1 text-[10px] text-white">
                    {events.length}
                  </span>
                )}
              </button>
              <button
                onClick={() => setActiveTab('all')}
                className={`inline-flex items-center justify-center gap-2 rounded-2xl px-3 py-4 text-xs font-black uppercase tracking-[0.14em] transition-all ${activeTab === 'all'
                    ? 'bg-imperial-green text-white shadow-imperial'
                    : 'text-charcoal/60 hover:bg-imperial-green/5 hover:text-imperial-green'
                  }`}
              >
                <CalendarDays className="w-4 h-4" />
                <span>History</span>
              </button>
              <button
                onClick={() => setActiveTab('tickets')}
                className={`inline-flex items-center justify-center gap-2 rounded-2xl px-3 py-4 text-xs font-black uppercase tracking-[0.14em] transition-all ${activeTab === 'tickets'
                    ? 'bg-patriot-red text-white shadow-lg'
                    : 'text-charcoal/60 hover:bg-imperial-green/5 hover:text-imperial-green'
                  }`}
              >
                <Ticket className="w-4 h-4" />
                <span>Tickets</span>
              </button>
              <button
                onClick={() => setActiveTab('subscribers')}
                className={`inline-flex items-center justify-center gap-2 rounded-2xl px-3 py-4 text-xs font-black uppercase tracking-[0.14em] transition-all ${activeTab === 'subscribers'
                    ? 'bg-charcoal text-white shadow-lg'
                    : 'text-charcoal/60 hover:bg-imperial-green/5 hover:text-imperial-green'
                  }`}
              >
                <Mail className="w-4 h-4" />
                <span>Newsletter</span>
              </button>
              <button
                onClick={() => setActiveTab('team')}
                className={`inline-flex items-center justify-center gap-2 rounded-2xl px-3 py-4 text-xs font-black uppercase tracking-[0.14em] transition-all ${activeTab === 'team'
                    ? 'bg-imperial-green text-white shadow-lg'
                    : 'text-charcoal/60 hover:bg-imperial-green/5 hover:text-imperial-green'
                  }`}
              >
                <Users className="w-4 h-4" />
                <span>Team</span>
              </button>
            </div>
          </div>
        </div>

        {activeTab === 'tickets' ? (
          <div className="space-y-8">
            <TicketCheck onUnauthorized={handleLogout} />
            <SalesPanel onUnauthorized={handleLogout} />
          </div>
        ) : activeTab === 'team' ? (
          <TeamPanel onUnauthorized={handleLogout} />
        ) : activeTab === 'subscribers' ? (
          <SubscribersPanel onUnauthorized={handleLogout} />
        ) : loading ? (
          <div className="grid gap-6">
            {[1, 2, 3].map((item) => (
              <div key={item} className="editorial-panel h-40 skeleton-pulse rounded-[28px]" />
            ))}
          </div>
        ) : error ? (
          <ErrorCard message={error} onRetry={fetchEvents} />
        ) : events.length === 0 ? (
          <div className="editorial-panel relative overflow-hidden rounded-[32px] px-6 py-20 md:px-10 md:py-24 text-center">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(212,168,67,0.08),transparent_36%)]" />
            <div className="relative z-10 mx-auto max-w-xl">
              <div className="mx-auto flex h-28 w-28 items-center justify-center rounded-full border border-gold/25 bg-gold/8">
                <CheckCircle2 className="w-14 h-14 text-charcoal" />
              </div>
              <h2 className="mt-8 text-4xl font-playfair font-black italic text-gold">
                {activeTab === 'pending' ? 'All Events Cleared' : 'No event history yet'}
              </h2>
              <p className="mt-4 text-base leading-relaxed text-charcoal/55">
                {activeTab === 'pending'
                  ? 'Nothing is waiting for review right now. New submissions will show up here when they arrive.'
                  : 'Once events move through the system, this archive view will populate automatically.'}
              </p>
            </div>
          </div>
        ) : activeTab === 'pending' ? (
          <div className="grid gap-6">
            {events.map((event) => (
              <div
                key={event.id}
                className="editorial-panel rounded-[30px] p-5 md:p-6 lg:p-7"
              >
                <div className="grid gap-6 lg:grid-cols-[260px_1fr] lg:items-start">
                  <div className="overflow-hidden rounded-[24px] border border-imperial-green/10 bg-habesha-white aspect-video">
                    {event.image_url ? (
                      <img src={event.image_url} alt={event.title} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-imperial-green/5 text-5xl font-playfair font-black text-imperial-green">
                        {event.title.charAt(0)}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="rounded-full bg-patriot-red/10 px-3 py-2 text-[10px] font-black uppercase tracking-[0.18em] text-patriot-red">
                        {event.category}
                      </span>
                      <span className="rounded-full bg-imperial-green/5 px-3 py-2 text-[10px] font-black uppercase tracking-[0.18em] text-imperial-green">
                        {dayjs(event.created_at).fromNow()}
                      </span>
                    </div>

                    <h3 className="mt-4 text-3xl font-playfair font-black text-charcoal leading-tight">
                      {event.title}
                    </h3>

                    <p className="mt-3 text-sm leading-relaxed text-charcoal/58">
                      {event.description}
                    </p>

                    <div className="mt-5 flex flex-wrap gap-3 text-[11px] font-black uppercase tracking-[0.16em] text-charcoal/45">
                      <span>{event.city}</span>
                      <span>{event.location_name}</span>
                      <span>Host: {event.organizer_name}</span>
                    </div>

                    <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-imperial-green/10 pt-5">
                      <button
                        onClick={() => handleAction(event.id, 'approve')}
                        disabled={actionLoading === event.id}
                        className="inline-flex items-center gap-2 rounded-2xl bg-imperial-green px-5 py-3 text-xs font-black uppercase tracking-[0.18em] text-white shadow-imperial disabled:opacity-40"
                      >
                        <Check className="w-4 h-4" />
                        <span>{actionLoading === event.id ? 'Working...' : 'Approve'}</span>
                      </button>

                      <button
                        onClick={() => handleAction(event.id, 'reject')}
                        disabled={actionLoading === event.id}
                        className="inline-flex items-center gap-2 rounded-2xl border border-patriot-red/20 bg-white px-5 py-3 text-xs font-black uppercase tracking-[0.18em] text-patriot-red disabled:opacity-40"
                      >
                        <X className="w-4 h-4" />
                        <span>{actionLoading === event.id ? 'Working...' : 'Reject'}</span>
                      </button>

                      <button
                        onClick={() => setEditing(event)}
                        className="inline-flex items-center gap-2 rounded-2xl border border-imperial-green/15 bg-white px-5 py-3 text-xs font-black uppercase tracking-[0.18em] text-imperial-green"
                      >
                        <Pencil className="w-4 h-4" />
                        <span>Edit</span>
                      </button>

                      <Link
                        to={`/events/${event.id}`}
                        target="_blank"
                        className="inline-flex items-center gap-2 rounded-2xl px-3 py-3 text-[11px] font-black uppercase tracking-[0.18em] text-gold hover:text-imperial-green transition-colors"
                      >
                        <ExternalLink className="w-4 h-4" />
                        <span>Preview</span>
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="editorial-panel overflow-hidden rounded-[30px]">
            <div className="overflow-x-auto no-scrollbar">
              <table className="w-full min-w-[840px] text-left">
                <thead className="border-b border-imperial-green/10 bg-imperial-green/4">
                  <tr className="text-[10px] font-black uppercase tracking-[0.2em] text-imperial-green/55">
                    <th className="px-6 py-5">Event</th>
                    <th className="px-6 py-5">Location</th>
                    <th className="px-6 py-5">Status</th>
                    <th className="px-6 py-5">Date</th>
                    <th className="px-6 py-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-imperial-green/8">
                  {events.map((event) => (
                    <tr key={event.id} className="hover:bg-imperial-green/3 transition-colors">
                      <td className="px-6 py-5">
                        <div className="flex items-center gap-4">
                          <div className="h-14 w-14 overflow-hidden rounded-2xl border border-imperial-green/10 bg-habesha-white">
                            {event.image_url ? (
                              <img src={event.image_url} alt={event.title} className="h-full w-full object-cover" />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-lg font-playfair font-black text-imperial-green">
                                {event.title.charAt(0)}
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-lg font-playfair font-black text-charcoal">{event.title}</div>
                            <div className="mt-1 text-[10px] font-black uppercase tracking-[0.18em] text-charcoal/40">
                              {event.category}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-5 text-sm font-semibold text-charcoal/60">
                        <div>{event.city}</div>
                        <div className="mt-1 text-charcoal/40">{event.location_name}</div>
                      </td>
                      <td className="px-6 py-5">
                        <span className={`inline-flex rounded-full border px-3 py-2 text-[10px] font-black uppercase tracking-[0.18em] ${statusClass(event.status)}`}>
                          {event.status}
                        </span>
                      </td>
                      <td className="px-6 py-5 text-sm font-semibold text-charcoal/55">
                        {formatEthiopianDate(event.start_date, i18n.language)}
                      </td>
                      <td className="px-6 py-5">
                        <div className="flex flex-wrap justify-end gap-2">
                        <button
                          onClick={() => setEditing(event)}
                          className="inline-flex items-center gap-2 rounded-2xl border border-imperial-green/15 bg-white px-4 py-3 text-[11px] font-black uppercase tracking-[0.18em] text-imperial-green"
                        >
                          <Pencil className="w-4 h-4" />
                          <span>Edit</span>
                        </button>
                        <button
                          onClick={() => handleAction(event.id, event.status === 'approved' ? 'reject' : 'approve', event)}
                          disabled={actionLoading === event.id}
                          className="inline-flex items-center gap-2 rounded-2xl border border-imperial-green/15 bg-white px-4 py-3 text-[11px] font-black uppercase tracking-[0.18em] text-imperial-green disabled:opacity-40"
                        >
                          {event.status === 'approved' ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          <span>{event.status === 'approved' ? 'Hide' : 'Publish'}</span>
                        </button>
                        <button
                          onClick={() => handleAction(event.id, 'delete')}
                          disabled={actionLoading === event.id}
                          className="inline-flex items-center gap-2 rounded-2xl border border-patriot-red/15 bg-white px-4 py-3 text-[11px] font-black uppercase tracking-[0.18em] text-patriot-red disabled:opacity-40"
                        >
                          <Trash2 className="w-4 h-4" />
                          <span>{actionLoading === event.id ? 'Working...' : 'Delete'}</span>
                        </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="mt-10 editorial-panel rounded-[26px] p-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-imperial-green text-white shadow-imperial">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] font-black uppercase tracking-[0.18em] text-patriot-red">Admin note</div>
              <div className="text-sm font-semibold text-charcoal/60">
                Review stays fast when this area stays clean and focused.
              </div>
            </div>
          </div>
          <Link to="/" className="btn-outline-gold rounded-full px-5 py-3 text-xs self-start md:self-auto">
            Back to public site
          </Link>
        </div>
      </div>

      {editing && (
        <EditEventDialog
          key={editing.id}
          event={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            fetchEvents();
          }}
          onUnauthorized={handleLogout}
        />
      )}
    </div>
  );
};

export default AdminDashboard;
