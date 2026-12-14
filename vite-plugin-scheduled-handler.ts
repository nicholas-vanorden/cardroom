import fs from 'node:fs/promises';
import path from 'node:path';
import { getWorkerBundleDir } from '@cloudflare/build-output-utils';
import type { Plugin, ResolvedConfig } from 'vite';

/** The name of the entry added to SvelteKit's server build; it lands at `server/<name>.js`. */
const ENTRY_NAME = 'scheduled';

const PLUGIN_NAME = 'cardroom:scheduled-handler';

/**
 * Gives the Worker a `scheduled()` handler, so a Cron Trigger in `cloudflare.config.ts` can run.
 *
 * `@sveltejs/adapter-cloudflare` generates the Worker's entry module itself, and it exports only
 * `fetch`. This plugin builds `entry` (which must export `scheduled`) alongside SvelteKit's server
 * code, the same way SvelteKit builds `instrumentation.server.ts`, so it shares the server's
 * modules and `cloudflare:workers` handling. After the adapter has written the Worker, it moves the
 * adapter's entry aside and puts one in its place that exports both handlers.
 */
export function scheduledHandler(entry: string): Plugin {
	let config: ResolvedConfig;

	return {
		name: PLUGIN_NAME,
		apply: 'build',
		configResolved(resolved) {
			config = resolved;
		},
		configEnvironment: {
			order: 'post',
			handler(name, env) {
				if (name !== 'ssr') return;
				const options = env.build?.rolldownOptions;
				const input = options?.input;
				if (!options || !input || typeof input !== 'object' || Array.isArray(input)) {
					throw new Error(`${PLUGIN_NAME}: expected SvelteKit's server build to have named inputs.`);
				}
				input[ENTRY_NAME] = path.resolve(entry);
			}
		},
		buildApp: {
			// Runs after the SvelteKit adapter, which also runs here, because this plugin comes later.
			order: 'post',
			async handler() {
				const bundleDir = getWorkerBundleDir(config.root);
				const workerEntry = path.join(bundleDir, 'index.js');
				const serverEntry = path.join(bundleDir, 'server', `${ENTRY_NAME}.js`);
				try {
					await fs.access(workerEntry);
					await fs.access(serverEntry);
				} catch {
					throw new Error(`${PLUGIN_NAME}: expected ${workerEntry} and ${serverEntry} after the adapter ran.`);
				}

				await fs.rename(workerEntry, path.join(bundleDir, 'sveltekit.js'));
				await fs.writeFile(
					workerEntry,
					[
						`import sveltekit from './sveltekit.js';`,
						`import { scheduled } from './server/${ENTRY_NAME}.js';`,
						``,
						`export default { ...sveltekit, scheduled };`,
						``
					].join('\n')
				);
			}
		}
	};
}
