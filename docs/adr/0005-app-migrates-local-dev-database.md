# The app migrates its own local database during development

During `vite dev`, the app applies pending files from `migrations/` to its local D1 database on the first request, recording them in the same `d1_migrations` table that Cloudflare's tooling uses. Tests apply the same files with `applyD1Migrations`, and deployed databases are migrated with `cf d1 migrations apply <database-id>`.

We did this because the `cf` CLI only accepts a real database ID, and the database doesn't exist on Cloudflare until the first deploy. The Vite plugin also keeps its local database under a hashed name that the CLI can't target. Running the migrations inside the app means `npm run dev` works on a fresh clone with no extra step.

## Consequences

The development runner splits migrations with a simple rule (see `src/lib/server/dev-migrations.ts`). A migration containing a trigger, or a `;` at the end of a line inside a string, needs that splitter improved first. Otherwise it would fail only during `vite dev`, since tests and deploys don't use it.
