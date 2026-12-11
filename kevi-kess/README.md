# Kevi Kess Resources

The project is split into a React frontend and an Express/MongoDB backend:

- `frontend/` contains the Vite/React application.
- `backend/` contains the Express server, MongoDB access, API routes, email delivery, and authentication middleware.

## Development

1. Install Node.js 18+ and MongoDB, or use a hosted MongoDB service.
2. Run `npm install`.
3. Copy `.env.example` to `.env` (or update your existing `.env`). Configure `MONGODB_URI` and `MONGODB_DB`. Set `ADMIN_USER` and a strong `ADMIN_PASSWORD`.
4. Configure `ORGANIZATION_EMAIL` and the SMTP settings so applicant registration requests and applicant credentials can be emailed.
5. To send temporary credentials by SMS, configure `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_FROM_NUMBER`.
6. In one terminal run `npm run dev:backend`.
7. In another terminal run `npm run dev:frontend`.
8. Open the Vite URL shown in the frontend terminal (normally http://localhost:5173).

Vite proxies `/api` requests to the Express server on port 3000. Alternatively, use `npm run build` and `npm start` to serve the built React app from Express at http://localhost:3000.
The backend creates the required MongoDB collections and indexes on startup. Existing MongoDB data is left untouched.

## Existing API

The backend API remains available under `/api`. The React portal uses the account, job, application, notification, enquiry, and admin endpoints. `GET /health` reports server and MongoDB status.

Public enquiry form endpoints are rate limited to 15 requests per 15 minutes per IP. Account and admin sign-in endpoints have separate limits. In production, use HTTPS; session cookies are marked `Secure` when `NODE_ENV=production`. Set `TRUST_PROXY=1` only when deployed behind a trusted reverse proxy.

## Main pages

- `/` – public website, applicant registration request, and employer enquiry forms
- `/portal` – job search, candidate accounts, and employer workspace
- `/admin/login` – admin sign in
- `/admin` – admin dashboard for applicant requests, full office applicant capture, and marketplace activity

## Applicant registration workflow

1. A jobseeker submits the public registration request with their name, phone, email, position, experience, and work arrangement.
2. The request is saved and emailed to `ORGANIZATION_EMAIL`.
3. The organization responds directly to the applicant and arranges an office visit.
4. An administrator opens the request in `/admin`, chooses **Capture applicant**, and completes the workbook-based applicant form.
5. The captured applicant record receives a generated `KK-0001` style form number and is stored in MongoDB.
6. The system creates a candidate account using the applicant email and sends the temporary credentials by email and SMS when those providers are configured.
7. The admin dashboard shows the email/SMS delivery result and retains a copy button as a fallback.
8. The applicant signs in and must choose a strong new password before accessing the account.

Candidate accounts cannot be created through the public account registration form; they must be created by the organization from the office applicant capture form.

## Vercel + MongoDB Atlas deployment

1. Create a MongoDB Atlas cluster and database user. Add `0.0.0.0/0` to the Atlas network access list for Vercel serverless access.
2. In Vercel, import this repository and keep the default build settings from `vercel.json`.
3. Add these environment variables in Vercel:
   - `MONGODB_URI` — the Atlas connection string
   - `MONGODB_DB` — the database name, for example `kevi_kess`
   - `ADMIN_USER` — a non-default administrator username
   - `ADMIN_PASSWORD` — a strong production password
   - `TRUST_PROXY` — `1` when Vercel proxy headers should be trusted
   - `ORGANIZATION_EMAIL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` — for email
   - `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` — for SMS
4. Deploy the project. Vercel serves `frontend/dist` and routes `/api/*` and `/health` to the Express serverless function.
5. Open the generated Vercel URL and verify `/health` returns `{ "ok": true, "db": true }`.

The frontend and API are deployed from the same Vercel project, so browser API requests use the same origin.
