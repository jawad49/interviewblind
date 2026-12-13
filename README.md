# InterviewBlind

**Judge the answer, not the person.**

InterviewBlind is a blind candidate-evaluation platform built for an HRM class project. During screening, interviewers see only an anonymous code (for example `C-2741`) and the candidate's written answers. Names, gender, university and background stay hidden. Everyone scores against the same weighted, job-related rubric and must justify every score. After identities are revealed, the panel scores again, and a bias-awareness report shows how the scores moved.

Live app: https://interviewblind.vercel.app

## How it works

1. An admin creates a job (or loads the demo) with weighted criteria, a 1–5 rubric for each, and written questions.
2. Candidates are added with their identity and written answers. The identity is stored but never sent to interviewers while the job is in the **blind** stage.
3. The admin puts interviewers on the job's panel. Each one signs in with their own username and password and scores every candidate with a justification. They can only score as themselves and only see their own scores.
4. The admin compares blind scores, then **reveals identities**. This is one-way, and the blind scores are locked.
5. Interviewers score again with the profiles visible.
6. The bias-awareness report shows ranking before and after, score shifts per candidate, interviewer consistency, disagreements, group shifts by gender and university tier, and flags.

The report shows patterns, not proof. With small panels the differences can happen by chance, so use it to start a conversation.

### How blindness is enforced

Blindness is enforced on the server, not just hidden in the interface:

- `server/mappers.ts` is the only place a candidate row becomes an API object. In the blind stage it returns only `id`, `anonCode` and `revealed`.
- `server/redact.ts` replaces the candidate's own name and university with `[REDACTED]` inside their answers while blind.
- The report endpoint has a final check that fails the request if any identity field would leak in the blind stage.
- Reveal is admin-only and cannot be undone. After it, blind scores and new candidates are rejected with a 409.

### Accounts and roles

Everyone signs in with a username and password (`server/auth.ts`, `api/auth.ts`, `api/users.ts`).

| | Admin | Interviewer |
|---|---|---|
| Jobs they can open | All | Only jobs whose panel they're on |
| Create jobs, add candidates, manage the panel | Yes | No |
| Score | As themselves, if on the panel (any panel member on a demo job) | As themselves only |
| See scores | Everyone's | Their own |
| Compare, reveal, report | Yes | No |
| Manage accounts | Yes | No |

- Who scored is taken from the sign-in on the server, never from the request, so nobody can score as someone else.
- Passwords are hashed with scrypt. Sessions are random tokens; only their SHA-256 hash is stored, and they expire after 30 days.
- New accounts and password resets get a temporary password, which must be changed at first sign-in. Changing a password signs out other devices.
- Five wrong passwords lock an account for 15 minutes. An admin's password reset clears the lock.
- `ADMIN_KEY` is used for one thing: creating an admin account on the **Sign in → Set up an admin account** page.

## Tech stack

- **App:** React Native with Expo and Expo Router, TypeScript (strict), published to the web with `expo export`
- **API:** Vercel serverless functions in `api/`, with shared code in `server/` and `shared/`
- **Database:** Neon Postgres, using the `@neondatabase/serverless` driver
- **Data fetching:** TanStack React Query
- **Validation:** zod, shared by the app and the API
- **Tests:** Vitest (report math and redaction)

No UI or chart libraries are used. The screens use plain React Native components.

## Run it locally

You need Node 20 or newer, and a Neon database.

```bash
npm install
npx vercel link
npx vercel env pull .env.local
```

The last command downloads `DATABASE_URL` and `ADMIN_KEY` into `.env.local`. That file is git-ignored. Never commit it.

Create the tables once by running `db/schema.sql` in the Neon SQL editor. A database created before accounts existed needs the accounts migration (it only adds tables and columns):

```bash
node scripts/migrate.mjs db/migrations/002_accounts.sql
```

Create `.env.development` with the API address (it must not be called `.env`, because a plain `.env` makes `vercel dev` ignore the pulled variables):

```
EXPO_PUBLIC_API_URL=http://localhost:3000
```

Then run two terminals:

```bash
npm run api
```

```bash
npx expo start --web
```

Open http://localhost:8081.

### Scripts

| Command | What it does |
|---|---|
| `npm run api` | Local API on port 3000 (`vercel dev`) |
| `npx expo start --web` | The app in the browser |
| `npm test` | Unit tests |
| `npm run typecheck` | TypeScript check |
| `npm run build:web` | Production web build into `dist/` |

### Environment variables

| Name | Where | Purpose |
|---|---|---|
| `DATABASE_URL` | Vercel / `.env.local` | Neon pooled connection string |
| `ADMIN_KEY` | Vercel / `.env.local` | Creates admin accounts (Sign in → Set up an admin account) |
| `EXPO_PUBLIC_API_URL` | `.env.development` | API address for local development only |

After deploying, open the app, choose **Sign in → Set up an admin account**, enter the admin key and choose your username and password. Then add everyone else from **Settings → Accounts** or from a job's **Interviewers** page.

## Deploy

1. Push the repository to GitHub.
2. In Vercel, import it as a project with framework **Other**. `vercel.json` sets the build command, output folder and the redirect rule for deep links.
3. Add `DATABASE_URL` and `ADMIN_KEY` for Production, Preview and Development.
4. In **Settings → Deployment Protection**, turn off Vercel Authentication for production so classmates can open the link.
5. Check `/api/health`. It should report `"db":true`.
6. Create your admin account in the app (see above).

Server files in `api/` and `server/` use `.js` extensions on relative imports. Vercel runs them as native Node ESM, which needs exact file names.

## Demo script (about 10 minutes)

The facilitator signs in as admin. Three classmates act as interviewers on their own devices.

1. **The problem (1 min):** open About and explain halo, affinity and name or accent bias.
2. **Setup (1 min):** Home → **Start live demo**, then on its Interviewers page press **Give a login** for each panel member and hand each classmate their temporary password. They sign in, choose a password and see the demo job. (Short on time? On a demo job the admin can also score as each panel member.)
3. **Blind screening (3 min):** everyone sees only the codes and answers and scores each candidate with justifications. Point out the `[REDACTED]` in one answer.
4. **Compare (1 min):** open Compare → Blind and discuss the highlighted disagreement.
5. **Reveal (0.5 min):** press **Reveal identities**.
6. **Score again (2 min):** interviewers score with the profiles visible.
7. **Report (1.5 min):** show ranking before and after, the identity-shift flags and the group shifts. Read the disclaimer.

Backup: Home → **Load demo with sample scores** opens a prepared report straight away.

> Same answers, same rubric. The only thing that changed was that the panel learned who the candidates were.

## Project layout

```
app/          Screens (Expo Router)
components/   Shared UI pieces
lib/          API client, session, query hooks, theme
api/          Vercel serverless functions (8)
server/       Database, validation helpers, report math, seed data, tests
shared/       Types and zod schemas used by both sides
db/           schema.sql
```

All names, universities and answers in the demo data are fictional.
