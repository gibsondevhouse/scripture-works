// A small Markdown reader for study notes (Subphase 3.4, PS-12).
//
// It turns a note into a tree of plain values, and Markdown.svelte draws that tree with ordinary
// elements. No string is ever handed to the page as HTML, so whatever a note contains (including
// pasted `<script>` tags) is shown as text, and there is nothing to sanitise afterwards. Links keep
// only http, https and mailto addresses; anything else is shown as its text.
//
// Covered: headings (#, ##, ###), paragraphs, line breaks, block quotes, bulleted and numbered
// lists, fenced code, rules, **bold**, *italic*, `code` and [links](https://…).

export type Inline =
	| { type: 'text'; text: string }
	| { type: 'strong'; children: Inline[] }
	| { type: 'em'; children: Inline[] }
	| { type: 'code'; text: string }
	| { type: 'link'; href: string; children: Inline[] }
	| { type: 'break' };

export type Block =
	| { type: 'heading'; level: 1 | 2 | 3; children: Inline[] }
	| { type: 'paragraph'; children: Inline[] }
	| { type: 'quote'; children: Block[] }
	| { type: 'list'; ordered: boolean; start: number; items: Inline[][] }
	| { type: 'code'; text: string }
	| { type: 'rule' };

const SAFE_HREF = /^(https?:\/\/|mailto:)[^\s]+$/i;

/** Whether a link may be followed: only web and mail addresses, never script or data URLs. */
export function safeHref(raw: string): string | null {
	const href = raw.trim();
	return SAFE_HREF.test(href) ? href : null;
}

// Marks may nest (bold inside italic inside a link), and each level is read by calling parseInline
// again. A note that nests them hundreds deep is not prose, so past this depth the rest is shown as
// typed. This keeps both the reader and the drawing in Markdown.svelte off the stack limit.
const MAX_INLINE_DEPTH = 12;
// The same cap for block quotes inside block quotes.
const MAX_QUOTE_DEPTH = 8;
// No real address is longer than this; the cap keeps a line of unclosed "(" from being rescanned.
const MAX_HREF_LENGTH = 2048;

/** How many times `ch` repeats from `at`. */
function runLength(src: string, at: number, ch: string): number {
	let n = 0;
	while (src[at + n] === ch) n++;
	return n;
}

/**
 * Where the italic opened just before `from` closes: the next lone `ch`. A doubled mark on the way
 * opens bold, so its whole span is stepped over and `*a **b** c*` closes at the last star.
 */
function findEmClose(src: string, from: number, ch: string): number {
	let j = from;
	while (j < src.length) {
		if (src[j] === '\\') {
			j += 2;
			continue;
		}
		if (src[j] !== ch) {
			j++;
			continue;
		}
		const n = runLength(src, j, ch);
		if (n === 1) return j;
		const k = src.indexOf(ch + ch, j + n);
		// No pair closes this one, so it is text. (No later run can be doubled either, so this
		// search is not repeated.)
		if (k < 0) j += n;
		else j = k + Math.min(n, runLength(src, k, ch));
	}
	return -1;
}

/**
 * Whether `s` (the inside of a bold span) opens an italic it does not close, as `a *b` does. Only
 * then does the bold's closing run owe one of its marks to that italic.
 */
function hasOpenEm(s: string, ch: string): boolean {
	let j = 0;
	while (j < s.length) {
		if (s[j] === '\\') {
			j += 2;
			continue;
		}
		if (s[j] !== ch) {
			j++;
			continue;
		}
		const n = runLength(s, j, ch);
		// The same test parseInline uses for an italic opener.
		const opener = n === 1 && s[j + 1] !== ' ' && !(ch === '_' && /\w/.test(s[j - 1] ?? ''));
		if (!opener) {
			j += n;
			continue;
		}
		const close = findEmClose(s, j + 1, ch);
		if (close < 0) return true;
		j = close + 1;
	}
	return false;
}

/**
 * Reads `[label](address)` starting at the `[` at `at`, or returns null when it is not a link that
 * may be followed. The label ends at this bracket's own `]`, and the address may hold balanced
 * parentheses, as in `…/Covenant_(biblical)`.
 */
