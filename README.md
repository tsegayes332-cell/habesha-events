# Habesha Events 🇪🇹

Discover and share the most exciting events across Ethiopia. From music festivals and tech workshops to cultural celebrations and sports events, Habesha Events is your go-to directory for what's happening in Addis Ababa and beyond.

## 🚀 Features

- **Event Discovery**: Browse, search, and filter events by city, category, date, and price.
- **Dynamic Filtering**: Real-time filtering with URL synchronization.
- **Event Submission**: Anyone can submit an event for review.
- **Social Sharing**: Share events on WhatsApp, Telegram, or copy links with one click.
- **Google Calendar Integration**: Add events to your calendar instantly.
- **Admin Panel**: Secure dashboard for admins to approve, reject, and manage events.
- **Responsive Design**: Fully optimized for mobile, tablet, and desktop.
- **SEO & Performance**: Dynamic meta tags, sitemaps, and optimized loading with skeletons and lazy loading.

## 🛠️ Tech Stack

- **Frontend**: React, Vite, Tailwind CSS, Lucide Icons, react-helmet-async.
- **Backend**: Node.js, Express, Prisma ORM.
- **Database**: PostgreSQL.
- **Media**: Cloudinary (Image uploads).
- **Authentication**: JWT & Bcrypt.

---

## 💻 Setup Instructions

### 1. Clone the repository
```bash
git clone <your-repo-url>
cd habesha-events
```

