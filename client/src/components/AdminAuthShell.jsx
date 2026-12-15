import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle, Shield } from 'lucide-react';

// Shared frame for the small admin account pages (forgot / reset password).
export const Notice = ({ ok, children }) => (
  <div
    role={ok ? 'status' : 'alert'}
    className={`mt-8 flex items-start gap-3 rounded-[22px] border px-4 py-4 ${
      ok ? 'border-imperial-green/15 bg-imperial-green/5 text-imperial-green' : 'border-patriot-red/15 bg-patriot-red/6 text-patriot-red'
    }`}
  >
    {ok ? <CheckCircle className="w-5 h-5 flex-shrink-0 mt-0.5" /> : <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />}
    <p className="text-sm font-semibold">{children}</p>
  </div>
);

const AdminAuthShell = ({ title, subtitle, children }) => (
  <div className="min-h-screen bg-habesha-white relative overflow-hidden">
    <Helmet>
      <title>{`${title} - Habesha Events`}</title>
      <meta name="robots" content="noindex" />
    </Helmet>
    <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(212,168,67,0.16),transparent_28%),radial-gradient(circle_at_bottom_right,rgba(0,77,44,0.08),transparent_26%)]" />
    <div className="relative z-10 min-h-screen px-4 py-10 flex items-center justify-center">
      <div className="editorial-panel rounded-[34px] p-8 md:p-10 max-w-xl w-full">
        <Link to="/" aria-label="Habesha Events home" className="inline-flex h-16 w-16 items-center justify-center rounded-[22px] bg-gold text-charcoal shadow-gold">
          <Shield className="w-7 h-7" />
        </Link>
        <div className="mt-8">
          <h1 className="text-4xl md:text-5xl font-playfair font-black text-imperial-green">{title}</h1>
          {subtitle && <p className="mt-3 text-sm leading-relaxed text-charcoal/55">{subtitle}</p>}
        </div>
        {children}
        <Link
          to="/admin/login"
          className="mt-8 inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.2em] text-gold hover:text-imperial-green transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to login</span>
        </Link>
      </div>
    </div>
  </div>
);

export default AdminAuthShell;
