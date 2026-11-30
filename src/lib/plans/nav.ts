// Where the workspace is, read from and written to the address. Plans and the Echoes timeline have
// addresses of their own, apart from the chapter being read, so a link to a plan carries no one's
// reading place and can be shared as it is:
//
//   /app/<book>/<chapter>                  The reader
//   /app/plans                             Your plans
//   /app/plans/discover[?shelf=<shelf>]    The library, optionally one shelf
//   /app/plans/discover/<template id>      A library plan's page
//   /app/plans/<uuid>                      One of the reader's own plans
//   /app/plans/new[?from=<template id>]    The plan builder, optionally filled in from a library plan
//   /app/plans/study                       The study queue
//   /app/echoes                            The Echoes timeline

import { SHELVES, templateById, type Shelf } from './catalog.js';

export type WorkspaceView = 'reader' | 'plan' | 'echoes';

export type PlansSection =
	| { kind: 'yours' }
	| { kind: 'discover'; shelf: Shelf | 'all' }
	| { kind: 'template'; id: string }
	| { kind: 'plan'; id: string }
	| { kind: 'create'; from?: string }
	| { kind: 'study' };

export const PLANS_ROOT = '/app/plans';
export const ECHOES_PATH = '/app/echoes';

/** What each part of the workspace is called, wherever a link to it appears (CC-002-04). */
export const VIEW_LABELS: Record<WorkspaceView, string> = {
	reader: 'Reader',
	plan: 'Plans',
	echoes: 'Echoes'
};

/** The Plans screens, in order, for the sidebar and the Plans tabs alike. */
export const PLAN_SECTIONS: readonly {
	label: string;
	section: PlansSection;
	/** The screens that count as this one for marking it current. */
	match: readonly PlansSection['kind'][];
}[] = [
	{ label: 'Your plans', section: { kind: 'yours' }, match: ['yours', 'plan'] },
	{ label: 'Discover', section: { kind: 'discover', shelf: 'all' }, match: ['discover', 'template'] },
	{ label: 'Create a plan', section: { kind: 'create' }, match: ['create'] },
	{ label: 'Study queue', section: { kind: 'study' }, match: ['study'] }
];

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const shelfIds = new Set<string>(SHELVES.map((s) => s.id));

type Address = { pathname: string; searchParams: Pick<URLSearchParams, 'get'> };

function under(pathname: string, root: string): boolean {
	return pathname === root || pathname.startsWith(`${root}/`);
}

/** Takes `page.url` (read-only search params) as well as a plain URL. */
export function viewFromUrl(url: Pick<Address, 'pathname'>): WorkspaceView {
	if (under(url.pathname, PLANS_ROOT)) return 'plan';
	if (under(url.pathname, ECHOES_PATH)) return 'echoes';
	return 'reader';
}

/** A shelf named by `?shelf=`, or every shelf when it names none of them. */
export function shelfFrom(value: string | null): Shelf | 'all' {
	return value && shelfIds.has(value) ? (value as Shelf) : 'all';
}

/** A library plan named by `?from=`, if it is one. */
export function templateFrom(value: string | null): string | undefined {
	return value && templateById(value) ? value : undefined;
}

/** The Plans screen an address shows, or null when it is not a Plans address at all. */
export function plansSectionFromUrl(url: Address): PlansSection | null {
	if (!under(url.pathname, PLANS_ROOT)) return null;
	const [head, rest, extra] = url.pathname.slice(PLANS_ROOT.length).split('/').filter(Boolean);
	if (extra !== undefined) return null;
	if (head === undefined) return { kind: 'yours' };
	if (head === 'discover') {
		if (rest === undefined) return { kind: 'discover', shelf: shelfFrom(url.searchParams.get('shelf')) };
		return templateById(rest) ? { kind: 'template', id: rest } : null;
	}
	if (rest !== undefined) return null;
	if (head === 'new') {
		const from = templateFrom(url.searchParams.get('from'));
		return from ? { kind: 'create', from } : { kind: 'create' };
	}
	if (head === 'study') return { kind: 'study' };
	if (UUID_RE.test(head)) return { kind: 'plan', id: head.toLowerCase() };
	return null;
}

/** The address of a Plans screen. */
export function plansHref(section: PlansSection): string {
	switch (section.kind) {
		case 'yours':
			return PLANS_ROOT;
		case 'discover':
			return section.shelf === 'all'
				? `${PLANS_ROOT}/discover`
				: `${PLANS_ROOT}/discover?shelf=${section.shelf}`;
		case 'template':
			return `${PLANS_ROOT}/discover/${encodeURIComponent(section.id)}`;
		case 'plan':
			return `${PLANS_ROOT}/${section.id}`;
		case 'create':
			return section.from
				? `${PLANS_ROOT}/new?from=${encodeURIComponent(section.from)}`
				: `${PLANS_ROOT}/new`;
		case 'study':
			return `${PLANS_ROOT}/study`;
	}
}

/** Where Plans opens for a visitor: their own plans, or the library before they have signed in. */
export function plansStart(signedIn: boolean): PlansSection {
	return signedIn ? { kind: 'yours' } : { kind: 'discover', shelf: 'all' };
}
