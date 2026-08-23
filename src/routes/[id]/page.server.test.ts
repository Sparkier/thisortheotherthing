import { describe, test, expect, vi, beforeEach } from 'vitest';
import { actions, load } from './+page.server';
import { fail, error } from '@sveltejs/kit';

// Mock SvelteKit fail
vi.mock('@sveltejs/kit', async () => {
	const actual = await vi.importActual('@sveltejs/kit');
	return {
		...actual,
		fail: vi.fn((status, data) => ({ status, data })),
		error: vi.fn((status, message) => {
			throw new Error(`${status}: ${message}`);
		})
	};
});

// Mock Supabase
const mockSupabaseClient = {
	from: vi.fn(),
	rpc: vi.fn()
};
vi.mock('$lib/supabase', () => ({
	createSupabaseClient: vi.fn(() => mockSupabaseClient)
}));

describe('load', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	test('throws 404 for invalid poll ID', async () => {
		const params = { id: 'invalid-id' };
		const cookies = { get: vi.fn() };
		const url = new URL('http://localhost');

		await expect(
			load({
				params,
				cookies: cookies as any,
				url,
				route: { id: '/[id]' },
				getClientAddress: () => '127.0.0.1',
				locals: {},
				platform: {},
				setHeaders: () => {},
				parent: async () => ({}),
				depends: () => {},
				fetch: vi.fn(),
				isDataRequest: false,
				isSubRequest: false
			} as any)
		).rejects.toThrow('404: Invalid poll ID');

		expect(error).toHaveBeenCalledWith(404, 'Invalid poll ID');
	});

	test('throws 404 for poll not found', async () => {
		const TEST_POLL_ID = '12345678-1234-1234-1234-123456789012';
		const params = { id: TEST_POLL_ID };
		const cookies = { get: vi.fn() };
		const url = new URL('http://localhost');

		vi.mocked(mockSupabaseClient.from).mockReturnValue({
			select: vi.fn().mockReturnValue({
				eq: vi.fn().mockReturnValue({
					single: vi.fn().mockResolvedValue({ data: null, error: new Error('Not found') })
				})
			})
		} as any);

		await expect(
			load({
				params,
				cookies: cookies as any,
				url,
				route: { id: '/[id]' },
				getClientAddress: () => '127.0.0.1',
				locals: {},
				platform: {},
				setHeaders: () => {},
				parent: async () => ({}),
				depends: () => {},
				fetch: vi.fn(),
				isDataRequest: false,
				isSubRequest: false
			} as any)
		).rejects.toThrow('404: Poll not found');

		expect(error).toHaveBeenCalledWith(404, 'Poll not found');
	});

	test('throws 404 for poll not found (silent failure)', async () => {
		const TEST_POLL_ID = '12345678-1234-1234-1234-123456789012';
		const params = { id: TEST_POLL_ID };
		const cookies = { get: vi.fn() };
		const url = new URL('http://localhost');

		vi.mocked(mockSupabaseClient.from).mockReturnValue({
			select: vi.fn().mockReturnValue({
				eq: vi.fn().mockReturnValue({
					single: vi.fn().mockResolvedValue({ data: null, error: null })
				})
			})
		} as any);

		await expect(
			load({
				params,
				cookies: cookies as any,
				url,
				route: { id: '/[id]' },
				getClientAddress: () => '127.0.0.1',
				locals: {},
				platform: {},
				setHeaders: () => {},
				parent: async () => ({}),
				depends: () => {},
				fetch: vi.fn(),
				isDataRequest: false,
				isSubRequest: false
			} as any)
		).rejects.toThrow('404: Poll not found');

		expect(error).toHaveBeenCalledWith(404, 'Poll not found');
	});

	test('returns vote counts from the get_vote_counts RPC once the user has voted', async () => {
		const TEST_POLL_ID = '12345678-1234-1234-1234-123456789012';
		const params = { id: TEST_POLL_ID };
		const cookies = {
			get: vi.fn((name: string) => (name === `voted_${TEST_POLL_ID}` ? 'true' : undefined))
		};
		const url = new URL('http://localhost');

		vi.mocked(mockSupabaseClient.from).mockReturnValue({
			select: vi.fn().mockReturnValue({
				eq: vi.fn().mockReturnValue({
					single: vi.fn().mockResolvedValue({ data: { id: TEST_POLL_ID }, error: null })
				})
			})
		} as any);

		vi.mocked(mockSupabaseClient.rpc).mockResolvedValue({
			data: [
				{ choice: 'A', count: 3 },
				{ choice: 'B', count: 5 }
			],
			error: null
		} as any);

		// `load` is typed as possibly returning void because the mocked `error()` throws.
		const result = (await load({
			params,
			cookies: cookies as any,
			url,
			route: { id: '/[id]' },
			getClientAddress: () => '127.0.0.1',
			locals: {},
			platform: {},
			setHeaders: () => {},
			parent: async () => ({}),
			depends: () => {},
			fetch: vi.fn(),
			isDataRequest: false,
			isSubRequest: false
		} as any)) as { results: { A: number; B: number } | null };

		expect(mockSupabaseClient.rpc).toHaveBeenCalledWith('get_vote_counts', {
			p_poll_id: TEST_POLL_ID
		});
		expect(result.results).toEqual({ A: 3, B: 5 });
	});

	test('defaults a choice to zero when the RPC omits it', async () => {
		const TEST_POLL_ID = '12345678-1234-1234-1234-123456789012';
		const params = { id: TEST_POLL_ID };
		const cookies = {
			get: vi.fn((name: string) => (name === `voted_${TEST_POLL_ID}` ? 'true' : undefined))
		};
		const url = new URL('http://localhost');

		vi.mocked(mockSupabaseClient.from).mockReturnValue({
			select: vi.fn().mockReturnValue({
				eq: vi.fn().mockReturnValue({
					single: vi.fn().mockResolvedValue({ data: { id: TEST_POLL_ID }, error: null })
				})
			})
		} as any);

		// Postgres GROUP BY returns no row at all for a choice nobody picked.
		vi.mocked(mockSupabaseClient.rpc).mockResolvedValue({
			data: [{ choice: 'A', count: 2 }],
			error: null
		} as any);

		// `load` is typed as possibly returning void because the mocked `error()` throws.
		const result = (await load({
			params,
			cookies: cookies as any,
			url,
			route: { id: '/[id]' },
			getClientAddress: () => '127.0.0.1',
			locals: {},
			platform: {},
			setHeaders: () => {},
			parent: async () => ({}),
			depends: () => {},
			fetch: vi.fn(),
			isDataRequest: false,
			isSubRequest: false
		} as any)) as { results: { A: number; B: number } | null };

		expect(result.results).toEqual({ A: 2, B: 0 });
	});

	test('falls back to zeroed results when the RPC errors', async () => {
		const TEST_POLL_ID = '12345678-1234-1234-1234-123456789012';
		const params = { id: TEST_POLL_ID };
		const cookies = {
			get: vi.fn((name: string) => (name === `voted_${TEST_POLL_ID}` ? 'true' : undefined))
		};
		const url = new URL('http://localhost');

		vi.mocked(mockSupabaseClient.from).mockReturnValue({
			select: vi.fn().mockReturnValue({
				eq: vi.fn().mockReturnValue({
					single: vi.fn().mockResolvedValue({ data: { id: TEST_POLL_ID }, error: null })
				})
			})
		} as any);

		vi.mocked(mockSupabaseClient.rpc).mockResolvedValue({
			data: null,
			error: new Error('function get_vote_counts does not exist')
		} as any);

		// `load` is typed as possibly returning void because the mocked `error()` throws.
		const result = (await load({
			params,
			cookies: cookies as any,
			url,
			route: { id: '/[id]' },
			getClientAddress: () => '127.0.0.1',
			locals: {},
			platform: {},
			setHeaders: () => {},
			parent: async () => ({}),
			depends: () => {},
			fetch: vi.fn(),
			isDataRequest: false,
			isSubRequest: false
		} as any)) as { results: { A: number; B: number } | null };

		expect(result.results).toEqual({ A: 0, B: 0 });
	});
});

