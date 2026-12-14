# Cloudflare D1 is the database

The site will run on Cloudflare's free tier, where SvelteKit runs on Workers and cannot open a local SQLite file. We use Cloudflare D1, Cloudflare's hosted SQLite, everywhere: in production, during `vite dev` (D1's local simulation through the Cloudflare Vite plugin), and in tests (`@cloudflare/vitest-plugin`). That gives one SQL dialect, and the same SQL migration files in `migrations/` apply to all three.

## Considered Options

- **Turso / libSQL**: also SQLite, but adds a second vendor and network hops from Workers.
- **SQLite file**: not possible on Workers.
