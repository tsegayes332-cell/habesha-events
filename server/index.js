require('dotenv').config();

// Error tracking: active only when SENTRY_DSN is set (free account at sentry.io).
const Sentry = process.env.SENTRY_DSN?.trim() ? require('@sentry/node') : null;
if (Sentry) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN.trim(),
    environment: process.env.VERCEL_ENV || process.env.NODE_ENV || 'development',
    tracesSampleRate: 0,
  });
}

const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const { PrismaClient } = require('@prisma/client');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { nanoid } = require('nanoid');
const nodemailer = require('nodemailer');
const { Chapa } = require('chapa-nodejs');

// Values pasted into a hosting dashboard often pick up stray spaces or a trailing slash,
// which silently break payment return links, email links and the sitemap.
for (const key of ['SERVER_URL', 'FRONTEND_URL', 'CHAPA_SECRET_KEY', 'EMAIL_USER', 'EMAIL_PASS', 'ADMIN_INVITE_CODE', 'SUPPORT_EMAIL']) {
  if (typeof process.env[key] === 'string') process.env[key] = process.env[key].trim();
}
for (const key of ['SERVER_URL', 'FRONTEND_URL']) {
  if (process.env[key]) process.env[key] = process.env[key].replace(/\/+$/, '');
}

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  console.error('FATAL: JWT_SECRET is not set. Refusing to start.');
  process.exit(1);
}

for (const key of ['CHAPA_SECRET_KEY', 'SERVER_URL', 'FRONTEND_URL']) {
  if (!process.env[key]) {
    console.warn(`WARNING: ${key} is not set. Ticket payments will not work until it is.`);
  }
}

const chapa = new Chapa({ secretKey: process.env.CHAPA_SECRET_KEY });

// ── Constants ────────────────────────────────────────────────────────────────
const CATEGORIES = ['Music', 'Tech', 'Sports', 'Culture', 'Food', 'Business', 'Art', 'Education'];
const CITIES = [
  'Addis Ababa', 'Dire Dawa', 'Mekelle', 'Gondar', 'Bahir Dar', 'Hawassa', 'Adama', 'Jimma', 'Dessie',
  'Shashemene', 'Arba Minch', 'Hosaena', 'Sodo', 'Harar', 'Jijiga', 'Assosa', 'Gambela', 'Semera',
];
const EVENT_FIELDS = [
  'title', 'description', 'category', 'city', 'location_name', 'start_date', 'end_date', 'image_url',
  'ticket_url', 'organizer_name', 'organizer_email', 'is_free', 'ticket_price', 'ticket_capacity',
];

// Ethiopia is UTC+3 all year round (no daylight saving).
const EAT_OFFSET_MS = 3 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
// How long an unpaid checkout holds its seats before they are offered to other buyers.
const TICKET_HOLD_MS = 30 * 60 * 1000;
const TICKET_CODE_RE = /^HE-[A-Z0-9_-]{10}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ── App setup ────────────────────────────────────────────────────────────────

// Behind a hosting proxy (Vercel, Railway, Render), req.ip would otherwise be the
// proxy's address, so every visitor would share one rate-limit bucket.
const parseTrustProxy = (value) => {
  if (value === undefined || value === '') return 1;
  if (/^\d+$/.test(value)) return Number(value);
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
};
app.set('trust proxy', parseTrustProxy(process.env.TRUST_PROXY));

const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:5000')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

class HttpError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

app.use(
  cors({
    origin(origin, callback) {
      // Allow same-origin / server-to-server (Chapa callbacks send no Origin header)
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new HttpError('Origin not allowed', 403));
    },
    credentials: true,
  })
);

app.use((req, res, next) => {
  // Log the path only: query strings can carry search terms and payment references.
  console.log(`${req.method} ${req.path}`);
  next();
});

// ── Rate limiting ────────────────────────────────────────────────────────────
const limiter = (max, error) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error },
  });

const apiLimiter = limiter(300, 'Too many requests, please try again later.');
const authLimiter = limiter(20, 'Too many attempts, please try again later.');
const submitLimiter = limiter(30, 'Too many requests, please try again later.');

app.use('/api/', apiLimiter);
app.use('/api/admin/login', authLimiter);
app.use('/api/admin/signup', authLimiter);
app.use('/api/admin/forgot-password', authLimiter);
app.use('/api/admin/reset-password', authLimiter);
app.use('/api/events/submit', submitLimiter);
app.use('/api/tickets/purchase', submitLimiter);
app.use('/api/newsletter', submitLimiter);

app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ limit: '100kb', extended: false }));

// ── Helpers ──────────────────────────────────────────────────────────────────
const asString = (value) => (typeof value === 'string' ? value.trim() : '');

const parseId = (value) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : null;
};

const isNotFound = (error) => error?.code === 'P2025';

const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);

const isHttpUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
};

const safeEqual = (a, b) => {
  const hashA = crypto.createHash('sha256').update(String(a)).digest();
  const hashB = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(hashA, hashB);
};

// Event times are entered and shown in Addis Ababa time. A date-time without an
// explicit offset (what <input type="datetime-local"> sends) is read as EAT rather
// than in the server's own time zone, which is usually UTC on hosted platforms.
const parseEventDate = (value) => {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  let text = asString(value);
  if (!text) return null;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?$/.test(text)) text += '+03:00';
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date;
};

const startOfTodayEAT = () => {
  const nowEat = new Date(Date.now() + EAT_OFFSET_MS);
  return new Date(
    Date.UTC(nowEat.getUTCFullYear(), nowEat.getUTCMonth(), nowEat.getUTCDate()) - EAT_OFFSET_MS
  );
};

