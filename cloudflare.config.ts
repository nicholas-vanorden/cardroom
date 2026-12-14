import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
	worker: {
		name: 'cardroom',
		compatibilityDate: '2026-12-01',
		env: {
			DB: bindings.d1({ name: 'cardroom' }),
			// Turnstile's always-passing test site key until the real keys are created at go-live.
			TURNSTILE_SITE_KEY: bindings.text('1x00000000000000000000AA'),
			TURNSTILE_SECRET_KEY: bindings.secret()
		}
	}
});
