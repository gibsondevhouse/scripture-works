import { describe, expect, it } from 'vitest';
import {
	CARD_HEIGHT,
	CARD_WIDTH,
	MAX_ZOOM,
	MIN_ZOOM,
	centreOn,
	fitView,
	layoutTree,
	zoomAt,
	type Box,
	type TreeShape
} from './tree-layout.js';

const leaf = (id: string): TreeShape => ({ id, children: [] });
const tree: TreeShape = {
	id: 'root',
	children: [
		{ id: 'a', children: [leaf('a1'), leaf('a2'), leaf('a3')] },
		leaf('b'),
		{ id: 'c', children: [leaf('c1')] }
	]
};

function overlaps(a: Box, b: Box): boolean {
	return (
		a.x < b.x + CARD_WIDTH && b.x < a.x + CARD_WIDTH && a.y < b.y + CARD_HEIGHT && b.y < a.y + CARD_HEIGHT
	);
}
function expectNoOverlap(boxes: Box[]) {
	for (let i = 0; i < boxes.length; i++) {
		for (let j = i + 1; j < boxes.length; j++) {
			expect(overlaps(boxes[i], boxes[j]), `${boxes[i].id} over ${boxes[j].id}`).toBe(false);
		}
	}
}
const at = (boxes: Box[], id: string) => boxes.find((b) => b.id === id)!;

describe('tree layout', () => {
	it('lays generations out in rows, top down, with no card over another', () => {
		const l = layoutTree(tree, 'top-down');
		expect(l.boxes).toHaveLength(8);
		expectNoOverlap(l.boxes);
		expect(at(l.boxes, 'root').y).toBe(0);
		expect(at(l.boxes, 'a').y).toBe(CARD_HEIGHT + 84);
		expect(at(l.boxes, 'a1').y).toBe(2 * (CARD_HEIGHT + 84));
		// Siblings keep their order, with the gap between them.
		expect(at(l.boxes, 'a2').x - at(l.boxes, 'a1').x).toBe(CARD_WIDTH + 36);
		expect(at(l.boxes, 'a').x).toBeLessThan(at(l.boxes, 'b').x);
		expect(at(l.boxes, 'b').x).toBeLessThan(at(l.boxes, 'c').x);
	});

	it('centres a parent over its children', () => {
		const l = layoutTree(tree, 'top-down');
		const centre = (id: string) => at(l.boxes, id).x + CARD_WIDTH / 2;
		expect(centre('a')).toBeCloseTo((centre('a1') + centre('a3')) / 2, 6);
		expect(centre('c')).toBeCloseTo(centre('c1'), 6);
		expect(centre('root')).toBeCloseTo((at(l.boxes, 'a1').x + at(l.boxes, 'c').x + CARD_WIDTH) / 2, 6);
	});

	it('turns on its side for left to right', () => {
		const l = layoutTree(tree, 'left-to-right');
		expectNoOverlap(l.boxes);
		expect(at(l.boxes, 'root').x).toBe(0);
		expect(at(l.boxes, 'a').x).toBe(CARD_WIDTH + 110);
		expect(at(l.boxes, 'a2').y - at(l.boxes, 'a1').y).toBe(CARD_HEIGHT + 28);
		expect(l.width).toBe(3 * CARD_WIDTH + 2 * 110);
	});

	it('starts at 0,0 and reports the room it takes', () => {
		for (const orientation of ['top-down', 'left-to-right'] as const) {
			const l = layoutTree(tree, orientation, ['o1', 'o2', 'o3', 'o4', 'o5', 'o6', 'o7']);
			expect(Math.min(...l.boxes.map((b) => b.x))).toBe(0);
			expect(Math.min(...l.boxes.map((b) => b.y))).toBe(0);
			expect(Math.max(...l.boxes.map((b) => b.x)) + CARD_WIDTH).toBe(l.width);
			expect(Math.max(...l.boxes.map((b) => b.y)) + CARD_HEIGHT).toBe(l.height);
			expectNoOverlap(l.boxes);
		}
	});

	it('puts origins in one row before the root, centred on it', () => {
		const l = layoutTree(tree, 'top-down', ['o1', 'o2']);
		const root = at(l.boxes, 'root');
		expect(at(l.boxes, 'o1').level).toBe(-1);
		expect(at(l.boxes, 'o1').y).toBe(0);
		expect(root.y).toBe(CARD_HEIGHT + 84);
		expect((at(l.boxes, 'o1').x + at(l.boxes, 'o2').x + CARD_WIDTH) / 2).toBeCloseTo(
			root.x + CARD_WIDTH / 2,
			6
		);
		expect(l.connectors.filter((c) => c.to === 'root').map((c) => c.from)).toEqual(['o1', 'o2']);
	});

	it('joins every card but the root to its parent with a curve between their facing edges', () => {
		const l = layoutTree(tree, 'top-down');
		expect(l.connectors).toHaveLength(7);
		const c = l.connectors.find((x) => x.to === 'a1')!;
		const parent = at(l.boxes, 'a');
		const child = at(l.boxes, 'a1');
		expect(c.from).toBe('a');
		expect(c.path.startsWith(`M ${parent.x + CARD_WIDTH / 2} ${parent.y + CARD_HEIGHT} C`)).toBe(true);
		expect(c.path.endsWith(`${child.x + CARD_WIDTH / 2} ${child.y}`)).toBe(true);
		const side = layoutTree(tree, 'left-to-right').connectors.find((x) => x.to === 'a1')!;
		expect(side.path).toMatch(/^M \d+(\.\d+)? \d+(\.\d+)? C /);
	});

	it('draws a repeated id once, and a lone root alone', () => {
		const l = layoutTree({ id: 'r', children: [leaf('x'), leaf('x'), leaf('r')] }, 'top-down', [
			'x',
			'o',
			'o'
		]);
		expect(l.boxes.map((b) => b.id).sort()).toEqual(['o', 'r', 'x']);
		const alone = layoutTree(leaf('only'), 'top-down');
		expect(alone.boxes).toEqual([{ id: 'only', x: 0, y: 0, level: 0 }]);
		expect(alone.connectors).toEqual([]);
		expect([alone.width, alone.height]).toEqual([CARD_WIDTH, CARD_HEIGHT]);
	});

	it('handles a wide and a deep tree', () => {
		const wide: TreeShape = { id: 'r', children: Array.from({ length: 120 }, (_, i) => leaf(`n${i}`)) };
		const l = layoutTree(wide, 'top-down');
		expect(l.width).toBe(120 * CARD_WIDTH + 119 * 36);
		let deep: TreeShape = leaf('d0');
		for (let i = 1; i < 5000; i++) deep = { id: `d${i}`, children: [deep] };
		expect(layoutTree(deep, 'left-to-right').boxes).toHaveLength(5000);
	});
});

