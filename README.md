# cardroom

Website for 93 Poker Room ([93pokerroom.com](https://93pokerroom.com)), a single poker card room in Eureka, Montana. It publishes the tournament schedule, lets players register for tournaments online without creating an account, and shows past results and a leaderboard. Admins manage tournaments, registrations, and results.

> **Status:** in development. The walking skeleton is in place: admins can create and publish tournaments, and the public schedule shows them.

## What it does

### For players (public)

- **Landing page.** `/` goes to the Schedule while any tournament is taking online registrations, and to the Weekly Tournaments otherwise.
- **Schedule.** At `/schedule`, upcoming tournaments, each with its own page showing date and start time (Mountain time), buy-in, rebuy price, chips and period, add-on price and chips, starting chips, and notes.
- **Registration.** Players enter first name, last name, email, and optionally a phone number. There is no account and no online payment; buy-ins, rebuys, and add-ons are paid in person at the room.
  - Registration closes at a deadline the admin sets for each tournament.
  - Each tournament has a seat limit. Once it's reached, new registrations join a waitlist. When someone cancels, the first person on the waitlist moves up automatically and is emailed. That stops at the registration deadline.
  - A confirmation email includes a link the player can use to cancel, up until the start time.
  - Each email address can register once per tournament.
- **Registration list.** By default the public sees only counts. For each tournament, an admin can choose to show the names of confirmed and waitlisted players.
- **Results.** For each played tournament: the finishing place, name, and payout of every player who cashed, plus the prize pool. Tied places, including chops, show as "T-2nd".
- **Leaderboard.** Players ranked by total payouts, with number of cashes and best finish. It shows all time by default, with a selector for a single year.
- **Weekly Tournaments.** Recurring games held on the same day and time every week, listed Sunday first with each one's note and a "call or text to reserve a seat" line. There's no online registration for them.

### For admins (`/admin`)

- Create, edit, copy, publish, and cancel tournaments, and delete drafts. Changing a tournament's date, time, or buy-in, or cancelling it, emails everyone registered.
- Add registrations for players who phone in, optionally going past the seat limit, and remove registrations.
- Post and edit results. The results screen starts from the confirmed registrations; the admin ticks off who showed up, adds walk-ins, and records each player's rebuy count and whether they took the add-on, plus a place and payout for those who cashed.
- Edit and merge duplicate player records under `/admin/players`. A merge moves the duplicate's registrations and results to the player kept; for now a player on a Weekly Result can't be merged away.
- Choose per tournament whether it counts toward the leaderboard.
- Add, edit, and remove Weekly Tournaments (name, day of the week, start time, and an optional note) under `/admin/weekly`. Removing one that has Weekly Results retires it instead of deleting it: it leaves the public page and takes no new Weekly Results, but its Points still count, and it can be restored.

Buy-in, rebuy, and add-on totals are visible to admins only.

### Out of scope (for now)

Player accounts, online payments, multi-day or multi-flight tournaments, recurring schedules (copy a tournament instead), and reminder emails.

## Tech stack

| Concern | Choice |
| --- | --- |
| Framework | [SvelteKit](https://svelte.dev/docs/kit) with `@sveltejs/adapter-cloudflare` |
| Hosting | Cloudflare free tier |
| Database | [Cloudflare D1](https://developers.cloudflare.com/d1/) (SQLite), run locally by the Cloudflare Vite plugin |
| Admin sign-in | [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/policies/access/) in front of `/admin`; the app has no login code |
| Email | [Resend](https://resend.com/) free plan (about 100 emails a day, 3,000 a month) |
| Bot protection | [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/) on the registration form |

A custom domain still needs to be bought. Until then, development runs locally and on `workers.dev`, and real email and Cloudflare Access are switched off.

## Development

Requires Node.js 22.18+ (22.23+ to get version 1.x of the `cf` CLI) and **npm 11** (`npm install -g npm@11`). npm 10 crashes while resolving this project's dependencies, and only npm 11 reads the `allowScripts` approvals in `package.json`.

```sh
npm install
npm run dev     # http://localhost:5173 ; the admin area is at /admin
npm test        # domain tests, run in the Workers runtime against a real local D1 database
npm run check   # typecheck
```

- **Database.** Migrations live in `migrations/`. During `npm run dev` the app applies any pending ones to its local database on the first request. Local data is kept in `.cloudflare/state/`; delete that folder to start over. `npm run preview` doesn't apply migrations, so run `npm run dev` once first. See ADR 0005.
- **Admin sign-in.** Under `npm run dev`, `/admin` is open and you're signed in as `admin@localhost`. Everywhere else (deployed, or `npm run preview`), each admin request must carry a valid Cloudflare Access token in the `Cf-Access-Jwt-Assertion` header, checked against the team's public keys, issuer and the application's audience; otherwise it gets a 403. Set the secrets `ACCESS_TEAM_DOMAIN` (such as `eureka-cardroom.cloudflareaccess.com`) and `ACCESS_AUDIENCE` (the Access application's AUD tag). Until both are set, every admin request is refused.
- **Configuration.** The Worker and its bindings are defined in `cloudflare.config.ts`. Secrets go in `.dev.vars` locally; `.dev.vars.example` lists them. `npm run dev` always uses Turnstile's always-passing test site key, and its test secret unless `.dev.vars` sets one, so keep the test secret there: a real secret refuses the test key's tokens. The real site key, for the `93pokerroom.com` widget, is in `cloudflare.config.ts` and is used everywhere else, including `npm run preview`, where the widget only works if `localhost` is added to the widget's hostnames.
- **Email.** Domain changes queue email in an outbox table. A Cron Trigger runs `src/scheduled.ts` every 5 minutes, which sends unsent email oldest first through Resend, at most `EMAIL_DAILY_CAP` (default 100) per UTC day; failed sends are retried on later runs. It needs `RESEND_API_KEY` (a secret) and `SITE_URL` (the public base URL for links in emails); without them nothing is sent. `EMAIL_FROM` defaults to `93 Poker Room <onboarding@resend.dev>`, Resend's test sender, which delivers only to the Resend account owner's address; in production it is `93 Poker Room <noreply@93pokerroom.com>`, which needs `93pokerroom.com` verified as a sending domain in Resend. Emails are plain text, signed "93 Poker Room, Eureka, MT". Nobody reads replies, and there's no `Reply-To`, so each email ends by saying so and naming the Weekly Tournament contact (below) to call or text instead; that line is left off if either contact setting is blank. Locally, put the key in `.dev.vars` and the others in `.env` (`.dev.vars` only supplies secrets); deployed, set the key as a secret and the others in the environment you deploy from, like the Weekly Tournament contact below. The adapter's Worker has no `scheduled()` handler of its own, so `vite-plugin-scheduled-handler.ts` adds one at build time. The cron doesn't run under `npm run dev`; to try it, `npm run build && npm run preview` and `POST /cdn-cgi/local/explorer/api/local/scheduled?worker=cardroom` with body `{"cron":"*/5 * * * *"}`.
- **Weekly Tournament contact.** The public Weekly Tournaments page says "Call or text <name> at <number> to reserve a seat", using the Worker vars `WEEKLY_CONTACT_NAME` and `WEEKLY_CONTACT_NUMBER`. `cloudflare.config.ts` reads them from the environment when it's evaluated, including from `.env` files: copy `.env.example` to `.env` locally, and set them in the environment you deploy from. If either is blank, the line is left off. Player emails name the same contact in their closing no-reply line.

## Project docs

- [GLOSSARY.md](GLOSSARY.md): the domain language (Tournament, Registration, Waitlist, Entry, Chop, and others). Use these terms in code and conversation.
- [docs/adr/](docs/adr/): architecture decision records explaining the choices that aren't obvious from the code.
