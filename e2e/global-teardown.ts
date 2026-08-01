import type { FullConfig } from '@playwright/test';

export default async function globalTeardown(config: FullConfig) {
    const server = (global as any).__SUPABASE_MOCK_SERVER__;
    if (server) {
        await new Promise<void>(resolve => server.close(() => resolve()));
    }
}
