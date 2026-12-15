import { useState } from 'react';
import axios from 'axios';
import { Mail } from 'lucide-react';
import AdminAuthShell, { Notice } from '../components/AdminAuthShell';

const API_URL = import.meta.env.VITE_API_URL || '';

const AdminForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null); // { ok, text }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setResult(null);
    try {
      const response = await axios.post(`${API_URL}/api/admin/forgot-password`, { email });
      setResult({ ok: true, text: response.data.message });
    } catch (err) {
      setResult({ ok: false, text: err.response?.data?.error || "We couldn't reach the server. Check your connection and try again." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AdminAuthShell
      title="Forgot password"
      subtitle="Enter your admin email address and we'll email you a link to choose a new password."
    >
      {result && <Notice ok={result.ok}>{result.text}</Notice>}
      {!result?.ok && (
        <form onSubmit={handleSubmit} className="mt-8 space-y-6">
          <div>
            <label htmlFor="forgot-email" className="mb-3 block text-[10px] font-black uppercase tracking-[0.2em] text-imperial-green/55">
              Email
            </label>
            <div className="relative">
              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-imperial-green/35" />
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                className="habesha-input w-full pl-12 py-4 text-base"
              />
            </div>
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full rounded-2xl py-4 text-base disabled:opacity-40">
            {loading ? 'Sending...' : 'Email me a reset link'}
          </button>
        </form>
      )}
    </AdminAuthShell>
  );
};

export default AdminForgotPassword;