describe('pan and zoom', () => {
	const viewport = { width: 1000, height: 600 };

	it('fits the whole tree in view, centred, and never enlarges it', () => {
		const big = fitView({ width: 4000, height: 1000 }, viewport);
		expect(big.zoom).toBeCloseTo((1000 - 64) / 4000, 6);
		expect(big.x).toBeCloseTo(32, 6);
		expect(big.y).toBeCloseTo((600 - 1000 * big.zoom) / 2, 6);
		const small = fitView({ width: 260, height: 128 }, viewport);
		expect(small.zoom).toBe(1);
		expect(small.x).toBe(370);
		expect(fitView({ width: 1e6, height: 1e6 }, viewport).zoom).toBe(MIN_ZOOM);
	});

	it('zooms about the pointer and stays within its limits', () => {
		const view = { x: 100, y: 50, zoom: 1 };
		const point = { x: 400, y: 300 };
		const closer = zoomAt(view, 1.5, point);
		// The spot under the pointer is the same spot of the tree before and after.
		expect((point.x - closer.x) / closer.zoom).toBeCloseTo((point.x - view.x) / view.zoom, 6);
		expect((point.y - closer.y) / closer.zoom).toBeCloseTo((point.y - view.y) / view.zoom, 6);
		expect(zoomAt(view, 100, point).zoom).toBe(MAX_ZOOM);
		expect(zoomAt(view, 0.0001, point).zoom).toBe(MIN_ZOOM);
	});

	it('brings a card to the middle', () => {
		const view = centreOn({ x: 1000, y: 400 }, { x: 0, y: 0, zoom: 0.5 }, viewport);
		expect(view.zoom).toBe(0.5);
		expect(view.x + (1000 + CARD_WIDTH / 2) * 0.5).toBeCloseTo(500, 6);
		expect(view.y + (400 + CARD_HEIGHT / 2) * 0.5).toBeCloseTo(300, 6);
	});
});
