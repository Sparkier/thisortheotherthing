import { error, fail } from '@sveltejs/kit';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { actions, load } from './+page.server';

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
				setHeaders: () => { },
				parent: async () => ({}),
				depends: () => { },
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

		vi.mocked(mockSupabaseClient.rpc).mockResolvedValue({
			data: [{ choice: 'A', count: 10 }, { choice: 'B', count: 5 }],
			error: null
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
				setHeaders: () => { },
				parent: async () => ({}),
				depends: () => { },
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
				setHeaders: () => { },
				parent: async () => ({}),
				depends: () => { },
				fetch: vi.fn(),
				isDataRequest: false,
				isSubRequest: false
			} as any)
		).rejects.toThrow('404: Poll not found');

		expect(error).toHaveBeenCalledWith(404, 'Poll not found');
	});

	test('loads poll data successfully when user has not voted', async () => {
		const TEST_POLL_ID = '12345678-1234-1234-1234-123456789012';
		const params = { id: TEST_POLL_ID };
		const cookies = { get: vi.fn().mockReturnValue(undefined) };
		const url = new URL('http://localhost/poll-1');

		const pollData = { id: TEST_POLL_ID, option_a: 'Cat', option_b: 'Dog' };

		vi.mocked(mockSupabaseClient.from).mockReturnValue({
			select: vi.fn().mockReturnValue({
				eq: vi.fn().mockReturnValue({
					single: vi.fn().mockResolvedValue({ data: pollData, error: null })
				})
			})
		} as any);

		const result = await load({
			params,
			cookies: cookies as any,
			url,
			route: { id: '/[id]' },
			getClientAddress: () => '127.0.0.1',
			locals: {},
			platform: {},
			setHeaders: () => { },
			parent: async () => ({}),
			depends: () => { },
			fetch: vi.fn(),
			isDataRequest: false,
			isSubRequest: false
		} as any);

		expect(result).toEqual({
			poll: pollData,
			hasVoted: false,
			results: null,
			url: 'http://localhost/poll-1'
		});
	});

	test('loads poll data and vote results successfully when user has voted', async () => {
		const TEST_POLL_ID = '12345678-1234-1234-1234-123456789012';
		const params = { id: TEST_POLL_ID };
		const cookies = { get: vi.fn((name) => (name === `voted_${TEST_POLL_ID}` ? 'true' : undefined)) };
		const url = new URL('http://localhost/poll-1');

		const pollData = { id: TEST_POLL_ID, option_a: 'Cat', option_b: 'Dog' };

		vi.mocked(mockSupabaseClient.from).mockReturnValue({
			select: vi.fn().mockReturnValue({
				eq: vi.fn().mockReturnValue({
					single: vi.fn().mockResolvedValue({ data: pollData, error: null })
				})
			})
		} as any);

		vi.mocked(mockSupabaseClient.rpc).mockResolvedValue({
			data: [{ choice: 'A', count: 12 }, { choice: 'B', count: 7 }],
			error: null
		} as any);

		const result = await load({
			params,
			cookies: cookies as any,
			url,
			route: { id: '/[id]' },
			getClientAddress: () => '127.0.0.1',
			locals: {},
			platform: {},
			setHeaders: () => { },
			parent: async () => ({}),
			depends: () => { },
			fetch: vi.fn(),
			isDataRequest: false,
			isSubRequest: false
		} as any);

		expect(mockSupabaseClient.rpc).toHaveBeenCalledWith('get_vote_counts', { p_poll_id: TEST_POLL_ID });
		expect(result).toEqual({
			poll: pollData,
			hasVoted: true,
			results: { A: 12, B: 7 },
			url: 'http://localhost/poll-1'
		});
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
			setHeaders: () => { }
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
			setHeaders: () => { }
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
			setHeaders: () => { }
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
			setHeaders: () => { }
		} as any);

		expect(fail).toHaveBeenCalledWith(500, { error: 'Failed to record vote' });
		expect(result).toEqual({ status: 500, data: { error: 'Failed to record vote' } });
	});
});
