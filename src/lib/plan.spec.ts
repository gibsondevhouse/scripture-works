import { describe, expect, it } from 'vitest';
import { NT_CHAPTERS, OT_CHAPTERS, TOTAL_CHAPTERS, books, chapterAt } from './data/canon';
import { finishDay, overdue, progress, queue, rebalance, samplePlan, toggle } from './plan';

describe('canon', () => {
	it('has 66 books and 1,189 chapters, 929 of them in the Old Testament', () => {
		expect(books).toHaveLength(66);
		expect(TOTAL_CHAPTERS).toBe(1189);
		expect(OT_CHAPTERS).toBe(929);
		expect(NT_CHAPTERS).toBe(260);
	});

	it('finds the right chapter at a canon position', () => {
		expect(chapterAt(0)).toMatchObject({ chapter: 1 });
		expect(chapterAt(0).book.name).toBe('Genesis');
		expect(chapterAt(OT_CHAPTERS).book.name).toBe('Matthew');
		expect(chapterAt(TOTAL_CHAPTERS - 1)).toMatchObject({ chapter: 22 });
	});
});

describe('reading plan', () => {
	it('reports the sample plan as 342 chapters read and 4 behind', () => {
		const plan = samplePlan();
		expect(progress(plan)).toMatchObject({ ot: 210, nt: 132, total: 342 });
		expect(overdue(plan)).toHaveLength(4);
	});

	it('lists carried-over chapters first, grouped by book', () => {
		const labels = queue(samplePlan()).map((item) => `${item.overdue ? 'late' : 'today'}: ${item.label}`);
		expect(labels).toEqual([
			'late: Joshua 24',
			'late: Judges 1–2',
			'late: Romans 16',
			'today: Judges 3–5',
			'today: 1 Corinthians 1'
		]);
	});

	it('rebalancing clears what is late, keeps every chapter read, and moves the finish out', () => {
		const before = samplePlan();
		const after = rebalance(before);
		expect(overdue(after)).toHaveLength(0);
		expect(progress(after).total).toBe(progress(before).total);
		expect(finishDay(after, 'schedule') - finishDay(before, 'schedule')).toBe(1);
		expect(queue(after).map((item) => item.label)).toEqual(['Joshua 24', 'Judges 1–2', 'Romans 16']);
	});

	it('marking chapters read moves progress without touching the schedule', () => {
		const plan = samplePlan();
		const next = toggle(plan, queue(plan)[0].chapters, true);
		expect(progress(next).total).toBe(343);
		expect(overdue(next)).toHaveLength(3);
		expect(next.scheduled).toEqual(plan.scheduled);
	});
});
