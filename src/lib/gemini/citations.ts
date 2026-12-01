// Finds Scripture references in an answer so they can be drawn as pills (Subphase 5.3).
//
// A reference only counts when its book is one of the 66, named in full or by a standard short
// form, and its chapter exists; anything else stays plain text. Nothing here builds HTML.

import { bible, type BibleBook } from '#lib/bible.js';

export interface Citation {
	book: BibleBook;
	chapter: number;
	verse: number;
	/** Last verse of a range such as 22:1-14; equal to `verse` otherwise. */
	end: number;
}

export type Piece = { type: 'text'; text: string } | { type: 'cite'; text: string; ref: Citation };

const names = new Map<string, BibleBook>();
for (const book of bible) {
	names.set(book.name.toLowerCase(), book);
	names.set(book.short.toLowerCase().replace(/\.$/, ''), book);
}
// Common variants the registry does not hold.
const also: [string, string][] = [
	['psalm', 'Psalms'],
	['song of solomon', 'Song of Songs'],
	['canticles', 'Song of Songs'],
	['revelations', 'Revelation']
];
for (const [alias, name] of also) {
	const book = bible.find((b) => b.name === name);
	if (book) names.set(alias, book);
}

/** The book a name refers to, matched whole: "John" is John, "Jo" and "Johnny" are nothing. */
export function bookNamed(name: string): BibleBook | undefined {
	return names.get(name.trim().toLowerCase().replace(/\s+/g, ' ').replace(/\.$/, ''));
}

// A book name: an optional 1-3, then one to three capitalised words ("Song of Songs"), then
// chapter:verse and an optional end verse. Linear: no nested repetition.
const REFERENCE =
	/\b((?:[1-3] ?)?[A-Z][a-z]+(?: (?:of )?[A-Z][a-z]+){0,2})\.? (\d{1,3}):(\d{1,3})(?:[-–](\d{1,3}))?(?!\d)/g;

/** Splits text into plain runs and references. Text that holds none comes back as one run. */
export function findCitations(text: string): Piece[] {
	const pieces: Piece[] = [];
	let last = 0;
	const push = (value: string) => {
		if (!value) return;
		const tail = pieces[pieces.length - 1];
		if (tail?.type === 'text') tail.text += value;
		else pieces.push({ type: 'text', text: value });
	};
	for (const match of text.matchAll(REFERENCE)) {
		// "In Isaiah 40:3" would capture "In Isaiah": drop leading words until a book is left.
		let name = match[1];
		let book = bookNamed(name);
		while (!book && name.includes(' ')) {
			name = name.slice(name.indexOf(' ') + 1);
			book = /^[1-3A-Z]/.test(name) ? bookNamed(name) : undefined;
		}
		const chapter = Number(match[2]);
		const verse = Number(match[3]);
		const end = match[4] ? Number(match[4]) : verse;
		if (!book || chapter < 1 || chapter > book.chapters || verse < 1 || verse > 176 || end < verse) continue;
		const whole = match[0];
		const start = match.index + whole.indexOf(name);
		push(text.slice(last, start));
		pieces.push({
			type: 'cite',
			text: text.slice(start, match.index + whole.length),
			ref: { book, chapter, verse, end }
		});
		last = match.index + whole.length;
	}
	push(text.slice(last));
	return pieces.length ? pieces : [{ type: 'text', text }];
}
