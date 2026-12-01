import { describe, expect, it } from 'vitest';
import { PRIORITY_OPTIONS, STATUS_OPTIONS, isTracked, priorityOption, statusOption } from './taxonomy.js';

describe('study taxonomy', () => {
	it('lists all 5 statuses with unique keys 1-5', () => {
		expect(STATUS_OPTIONS.map((o) => o.value)).toEqual([
			'unread',
			'reading',
			'studying',
			'revisit',
			'completed'
		]);
		expect(STATUS_OPTIONS.map((o) => o.key)).toEqual(['1', '2', '3', '4', '5']);
	});

	it('lists all 5 priorities with unique keys 1-5', () => {
		expect(PRIORITY_OPTIONS.map((o) => o.value)).toEqual(['urgent', 'high', 'medium', 'low', 'none']);
		expect(PRIORITY_OPTIONS.map((o) => o.key)).toEqual(['1', '2', '3', '4', '5']);
	});

	it('resolves statusOption and priorityOption with safe defaults', () => {
		expect(statusOption('studying')).toMatchObject({ value: 'studying', label: 'Studying', tone: 'study' });
		expect(priorityOption('urgent')).toMatchObject({ value: 'urgent', label: 'Urgent', tone: 'error' });
		expect(priorityOption('none')).toMatchObject({ value: 'none', label: 'No priority' });
	});

	it('detects whether a passage is actively tracked', () => {
		expect(isTracked(null)).toBe(false);
		expect(isTracked(undefined)).toBe(false);
		expect(isTracked({ status: 'unread', priority: 'none' })).toBe(false);
		expect(isTracked({ status: 'studying', priority: 'none' })).toBe(true);
		expect(isTracked({ status: 'unread', priority: 'high' })).toBe(true);
		expect(isTracked({ status: 'completed', priority: 'low' })).toBe(true);
	});
});
