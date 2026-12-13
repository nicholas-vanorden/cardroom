# Cloudflare D1 is the database

The site will run on Cloudflare's free tier, where SvelteKit runs on Workers and cannot open a local SQLite file. We use Cloudflare D1, Cloudflare's hosted SQLite, in production, and D1's local mode through `wrangler`/Miniflare in development. That way one SQL dialect and one migration path apply everywhere.

## Considered Options

- **Turso / libSQL**: also SQLite, but adds a second vendor and network hops from Workers.
- **SQLite file**: not possible on Workers.
