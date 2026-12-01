// Where each card of the Scripture Echoes family tree sits (Subphase 4.3).
//
// A plain tidy-tree: every subtree takes the room its leaves need, and a parent sits centred over
// its children, so cards never overlap and branches never cross. Pure arithmetic, no DOM.

export type Orientation = 'top-down' | 'left-to-right';

export const CARD_WIDTH = 260;
export const CARD_HEIGHT = 128;

/** Space between siblings, and between one generation and the next, for each orientation. */
const GAPS: Record<Orientation, { sibling: number; level: number }> = {
	'top-down': { sibling: 36, level: 84 },
	'left-to-right': { sibling: 28, level: 110 }
};

export interface TreeShape {
	id: string;
	children: TreeShape[];
}

export interface Box {
	id: string;
	/** Top-left corner. */
	x: number;
	y: number;
	/** 0 for the root, 1 for its children; -1 for an origin above it. */
	level: number;
}

export interface Connector {
	from: string;
	to: string;
	/** SVG path from the parent's edge to the child's. */
	path: string;
}

export interface TreeLayout {
	orientation: Orientation;
	boxes: Box[];
	connectors: Connector[];
	width: number;
	height: number;
}

/**
 * Lays out the tree below `root`, and `origins` in one row before it (above, or to the left).
 * Coordinates start at 0,0 and every box is CARD_WIDTH × CARD_HEIGHT.
 */
export function layoutTree(
	root: TreeShape,
	orientation: Orientation,
	origins: readonly string[] = []
): TreeLayout {
	const down = orientation === 'top-down';
	const { sibling, level: levelGap } = GAPS[orientation];
	// "Breadth" runs across siblings; "depth" runs from one generation to the next.
	const breadth = down ? CARD_WIDTH : CARD_HEIGHT;
	const depthStep = (down ? CARD_HEIGHT : CARD_WIDTH) + levelGap;

	// Room each subtree needs across, worked out leaves first. Iterative, so a long chain cannot
	// overflow the stack.
	const span = new Map<TreeShape, number>();
	const order: TreeShape[] = [];
	const seen = new Set<string>();
	const stack: TreeShape[] = [root];
	while (stack.length) {
		const node = stack.pop()!;
		// A repeated id would put two cards in one place; the first wins.
		if (seen.has(node.id)) continue;
		seen.add(node.id);
		order.push(node);
		for (const child of node.children) stack.push(child);
	}
	const kids = (node: TreeShape) => node.children.filter((c) => span.has(c));
	for (let i = order.length - 1; i >= 0; i--) {
		const node = order[i];
		const children = kids(node);
		const inner =
			children.reduce((sum, c) => sum + span.get(c)!, 0) + sibling * Math.max(0, children.length - 1);
		span.set(node, Math.max(breadth, inner));
	}

	// Positions, parents first: each child gets its slice of the parent's span, in order.
	const across = new Map<string, number>();
	const levels = new Map<string, number>();
	const parentOf = new Map<string, string>();
	const queue: { node: TreeShape; start: number; level: number }[] = [{ node: root, start: 0, level: 0 }];
	while (queue.length) {
		const { node, start, level } = queue.shift()!;
		const own = span.get(node)!;
		across.set(node.id, start + (own - breadth) / 2);
		levels.set(node.id, level);
		const children = kids(node);
		const inner =
			children.reduce((sum, c) => sum + span.get(c)!, 0) + sibling * Math.max(0, children.length - 1);
		let cursor = start + (own - inner) / 2;
		for (const child of children) {
			parentOf.set(child.id, node.id);
			queue.push({ node: child, start: cursor, level: level + 1 });
			cursor += span.get(child)! + sibling;
		}
	}

	// Origins: one row before the root, centred on it.
	const before = origins.filter((id, i) => !across.has(id) && origins.indexOf(id) === i);
	const rootAcross = across.get(root.id)!;
	const rowSpan = before.length * breadth + sibling * Math.max(0, before.length - 1);
	before.forEach((id, i) => {
		across.set(id, rootAcross + breadth / 2 - rowSpan / 2 + i * (breadth + sibling));
		levels.set(id, -1);
	});

	// Shift everything so the smallest coordinate is 0 on both axes.
	const minAcross = Math.min(...across.values());
	const minLevel = before.length ? -1 : 0;
	const place = (id: string): { x: number; y: number } => {
		const a = across.get(id)! - minAcross;
		const d = (levels.get(id)! - minLevel) * depthStep;
		return down ? { x: a, y: d } : { x: d, y: a };
	};

	const boxes: Box[] = [...across.keys()].map((id) => ({ id, ...place(id), level: levels.get(id)! }));
	const link = (fromId: string, toId: string): Connector => {
		const a = place(fromId);
		const b = place(toId);
		if (down) {
			const x0 = a.x + CARD_WIDTH / 2;
			const y0 = a.y + CARD_HEIGHT;
			const x1 = b.x + CARD_WIDTH / 2;
			const y1 = b.y;
			const mid = (y0 + y1) / 2;
			return { from: fromId, to: toId, path: `M ${x0} ${y0} C ${x0} ${mid}, ${x1} ${mid}, ${x1} ${y1}` };
		}
		const x0 = a.x + CARD_WIDTH;
		const y0 = a.y + CARD_HEIGHT / 2;
		const x1 = b.x;
		const y1 = b.y + CARD_HEIGHT / 2;
		const mid = (x0 + x1) / 2;
		return { from: fromId, to: toId, path: `M ${x0} ${y0} C ${mid} ${y0}, ${mid} ${y1}, ${x1} ${y1}` };
	};
	const connectors: Connector[] = [
		...before.map((id) => link(id, root.id)),
		...[...parentOf].map(([child, parent]) => link(parent, child))
	];

	const maxAcross = Math.max(...boxes.map((b) => (down ? b.x : b.y))) + breadth;
	const maxDepth = Math.max(...boxes.map((b) => (down ? b.y : b.x))) + (down ? CARD_HEIGHT : CARD_WIDTH);
	return {
		orientation,
		boxes,
		connectors,
		width: down ? maxAcross : maxDepth,
		height: down ? maxDepth : maxAcross
	};
}

