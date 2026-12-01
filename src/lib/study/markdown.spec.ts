import { describe, expect, it } from 'vitest';
import { parseInline, parseMarkdown, safeHref, type Block, type Inline } from './markdown.js';

describe('parseInline', () => {
	it('reads bold, italic, code and links', () => {
		expect(parseInline('a **strong** and *soft* `code`')).toEqual([
			{ type: 'text', text: 'a ' },
			{ type: 'strong', children: [{ type: 'text', text: 'strong' }] },
			{ type: 'text', text: ' and ' },
			{ type: 'em', children: [{ type: 'text', text: 'soft' }] },
			{ type: 'text', text: ' ' },
			{ type: 'code', text: 'code' }
		]);
		expect(parseInline('[BDAG](https://example.org/x)')).toEqual([
			{ type: 'link', href: 'https://example.org/x', children: [{ type: 'text', text: 'BDAG' }] }
		]);
	});

	it('keeps unmatched marks and snake_case as text', () => {
		expect(parseInline('2 * 3 and a_b_c')).toEqual([{ type: 'text', text: '2 * 3 and a_b_c' }]);
		expect(parseInline('\\*not em\\*')).toEqual([{ type: 'text', text: '*not em*' }]);
	});

	it('never makes a link of a script or data address (PS-12)', () => {
		for (const href of ['javascript:alert(1)', 'JAVASCRIPT:x', 'data:text/html,x', 'vbscript:x', '//evil']) {
			expect(safeHref(href), href).toBeNull();
			const parsed = parseInline(`[click](${href})`);
			expect(parsed.some((x) => x.type === 'link')).toBe(false);
			// The author's words stay on the page, as plain text.
			expect(parsed).toEqual([{ type: 'text', text: `[click](${href})` }]);
		}
		expect(safeHref('mailto:me@example.test')).toBe('mailto:me@example.test');
	});

	it('leaves HTML as text', () => {
		expect(parseInline('<script>alert(1)</script>')).toEqual([
			{ type: 'text', text: '<script>alert(1)</script>' }
		]);
	});
});

describe('parseMarkdown', () => {
	it('reads headings, paragraphs, quotes, lists, code and rules', () => {
		const blocks = parseMarkdown(
			[
				'# Covenant',
				'',
				'God *cuts* a covenant',
				'with Abram.',
				'',
				'> Look toward heaven',
				'',
				'- stars',
				'- dust',
				'',
				'3. three',
				'4. four',
				'',
				'```',
				'בְּרִית',
				'```',
				'---'
			].join('\n')
		);
		expect(blocks.map((b) => b.type)).toEqual([
			'heading',
			'paragraph',
			'quote',
			'list',
			'list',
			'code',
			'rule'
		]);
		expect(blocks[1]).toEqual({
			type: 'paragraph',
			children: [
				{ type: 'text', text: 'God ' },
				{ type: 'em', children: [{ type: 'text', text: 'cuts' }] },
				{ type: 'text', text: ' a covenant' },
				{ type: 'text', text: ' ' },
				{ type: 'text', text: 'with Abram.' }
			]
		});
		expect(blocks[4]).toMatchObject({ type: 'list', ordered: true, start: 3 });
		expect(blocks[5]).toEqual({ type: 'code', text: 'בְּרִית' });
	});

	it('breaks a line that ends in two spaces', () => {
		expect(parseMarkdown('one  \ntwo')).toEqual([
			{
				type: 'paragraph',
				children: [{ type: 'text', text: 'one' }, { type: 'break' }, { type: 'text', text: 'two' }]
			}
		]);
	});

	it('caps headings at three levels and survives empty input', () => {
		expect(parseMarkdown('###### small')[0]).toMatchObject({ type: 'heading', level: 3 });
		expect(parseMarkdown('')).toEqual([]);
		expect(parseMarkdown('\n\n  \n')).toEqual([]);
	});
});

