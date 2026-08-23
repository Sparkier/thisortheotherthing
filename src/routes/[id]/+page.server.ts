import { error, fail } from '@sveltejs/kit';
import { createSupabaseClient } from '$lib/supabase';
import type { PageServerLoad, Actions } from './$types';

const TEN_YEARS_IN_SECONDS = 60 * 60 * 24 * 365 * 10;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const load: PageServerLoad = async ({ params, cookies, url }) => {
	const supabase = createSupabaseClient();
	const pollId = params.id;

	// Validate UUID structure lightly
	if (!UUID_REGEX.test(pollId)) {
		error(404, 'Invalid poll ID');
	}

	// Fetch poll
	const { data: poll, error: pollError } = await supabase
		.from('polls')
		.select('*')
		.eq('id', pollId)
		.single();

	if (pollError || !poll) {
		error(404, 'Poll not found');
	}

	const hasVoted = cookies.get(`voted_${pollId}`) === 'true';

	let results = null;

	if (hasVoted) {
		// Fetch results with a single grouped count instead of one query per choice.
		const { data: voteCounts, error: votesError } = await supabase.rpc('get_vote_counts', {
			p_poll_id: pollId
		});

		if (!votesError && voteCounts) {
			results = { A: 0, B: 0 };

			for (const row of voteCounts as { choice: string; count: number }[]) {
				if (row.choice === 'A') results.A = row.count;
				else if (row.choice === 'B') results.B = row.count;
			}
		} else {
			results = { A: 0, B: 0 };
		}
	}

	return {
		poll,
		hasVoted,
		results,
		url: url.href
	};
};

export const actions = {
	default: async ({ request, params, cookies }) => {
		const supabase = createSupabaseClient();
		const pollId = params.id;

		if (!UUID_REGEX.test(pollId)) {
			return fail(400, { error: 'Invalid poll ID' });
		}

		const data = await request.formData();
		const choice = data.get('choice')?.toString();

		if (choice !== 'A' && choice !== 'B') {
			return fail(400, { error: 'Invalid choice' });
		}

		if (cookies.get(`voted_${pollId}`) === 'true') {
			return fail(400, { error: 'You have already voted' });
		}

		const { error: insertError } = await supabase
			.from('votes')
			.insert([{ poll_id: pollId, choice }]);

		if (insertError) {
			console.error('Error inserting vote:', insertError);
			return fail(500, { error: 'Failed to record vote' });
		}

		// Set cookie valid for 10 years
		cookies.set(`voted_${pollId}`, 'true', {
			path: '/',
			maxAge: TEN_YEARS_IN_SECONDS,
			httpOnly: true,
			secure: true,
			sameSite: 'strict'
		});

		return { success: true };
	}
} satisfies Actions;