### 2. Backend Setup
```bash
cd server
npm install
```
- Create a `.env` file in the `server` folder (use `.env.example` as a guide).
- Set your `DATABASE_URL` (PostgreSQL).
- Set `JWT_SECRET` for authentication.
- Set `CHAPA_SECRET_KEY`, `SERVER_URL` and `FRONTEND_URL` for ticket payments, and `EMAIL_USER` / `EMAIL_PASS` (a Gmail app password) for email. Without them the site still works, but sends no email: no tickets to buyers, no updates to organizers, no password resets, and newsletter signups skip the confirmation email. `SUPPORT_EMAIL` (server) and `VITE_SUPPORT_EMAIL` (client) set the help address shown to customers; the server defaults to `EMAIL_USER`.
- Optional error tracking: create a free project at sentry.io and set its DSN as `SENTRY_DSN` (server) and `VITE_SENTRY_DSN` (client). Without them nothing is loaded or sent.
- To create the first admin account, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` before seeding. Without them no admin is created. Alternatively, sign up at `/admin/signup` with `ADMIN_INVITE_CODE`, which only works while there are no admins. Invite later admins from the dashboard's Team tab.
- Set `CLOUDINARY_CLOUD_NAME` so that only images from your own Cloudinary account are accepted.
- Set `CRON_SECRET` (a long random text) on Vercel. A daily job then rechecks unpaid orders with Chapa and retries failed ticket emails. Elsewhere the server does this itself every 10 minutes.

#### Database Migration & Seeding
```bash
npx prisma db push   # run again whenever prisma/schema.prisma changes
npm run seed         # optional sample events (safe to re-run)
```

#### Run Server
```bash
npm run dev
```

### 3. Frontend Setup
```bash
cd client
npm install
```
- Create a `.env` file in the `client` folder (use `.env.example` as a guide).
- Set `VITE_API_URL` (e.g., http://localhost:5000).
- Set Cloudinary `VITE_CLOUDINARY_CLOUD_NAME` and `VITE_CLOUDINARY_UPLOAD_PRESET`.

#### Run Client
```bash
npm run dev
```

---

## 📡 API Documentation

### Public Endpoints
- `GET /api/events`: All approved events.
- `GET /api/events/filter`: Upcoming approved events with search, city, category, is_free, date_range, sort and pagination (`include_past=true` to include ended events).
- `GET /api/events/:id`: Get a single approved event by ID.
- `POST /api/events/submit`: Submit a new event (sets status to pending).
- `POST /api/tickets/purchase`: Hold seats and start a Chapa checkout.
- `GET|POST /api/tickets/verify`: Chapa callback / webhook; confirms the payment with Chapa.
- `GET /api/tickets/:code`: Ticket status for the buyer's confirmation page.
- `POST /api/newsletter`: Newsletter signup. With email set up, it emails a confirmation link instead of subscribing at once.
- `POST /api/newsletter/confirm`: `{ email, token }` from the confirmation link.
- `POST /api/newsletter/unsubscribe`: With `{ email, token }` from a signed link, unsubscribes at once; with just `{ email }`, emails that address a signed link.
- `GET /sitemap.xml`: Dynamic sitemap for search engines.

### Admin Endpoints (Requires JWT)
- `POST /api/admin/login`: Authenticate admin and return JWT.
- `POST /api/admin/signup`: Create an admin (requires a one-time invite, or `ADMIN_INVITE_CODE` for the first admin).
- `GET /api/admin/team`, `DELETE /api/admin/team/:id`: List and remove admins.
- `POST /api/admin/team/invites`: Create a one-time signup link (valid 3 days).
- `POST /api/admin/forgot-password`: Email a password reset link (valid 30 minutes, works once).
- `POST /api/admin/reset-password`: `{ token, password }`; also logs the admin out on every device.
- `GET /api/admin/events/pending`: Fetch all events awaiting review.
- `GET /api/admin/events/all`: Fetch all events in the system.
- `PUT /api/admin/events/:id/approve`: Set event status to "approved" and email the organizer.
- `PUT /api/admin/events/:id/reject`: Set event status to "rejected" and email the organizer.
- `PUT /api/admin/events/:id`: Update event details.
- `DELETE /api/admin/events/:id`: Permanently delete an event (refused if it has paid tickets).
- `GET /api/admin/tickets`: List orders (search, status, event_id, page).
- `POST /api/admin/tickets/reconcile`: Recheck unpaid orders with Chapa and retry failed ticket emails.
- `POST /api/admin/tickets/:code/resend-email`: Email a ticket again, optionally to a corrected `{ email }`.
- `POST /api/admin/tickets/:code/refund`: Cancel a ticket after refunding it in the Chapa dashboard. Moves no money.
- `GET /api/admin/tickets/:code`: Look up a ticket at the door.
- `POST /api/admin/tickets/:code/check-in`: Check a paid ticket in (once).
- `GET /api/admin/subscribers`: List newsletter subscribers, each with a signed `unsubscribe_url` to include in newsletters.
- `DELETE /api/admin/subscribers/:id`: Remove a newsletter subscriber.

Event times are entered and displayed in Addis Ababa time (EAT, UTC+3).

Organizers are emailed when they submit an event and when it is approved or rejected.

---

## 🌍 Deployment

There are two ways to deploy. Pick one:

- **Everything on Vercel:** import the repository with the root directory left as the repo root. The root `vercel.json` builds the client and serves the API from `server/index.js`.
- **Split deployment:** the frontend on Vercel and the backend on Railway/Render, as below.

Whichever you choose, run `npx prisma db push` against the production database after any schema change.

Page-view statistics use Vercel Web Analytics (no cookies). Turn it on under the project's **Analytics** tab in Vercel; until then nothing is collected.

`client/src/pages/PrivacyPolicy.jsx` and `client/src/pages/Terms.jsx` describe what the code does today. Update them when a new service starts receiving visitors' data.

### Frontend (Vercel)
1. Push your code to GitHub.
2. Connect your repository to Vercel.
3. Set the Root Directory to `client`.
4. Add all `VITE_` environment variables in the Vercel dashboard.
5. Deploy.

### Backend (Railway / Render)
1. Push your code to GitHub.
2. Connect your repository to Railway/Render.
3. Set the Root Directory to `server`.
4. Add all environment variables (DATABASE_URL, JWT_SECRET, CHAPA_SECRET_KEY, SERVER_URL, FRONTEND_URL, CORS_ORIGINS, etc.).
5. The `Procfile` will handle the start command.
6. Deploy.

---

## 📸 Screenshots

*(Add your screenshots here)*

---

## 📄 License

MIT License - feel free to use this project for your own needs.
