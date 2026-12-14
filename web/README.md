# PrintStack.pk — website

Next.js (TypeScript) app with three portals: customers (`/`), vendors (`/vendor`) and admins (`/admin`).
This is **Module 1: accounts and login** from the SRS (v1.1).

## Run it on your computer

You need Node.js 22+. Open two terminals in this `web` folder.

```bash
npm install            # first time only

# Terminal 1: a local PostgreSQL database (real Postgres, no install needed)
npm run db:local

# Terminal 2:
npm run db:migrate     # creates/updates the tables
npm run create-owner -- --email you@example.com --name "Your Name"   # first time only
npm run dev            # http://localhost:3000
```

`create-owner` prints a temporary password. Log in at `/admin/login`. In development, **emails are not sent**:
the codes are printed in Terminal 2 (look for `EMAIL (dev mode, not sent)`).

## Main pages

| Page | Who |
| --- | --- |
| `/register`, `/login`, `/forgot-password`, `/account` | Customers |
| `/vendor/login`, `/vendor/forgot-password`, `/vendor` | Vendors (accounts are created by an admin) |
| `/admin/login`, `/admin`, `/admin/vendors`, `/admin/customers`, `/admin/admins` | Admins (`/admin/admins` is owner only) |

## How the login works (Module 1 rules)

| Rule | Where in the code |
| --- | --- |
| Email codes: 6 digits, valid 10 min, new code after 60 s, max 4 per hour, 5 wrong → locked 30 min | `src/lib/auth/otp.ts`, `src/lib/auth/config.ts` |
| 5 wrong passwords → account locked 15 min | `src/lib/auth/login.ts` |
| "Remember me" = 30 days, otherwise logged out after 24 h of inactivity | `src/lib/auth/session.ts` |
| After a password reset/change, other devices are signed out | `src/app/actions/auth.ts`, `src/app/actions/account.ts` |
| Admins: password + email code on every login | `adminLoginStart` / `adminLoginVerify` in `src/app/actions/auth.ts` |
| Vendors/admins created with a temporary password must change it at first login | `mustChangePassword` in `src/lib/auth/dal.ts` |
| Every page and action checks the login on the server | `src/lib/auth/dal.ts` |

All the numbers are in `src/lib/auth/config.ts`.

## Folder map

```
src/
  app/                 pages (each folder = a URL) and actions/ (server code the forms call)
  components/          UI pieces and forms
  db/schema.ts         database tables — change this, then `npm run db:generate` and `npm run db:migrate`
  lib/auth/            sessions, passwords, email codes, rate limits
  lib/email.ts         sending email through Brevo
drizzle/               SQL migrations (generated, commit them)
scripts/               create-owner and the local database
```

## Connecting Supabase (database) and Brevo (email)

1. **Supabase**: create a project → *Project Settings → Database → Connection string*.
   Put the *Transaction pooler* URI (port 6543) in `DATABASE_URL` and the *Session pooler* URI (port 5432)
   in `DATABASE_URL_MIGRATE` in `.env.local`. Then run `npm run db:migrate` and `npm run create-owner`.
2. **Brevo**: create a free account → verify a sender email (*Senders, domains & dedicated IPs*) →
   create an API key (*SMTP & API → API keys*). Set `BREVO_API_KEY`, `EMAIL_FROM_ADDRESS` and `EMAIL_FROM_NAME`.
3. Make a new `AUTH_SECRET` for each environment (command is in `.env.example`).

See `.env.example` for every setting.

## Useful commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the website in development mode |
| `npm run build` | Check that everything compiles for production |
| `npm run lint` / `npm run typecheck` | Find mistakes |
| `npm run db:generate` | Create a migration after editing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations to the database in `.env.local` |
| `npm run db:studio` | Browse the database in your browser |