const formatEAT = (date) =>
  new Date(date).toLocaleString('en-US', {
    timeZone: 'Africa/Addis_Ababa',
    dateStyle: 'full',
    timeStyle: 'short',
  });

// Chapa only accepts Ethiopian numbers written as 09XXXXXXXX or 07XXXXXXXX.
const normalizeEthiopianPhone = (value) => {
  const match = value.replace(/[\s()-]/g, '').match(/^(?:\+?251|0)?([79]\d{8})$/);
  return match ? `0${match[1]}` : null;
};

const normalizeTicketCode = (value) => {
  const code = asString(value).toUpperCase();
  return TICKET_CODE_RE.test(code) ? code : null;
};

// Organizer emails are only for admins.
// eslint-disable-next-line no-unused-vars
const toPublicEvent = ({ organizer_email, ...event }) => event;

const ticketEventSelect = {
  id: true, title: true, start_date: true, end_date: true, location_name: true, city: true, image_url: true,
};

const toPublicTicket = (ticket) => ({
  ticket_code: ticket.ticket_code,
  status: ticket.status,
  quantity: ticket.quantity,
  total_price: ticket.total_price,
  event: ticket.event
    ? Object.fromEntries(Object.keys(ticketEventSelect).map((key) => [key, ticket.event[key]]))
    : null,
});

const toAdminTicket = (ticket) => ({
  ...toPublicTicket(ticket),
  buyer_name: ticket.buyer_name,
  buyer_email: ticket.buyer_email,
  buyer_phone: ticket.buyer_phone,
  created_at: ticket.created_at,
  checked_in_at: ticket.checked_in_at,
});

const firstError = (errors) => Object.values(errors)[0];

function validateEventInput(input) {
  const errors = {};

  const text = (key, label, max, { required = true } = {}) => {
    const value = asString(input[key]);
    if (!value) {
      if (required) errors[key] = `${label} is required`;
      return null;
    }
    if (value.length > max) {
      errors[key] = `${label} must be at most ${max} characters`;
      return null;
    }
    return value;
  };

  const optionalUrl = (key, label) => {
    const value = asString(input[key]);
    if (!value) return null;
    if (value.length > 2000 || !isHttpUrl(value)) {
      errors[key] = `${label} must be a valid http(s) link`;
      return null;
    }
    return value;
  };

  const isSet = (value) => value !== undefined && value !== null && value !== '';

  const data = {
    title: text('title', 'Title', 200),
    description: text('description', 'Description', 5000),
    location_name: text('location_name', 'Location', 200),
    organizer_name: text('organizer_name', 'Organizer name', 120),
    organizer_email: text('organizer_email', 'Organizer email', 254),
    image_url: optionalUrl('image_url', 'Image URL'),
    ticket_url: optionalUrl('ticket_url', 'Ticket URL'),
    category: asString(input.category),
    city: asString(input.city),
  };

  if (!CATEGORIES.includes(data.category)) errors.category = 'Choose a valid category';
  if (!CITIES.includes(data.city)) errors.city = 'Choose a valid city';
  if (data.organizer_email && !EMAIL_RE.test(data.organizer_email)) {
    errors.organizer_email = 'Enter a valid organizer email';
  }

  data.start_date = parseEventDate(input.start_date);
  if (!data.start_date) errors.start_date = 'A valid start date is required';

  if (isSet(input.end_date)) {
    data.end_date = parseEventDate(input.end_date);
    if (!data.end_date) errors.end_date = 'End date is invalid';
  } else {
    data.end_date = data.start_date;
  }
  if (data.start_date && data.end_date && data.end_date < data.start_date) {
    errors.end_date = 'End date must be after the start date';
  }

  data.is_free = input.is_free === undefined ? true : input.is_free === true || input.is_free === 'true';
  data.ticket_price = null;
  data.ticket_capacity = null;

  if (!data.is_free) {
    if (isSet(input.ticket_price)) {
      const price = Number(input.ticket_price);
      if (!Number.isFinite(price) || price <= 0 || price > 1000000) {
        errors.ticket_price = 'Ticket price must be a positive amount';
      } else {
        data.ticket_price = Math.round(price * 100) / 100;
      }
    } else if (!data.ticket_url) {
      errors.ticket_price = 'Paid events need a ticket price or a ticket link';
    }

    if (isSet(input.ticket_capacity)) {
      const capacity = Number(input.ticket_capacity);
      if (!Number.isInteger(capacity) || capacity < 1 || capacity > 1000000) {
        errors.ticket_capacity = 'Capacity must be a whole number above 0';
      } else {
        data.ticket_capacity = capacity;
      }
    }
  }

  return { data, errors };
}

// Logs an error and, when Sentry is configured, reports it. Flushing before the response
// matters on serverless hosts, which may freeze the process once the response is sent.
async function reportError(label, err) {
  console.error(`${label}:`, err);
  if (!Sentry) return;
  try {
    Sentry.captureException(err instanceof Error ? err : new Error(String(err?.message || err)), { tags: { where: label } });
    await Sentry.flush(2000);
  } catch {
    // Error reporting must never break the request.
  }
}

// ── Auth ─────────────────────────────────────────────────────────────────────
const getBearerToken = (req) => {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  return scheme === 'Bearer' && token ? token : null;
};

// A login token is only honored while its admin account still exists and its password is
// unchanged, so deleting an admin or changing a password logs that admin out everywhere at once.
const passwordFingerprint = (hash) => crypto.createHash('sha256').update(hash).digest('base64url').slice(0, 16);

const signAdminToken = (admin) =>
  jwt.sign({ id: admin.id, email: admin.email, pwv: passwordFingerprint(admin.password) }, JWT_SECRET, { expiresIn: '7d' });

