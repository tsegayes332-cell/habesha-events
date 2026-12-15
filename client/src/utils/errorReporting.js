// Error tracking with Sentry. It loads only when VITE_SENTRY_DSN is set, so it costs
// nothing (no extra download) until a Sentry project is connected.
const dsn = (import.meta.env.VITE_SENTRY_DSN || '').trim();
let sentry = null;
const pending = [];

export function initErrorReporting() {
  if (!dsn) return;
  import('@sentry/react')
    .then((Sentry) => {
      Sentry.init({ dsn, environment: import.meta.env.MODE, tracesSampleRate: 0 });
      sentry = Sentry;
      pending.splice(0).forEach(([error, context]) => Sentry.captureException(error, context));
    })
    .catch(() => {
      // If the reporter can't load, the site still works.
    });
}

// Reports an error caught by the app (uncaught errors are picked up automatically once loaded).
export function reportError(error, context) {
  if (!dsn) return;
  if (sentry) sentry.captureException(error, context);
  else if (pending.length < 10) pending.push([error, context]);
}
