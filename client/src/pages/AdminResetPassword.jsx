import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { Lock } from 'lucide-react';
import AdminAuthShell, { Notice } from '../components/AdminAuthShell';

const API_URL = import.meta.env.VITE_API_URL || '';

const AdminResetPassword = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null); // { ok, text }

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (password !== confirm) {
      setResult({ ok: false, text: "The two passwords don't match." });
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const response = await axios.post(`${API_URL}/api/admin/reset-password`, { token, password });
      localStorage.removeItem('adminToken'); // old logins stop working once the password changes
      setResult({ ok: true, text: response.data.message });
    } catch (err) {
      setResult({ ok: false, text: err.response?.data?.error || "We couldn't reach the server. Check your connection and try again." });
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <AdminAuthShell title="Reset password">
        <Notice ok={false}>
          This page needs the link from your reset email. <Link to="/admin/forgot-password" className="underline">Request a new link</Link>.
        </Notice>
      </AdminAuthShell>
    );
  }

  return (
    <AdminAuthShell title="Choose a new password" subtitle="Every device logged in to this account will be logged out.">
      {result && <Notice ok={result.ok}>{result.text}</Notice>}
      {result?.ok ? (
        <Link to="/admin/login" className="btn-primary mt-8 flex w-full items-center justify-center rounded-2xl py-4 text-base">
          Go to login
        </Link>
      ) : (
        <form onSubmit={handleSubmit} className="mt-8 space-y-6">
          {[
            { id: 'reset-password', label: 'New password', value: password, set: setPassword, hint: 'At least 8 characters.' },
            { id: 'reset-confirm', label: 'Repeat new password', value: confirm, set: setConfirm },
          ].map((field) => (
            <div key={field.id}>
              <label htmlFor={field.id} className="mb-3 block text-[10px] font-black uppercase tracking-[0.2em] text-imperial-green/55">
                {field.label}
              </label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-imperial-green/35" />
                <input
                  id={field.id}
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  maxLength={200}
                  value={field.value}
                  onChange={(event) => field.set(event.target.value)}
                  aria-describedby={field.hint ? `${field.id}-hint` : undefined}
                  className="habesha-input w-full pl-12 py-4 text-base"
                />
              </div>
              {field.hint && <p id={`${field.id}-hint`} className="mt-2 text-xs text-charcoal/50">{field.hint}</p>}
            </div>
          ))}
          <button type="submit" disabled={loading} className="btn-primary w-full rounded-2xl py-4 text-base disabled:opacity-40">
            {loading ? 'Saving...' : 'Save new password'}
          </button>
        </form>
      )}
    </AdminAuthShell>
  );
};

export default AdminResetPassword;