const findTokenAdmin = async (token) => {
  let payload;
  try {
    payload = jwt.verify(token, JWT_SECRET);
  } catch {
    return { error: 'Invalid or expired token' };
  }
  const id = Number(payload?.id);
  if (!Number.isInteger(id)) return { error: 'Invalid or expired token' };
  const admin = await prisma.admin.findUnique({ where: { id }, select: { id: true, email: true, password: true } });
  if (!admin) return { error: 'This admin account no longer exists' };
  if (typeof payload.pwv !== 'string' || !safeEqual(payload.pwv, passwordFingerprint(admin.password))) {
    return { error: 'Please log in again' };
  }
  return { admin: { id: admin.id, email: admin.email } };
};

// Password reset links are signed with a key that includes the current password hash, so a
// link stops working as soon as it has been used (or the password changes another way).
const resetSecret = (admin) => `${JWT_SECRET}:password-reset:${admin.password}`;

const signResetToken = (admin) =>
  jwt.sign({ id: admin.id, purpose: 'password-reset' }, resetSecret(admin), { expiresIn: '30m' });

const findResetAdmin = async (token) => {
  const decoded = jwt.decode(token);
  const id = Number(decoded?.id);
  if (!Number.isInteger(id) || decoded?.purpose !== 'password-reset') return null;
  const admin = await prisma.admin.findUnique({ where: { id } });
  if (!admin) return null;
  try {
    return jwt.verify(token, resetSecret(admin)).purpose === 'password-reset' ? admin : null;
  } catch {
    return null;
  }
};

// Optional admin check for public routes: the admin, or null.
const getAdminFromRequest = async (req) => {
  const token = getBearerToken(req);
  if (!token) return null;
  const { admin } = await findTokenAdmin(token);
  return admin || null;
};

const authenticateToken = async (req, res, next) => {
  const token = getBearerToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication token missing' });
  }
  try {
    const { admin, error } = await findTokenAdmin(token);
    if (!admin) {
      return res.status(403).json({ error });
    }
    req.user = admin;
    next();
  } catch (err) {
    next(err);
  }
};

// ── Email ────────────────────────────────────────────────────────────────────
const SUPPORT_EMAIL = process.env.SUPPORT_EMAIL || process.env.EMAIL_USER || 'support@habeshaevents.com';
const frontendUrl = () => process.env.FRONTEND_URL || 'https://habeshaevents.com';

let mailTransporter = null;
const getMailTransporter = () => {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) return null;
  if (!mailTransporter) {
    mailTransporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
      // Fail fast instead of holding a request open if Gmail is unreachable.
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });
  }
  return mailTransporter;
};

const emailLayout = (body) => `
  <div style="font-family: sans-serif; padding: 20px; border: 1px solid #eee; border-radius: 10px; max-width: 560px;">
    <h2 style="color: #004D2C;">Habesha Events</h2>
    ${body}
    <p style="color: #64748b; font-size: 12px; margin-top: 24px;">Questions? Email <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>.</p>
  </div>
`;

// Sends one email. Never throws: email problems must not break the request that triggered them.
async function sendEmail({ to, subject, html, label }) {
  const transporter = getMailTransporter();
  if (!transporter) {
    console.warn(`EMAIL_USER/EMAIL_PASS not set; skipped email: ${label}`);
    return false;
  }
  try {
    await transporter.sendMail({ from: `"Habesha Events" <${process.env.EMAIL_USER}>`, to, subject, html });
    console.log(`Email sent: ${label}`);
    return true;
  } catch (err) {
    await reportError(`Email error (${label})`, err);
    return false;
  }
}

function sendTicketEmail(ticket) {
  const { event } = ticket;
  return sendEmail({
    to: ticket.buyer_email,
    subject: `Ticket Confirmed: ${event.title}`,
    label: `ticket ${ticket.ticket_code}`,
    html: emailLayout(`
      <p>Hello <strong>${escapeHtml(ticket.buyer_name)}</strong>,</p>
      <p>Your payment was successful! Your ticket for <strong>${escapeHtml(event.title)}</strong> is confirmed.</p>
      <div style="background: #f8fafc; padding: 15px; border-radius: 8px; margin: 20px 0;">
        <p><strong>Ticket Code:</strong> <span style="font-family: monospace; font-size: 1.2rem;">${escapeHtml(ticket.ticket_code)}</span></p>
        <p><strong>Quantity:</strong> ${ticket.quantity}</p>
        <p><strong>Date:</strong> ${escapeHtml(formatEAT(event.start_date))} (Addis Ababa time)</p>
        <p><strong>Location:</strong> ${escapeHtml(event.location_name)}, ${escapeHtml(event.city)}</p>
      </div>
      <p>Please present this code at the entrance.</p>
      <p>Enjoy the event!</p>
    `),
  });
}

// Keeps organizers informed: on submission, and when an admin approves or rejects their event.
const ORGANIZER_EMAILS = {
  received: (event) => ({
    subject: `We received your event: ${event.title}`,
    body: `
      <p>Hello <strong>${escapeHtml(event.organizer_name)}</strong>,</p>
      <p>Thanks for submitting <strong>${escapeHtml(event.title)}</strong>. Our team reviews every event before it is published.</p>
      <p>We'll email you as soon as it has been reviewed.</p>
    `,
  }),
  approved: (event) => {
    const url = `${frontendUrl()}/events/${event.id}`;
    return {
      subject: `Your event is live: ${event.title}`,
      body: `
        <p>Hello <strong>${escapeHtml(event.organizer_name)}</strong>,</p>
        <p>Good news: <strong>${escapeHtml(event.title)}</strong> has been approved and is now listed on Habesha Events.</p>
        <p><a href="${escapeHtml(url)}" style="color: #004D2C; font-weight: bold;">View your event</a> and share the link with your guests.</p>
      `,
    };
  },
  rejected: (event) => ({
    subject: `Update on your event: ${event.title}`,
    body: `
      <p>Hello <strong>${escapeHtml(event.organizer_name)}</strong>,</p>
      <p>Thanks for submitting <strong>${escapeHtml(event.title)}</strong>. Unfortunately we weren't able to publish it.</p>
      <p>If you'd like to know why, or you have updated details, contact us at <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>.</p>
    `,
  }),
};

