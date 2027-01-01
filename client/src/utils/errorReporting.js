// Error tracking with Sentry. It loads only when VITE_SENTRY_DSN is set, so it costs
// nothing (no extra download) until a Sentry project is connected.
import { withoutQuery } from './privateUrl';

const dsn = (import.meta.env.VITE_SENTRY_DSN || '').trim();
let sentry = null;
const pending = [];

export function initErrorReporting() {
  if (!dsn) return;
  import('@sentry/react')
    .then((Sentry) => {
      Sentry.init({
        dsn,
        environment: import.meta.env.MODE,
        tracesSampleRate: 0,
        beforeSend(event) {
          if (event.request) {
            event.request.url = withoutQuery(event.request.url);
            delete event.request.query_string;
            if (event.request.headers?.Referer) event.request.headers.Referer = withoutQuery(event.request.headers.Referer);
          }
          return event;
        },
        beforeBreadcrumb(breadcrumb) {
          for (const key of ['url', 'from', 'to']) {
            if (breadcrumb.data?.[key]) breadcrumb.data[key] = withoutQuery(breadcrumb.data[key]);
          }
          return breadcrumb;
        },
      });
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
