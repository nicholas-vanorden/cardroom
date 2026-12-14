import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
	worker: {
		name: 'cardroom',
		compatibilityDate: '2026-12-01',
		env: {
			DB: bindings.d1({ name: 'cardroom' })
		}
	}
});