describe('actions.default', () => {
	const TEST_POLL_ID = '12345678-1234-1234-1234-123456789012';

	beforeEach(() => {
		vi.clearAllMocks();
	});

	test('returns 400 if poll ID is invalid', async () => {
		const request = {
			formData: async () => new FormData()
		} as unknown as Request;

		const cookies = {
			get: vi.fn(),
			set: vi.fn()
		};

		const params = { id: 'invalid-id' };

		const result = await actions.default({
			request,
			params,
			cookies: cookies as any,
			url: new URL('http://localhost') as any,
			getClientAddress: () => '127.0.0.1',
			locals: {},
			platform: {},
			route: { id: '/[id]' },
			isDataRequest: false,
			isSubRequest: false,
			setHeaders: () => {}
		} as any);

		expect(fail).toHaveBeenCalledWith(400, { error: 'Invalid poll ID' });
		expect(result).toEqual({ status: 400, data: { error: 'Invalid poll ID' } });
	});

	test('returns 400 if choice is invalid', async () => {
		const pollId = TEST_POLL_ID;
		const request = {
			formData: async () => {
				const formData = new FormData();
				formData.append('choice', 'C');
				return formData;
			}
		} as unknown as Request;

		const cookies = {
			get: vi.fn(),
			set: vi.fn()
		};

		const params = { id: pollId };

		const result = await actions.default({
			request,
			params,
			cookies: cookies as any,
			url: new URL('http://localhost') as any,
			getClientAddress: () => '127.0.0.1',
			locals: {},
			platform: {},
			route: { id: '/[id]' },
			isDataRequest: false,
			isSubRequest: false,
			setHeaders: () => {}
		} as any);

		expect(fail).toHaveBeenCalledWith(400, { error: 'Invalid choice' });
		expect(result).toEqual({ status: 400, data: { error: 'Invalid choice' } });
	});

	test('returns 400 if user has already voted', async () => {
		const pollId = TEST_POLL_ID;
		const request = {
			formData: async () => {
				const formData = new FormData();
				formData.append('choice', 'A');
				return formData;
			}
		} as unknown as Request;

		const cookies = {
			get: vi.fn((name) => {
				if (name === `voted_${pollId}`) return 'true';
				return undefined;
			}),
			set: vi.fn()
		};

		const params = { id: pollId };

		const result = await actions.default({
			request,
			params,
			cookies: cookies as any,
			url: new URL('http://localhost') as any,
			getClientAddress: () => '127.0.0.1',
			locals: {},
			platform: {},
			route: { id: '/[id]' },
			isDataRequest: false,
			isSubRequest: false,
			setHeaders: () => {}
		} as any);

		expect(cookies.get).toHaveBeenCalledWith(`voted_${pollId}`);
		expect(fail).toHaveBeenCalledWith(400, { error: 'You have already voted' });
		expect(result).toEqual({ status: 400, data: { error: 'You have already voted' } });
	});

	test('returns 500 if Supabase insert fails', async () => {
		const pollId = '12345678-1234-1234-1234-123456789012';
		const request = {
			formData: async () => {
				const formData = new FormData();
				formData.append('choice', 'A');
				return formData;
			}
		} as unknown as Request;

		const cookies = {
			get: vi.fn(),
			set: vi.fn()
		};

		const params = { id: pollId };

		// Mock supabase.from().insert() to return an error
		vi.mocked(mockSupabaseClient.from).mockReturnValue({
			insert: vi.fn().mockResolvedValue({ error: new Error('Insert failed') })
		} as any);

		const result = await actions.default({
			request,
			params,
			cookies: cookies as any,
			url: new URL('http://localhost') as any,
			getClientAddress: () => '127.0.0.1',
			locals: {},
			platform: {},
			route: { id: '/[id]' },
			isDataRequest: false,
			isSubRequest: false,
			setHeaders: () => {}
		} as any);

		expect(fail).toHaveBeenCalledWith(500, { error: 'Failed to record vote' });
		expect(result).toEqual({ status: 500, data: { error: 'Failed to record vote' } });
	});
});