function sendOrganizerEmail(event, kind) {
  if (!event.organizer_email) return Promise.resolve(false);
  const { subject, body } = ORGANIZER_EMAILS[kind](event);
  return sendEmail({ to: event.organizer_email, subject, html: emailLayout(body), label: `organizer ${kind} for event ${event.id}` });
}

// Newsletter unsubscribe links are signed so nobody can unsubscribe someone else's address.
const emailToken = (purpose, email) =>
  crypto.createHmac('sha256', process.env.JWT_SECRET).update(`${purpose}:${email}`).digest('base64url');
const unsubscribeToken = (email) => emailToken('newsletter-unsubscribe', email);
const confirmToken = (email) => emailToken('newsletter-confirm', email);

const confirmUrl = (email) =>
  `${frontendUrl()}/newsletter/confirm?email=${encodeURIComponent(email)}&token=${confirmToken(email)}`;

const unsubscribeUrl = (email) =>
  `${frontendUrl()}/unsubscribe?email=${encodeURIComponent(email)}&token=${unsubscribeToken(email)}`;

// ── Payments ─────────────────────────────────────────────────────────────────

// Asks Chapa whether the ticket's transaction was paid and, if it was, marks the
// ticket paid exactly once. Safe to call repeatedly and concurrently (from the
// Chapa callback, the success page and the admin lookup).
async function confirmTicketPayment(ticketCode) {
  const ticket = await prisma.ticket.findUnique({
    where: { ticket_code: ticketCode },
    include: { event: true },
  });
  if (!ticket || ticket.status === 'paid' || ticket.status === 'failed') return ticket;

  let verification;
  try {
    verification = await chapa.verify({ tx_ref: ticketCode });
  } catch (err) {
    // Chapa answers unpaid or unknown transactions with an error status.
    console.log(`Payment not confirmed for ${ticketCode}: ${err.message}`);
    return ticket;
  }

  // verification.status only says the API call worked; data.status is the payment.
  const payment = verification?.data;
  const isPaid =
    verification?.status === 'success' &&
    payment?.status === 'success' &&
    payment?.currency === 'ETB' &&
    Number(payment?.amount) + 0.005 >= ticket.total_price;

  if (!isPaid) {
    if (payment?.status === 'success') {
      console.error(`Payment for ${ticketCode} does not match the order`, {
        amount: payment.amount,
        currency: payment.currency,
        expected: ticket.total_price,
      });
    }
    return ticket;
  }

  const newlyPaid = await prisma.$transaction(async (tx) => {
    const { count } = await tx.ticket.updateMany({
      where: { id: ticket.id, status: { not: 'paid' } },
      data: { status: 'paid' },
    });
    if (count === 0) return false;
    await tx.event.update({
      where: { id: ticket.event_id },
      data: { tickets_sold: { increment: ticket.quantity } },
    });
    return true;
  });

  if (newlyPaid) await sendTicketEmail(ticket);
  return { ...ticket, status: 'paid' };
}

// ── Root ─────────────────────────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.send('Habesha Events API is running! 🚀');
});

// ── Tickets ──────────────────────────────────────────────────────────────────

