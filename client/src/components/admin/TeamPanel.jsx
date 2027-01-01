import { useCallback, useEffect, useState } from 'react';
import { Copy, Trash2, UserPlus } from 'lucide-react';
import ErrorCard from '../ErrorCard';
import { adminRequest, errorText, isAuthError } from './adminApi';

// Who can use the dashboard: invite and remove admins.
const TeamPanel = ({ onUnauthorized }) => {
  const [admins, setAdmins] = useState(null);
  const [error, setError] = useState('');
  const [invite, setInvite] = useState('');
  const [copyNote, setCopyNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setAdmins(await adminRequest('get', '/api/admin/team'));
      setError('');
    } catch (err) {
      if (isAuthError(err)) onUnauthorized();
      else setError(errorText(err, 'Failed to load admins. Please check your connection.'));
    }
  }, [onUnauthorized]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const act = async (action) => {
    setBusy(true);
    try {
      await action();
    } catch (err) {
      if (isAuthError(err)) onUnauthorized();
      else window.alert(errorText(err, 'Something went wrong. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  const createInvite = () =>
    act(async () => {
      const data = await adminRequest('post', '/api/admin/team/invites');
      setInvite(data.invite_url);
      setCopyNote('');
    });

  const remove = (admin) => {
    if (!window.confirm(`Remove ${admin.email}? They will be logged out everywhere immediately.`)) return;
    act(async () => {
      await adminRequest('delete', `/api/admin/team/${admin.id}`);
      await load();
    });
  };

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(invite);
      setCopyNote('Copied');
    } catch {
      setCopyNote('Copy failed');
    }
  };

  if (error) return <ErrorCard message={error} onRetry={load} />;
  if (!admins) return <div className="editorial-panel h-40 skeleton-pulse rounded-[28px]" />;

  return (
    <div className="editorial-panel overflow-hidden rounded-[30px]">
      <div className="space-y-4 border-b border-imperial-green/10 p-6">
        <button onClick={createInvite} disabled={busy} className="btn-primary gap-2 rounded-2xl px-6 py-3 disabled:opacity-40">
          <UserPlus className="w-4 h-4" />
          <span>Invite an admin</span>
        </button>
        {invite && (
          <div className="space-y-2">
            <p className="text-sm font-semibold text-charcoal/65">
              Send this link privately. It works once and expires in 3 days. You won&rsquo;t be able to see it again.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                readOnly
                value={invite}
                onFocus={(event) => event.target.select()}
                aria-label="Invite link"
                className="habesha-input w-full flex-1 py-3 font-mono text-sm"
              />
              <button onClick={copyInvite} className="inline-flex items-center justify-center gap-2 rounded-2xl border border-imperial-green/15 bg-white px-4 py-3 text-[11px] font-black uppercase tracking-[0.14em] text-imperial-green">
                <Copy className="w-4 h-4" />
                <span>{copyNote || 'Copy'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
      <ul className="divide-y divide-imperial-green/8">
        {admins.map((admin) => (
          <li key={admin.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
            <span className="break-all text-sm font-semibold text-charcoal">
              {admin.email} {admin.is_you && <span className="text-charcoal/45">(you)</span>}
            </span>
            {!admin.is_you && (
              <button
                onClick={() => remove(admin)}
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-2xl border border-patriot-red/15 bg-white px-4 py-2 text-[11px] font-black uppercase tracking-[0.14em] text-patriot-red disabled:opacity-40"
              >
                <Trash2 className="w-4 h-4" />
                <span>Remove</span>
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
};

export default TeamPanel;