// One case per finding of the CC-003 review of this file.
describe('CC-003 review findings', () => {
	const em = (...children: Inline[]): Inline => ({ type: 'em', children });
	const strong = (...children: Inline[]): Inline => ({ type: 'strong', children });
	const t = (text: string): Inline => ({ type: 'text', text });

	it('ends on a heading line holding U+2028 or U+2029 instead of looping forever', () => {
		expect(parseMarkdown('# a b')).toEqual([
			{ type: 'heading', level: 1, children: [t('a')] },
			{ type: 'paragraph', children: [t('b')] }
		]);
		expect(parseMarkdown('# a b').map((b) => b.type)).toEqual(['heading', 'paragraph']);
		// Lines no block pattern accepts still become a paragraph.
		expect(parseMarkdown('####### seven')).toEqual([{ type: 'paragraph', children: [t('####### seven')] }]);
	});

	it('reads long runs of spaces in linear time', () => {
		const started = performance.now();
		expect(parseMarkdown('# a' + ' '.repeat(50_000) + 'x')[0]).toMatchObject({ type: 'heading' });
		expect(parseMarkdown('a' + ' '.repeat(200_000) + 'b\nc')[0]).toMatchObject({ type: 'paragraph' });
		expect(parseMarkdown('a' + ' '.repeat(200_000) + '\nc')).toEqual([
			{ type: 'paragraph', children: [t('a'), { type: 'break' }, t('c')] }
		]);
		expect(performance.now() - started).toBeLessThan(1000);
	});

	it('trims closing heading marks but keeps a # that belongs to a word', () => {
		expect(parseMarkdown('## Title ##')[0]).toEqual({ type: 'heading', level: 2, children: [t('Title')] });
		expect(parseMarkdown('# C#')[0]).toEqual({ type: 'heading', level: 1, children: [t('C#')] });
	});

	it('stops reading quotes inside quotes at a fixed depth', () => {
		const blocks = parseMarkdown('>'.repeat(20_000) + ' deep');
		let depth = 0;
		let at: Block = blocks[0];
		while (at.type === 'quote') {
			depth++;
			at = at.children[0];
		}
		expect(depth).toBe(8);
		expect(at.type).toBe('paragraph');
		expect(JSON.stringify(at)).toContain('deep');
		expect(parseMarkdown('> > two')).toEqual([
			{
				type: 'quote',
				children: [{ type: 'quote', children: [{ type: 'paragraph', children: [t('two')] }] }]
			}
		]);
	});

	it('does not let a link swallow earlier bracketed text', () => {
		expect(parseInline('The word [hesed] is defined in [BDAG](https://example.org/x)')).toEqual([
			t('The word [hesed] is defined in '),
			{ type: 'link', href: 'https://example.org/x', children: [t('BDAG')] }
		]);
	});

	it('keeps balanced parentheses inside a link address', () => {
		expect(parseInline('[cov](https://en.wikipedia.org/wiki/Covenant_(biblical)) next')).toEqual([
			{ type: 'link', href: 'https://en.wikipedia.org/wiki/Covenant_(biblical)', children: [t('cov')] },
			t(' next')
		]);
		expect(parseInline('([a](https://example.org/x))')).toEqual([
			t('('),
			{ type: 'link', href: 'https://example.org/x', children: [t('a')] },
			t(')')
		]);
	});

	it('keeps the words of a bracket pair that is not a web address', () => {
		expect(parseInline('see [note](p. 45) here')).toEqual([t('see [note](p. 45) here')]);
		expect(parseInline('[x](javascript:alert(1)) [](https://example.org)')).toEqual([
			t('[x](javascript:alert(1)) [](https://example.org)')
		]);
	});

	it('nests bold and italic', () => {
		expect(parseInline('***both***')).toEqual([em(strong(t('both')))]);
		expect(parseInline('*em with **strong** inside*')).toEqual([
			em(t('em with '), strong(t('strong')), t(' inside'))
		]);
		expect(parseInline('**bold with *em* inside**')).toEqual([
			strong(t('bold with '), em(t('em')), t(' inside'))
		]);
		expect(parseInline('**a *b***')).toEqual([strong(t('a '), em(t('b')))]);
		// A third mark after bold opens the next italic; it is not part of the bold.
		expect(parseInline('**a***b*')).toEqual([strong(t('a')), em(t('b'))]);
		expect(parseInline('**bold***')).toEqual([strong(t('bold')), t('*')]);
		expect(parseInline('***a** b*')).toEqual([em(strong(t('a')), t(' b'))]);
		expect(parseInline('***a* b**')).toEqual([strong(em(t('a')), t(' b'))]);
		expect(parseInline('2 ** 3 and ____')).toEqual([t('2 ** 3 and ____')]);
	});

	it('keeps a backslash that ends a note and still breaks on one that ends a line', () => {
		expect(parseMarkdown('a\\')).toEqual([{ type: 'paragraph', children: [t('a\\')] }]);
		expect(parseMarkdown('- path C:\\')).toMatchObject([{ type: 'list', items: [[t('path C:\\')]] }]);
		expect(parseMarkdown('a\\\nb')).toEqual([
			{ type: 'paragraph', children: [t('a'), { type: 'break' }, t('b')] }
		]);
	});
});

