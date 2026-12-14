import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

// Domain tests run inside the Workers runtime against a real local D1 database.
// They configure their own bindings rather than reading cloudflare.config.ts.
export default defineConfig(async () => {
	const migrations = await readD1Migrations('./migrations');

	return {
		plugins: [
			cloudflareTest({
				miniflare: {
					compatibilityDate: '2026-12-01',
					d1Databases: ['DB'],
					bindings: { TEST_MIGRATIONS: migrations }
				}
			})
		],
		test: {
			include: ['src/**/*.test.ts'],
			setupFiles: ['./src/test/setup.ts'],
			expect: { requireAssertions: true }
		}
	};
});
