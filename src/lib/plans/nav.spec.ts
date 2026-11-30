import { describe, expect, it } from 'vitest';
import { TEMPLATES } from './catalog.js';
import { plansHref, plansSectionFromUrl, plansStart, viewFromUrl, type PlansSection } from './nav.js';

const at = (path: string) => new URL(`https://scripture.works${path}`);
const planId = '3f2b8c1e-4a5d-4e6f-9a7b-1c2d3e4f5a6b';

describe('workspace addresses', () => {
	it('reads the view from the path', () => {
		expect(viewFromUrl(at('/app/john/3'))).toBe('reader');
		expect(viewFromUrl(at('/app/john/3?v=16'))).toBe('reader');
		expect(viewFromUrl(at('/app/plans'))).toBe('plan');
		expect(viewFromUrl(at('/app/plans/discover'))).toBe('plan');
		expect(viewFromUrl(at('/app/echoes'))).toBe('echoes');
		// A prefix alone is not the place.
		expect(viewFromUrl(at('/app/plansx/1'))).toBe('reader');
	});

	it('round-trips every kind of Plans screen', () => {
		const sections: PlansSection[] = [
			{ kind: 'yours' },
			{ kind: 'discover', shelf: 'all' },
			{ kind: 'discover', shelf: 'nt' },
			{ kind: 'template', id: TEMPLATES[0].id },
			{ kind: 'plan', id: planId },
			{ kind: 'create' },
			{ kind: 'create', from: TEMPLATES[0].id },
			{ kind: 'study' }
		];
		for (const s of sections) expect(plansSectionFromUrl(at(plansHref(s)))).toEqual(s);
	});

	it('writes addresses that read well and carry no reading place', () => {
		expect(plansHref({ kind: 'yours' })).toBe('/app/plans');
		expect(plansHref({ kind: 'template', id: 'bible-in-a-year' })).toBe(
			'/app/plans/discover/bible-in-a-year'
		);
		expect(plansHref({ kind: 'plan', id: planId })).toBe(`/app/plans/${planId}`);
		expect(plansHref({ kind: 'create', from: 'psalms-30' })).toBe('/app/plans/new?from=psalms-30');
	});

	it('names no screen for addresses that are not one', () => {
		expect(plansSectionFromUrl(at('/app/john/3'))).toBeNull();
		expect(plansSectionFromUrl(at('/app/plans/not-a-uuid'))).toBeNull();
		expect(plansSectionFromUrl(at('/app/plans/discover/no-such-plan'))).toBeNull();
		expect(plansSectionFromUrl(at(`/app/plans/${planId}/more`))).toBeNull();
	});

	it('ignores filters it does not know', () => {
		expect(plansSectionFromUrl(at('/app/plans/discover?shelf=attic'))).toEqual({
			kind: 'discover',
			shelf: 'all'
		});
		expect(plansSectionFromUrl(at('/app/plans/new?from=<script>'))).toEqual({ kind: 'create' });
		expect(plansSectionFromUrl(at(`/app/plans/${planId.toUpperCase()}`))).toEqual({
			kind: 'plan',
			id: planId
		});
	});

	it('starts visitors in the library and readers in their own plans', () => {
		expect(plansStart(true)).toEqual({ kind: 'yours' });
		expect(plansStart(false)).toEqual({ kind: 'discover', shelf: 'all' });
	});
});
