# The Log gets the acting Admin as an argument, and keeps 90 days pruned by the cron job

Each domain function an Admin uses takes the acting Admin's email, which the route reads from `locals.adminEmail` (set from the Cloudflare Access identity, ADR 0002), and records its Log entry in the same D1 batch as the change, where practical. The domain module stays a plain function of its arguments: it never reaches into the request, and its tests pass an email the same way a route does. Entries are deleted 90 days after they happen, by `pruneLog` in the Cron Trigger that already drains the email outbox every 5 minutes (ADR 0007). Ninety days answers the questions the Log is for ("who cancelled this?", "did that email go out?") while keeping the table small on D1's free plan.

## Considered Options

- **Recording Admin actions in the routes, after the domain call.** This keeps the domain signatures unchanged, but every route has to remember to do it, and a failure between the change and the entry loses the entry.
- **Reading the Admin from request-scoped state inside the domain module.** This hides a dependency on SvelteKit's request in code that is otherwise tested and run without it.
- **A D1 trigger on each table.** A trigger can't know which Admin acted, and the dev migration runner can't split a trigger's `BEGIN ... END;` (ADR 0005).
- **Keeping entries forever, or pruning in a separate scheduled job.** Forever lets the table grow without bound; a second job is more to deploy for a single `DELETE`.

## Consequences

- An Admin-facing domain function gains an `adminEmail` argument when it starts logging, and its route passes `locals.adminEmail`.
- Domain code records an entry with `logStatement` inside its own `db.batch`, or with `record` when the entry stands alone.
- If the cron job stops running, the Log stops being pruned along with email stopping; nothing else depends on the pruning.
- Entries hold a short sentence and ids, never whole records, email bodies, cancel tokens or Turnstile data, and the ids have no foreign keys, so an entry outlives what it names.
