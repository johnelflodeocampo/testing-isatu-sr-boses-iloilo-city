# ISAT U BOSES

ISAT U BOSES is the Iloilo Science and Technology University Student Republic's
concern and feedback portal for the Iloilo City Campus. It gives students a
private way to share concerns, follow report progress, and communicate with
authorized officers.

## Features

### Public

- View the portal introduction and student support information.
- Browse searchable FAQs and resources.
- Read the privacy and confidentiality notice.
- Track a submitted report with its BOSES tracking ID.
- Sign in through Google using an eligible ISAT U account.

### Students

- Submit concerns or feedback, choosing whether to identify themselves.
- Save drafts and edit reports while they are still pending.
- Follow report status and officer updates from the dashboard.
- Use Portal Insights for the separate insights workflow.
- Continue eligible report conversations through the shared inbox.
- Receive notifications and mark individual notifications as read.
- Access FAQs, privacy information, and report history from the dashboard.

### Officers

- Review and manage reports and Portal Insights.
- Update report status and communicate with students.
- View conversations, inbox messages, and notifications.
- Manage FAQs and other student resources.

### Superadmins

- Manage officer access and roles.
- Review sender and archive tools.
- Manage the published privacy notice.

## Technology

- Node.js 24 and Express 5
- HTML, CSS, and browser JavaScript
- PostgreSQL, hosted through Supabase
- Supabase Auth with Google OAuth and PKCE
- Vercel for deployment
- Google Apps Script for configured email delivery

## Local development

Prerequisites: Node.js 24, npm, and access to a configured PostgreSQL/Supabase
database and Supabase Auth project.

```powershell
npm ci
npm start
```

The local site is available at `http://localhost:3000`. Configure local
environment variables before starting the application; see the
[deployment guide](./DEPLOYMENT.md) for the required settings and OAuth setup.
Never commit `.env` or put server secrets in browser code.

Run the test suite with:

```powershell
npm test
```

## Database and deployment

For a **new** Supabase database, apply
[`db/supabase_deploy.sql`](./db/supabase_deploy.sql) as the database owner.
It creates the application schema and required indexes. Do not treat this
fresh-install script as an upgrade for an existing BOSES database; use the
upgrade steps in the [deployment guide](./DEPLOYMENT.md).

The application uses a least-privileged `boses_app` database role. Configure
Supabase Google sign-in in the Supabase and Google Cloud dashboards; OAuth
client secrets belong in Supabase Auth settings, not in this repository.

See [DEPLOYMENT.md](./DEPLOYMENT.md) for Vercel setup, database connection
pooling, environment variables, Google OAuth redirects, and post-deployment
checks.

## Privacy and security

- Student and officer access is role-protected; officer access is limited to
  accounts in the BOSES officer directory.
- Authentication uses Supabase Auth. The server verifies the identity and
  issues an HttpOnly session cookie; authentication tokens are not stored in
  browser JavaScript.
- Private pages and user-specific API responses are not browser-cached.
- API and sensitive operations are rate-limited to reduce abuse.
- Students can choose anonymous or identified submission and can review the
  portal's current privacy notice.

For deployment or security configuration questions, consult
[DEPLOYMENT.md](./DEPLOYMENT.md) and the privacy notice available in the portal.
