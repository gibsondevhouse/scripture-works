// What the home page is showing, kept in its address so a view can be shared, renders from the
// server as it was left, and Back undoes each choice: /?book=isaiah&links=quoted&pace=30&verse=john-3-16.
//
// The measurement section and the reading-time section read the same chosen book from here, so
// choosing a book in either lights it in both. Choosing adds a history entry without reloading;
// hovering never touches the address.

import { goto } from '$app/navigation';
import { page } from '$app/state';
import { bible, bookBySlug } from '#lib/bible.js';
import type { LinkKind } from '#lib/atlas.js';

export type Show = 'all' | LinkKind;

/** How each kind of link is written in the address; all links is the default and goes unwritten. */
const LINKS: Record<Show, string | null> = {
	all: null,
	direct_quote: 'quoted',
	fulfillment: 'fulfilled',
	allusion: 'alluded'
};

/** Minutes a day a reader can choose; 15 is the default and goes unwritten. */
export const PACES = [10, 15, 30, 60] as const;
export type Pace = (typeof PACES)[number];
const DEFAULT_PACE: Pace = 15;

// A choice takes effect at once from `pending` while the router records it, and the next choice
// builds on it, so two quick choices never undo each other. Only ever set in the browser.
let pending = $state<URL | null>(null);

function address() {
	return pending ?? page.shallow?.url ?? page.url;
}

export const homeView = {
	get chosen(): number | null {
		return bookBySlug(address().searchParams.get('book') ?? '')?.index ?? null;
	},
	get show(): Show {
		const written = address().searchParams.get('links');
		return (Object.keys(LINKS) as Show[]).find((s) => LINKS[s] !== null && LINKS[s] === written) ?? 'all';
	},
	/** The verse shown in the wordings section, as written in the address ("john-3-16"), if any. */
	get verse(): string | null {
		return address().searchParams.get('verse');
	},
	get pace(): Pace {
		const written = Number(address().searchParams.get('pace'));
		return (PACES as readonly number[]).includes(written) ? (written as Pace) : DEFAULT_PACE;
	}
};

export function setView(next: { book?: number | null; show?: Show; pace?: Pace; verse?: string | null }) {
	// A throwaway copy to build the next address from; nothing reads it reactively.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	const url = new URL(address().href);
	url.hash = '';
	const book = next.book === undefined ? homeView.chosen : next.book;
	const show = next.show ?? homeView.show;
	const pace = next.pace ?? homeView.pace;
	const verse = next.verse === undefined ? homeView.verse : next.verse;
	write(url, 'book', book === null ? null : bible[book].slug);
	write(url, 'links', LINKS[show]);
	write(url, 'pace', pace === DEFAULT_PACE ? null : String(pace));
	write(url, 'verse', verse);
	if (url.href === address().href) return;
	pending = url;
	// A navigation that is cancelled or fails leaves the view where it was; nothing to report.
	goto(url, { shallow: true })
		.catch(() => {})
		.finally(() => {
			if (pending === url) pending = null;
		});
}

function write(url: URL, key: string, value: string | null) {
	if (value === null) url.searchParams.delete(key);
	else url.searchParams.set(key, value);
}