// POST /api/tickets/purchase - Reserve seats and start a Chapa checkout
app.post('/api/tickets/purchase', async (req, res) => {
  const body = req.body || {};
  const buyerName = asString(body.buyer_name);
  const buyerEmail = asString(body.buyer_email);
  const buyerPhone = asString(body.buyer_phone);
  const eventId = parseId(body.event_id);
  const qty = Number(body.quantity);

  if (!buyerName || !buyerEmail || !buyerPhone) {
    return res.status(400).json({ error: 'Missing required buyer information' });
  }
  if (buyerName.length > 100 || buyerPhone.length > 30) {
    return res.status(400).json({ error: 'Buyer details are too long' });
  }
  if (buyerEmail.length > 254 || !EMAIL_RE.test(buyerEmail)) {
    return res.status(400).json({ error: 'Enter a valid email address' });
  }
  if (!eventId || !Number.isInteger(qty) || qty < 1 || qty > 10) {
    return res.status(400).json({ error: 'Invalid event or quantity' });
  }

  try {
    const ticket = await prisma.$transaction(async (tx) => {
      // Lock the event row so concurrent purchases are checked one at a time
      await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${eventId} FOR UPDATE`;

      const event = await tx.event.findUnique({ where: { id: eventId } });

      if (!event || event.status !== 'approved') {
        throw new HttpError('Event not found', 404);
      }
      if (event.is_free || !event.ticket_price || event.ticket_price <= 0) {
        throw new HttpError('This event does not accept online payments', 400);
      }
      if (event.end_date < new Date()) {
        throw new HttpError('This event has already ended', 400);
      }

      if (event.ticket_capacity) {
        // Seats in recent unpaid checkouts are held so they can't be sold twice.
        const held = await tx.ticket.aggregate({
          _sum: { quantity: true },
          where: {
            event_id: event.id,
            status: 'pending',
            created_at: { gt: new Date(Date.now() - TICKET_HOLD_MS) },
          },
        });
        const available = event.ticket_capacity - event.tickets_sold - (held._sum.quantity || 0);
        if (available < qty) {
          if (event.tickets_sold >= event.ticket_capacity) {
            throw new HttpError('Tickets are sold out', 409);
          }
          throw new HttpError(
            available > 0
              ? `Only ${available} ticket(s) are available right now`
              : 'The remaining tickets are held by other checkouts. Please try again in a few minutes.',
            409
          );
        }
      }

      const ticketCode = `HE-${nanoid(10).toUpperCase()}`;

      return tx.ticket.create({
        data: {
          event_id: event.id,
          buyer_name: buyerName,
          buyer_email: buyerEmail,
          buyer_phone: buyerPhone,
          quantity: qty,
          total_price: Math.round(event.ticket_price * qty * 100) / 100,
          ticket_code: ticketCode,
          status: 'pending',
          tx_ref: ticketCode,
        },
        include: { event: { select: { title: true } } },
      });
    });

    const phone = normalizeEthiopianPhone(buyerPhone);
    const paymentData = {
      amount: String(ticket.total_price),
      currency: 'ETB',
      email: buyerEmail,
      first_name: buyerName,
      ...(phone ? { phone_number: phone } : {}),
      tx_ref: ticket.ticket_code,
      callback_url: `${process.env.SERVER_URL}/api/tickets/verify`,
      return_url: `${process.env.FRONTEND_URL}/ticket-success?code=${ticket.ticket_code}`,
      customization: {
        title: 'Habesha Events Ticket',
        description: `Ticket for ${ticket.event.title}`.slice(0, 50),
      },
    };

    let response = null;
    try {
      response = await chapa.initialize(paymentData);
    } catch (err) {
      // Only the message: the error object holds the request config, including the Chapa secret key.
      await reportError('Chapa initialize error', new Error(err?.message || 'Chapa initialize failed'));
    }

    if (response?.status === 'success' && response.data?.checkout_url) {
      return res.json({ checkout_url: response.data.checkout_url });
    }

    // Release the held seats straight away
    await prisma.ticket.update({ where: { id: ticket.id }, data: { status: 'failed' } });
    return res.status(502).json({ error: 'Could not start the payment. Please try again.' });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.status).json({ error: error.message });
    }
    await reportError('Purchase error', error);
    res.status(500).json({ error: 'Internal server error during purchase' });
  }
});

// Chapa calls callback_url with GET ?trx_ref=...; webhooks POST a JSON body with tx_ref.
const handleChapaCallback = async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const txRef = normalizeTicketCode(req.query.trx_ref || req.query.tx_ref || body.tx_ref || body.trx_ref);

  if (!txRef) {
    return res.status(400).json({ error: 'Transaction reference missing or invalid' });
  }

  try {
    const ticket = await confirmTicketPayment(txRef);
    if (!ticket) {
      return res.status(404).send('Unknown transaction');
    }
    return res.status(200).send(ticket.status === 'paid' ? 'Verified' : 'Not paid');
  } catch (error) {
    await reportError('Verification error', error);
    res.status(500).send('Internal server error');
  }
};

app.get('/api/tickets/verify', handleChapaCallback);
app.post('/api/tickets/verify', handleChapaCallback);

// GET /api/tickets/:code - Ticket status for the buyer's success page
app.get('/api/tickets/:code', async (req, res) => {
  const code = normalizeTicketCode(req.params.code);
  if (!code) {
    return res.status(404).json({ error: 'Ticket not found' });
  }
  try {
    const ticket = await confirmTicketPayment(code);
    if (!ticket) {
      return res.status(404).json({ error: 'Ticket not found' });
    }
    res.json(toPublicTicket(ticket));
  } catch (error) {
    await reportError('Ticket lookup error', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ── Events (public) ──────────────────────────────────────────────────────────

// POST /api/events/submit - Submit a new event for review
app.post('/api/events/submit', async (req, res) => {
  const { data, errors } = validateEventInput(req.body || {});

  if (!errors.end_date && data.end_date && data.end_date < new Date()) {
    errors.end_date = 'This event has already ended';
  }
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ error: firstError(errors), fields: errors });
  }

  try {
    const event = await prisma.event.create({
      data: { ...data, status: 'pending' },
    });
    await sendOrganizerEmail(event, 'received');
    res.status(201).json(event);
  } catch (error) {
    await reportError('Error submitting event', error);
    res.status(500).json({ error: 'Failed to submit event' });
  }
});

// GET /api/events/filter - Upcoming approved events with filters and pagination
app.get('/api/events/filter', async (req, res) => {
  const search = asString(req.query.search).slice(0, 100);
  const city = asString(req.query.city);
  const category = asString(req.query.category);
  const isFree = asString(req.query.is_free);
  const dateRange = asString(req.query.date_range);
  const sort = asString(req.query.sort);
  const includePast = asString(req.query.include_past) === 'true';
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const take = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 12));
  const skip = (page - 1) * take;

  try {
    const where = { status: 'approved' };

    if (!includePast) {
      where.end_date = { gte: new Date() };
    }

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (city && city !== 'All Cities') {
      where.city = city;
    }

    if (category && category !== 'All Categories') {
      where.category = category;
    }

    if (isFree === 'true' || isFree === 'false') {
      where.is_free = isFree === 'true';
    }

    // Day boundaries are Addis Ababa days, not the server's.
    const todayStart = startOfTodayEAT();
    let rangeEnd = null;
    if (dateRange === 'today') {
      rangeEnd = new Date(todayStart.getTime() + DAY_MS);
    } else if (dateRange === 'this_week') {
      rangeEnd = new Date(todayStart.getTime() + 7 * DAY_MS);
    } else if (dateRange === 'this_month') {
      rangeEnd = new Date(todayStart);
      rangeEnd.setUTCMonth(rangeEnd.getUTCMonth() + 1);
    }
    if (rangeEnd) {
      where.start_date = { gte: todayStart, lt: rangeEnd };
    }

    const orderBy = sort === 'newest' ? { created_at: 'desc' } : { start_date: 'asc' };

    const [events, total] = await Promise.all([
      prisma.event.findMany({ where, orderBy, skip, take }),
      prisma.event.count({ where }),
    ]);

    res.json({
      events: events.map(toPublicEvent),
      total,
      page,
      totalPages: Math.ceil(total / take),
    });
  } catch (error) {
    await reportError('Error filtering events', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/events - All approved events (past and upcoming), ordered by start date
app.get('/api/events', async (req, res) => {
  try {
    const events = await prisma.event.findMany({
      where: { status: 'approved' },
      orderBy: { start_date: 'asc' },
    });
    res.json(events.map(toPublicEvent));
  } catch (error) {
    await reportError('Error fetching events', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/events/:id - A single approved event (admins can also preview unapproved ones)
app.get('/api/events/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(404).json({ error: 'Event not found' });
  }
  try {
    const event = await prisma.event.findUnique({ where: { id } });
    const isAdmin = Boolean(await getAdminFromRequest(req));

    if (!event || (event.status !== 'approved' && !isAdmin)) {
      return res.status(404).json({ error: 'Event not found' });
    }

    res.json(isAdmin ? event : toPublicEvent(event));
  } catch (error) {
    await reportError('Error fetching event', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/newsletter - Newsletter signup. When email is set up, people must confirm from a
// link in their inbox, so nobody can sign up someone else's address.
app.post('/api/newsletter', async (req, res) => {
  const email = asString(req.body?.email).toLowerCase();
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    return res.status(400).json({ error: 'Enter a valid email address' });
  }
  try {
    if (!getMailTransporter()) {
      await prisma.subscriber.upsert({ where: { email }, update: {}, create: { email } });
      return res.status(201).json({ status: 'subscribed', message: 'Subscribed' });
    }
    const existing = await prisma.subscriber.findUnique({ where: { email } });
    if (!existing) {
      await sendEmail({
        to: email,
        subject: 'Confirm your Habesha Events newsletter subscription',
        label: 'newsletter confirmation',
        html: emailLayout(`
          <p>Please confirm that you'd like to receive the Habesha Events newsletter.</p>
          <p><a href="${escapeHtml(confirmUrl(email))}" style="color: #004D2C; font-weight: bold;">Confirm my subscription</a></p>
          <p>If you didn't sign up, ignore this email and you won't hear from us.</p>
        `),
      });
    }
    // Same reply whether or not the address was already subscribed.
    res.status(202).json({ status: 'confirm_sent', message: 'Check your email to confirm your subscription.' });
  } catch (error) {
    await reportError('Newsletter signup error', error);
    res.status(500).json({ error: 'Failed to subscribe' });
  }
});

// POST /api/newsletter/confirm - { email, token } from the confirmation email
app.post('/api/newsletter/confirm', async (req, res) => {
  const email = asString(req.body?.email).toLowerCase();
  const token = asString(req.body?.token);
  if (!email || email.length > 254 || !EMAIL_RE.test(email) || !token || !safeEqual(token, confirmToken(email))) {
    return res.status(400).json({ error: 'This confirmation link is invalid.' });
  }
  try {
    await prisma.subscriber.upsert({ where: { email }, update: {}, create: { email } });
    res.json({ status: 'subscribed', message: 'Subscribed' });
  } catch (error) {
    await reportError('Newsletter confirm error', error);
    res.status(500).json({ error: 'Failed to confirm subscription' });
  }
});

// POST /api/newsletter/unsubscribe
//   { email, token } - one-click unsubscribe from a signed link
//   { email }        - emails that address a signed link (same reply whether or not it is subscribed)
app.post('/api/newsletter/unsubscribe', async (req, res) => {
  const email = asString(req.body?.email).toLowerCase();
  const token = asString(req.body?.token);
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    return res.status(400).json({ error: 'Enter a valid email address' });
  }

  try {
    if (token) {
      if (!safeEqual(token, unsubscribeToken(email))) {
        return res.status(400).json({ error: 'This unsubscribe link is invalid.' });
      }
      await prisma.subscriber.deleteMany({ where: { email } });
      return res.json({ message: 'Unsubscribed' });
    }

    if (!getMailTransporter()) {
      return res.status(503).json({ error: `We can't send email right now. Contact ${SUPPORT_EMAIL} to unsubscribe.` });
    }
    const subscriber = await prisma.subscriber.findUnique({ where: { email } });
    if (subscriber) {
      await sendEmail({
        to: email,
        subject: 'Unsubscribe from Habesha Events',
        label: `unsubscribe link for subscriber ${subscriber.id}`,
        html: emailLayout(`
          <p>Someone (hopefully you) asked to unsubscribe this address from the Habesha Events newsletter.</p>
          <p><a href="${escapeHtml(unsubscribeUrl(email))}" style="color: #004D2C; font-weight: bold;">Unsubscribe now</a></p>
          <p>If you didn't ask for this, you can ignore this email.</p>
        `),
      });
    }
    res.json({ message: 'If that address is subscribed, we have emailed it an unsubscribe link.' });
  } catch (error) {
    await reportError('Newsletter unsubscribe error', error);
    res.status(500).json({ error: 'Failed to unsubscribe' });
  }
});

// ── Admin auth ───────────────────────────────────────────────────────────────
app.post('/api/admin/login', async (req, res) => {
  const email = asString(req.body?.email);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  try {
    const admin = await prisma.admin.findUnique({ where: { email } });
    if (!admin || !(await bcrypt.compare(password, admin.password))) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = signAdminToken(admin);
    res.json({ token });
  } catch (error) {
    await reportError('Login error', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/admin/signup', async (req, res) => {
  const email = asString(req.body?.email);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const inviteCode = asString(req.body?.invite_code);

  if (!process.env.ADMIN_INVITE_CODE) {
    return res.status(503).json({ error: 'Admin signup is disabled. Set ADMIN_INVITE_CODE to enable it.' });
  }

  if (!inviteCode || !safeEqual(inviteCode, process.env.ADMIN_INVITE_CODE)) {
    return res.status(403).json({ error: 'Invalid admin invite code' });
  }

  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    return res.status(400).json({ error: 'Enter a valid email address' });
  }
  if (password.length < 8 || password.length > 200) {
    return res.status(400).json({ error: 'Password must be at least 8 characters' });
  }

  try {
    const existingAdmin = await prisma.admin.findUnique({ where: { email } });
    if (existingAdmin) {
      return res.status(400).json({ error: 'Admin with this email already exists' });
    }

    const admin = await prisma.admin.create({
      data: { email, password: await bcrypt.hash(password, 10) },
    });

    const token = signAdminToken(admin);
    res.status(201).json({ token });
  } catch (error) {
    await reportError('Signup error', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/admin/forgot-password - { email }: emails a reset link (same reply for unknown emails)
app.post('/api/admin/forgot-password', async (req, res) => {
  const email = asString(req.body?.email);
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    return res.status(400).json({ error: 'Enter a valid email address' });
  }
  if (!getMailTransporter()) {
    return res.status(503).json({ error: `Password reset by email isn't set up yet. Contact ${SUPPORT_EMAIL}.` });
  }
  try {
    const admin = await prisma.admin.findFirst({ where: { email: { equals: email, mode: 'insensitive' } } });
    if (admin) {
      const link = `${frontendUrl()}/admin/reset-password?token=${encodeURIComponent(signResetToken(admin))}`;
      await sendEmail({
        to: admin.email,
        subject: 'Reset your Habesha Events admin password',
        label: `password reset for admin ${admin.id}`,
        html: emailLayout(`
          <p>Someone asked to reset the password for this admin account.</p>
          <p><a href="${escapeHtml(link)}" style="color: #004D2C; font-weight: bold;">Choose a new password</a></p>
          <p>This link works once and expires in 30 minutes. If you didn't ask for it, ignore this email: your password won't change.</p>
        `),
      });
    }
    res.json({ message: "If that email belongs to an admin, we've sent it a reset link. It expires in 30 minutes." });
  } catch (error) {
    await reportError('Forgot password error', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/admin/reset-password - { token, password }
app.post('/api/admin/reset-password', async (req, res) => {
  const token = asString(req.body?.token);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (password.length < 8 || password.length > 200) {
    return res.status(400).json({ error: 'Password must be at least 8 characters' });
  }
  try {
    const admin = token ? await findResetAdmin(token) : null;
    if (!admin) {
      return res.status(400).json({ error: 'This reset link is invalid or has expired. Request a new one.' });
    }
    await prisma.admin.update({ where: { id: admin.id }, data: { password: await bcrypt.hash(password, 10) } });
    await sendEmail({
      to: admin.email,
      subject: 'Your Habesha Events admin password was changed',
      label: `password changed for admin ${admin.id}`,
      html: emailLayout(`
        <p>The password for this admin account was just changed, and every device that was logged in has been logged out.</p>
        <p>If this wasn't you, contact <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a> right away.</p>
      `),
    });
    res.json({ message: 'Password updated. You can now log in.' });
  } catch (error) {
    await reportError('Reset password error', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ── Admin: events ────────────────────────────────────────────────────────────
app.get('/api/admin/events/pending', authenticateToken, async (req, res) => {
  try {
    const events = await prisma.event.findMany({
      where: { status: 'pending' },
      orderBy: { created_at: 'asc' },
    });
    res.json(events);
  } catch (error) {
    await reportError('Pending events error', error);
    res.status(500).json({ error: 'Failed to fetch pending events' });
  }
});

app.get('/api/admin/events/all', authenticateToken, async (req, res) => {
  try {
    const events = await prisma.event.findMany({
      orderBy: { created_at: 'desc' },
    });
    res.json(events);
  } catch (error) {
    await reportError('All events error', error);
    res.status(500).json({ error: 'Failed to fetch all events' });
  }
});

const setEventStatus = (status) => async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: 'Invalid event id' });
  }
  try {
    const existing = await prisma.event.findUnique({ where: { id }, select: { status: true } });
    if (!existing) {
      return res.status(404).json({ error: 'Event not found' });
    }
    const event = await prisma.event.update({ where: { id }, data: { status } });
    if (existing.status !== status) {
      await sendOrganizerEmail(event, status);
    }
    res.json(event);
  } catch (error) {
    if (isNotFound(error)) {
      return res.status(404).json({ error: 'Event not found' });
    }
    await reportError(`Set status ${status} error`, error);
    res.status(500).json({ error: 'Failed to update event status' });
  }
};

app.put('/api/admin/events/:id/approve', authenticateToken, setEventStatus('approved'));
app.put('/api/admin/events/:id/reject', authenticateToken, setEventStatus('rejected'));

// Admin: Update event details (any subset of the event fields)
app.put('/api/admin/events/:id', authenticateToken, async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: 'Invalid event id' });
  }
  const body = req.body || {};
  const provided = EVENT_FIELDS.filter((key) => body[key] !== undefined);
  if (provided.length === 0) {
    return res.status(400).json({ error: 'No valid fields to update' });
  }

  try {
    const existing = await prisma.event.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: 'Event not found' });
    }

    const merged = { ...existing };
    for (const key of provided) merged[key] = body[key];

    const { data, errors } = validateEventInput(merged);
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ error: firstError(errors), fields: errors });
    }

    const event = await prisma.event.update({ where: { id }, data });
    res.json(event);
  } catch (error) {
    await reportError('Update event error', error);
    res.status(500).json({ error: 'Failed to update event' });
  }
});

