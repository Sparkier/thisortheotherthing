export default async function globalTeardown() {
	const server = (globalThis as unknown as { __SUPABASE_MOCK_SERVER__?: import('http').Server })
		.__SUPABASE_MOCK_SERVER__;
	if (server) {
		await new Promise<void>((resolve) => server.close(() => resolve()));
	}
}
