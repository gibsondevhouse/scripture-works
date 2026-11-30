// Places the top-five partner name tags above their bars on the Bible atlas shelf so none cover
// a bar or another tag. Kept separate from Atlas.svelte to keep the component focused on rendering.

import { bible } from '#lib/bible.js';

export interface ShelfTag {
	book: number;
	name: string;
	x: number;
	y: number;
	w: number;
	cx: number;
	foot: number;
	lx: number;
}

export const TAG_HEIGHT = 18;
const GAP = 3;
const HEADROOM = 12;

let ink: CanvasRenderingContext2D | null = null;
/** A text measurer in the page's own font, looked up once per placing rather than once per tag. */
function textMeasurer(): (text: string) => number {
	ink ??= document.createElement('canvas').getContext('2d');
	const context = ink;
	if (!context) return (text) => text.length * 6.5;
	context.font = `500 11px ${getComputedStyle(document.body).fontFamily}`;
	return (text) => context.measureText(text).width;
}

export function placeShelfTags(
	shown: number | null,
	sw: number,
	sh: number,
	heights: { h: number }[],
	partners: { book: number }[]
): ShelfTag[] {
	if (shown === null || !sw || !sh) return [];
	const N = bible.length;
	const col = sw / N;
	const topOf = (i: number) => sh * (1 - Math.max(heights[i].h, 0.6) / 100);
	const clash = (
		a: { x: number; y: number; w: number; h: number },
		b: { x: number; y: number; w: number; h: number }
	) => a.x < b.x + b.w + GAP && b.x < a.x + a.w + GAP && a.y < b.y + b.h + GAP && b.y < a.y + a.h + GAP;

	// The shown book's own bar is kept clear, so its lit top is never covered.
	const taken = [{ x: shown * col, y: topOf(shown) - GAP, w: col, h: sh }];
	const out: ShelfTag[] = [];
	const measureText = textMeasurer();

	/** The lowest clear place for a tag `w` wide starting at `x`, or null if it would reach the key. */
	const place = (x: number, w: number, foot: number) => {
		let clear = foot;
		for (
			let i = Math.max(0, Math.floor(x / col));
			i <= Math.min(N - 1, Math.floor((x + w - 0.01) / col));
			i++
		)
			clear = Math.min(clear, topOf(i));
		const box = { x, y: clear - 5 - TAG_HEIGHT, w, h: TAG_HEIGHT };
		for (let moved = true; moved;) {
			moved = false;
			for (const t of taken) {
				if (clash(box, t)) {
					box.y = t.y - TAG_HEIGHT - GAP;
					moved = true;
				}
			}
		}
		return box.y < -HEADROOM ? null : box;
	};

	for (const p of partners) {
		const name = bible[p.book].name;
		const w = Math.ceil(measureText(name)) + 12;
		const cx = (p.book + 0.5) * col;
		const foot = topOf(p.book);
		const home = cx - w / 2;
		let box = null;
		for (let step = 0; !box && step <= 6; step++) {
			for (const dx of step ? [step * col, -step * col] : [0]) {
				const x = Math.max(0, Math.min(sw - w, home + dx));
				box = place(x, w, foot);
				if (box) break;
			}
		}
		if (!box) continue;
		taken.push(box);
		const lx = Math.max(box.x + 6, Math.min(box.x + w - 6, cx));
		out.push({ book: p.book, name, x: box.x, y: box.y, w, cx, foot, lx });
	}
	return out;
}