// Admin: Delete event (refused once tickets have been paid for, to keep sales records)
app.delete('/api/admin/events/:id', authenticateToken, async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: 'Invalid event id' });
  }
  try {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${id} FOR UPDATE`;
      const paidOrders = await tx.ticket.count({ where: { event_id: id, status: 'paid' } });
      if (paidOrders > 0) {
        throw new HttpError(
          `This event has ${paidOrders} paid ticket order(s), so it can't be deleted. Reject it instead to hide it from the site.`,
          409
        );
      }
      await tx.ticket.deleteMany({ where: { event_id: id } });
      await tx.event.delete({ where: { id } });
    });
    res.json({ message: 'Event deleted successfully' });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.status).json({ error: error.message });
    }
    if (isNotFound(error)) {
      return res.status(404).json({ error: 'Event not found' });
    }
    await reportError('Delete event error', error);
    res.status(500).json({ error: 'Failed to delete event' });
  }
});

// ── Admin: tickets (door check) ──────────────────────────────────────────────
app.get('/api/admin/tickets/:code', authenticateToken, async (req, res) => {
  const code = normalizeTicketCode(req.params.code);
  if (!code) {
    return res.status(404).json({ error: 'Ticket not found' });
  }
  try {
    const ticket = await confirmTicketPayment(code);
    if (!ticket) {
      return res.status(404).json({ error: 'Ticket not found' });
    }
    res.json(toAdminTicket(ticket));
  } catch (error) {
    await reportError('Admin ticket lookup error', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/admin/tickets/:code/check-in', authenticateToken, async (req, res) => {
  const code = normalizeTicketCode(req.params.code);
  if (!code) {
    return res.status(404).json({ error: 'Ticket not found' });
  }
  try {
    const ticket = await prisma.ticket.findUnique({ where: { ticket_code: code } });
    if (!ticket) {
      return res.status(404).json({ error: 'Ticket not found' });
    }
    if (ticket.status !== 'paid') {
      return res.status(409).json({ error: 'This ticket has not been paid for' });
    }

    const { count } = await prisma.ticket.updateMany({
      where: { id: ticket.id, checked_in_at: null },
      data: { checked_in_at: new Date() },
    });

    const updated = await prisma.ticket.findUnique({
      where: { id: ticket.id },
      include: { event: true },
    });

    if (count === 0) {
      return res.status(409).json({
        error: `Already checked in at ${formatEAT(updated.checked_in_at)}`,
        ticket: toAdminTicket(updated),
      });
    }
    res.json(toAdminTicket(updated));
  } catch (error) {
    await reportError('Check-in error', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ── Admin: newsletter subscribers ────────────────────────────────────────────
app.get('/api/admin/subscribers', authenticateToken, async (req, res) => {
  try {
    const subscribers = await prisma.subscriber.findMany({ orderBy: { created_at: 'desc' } });
    res.json(subscribers.map((sub) => ({ ...sub, unsubscribe_url: unsubscribeUrl(sub.email) })));
  } catch (error) {
    await reportError('Subscribers error', error);
    res.status(500).json({ error: 'Failed to fetch subscribers' });
  }
});

app.delete('/api/admin/subscribers/:id', authenticateToken, async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: 'Invalid subscriber id' });
  }
  try {
    await prisma.subscriber.delete({ where: { id } });
    res.json({ message: 'Subscriber removed' });
  } catch (error) {
    if (isNotFound(error)) {
      return res.status(404).json({ error: 'Subscriber not found' });
    }
    await reportError('Remove subscriber error', error);
    res.status(500).json({ error: 'Failed to remove subscriber' });
  }
});

// ── Sitemap ──────────────────────────────────────────────────────────────────
app.get('/sitemap.xml', async (req, res) => {
  try {
    const events = await prisma.event.findMany({
      where: { status: 'approved' },
      select: { id: true, created_at: true },
    });

    const baseUrl = escapeHtml(frontendUrl());

    let xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${baseUrl}/</loc>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${baseUrl}/browse</loc>
    <changefreq>daily</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>${baseUrl}/submit</loc>
    <changefreq>monthly</changefreq>
    <priority>0.5</priority>
  </url>`;

    events.forEach((event) => {
      xml += `
  <url>
    <loc>${baseUrl}/events/${event.id}</loc>
    <lastmod>${event.created_at.toISOString().split('T')[0]}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.7</priority>
  </url>`;
    });

    xml += `
</urlset>`;

    res.header('Content-Type', 'application/xml');
    res.send(xml);
  } catch (error) {
    await reportError('Sitemap error', error);
    res.status(500).send('Error generating sitemap');
  }
});

// ── Errors ───────────────────────────────────────────────────────────────────
// eslint-disable-next-line no-unused-vars
app.use(async (err, req, res, next) => {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON body' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body is too large' });
  }
  await reportError('Unhandled error', err);
  res.status(500).json({ error: 'Internal server error' });
});

// Listen when run directly (node index.js, nodemon, Procfile). On Vercel the
// module is imported instead and the platform handles requests.
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
}

module.exports = app;
