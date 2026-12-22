import { bindings, defineConfig, triggers } from 'cf/config';
import { loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
	// Deployment configuration: from the environment, or locally from `.env` files.
	const vars = loadEnv(mode ?? 'production', process.cwd(), ['WEEKLY_', 'EMAIL_', 'SITE_URL']);

	return {
		worker: {
			name: 'cardroom',
			compatibilityDate: '2026-12-01',
			env: {
				DB: bindings.d1({ name: 'cardroom' }),
				// The 93pokerroom.com Turnstile widget's site key. It's public: it's sent to every browser.
				// `npm run dev` uses Turnstile's test site key instead (src/lib/server/turnstile.ts).
				TURNSTILE_SITE_KEY: bindings.text('0x4AAAAAAG9BfZoM0AKw2Tz6'),
				TURNSTILE_SECRET_KEY: bindings.secret(),
				/** The Cloudflare Access team domain and application audience (AUD) tag guarding /admin. */
				ACCESS_TEAM_DOMAIN: bindings.secret(),
				ACCESS_AUDIENCE: bindings.secret(),
				/**
				 * Who to call or text to reserve a seat in a Weekly Tournament, also named at the end of
				 * Player emails. Blank leaves it off.
				 */
				WEEKLY_CONTACT_NAME: bindings.text(vars.WEEKLY_CONTACT_NAME ?? ''),
				WEEKLY_CONTACT_NUMBER: bindings.text(vars.WEEKLY_CONTACT_NUMBER ?? ''),
				/** Email to Players goes through Resend (ADR 0004). Without a key, nothing is sent. */
				RESEND_API_KEY: bindings.secret(),
				/** Resend's test sender delivers only to the Resend account owner's own address. */
				EMAIL_FROM: bindings.text(vars.EMAIL_FROM || '93 Poker Room <onboarding@resend.dev>'),
				/** The most emails sent per UTC day. Resend's free plan allows 100. */
				EMAIL_DAILY_CAP: bindings.text(vars.EMAIL_DAILY_CAP || '100'),
				/** The site's public base URL, for links in emails. Without it, nothing is sent. */
				SITE_URL: bindings.text(vars.SITE_URL ?? '')
			},
			// Sends queued email (src/scheduled.ts).
			triggers: [triggers.scheduled({ schedule: '*/5 * * * *' })]
		}
	};
});
