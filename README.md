# cardroom

Website for a single poker card room in Eureka, Montana. It publishes the tournament schedule, lets players register for tournaments online without creating an account, and shows past results and a leaderboard. Admins manage tournaments, registrations, and results.

> **Status:** design is complete; no code has been written yet.

## What it does

### For players (public)

- **Schedule.** Upcoming tournaments, each with its own page showing date and start time (Mountain time), buy-in, rebuy price and rebuy period, add-on price and chips, starting chips, and notes.
- **Registration.** Players enter first name, last name, email, and optionally a phone number. There is no account and no online payment; buy-ins, rebuys, and add-ons are paid in person at the room.
  - Registration closes at a deadline the admin sets for each tournament.
  - Each tournament has a seat limit. Once it's reached, new registrations join a waitlist. When someone cancels, the first person on the waitlist moves up automatically and is emailed. That stops at the registration deadline.
  - A confirmation email includes a link the player can use to cancel, up until the start time.
  - Each email address can register once per tournament.
- **Registration list.** By default the public sees only counts. For each tournament, an admin can choose to show the names of confirmed and waitlisted players.
- **Results.** For each played tournament: the finishing place, name, and payout of every player who cashed, plus the prize pool. Tied places, including chops, show as "T-2nd".
- **Leaderboard.** Players ranked by total payouts, with number of cashes and best finish. It shows all time by default, with a selector for a single year.

### For admins (`/admin`)

- Create, edit, copy, publish, and cancel tournaments. Changing a tournament's date, time, or buy-in, or cancelling it, emails everyone registered.
- Add registrations for players who phone in, optionally going past the seat limit, and remove registrations.
- Post and edit results. The results screen starts from the confirmed registrations; the admin ticks off who showed up, adds walk-ins, and records each player's rebuy count and whether they took the add-on, plus a place and payout for those who cashed.
- Merge duplicate player records.
- Choose per tournament whether it counts toward the leaderboard.

Buy-in, rebuy, and add-on totals are visible to admins only.

### Out of scope (for now)

Player accounts, online payments, multi-day or multi-flight tournaments, recurring schedules (copy a tournament instead), and reminder emails.

## Tech stack

| Concern | Choice |
| --- | --- |
| Framework | [SvelteKit](https://svelte.dev/docs/kit) with `@sveltejs/adapter-cloudflare` |
| Hosting | Cloudflare free tier |
| Database | [Cloudflare D1](https://developers.cloudflare.com/d1/) (SQLite), run locally with `wrangler` |
| Admin sign-in | [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/policies/access/) in front of `/admin`; the app has no login code |
| Email | [Resend](https://resend.com/) free plan (about 100 emails a day, 3,000 a month) |
| Bot protection | [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/) on the registration form |

A custom domain still needs to be bought. Until then, development runs locally and on `workers.dev`, and real email and Cloudflare Access are switched off.

## Project docs

- [GLOSSARY.md](GLOSSARY.md): the domain language (Tournament, Registration, Waitlist, Entry, Chop, and others). Use these terms in code and conversation.
- [docs/adr/](docs/adr/): architecture decision records explaining the choices that aren't obvious from the code.