describe('hostile input', () => {
	const SAFE = /^(https?:\/\/|mailto:)\S+$/i;
	const INLINE_TYPES = ['text', 'strong', 'em', 'code', 'link', 'break'];
	const BLOCK_TYPES = ['heading', 'paragraph', 'quote', 'list', 'code', 'rule'];

	// Walks the whole tree: only known node kinds, and every link is a web or mail address. It
	// throws instead of calling expect on each node, because the trees here run to many thousands.
	const must = (ok: boolean, what: string) => {
		if (!ok) throw new Error(what);
	};
	function checkInline(xs: Inline[]): void {
		for (const x of xs) {
			must(INLINE_TYPES.includes(x.type), `unknown inline node ${x.type}`);
			if (x.type === 'link') must(SAFE.test(x.href), `unsafe link ${x.href}`);
			if (x.type === 'link' || x.type === 'strong' || x.type === 'em') checkInline(x.children);
		}
	}
	function checkBlocks(bs: Block[]): void {
		for (const b of bs) {
			must(BLOCK_TYPES.includes(b.type), `unknown block ${b.type}`);
			if (b.type === 'heading' || b.type === 'paragraph') checkInline(b.children);
			else if (b.type === 'quote') checkBlocks(b.children);
			else if (b.type === 'list') b.items.forEach(checkInline);
		}
	}

	const PIECES = [
		'#',
		'# ',
		'###### ',
		'>',
		'> ',
		'-',
		'- ',
		'1. ',
		'9) ',
		'```',
		'~~~',
		'---',
		'***',
		'___',
		'*',
		'**',
		'_',
		'__',
		'`',
		'[',
		']',
		'(',
		')',
		'](',
		'\\',
		'  ',
		' ',
		'\t',
		'\n',
		'\n\n',
		'\r',
		' ',
		' ',
		' ',
		'\u0000',
		'﻿',
		'a',
		'word',
		'בְּרִית',
		'😀',
		'<script>',
		'&lt;',
		'https://example.org/x',
		'javascript:alert(1)',
		'data:text/html,x',
		'mailto:a@b.test',
		'[a](https://example.org/(x))',
		'[a](javascript:x)',
		'[a](JaVaScRiPt:x)',
		'[a]( https://x)'
	];

	it('ends quickly and never throws on generated input (deterministic)', () => {
		// A fixed linear congruential generator, so every run sees the same notes.
		let seed = 0x5eed;
		const next = (n: number) => {
			seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
			return seed % n;
		};
		const started = performance.now();
		for (let n = 0; n < 400; n++) {
			let source = '';
			const length = 1 + next(120);
			for (let k = 0; k < length; k++) {
				const piece = PIECES[next(PIECES.length)];
				source += next(12) === 0 ? piece.repeat(1 + next(40)) : piece;
			}
			checkBlocks(parseMarkdown(source));
			checkInline(parseInline(source));
		}
		expect(performance.now() - started).toBeLessThan(5000);
	});

	it('ends quickly on long runs of every mark', () => {
		const n = 20_000;
		const runs = [
			...PIECES.map((p) => p.repeat(n)),
			'*_'.repeat(n) + 'x' + '_*'.repeat(n),
			'[a]('.repeat(n),
			'[a](https://x/' + '('.repeat(n),
			'*a **b '.repeat(n),
			'**a *b '.repeat(n),
			// A triple opener closed by a double: the italic search fails from every run.
			'***a** '.repeat(n),
			'**a** ***b** '.repeat(n),
			'___a__ '.repeat(n),
			'**a *b***c '.repeat(n),
			'> '.repeat(n) + 'x\n'.repeat(50),
			'- a\n  b\n'.repeat(n),
			'# ' + '#'.repeat(n) + ' x ' + '#'.repeat(n)
		];
		for (const source of runs) {
			const started = performance.now();
			const blocks = parseMarkdown(source);
			expect(performance.now() - started, JSON.stringify(source.slice(0, 24))).toBeLessThan(1000);
			checkBlocks(blocks);
		}
	});
});
