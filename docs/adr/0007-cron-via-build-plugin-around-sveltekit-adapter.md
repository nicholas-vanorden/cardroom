# The outbox Cron Trigger runs through a build plugin wrapped around the SvelteKit adapter

Email goes out from a queue (the outbox) that a Cron Trigger drains every 5 minutes. A Cron Trigger needs the Worker to export `scheduled()`, but `@sveltejs/adapter-cloudflare` (v10) generates the Worker's entry module itself and exports only `fetch`, with no option to add another handler. So `vite-plugin-scheduled-handler.ts` does two things:

1. It adds `src/scheduled.ts` to SvelteKit's server build as a named input, the same way SvelteKit builds `instrumentation.server.ts`.
2. After the adapter has written the Worker, it renames the adapter's entry and writes a new one that exports both handlers: `{ ...sveltekit, scheduled }`.

The plugin depends on adapter internals: the shape of the server build's inputs, the layout of the build output, and the order of build steps. An adapter upgrade can break it. When that happens the plugin fails the build with a clear error, rather than shipping a Worker that never sends email.

## Considered Options

- **A second Worker that only runs the cron, sharing the D1 database.** This keeps away from adapter internals, but `cf/config` supports one Worker per project. It would also mean deploying, configuring and keeping in step a second Worker for a small job.
- **Sending email inline during the request instead of from a queue.** Rejected because Resend's rate and daily limits would turn email trouble into failed or slow registrations. It would also lose retries.
- **An external scheduler calling an HTTP endpoint.** This needs a secret-protected public endpoint and a service outside Cloudflare.
- **Dropping the adapter and hand-writing the Worker entry.** This would give up SvelteKit's maintained Cloudflare integration in exchange for a much larger amount of code we'd own.

## Consequences

- Before upgrading `@sveltejs/adapter-cloudflare`, run `npm run build` and confirm the built Worker still exports `scheduled` and its config still has the cron.
- Drop the plugin if the adapter ever supports extra Worker handlers.
