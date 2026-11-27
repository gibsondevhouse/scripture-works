import { describe, expect, it } from 'vitest';
import { setChapter, type Unit, type VerseLayout } from './layout';

const PSALM: string[] = [
	'A Psalm of David. The LORD is my shepherd; I shall not want.',
	'He makes me lie down in green pastures; He leads me beside quiet waters.'
];
const PSALM_LAYOUT: VerseLayout[] = [
	{
		verse: 1,
		block: 'd',
		headings: ['The LORD Is My Shepherd'],
		title: 'A Psalm of David.',
		breaks: [
			{ at: 18, block: 'q', indent: 1 },
			{ at: 43, block: 'q', indent: 2 }
		]
	},
	{ verse: 2, block: 'q', indent: 1, stanza: true, breaks: [{ at: 40, block: 'q', indent: 2 }] }
];

/** Every word, in order, as the page sets it. */
function words(units: Unit[]): string {
	return units
		.flatMap((u) =>
			u.type === 'heading' ? [] : u.type === 'poem' ? u.lines.flatMap((l) => l.pieces) : u.pieces
		)
		.map((p) => p.text)
		.join(' ');
}

describe('setting a chapter for Read mode', () => {
	it('runs as one paragraph without layout', () => {
		const units = setChapter(['One.', 'Two.'], 1, undefined, 'full');
		expect(units).toEqual([
			{
				type: 'para',
				kind: 'p',
				indent: false,
				space: false,
				pieces: [
					{ verse: 1, text: 'One.', numbered: true },
					{ verse: 2, text: 'Two.', numbered: true }
				]
			}
		]);
	});

	it('sets a psalm: heading, unnumbered title, then numbered poetry lines', () => {
		const units = setChapter(PSALM, 1, PSALM_LAYOUT, 'full');
		expect(units.map((u) => u.type)).toEqual(['heading', 'title', 'poem', 'poem']);
		expect(units[1]).toEqual({
			type: 'title',
			pieces: [{ verse: 1, text: 'A Psalm of David.', numbered: false }]
		});
		const [first, second] = units.slice(2) as Extract<Unit, { type: 'poem' }>[];
		expect(first.lines.map((l) => [l.level, l.pieces[0].text, l.pieces[0].numbered])).toEqual([
			[1, 'The LORD is my shepherd;', true],
			[2, 'I shall not want.', false]
		]);
		// The stanza break starts a new poem with space above it.
		expect(second.space).toBe(true);
		expect(second.lines[0].pieces[0]).toEqual({
			verse: 2,
			text: 'He makes me lie down in green pastures;',
			numbered: true
		});
	});

	it('never changes or loses a word', () => {
		expect(words(setChapter(PSALM, 1, PSALM_LAYOUT, 'full'))).toBe(PSALM.join(' '));
	});

	it('indents a paragraph unless it follows a heading or opens the chapter', () => {
		const layout: VerseLayout[] = [
			{ verse: 1, block: 'p', headings: ['The Beginning'] },
			{ verse: 2, block: 'p' },
			{ verse: 3, block: 'p', headings: ['Next'] },
			{ verse: 4, block: 'm' }
		];
		const paras = setChapter(['a', 'b', 'c', 'd'], 1, layout, 'full').filter((u) => u.type === 'para');
		expect(paras.map((p) => [p.kind, p.indent])).toEqual([
			['p', false],
			['p', true],
			['p', false],
			['m', false]
		]);
	});

	it('sets only verse-boundary structure for another English text', () => {
		const units = setChapter(
			['The LORD is my shepherd; I shall not want.', 'He maketh me to lie down.'],
			1,
			PSALM_LAYOUT,
			'verses'
		);
		expect(units.map((u) => u.type)).toEqual(['poem', 'poem']);
		expect((units[0] as Extract<Unit, { type: 'poem' }>).lines[0].pieces[0].text).toBe(
			'The LORD is my shepherd; I shall not want.'
		);
	});

	it('keeps an original-language text as running prose', () => {
		expect(setChapter(['א', 'ב'], 1, PSALM_LAYOUT, 'none').map((u) => u.type)).toEqual(['para']);
	});

	it('ignores offsets that do not fit the verse', () => {
		const units = setChapter(
			['Short.'],
			1,
			[{ verse: 1, block: 'p', breaks: [{ at: 99, block: 'q', indent: 1 }] }],
			'full'
		);
		expect(words(units)).toBe('Short.');
		expect(units).toHaveLength(1);
	});

	it('numbers a missing verse in place', () => {
		const units = setChapter(['One.', ''], 1, [{ verse: 2, block: 'p' }], 'full');
		expect(units.at(-1)).toMatchObject({ type: 'para', pieces: [{ verse: 2, text: '', numbered: true }] });
	});
});