function readLink(src: string, at: number): { label: string; href: string; end: number } | null {
	let j = at + 1;
	while (j < src.length && src[j] !== ']') {
		// Another "[" first means this one was only a bracket in the sentence.
		if (src[j] === '[') return null;
		j += src[j] === '\\' ? 2 : 1;
	}
	if (j >= src.length || j === at + 1 || src[j + 1] !== '(') return null;
	const start = j + 2;
	const limit = Math.min(src.length, start + MAX_HREF_LENGTH);
	let open = 0;
	for (let k = start; k < limit; k++) {
		const c = src[k];
		// An address has no spaces: "[note](p. 45)" is a sentence, not a link. (Rarer kinds of
		// space are turned away by safeHref below.)
		if (c === ' ' || c === '\t') return null;
		if (c === '(') open++;
		else if (c === ')') {
			if (open === 0) {
				const href = safeHref(src.slice(start, k));
				return href ? { label: src.slice(at + 1, j), href, end: k + 1 } : null;
			}
			open--;
		}
	}
	return null;
}

export function parseInline(src: string, depth = 0): Inline[] {
	if (depth >= MAX_INLINE_DEPTH) return src ? [{ type: 'text', text: src }] : [];
	const out: Inline[] = [];
	let text = '';
	const flush = () => {
		if (text) out.push({ type: 'text', text });
		text = '';
	};
	// Once a closing mark is not found it will not be found from further along either. Remembering
	// that stops a long line of unclosed marks from being searched to its end again and again.
	const missing = new Set<string>();
	let i = 0;
	while (i < src.length) {
		const ch = src[i];
		// A backslash keeps the next mark as text.
		if (ch === '\\' && i + 1 < src.length && /[\\`*_[\]()#>-]/.test(src[i + 1])) {
			text += src[i + 1];
			i += 2;
			continue;
		}
		if (ch === '`' && !missing.has(ch)) {
			const end = src.indexOf('`', i + 1);
			if (end < 0) missing.add(ch);
			if (end > i + 1) {
				flush();
				out.push({ type: 'code', text: src.slice(i + 1, end) });
				i = end + 1;
				continue;
			}
		}
		if (ch === '*' || ch === '_') {
			const run = runLength(src, i, ch);
			// An underscore inside a word (snake_case) is not emphasis.
			const wordInside = ch === '_' && /\w/.test(src[i - 1] ?? '');
			// One mark is italic. Three is italic around bold, when a lone closing mark follows.
			if ((run === 1 || run === 3) && !wordInside && src[i + 1] !== ' ' && !missing.has('em' + ch)) {
				const end = findEmClose(src, i + 1, ch);
				// Remembered like the other marks, or a line of `***a** ` is searched to its end from
				// every run. The mark then falls through to bold, whose inside is read afresh.
				if (end < 0) missing.add('em' + ch);
				if (end > i + 1) {
					flush();
					out.push({ type: 'em', children: parseInline(src.slice(i + 1, end), depth + 1) });
					i = end + 1;
					continue;
				}
			}
			if (run >= 2 && !missing.has(ch + ch)) {
				let end = src.indexOf(ch + ch, i + run);
				if (end < 0) missing.add(ch + ch);
				else {
					// Close on the last two of a longer run when the first mark closes an italic opened
					// inside, so `**a *b***` keeps its italic whole. Otherwise the extra mark belongs to
					// what follows, as in `**a***b*`.
					if (src[end + 2] === ch && hasOpenEm(src.slice(i + 2, end), ch)) {
						while (src[end + 2] === ch) end++;
					}
					flush();
					out.push({ type: 'strong', children: parseInline(src.slice(i + 2, end), depth + 1) });
					i = end + 2;
					continue;
				}
			}
			// Unmatched marks stay as typed.
			text += src.slice(i, i + run);
			i += run;
			continue;
		}
		if (ch === '[') {
			// Anything that is not a followable link stays as the author's words, brackets and all.
			const link = readLink(src, i);
			if (link) {
				flush();
				out.push({ type: 'link', href: link.href, children: parseInline(link.label, depth + 1) });
				i = link.end;
				continue;
			}
		}
		text += ch;
		i++;
	}
	flush();
	return out;
}

/** Inline content of several source lines, joined by spaces; a line ending in two spaces breaks. */
function inlineLines(lines: string[]): Inline[] {
	const out: Inline[] = [];
	lines.forEach((line, n) => {
		const last = n === lines.length - 1;
		// Plain string checks, not `$`-anchored patterns: those retry from every space in a long run.
		const slash = line.endsWith('\\');
		const hard = !last && (slash || line.endsWith('  '));
		// The backslash is only a mark when it makes a break; ending a note ("C:\\") it is text.
		out.push(...parseInline((slash && !last ? line.slice(0, -1) : line).trim()));
		if (!last) out.push(hard ? { type: 'break' } : { type: 'text', text: ' ' });
	});
	return out;
}

/** A heading's words, without the optional closing `##`. */
function headingText(raw: string): string {
	const s = raw.trimEnd();
	let end = s.length;
	while (end > 0 && s[end - 1] === '#') end--;
	const closing = end < s.length && (end === 0 || s[end - 1] === ' ' || s[end - 1] === '\t');
	return (closing ? s.slice(0, end) : s).trim();
}

const LIST_ITEM = /^\s*([-*+]|(\d{1,9})[.)])\s+(.*)$/;

