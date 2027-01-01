import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Mail, RefreshCw, Search, Undo2 } from 'lucide-react';
import { formatEthiopianDate, formatEthiopianTime } from '../../utils/ethiopianCalendar';
import { adminRequest, errorText, isAuthError } from './adminApi';

const STATUS_LABELS = {
  paid: 'Paid',
  pending: 'Not paid yet',
  failed: 'Failed',
  refund_due: 'Refund needed',
  refunded: 'Refunded',
};

const STATUS_CLASSES = {
  paid: 'bg-imperial-green/10 text-imperial-green border-imperial-green/20',
  pending: 'bg-gold/15 text-[#9b6c00] border-gold/30',
  failed: 'bg-charcoal/5 text-charcoal/60 border-charcoal/15',
  refund_due: 'bg-patriot-red text-white border-patriot-red',
  refunded: 'bg-charcoal/5 text-charcoal/60 border-charcoal/15',
};

const buttonClass =
  'inline-flex items-center gap-2 rounded-2xl border bg-white px-4 py-2 text-[11px] font-black uppercase tracking-[0.14em] disabled:opacity-40';

// Every ticket order: search, resend the ticket email, record refunds.
const SalesPanel = ({ onUnauthorized }) => {
  const [filters, setFilters] = useState({ search: '', status: '', page: 1 });
  const [searchInput, setSearchInput] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [note, setNote] = useState(null); // { ok, text }
  const [busy, setBusy] = useState(null); // ticket code, or 'recheck'
  const { i18n } = useTranslation();

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams({ page: filters.page });
      if (filters.search) params.set('search', filters.search);
      if (filters.status) params.set('status', filters.status);
      setResult(await adminRequest('get', `/api/admin/tickets?${params}`));
      setError('');
    } catch (err) {
      if (isAuthError(err)) onUnauthorized();
      else setError(errorText(err, 'Failed to load orders. Please check your connection.'));
    }
  }, [filters, onUnauthorized]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const run = async (key, action, successText) => {
    setBusy(key);
    setNote(null);
    try {
      const data = await action();
      setNote({ ok: true, text: successText(data) });
    } catch (err) {
      if (isAuthError(err)) {
        onUnauthorized();
        return;
      }
      setNote({ ok: false, text: errorText(err, 'Something went wrong. Please try again.') });
    } finally {
      setBusy(null);
    }
    await load();
  };

  const resend = (ticket) => {
    const email = window.prompt('Send the ticket to this email address:', ticket.buyer_email);
    if (!email?.trim()) return;
    run(
      ticket.ticket_code,
      () => adminRequest('post', `/api/admin/tickets/${ticket.ticket_code}/resend-email`, { email: email.trim() }),
      () => `Ticket sent to ${email.trim()}.`
    );
  };

  const refund = (ticket) => {
    const confirmed = window.confirm(
      `Have you already refunded ETB ${ticket.total_price} to ${ticket.buyer_name} in your Chapa dashboard?\n\n` +
        'This button does not move any money. It cancels the ticket, puts its seats back on sale and emails the buyer. It cannot be undone.'
    );
    if (!confirmed) return;
    run(
      ticket.ticket_code,
      () => adminRequest('post', `/api/admin/tickets/${ticket.ticket_code}/refund`),
      () => `${ticket.ticket_code} is marked as refunded and can no longer be used.`
    );
  };

  const recheck = () =>
    run(
      'recheck',
      () => adminRequest('post', '/api/admin/tickets/reconcile'),
      (data) =>
        data.unavailable > 0
          ? "Chapa isn't answering right now. Please try again in a few minutes."
          : `Checked ${data.checked} unpaid order(s): ${data.confirmed} turned out to be paid. ${data.emails_sent} missing email(s) sent.`
    );

  return (
    <div className="editorial-panel overflow-hidden rounded-[30px]">
      <div className="space-y-5 border-b border-imperial-green/10 p-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-playfair font-black text-imperial-green">Orders</h2>
            {result && (
              <p className="mt-1 text-sm font-semibold text-charcoal/60">
                {result.total} order(s) · {result.paid_quantity} paid ticket(s) · ETB {result.paid_total.toLocaleString('en-US')}
              </p>
            )}
          </div>
          <button onClick={recheck} disabled={busy !== null} className={`${buttonClass} border-imperial-green/15 text-imperial-green`}>
            <RefreshCw className={`w-4 h-4 ${busy === 'recheck' ? 'animate-spin' : ''}`} />
            <span>Recheck payments</span>
          </button>
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setFilters((prev) => ({ ...prev, search: searchInput.trim(), page: 1 }));
          }}
          className="flex flex-col gap-3 sm:flex-row"
        >
          <input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            aria-label="Search orders"
            placeholder="Name, email, phone or ticket code"
            className="habesha-input w-full flex-1 py-3 text-base"
          />
          <select
            value={filters.status}
            onChange={(event) => setFilters((prev) => ({ ...prev, status: event.target.value, page: 1 }))}
            aria-label="Filter by status"
            className="habesha-input py-3 text-base"
          >
            <option value="">All statuses</option>
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <button type="submit" className="btn-primary gap-2 rounded-2xl px-6 py-3">
            <Search className="w-4 h-4" />
            <span>Search</span>
          </button>
        </form>
        {note && (
          <p role="status" className={`text-sm font-bold ${note.ok ? 'text-imperial-green' : 'text-patriot-red'}`}>{note.text}</p>
        )}
        {error && <p role="alert" className="text-sm font-bold text-patriot-red">{error}</p>}
      </div>

      {!result ? (
        !error && <div className="h-40 skeleton-pulse" />
      ) : result.tickets.length === 0 ? (
        <p className="px-6 py-12 text-center text-sm text-charcoal/55">No orders found.</p>
      ) : (
        <ul className="divide-y divide-imperial-green/8">
          {result.tickets.map((ticket) => (
            <li key={ticket.ticket_code} className="flex flex-col gap-4 p-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0 space-y-1 text-sm text-charcoal/65">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-black text-charcoal">{ticket.ticket_code}</span>
                  <span className={`rounded-full border px-3 py-1 text-[10px] font-black uppercase tracking-[0.14em] ${STATUS_CLASSES[ticket.status] || STATUS_CLASSES.pending}`}>
                    {STATUS_LABELS[ticket.status] || ticket.status}
                  </span>
                  {ticket.checked_in_at && <span className="text-xs font-bold text-charcoal/50">Checked in</span>}
                </div>
                <div className="font-bold text-charcoal">{ticket.event?.title}</div>
                <div className="break-words">{ticket.buyer_name} · {ticket.buyer_email} · {ticket.buyer_phone}</div>
                <div>
                  {ticket.quantity} ticket(s) · ETB {ticket.total_price.toLocaleString('en-US')} ·{' '}
                  {formatEthiopianDate(ticket.created_at, i18n.language)} {formatEthiopianTime(ticket.created_at, i18n.language)}
                </div>
                {/* paid_at is empty for orders from before emails were tracked. */}
                {ticket.status === 'paid' && ticket.paid_at && !ticket.email_sent_at && (
                  <div className="font-bold text-patriot-red">The ticket email hasn&rsquo;t been sent.</div>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {ticket.status === 'paid' && (
                  <button onClick={() => resend(ticket)} disabled={busy !== null} className={`${buttonClass} border-imperial-green/15 text-imperial-green`}>
                    <Mail className="w-4 h-4" />
                    <span>Resend email</span>
                  </button>
                )}
                {(ticket.status === 'paid' || ticket.status === 'refund_due') && (
                  <button onClick={() => refund(ticket)} disabled={busy !== null} className={`${buttonClass} border-patriot-red/15 text-patriot-red`}>
                    <Undo2 className="w-4 h-4" />
                    <span>Mark refunded</span>
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {result && result.totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-imperial-green/10 p-6 text-sm font-bold text-charcoal/60">
          <button
            onClick={() => setFilters((prev) => ({ ...prev, page: prev.page - 1 }))}
            disabled={filters.page <= 1}
            className={`${buttonClass} border-imperial-green/15 text-imperial-green`}
          >
            Newer
          </button>
          <span>Page {result.page} of {result.totalPages}</span>
          <button
            onClick={() => setFilters((prev) => ({ ...prev, page: prev.page + 1 }))}
            disabled={filters.page >= result.totalPages}
            className={`${buttonClass} border-imperial-green/15 text-imperial-green`}
          >
            Older
          </button>
        </div>
      )}
    </div>
  );
};

export default SalesPanel;