export interface View {
	x: number;
	y: number;
	zoom: number;
}

export const MIN_ZOOM = 0.2;
export const MAX_ZOOM = 2;
export const clampZoom = (zoom: number): number => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));

/** The pan and zoom that show the whole layout, centred, never enlarged past full size. */
export function fitView(
	layout: { width: number; height: number },
	viewport: { width: number; height: number },
	pad = 32
): View {
	const zoom = clampZoom(
		Math.min(1, (viewport.width - pad * 2) / layout.width, (viewport.height - pad * 2) / layout.height)
	);
	return {
		zoom,
		x: (viewport.width - layout.width * zoom) / 2,
		y: (viewport.height - layout.height * zoom) / 2
	};
}

/** Zooms about a point of the viewport (the pointer), so what is under it stays under it. */
export function zoomAt(view: View, factor: number, point: { x: number; y: number }): View {
	const zoom = clampZoom(view.zoom * factor);
	const ratio = zoom / view.zoom;
	return { zoom, x: point.x - (point.x - view.x) * ratio, y: point.y - (point.y - view.y) * ratio };
}

/** The pan that brings a box to the middle of the viewport at the current zoom. */
export function centreOn(
	box: { x: number; y: number },
	view: View,
	viewport: { width: number; height: number }
): View {
	return {
		zoom: view.zoom,
		x: viewport.width / 2 - (box.x + CARD_WIDTH / 2) * view.zoom,
		y: viewport.height / 2 - (box.y + CARD_HEIGHT / 2) * view.zoom
	};
}