export function parseMarkdown(source: string, depth = 0): Block[] {
	// U+2028 and U+2029 end a line as well: the patterns below read one line at a time.
	const lines = source.replace(/\r\n?|[\u2028\u2029]/g, '\n').split('\n');
	const blocks: Block[] = [];
	let i = 0;
	// Every branch below moves `i` forward by at least one line, so this loop always ends.
	while (i < lines.length) {
		const line = lines[i];
		if (!line.trim()) {
			i++;
			continue;
		}
		const fence = /^\s*(```|~~~)/.exec(line);
		if (fence) {
			const body: string[] = [];
			i++;
			while (i < lines.length && !lines[i].trim().startsWith(fence[1])) body.push(lines[i++]);
			i++;
			blocks.push({ type: 'code', text: body.join('\n') });
			continue;
		}
		// Only the opening marks are matched here; the closing ones are trimmed by hand, because a
		// pattern that hunts for them backtracks badly on a long run of spaces.
		const heading = /^\s*(#{1,6})\s+(.*)$/.exec(line);
		if (heading) {
			const level = Math.min(heading[1].length, 3) as 1 | 2 | 3;
			blocks.push({ type: 'heading', level, children: parseInline(headingText(heading[2])) });
			i++;
			continue;
		}
		if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
			blocks.push({ type: 'rule' });
			i++;
			continue;
		}
		if (/^\s*>/.test(line)) {
			const inner: string[] = [];
			while (i < lines.length && /^\s*>/.test(lines[i])) inner.push(lines[i++].replace(/^\s*>\s?/, ''));
			// Quotes inside quotes are read to a fixed depth; anything deeper is shown as typed.
			blocks.push({
				type: 'quote',
				children:
					depth + 1 < MAX_QUOTE_DEPTH
						? parseMarkdown(inner.join('\n'), depth + 1)
						: [{ type: 'paragraph', children: [{ type: 'text', text: inner.join(' ').trim() }] }]
			});
			continue;
		}
		const first = LIST_ITEM.exec(line);
		if (first) {
			const ordered = first[2] !== undefined;
			const items: string[][] = [];
			while (i < lines.length) {
				const m = LIST_ITEM.exec(lines[i]);
				if (m && (m[2] !== undefined) === ordered) {
					items.push([m[3]]);
					i++;
				} else if (lines[i].trim() && /^\s{2,}/.test(lines[i]) && items.length) {
					// An indented line continues the item above.
					items[items.length - 1].push(lines[i++].trim());
				} else break;
			}
			blocks.push({
				type: 'list',
				ordered,
				start: ordered ? Number(first[2]) : 1,
				items: items.map(inlineLines)
			});
			continue;
		}
		// Nothing above claimed this line, so it opens a paragraph whatever it looks like. Taking it
		// unconditionally is what guarantees the loop moves on.
		const para: string[] = [lines[i++]];
		while (
			i < lines.length &&
			lines[i].trim() &&
			!/^\s*(#{1,6}\s|>|```|~~~)/.test(lines[i]) &&
			!LIST_ITEM.test(lines[i])
		) {
			para.push(lines[i++]);
		}
		blocks.push({ type: 'paragraph', children: inlineLines(para) });
	}
	return blocks;
}
