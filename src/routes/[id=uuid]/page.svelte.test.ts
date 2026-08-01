import { describe, test, expect, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';
import Page from './+page.svelte';

vi.mock('$app/forms', () => ({
	enhance: vi.fn(() => {
		return {
			destroy: vi.fn()
		};
	})
}));
vi.mock('$app/paths', () => ({
	resolve: vi.fn((path) => path)
}));

describe('/[id]/+page.svelte', () => {
	const defaultPoll = {
		option_a: 'Option A',
		option_b: 'Option B'
	};

	test('renders voting view when hasVoted is false', () => {
		const data = {
			poll: defaultPoll,
			hasVoted: false,
			results: null,
			url: 'http://localhost/123'
		};
		render(Page, { props: { data, form: null } });

		expect(screen.getByText('Cast your vote')).toBeInTheDocument();
		expect(screen.getByText('Which one do you prefer?')).toBeInTheDocument();
		expect(screen.getByText('Option A')).toBeInTheDocument();
		expect(screen.getByText('Option B')).toBeInTheDocument();
		expect(screen.queryByText('The results are in')).not.toBeInTheDocument();
	});

	test('renders form error message if provided', () => {
		const data = {
			poll: defaultPoll,
			hasVoted: false,
			results: null,
			url: 'http://localhost/123'
		};
		const form = { error: 'You have already voted' };
		render(Page, { props: { data, form } });

		expect(screen.getByText('You have already voted')).toBeInTheDocument();
	});

	test('renders results view when hasVoted is true and results exist', () => {
		const data = {
			poll: defaultPoll,
			hasVoted: true,
			results: { A: 10, B: 30 },
			url: 'http://localhost/123'
		};
		render(Page, { props: { data, form: null } });

		expect(screen.getByText('The results are in')).toBeInTheDocument();
		expect(screen.getByText('40 people have voted')).toBeInTheDocument();

		// Option A should be 25% (10/40)
		expect(screen.getByText('25%')).toBeInTheDocument();
		expect(screen.getByText('(10 votes)')).toBeInTheDocument();

		// Option B should be 75% (30/40)
		expect(screen.getByText('75%')).toBeInTheDocument();
		expect(screen.getByText('(30 votes)')).toBeInTheDocument();
	});

	test('renders singular text when 1 person has voted', () => {
		const data = {
			poll: defaultPoll,
			hasVoted: true,
			results: { A: 1, B: 0 },
			url: 'http://localhost/123'
		};
		render(Page, { props: { data, form: null } });

		expect(screen.getByText('1 person has voted')).toBeInTheDocument();
	});

	test('renders 0% when no votes exist', () => {
		const data = {
			poll: defaultPoll,
			hasVoted: true,
			results: { A: 0, B: 0 },
			url: 'http://localhost/123'
		};
		render(Page, { props: { data, form: null } });

		expect(screen.getByText('The results are in')).toBeInTheDocument();
		expect(screen.getByText('0 people have voted')).toBeInTheDocument();

		const zeroes = screen.getAllByText('0%');
		expect(zeroes.length).toBe(2);

		const zeroVotes = screen.getAllByText('(0 votes)');
		expect(zeroVotes.length).toBe(2);
	});

	test('renders fallback to voting view if hasVoted is true but results are missing', () => {
		const data = {
			poll: defaultPoll,
			hasVoted: true,
			results: null,
			url: 'http://localhost/123'
		};
		render(Page, { props: { data, form: null } });

		expect(screen.getByText('Cast your vote')).toBeInTheDocument();
	});

	test('copies text on click on results view', async () => {
		const data = {
			poll: defaultPoll,
			hasVoted: true,
			results: { A: 0, B: 0 },
			url: 'http://localhost/123'
		};
		render(Page, { props: { data, form: null } });

		const input = screen.getByDisplayValue('http://localhost/123');
		expect(input).toBeInTheDocument();

		await fireEvent.click(input);

		// @ts-expect-error accessing raw dom props
		expect(input.selectionStart).toBe(0);
		// @ts-expect-error accessing raw dom props
		expect(input.selectionEnd).toBe(20); // Length of 'http://localhost/123'
	});
});
