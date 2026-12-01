import { beforeEach, describe, expect, it } from 'vitest';
import { noteDrafts } from './drafts.svelte.js';

const john = noteDrafts.key('user-1', 'JHN', 3, 16);
const psalm = noteDrafts.key('user-1', 'PSA', 23, 1);

describe('noteDrafts', () => {
	beforeEach(() => noteDrafts.clear());

	it('keys a passage by visitor, book, chapter and verse', () => {
		expect(john).toBe('user-1:JHN.3.16');
		expect(noteDrafts.key('user-2', 'JHN', 3, 16)).not.toBe(john);
	});

	it('keeps each note on a verse in its own slot', () => {
		noteDrafts.set(john, { id: 'a', text: 'first note, save failed' });
		noteDrafts.set(john, { id: 'b', text: 'second note' });

		expect(noteDrafts.get(john, 'a')?.text).toBe('first note, save failed');
		expect(noteDrafts.get(john, 'b')?.text).toBe('second note');
		expect(noteDrafts.list(john)).toHaveLength(2);
		expect(noteDrafts.get(psalm, 'a')).toBeNull();
	});

	it('hands the editor the most recently written draft', () => {
		noteDrafts.set(john, { id: 'a', text: 'one' });
		noteDrafts.set(john, { id: 'b', text: 'two' });
		expect(noteDrafts.latest(john)?.id).toBe('b');

		noteDrafts.set(john, { id: 'a', text: 'one, again' });
		expect(noteDrafts.latest(john)).toEqual({ id: 'a', text: 'one, again' });
		expect(noteDrafts.list(john)).toHaveLength(2);
		expect(noteDrafts.latest(psalm)).toBeNull();
	});

	it('settles a draft only when the server holds exactly those words', () => {
		noteDrafts.set(john, { id: 'a', text: 'typed since the save began' });

		noteDrafts.settle(john, 'a', 'typed');
		expect(noteDrafts.get(john, 'a')?.text).toBe('typed since the save began');

		noteDrafts.settle(john, 'b', 'typed since the save began');
		expect(noteDrafts.pending).toBe(true);

		noteDrafts.settle(john, 'a', 'typed since the save began');
		expect(noteDrafts.get(john, 'a')).toBeNull();
		expect(noteDrafts.pending).toBe(false);
	});

	it('drops one note without touching the others, and stops pending when none are left', () => {
		noteDrafts.set(john, { id: 'a', text: 'one' });
		noteDrafts.set(john, { id: 'b', text: 'two' });
		noteDrafts.set(psalm, { id: 'c', text: 'three' });

		noteDrafts.drop(john, 'a');
		expect(noteDrafts.get(john, 'a')).toBeNull();
		expect(noteDrafts.get(john, 'b')?.text).toBe('two');

		noteDrafts.drop(john, 'missing');
		noteDrafts.drop(john, 'b');
		expect(noteDrafts.list(john)).toEqual([]);
		expect(noteDrafts.pending).toBe(true);

		noteDrafts.drop(psalm, 'c');
		expect(noteDrafts.pending).toBe(false);
	});

	it('forgets everything when cleared', () => {
		noteDrafts.set(john, { id: 'a', text: 'one' });
		noteDrafts.set(psalm, { id: 'c', text: 'three' });
		noteDrafts.clear();
		expect(noteDrafts.pending).toBe(false);
		expect(noteDrafts.latest(john)).toBeNull();
	});
});
