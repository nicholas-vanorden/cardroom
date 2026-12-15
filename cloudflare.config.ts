import { bindings, defineConfig } from 'cf/config';
import { loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
	// Deployment configuration: from the environment, or locally from `.env` files.
	const vars = loadEnv(mode ?? 'production', process.cwd(), 'WEEKLY_');

	return {
		worker: {
			name: 'cardroom',
			compatibilityDate: '2026-12-01',
			env: {
				DB: bindings.d1({ name: 'cardroom' }),
				// Turnstile's always-passing test site key until the real keys are created at go-live.
				TURNSTILE_SITE_KEY: bindings.text('1x00000000000000000000AA'),
				TURNSTILE_SECRET_KEY: bindings.secret(),
				/** The Cloudflare Access team domain and application audience (AUD) tag guarding /admin. */
				ACCESS_TEAM_DOMAIN: bindings.secret(),
				ACCESS_AUDIENCE: bindings.secret(),
				/** Who to call or text to reserve a seat in a Weekly Tournament. Blank leaves the line off. */
				WEEKLY_CONTACT_NAME: bindings.text(vars.WEEKLY_CONTACT_NAME ?? ''),
				WEEKLY_CONTACT_NUMBER: bindings.text(vars.WEEKLY_CONTACT_NUMBER ?? '')
			}
		}
	};
});
