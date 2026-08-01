import { defineConfig } from '@playwright/test';

export default defineConfig({
	webServer: {
		command: 'npm run build && npm run preview',
		port: 4173,
		env: {
			PUBLIC_SUPABASE_URL: 'http://127.0.0.1:8080',
			PUBLIC_SUPABASE_ANON_KEY: 'dummy'
		}
	},
	testDir: 'e2e',
	globalSetup: './e2e/mock-supabase.ts',
	globalTeardown: './e2e/global-teardown.ts'
});
