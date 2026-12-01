// Passage tags (#covenant, #sermon-prep) and the Study Queue's search (Subphase 3.4).
//
// Tags belong to a passage's tracking row and are stored encrypted (`tags_enc`, Subphase 1.6):
// the plaintext is a JSON array of tag names, sealed in the browser and bound to the passage it
// describes, so the server can neither read nor filter them. All matching happens here.

import { decryptField, encryptField } from '#lib/crypto/envelope.js';

export const MAX_TAGS = 12;
export const MAX_TAG_LENGTH = 32;

/** A tag as typed (`#Sermon Prep`) in its stored form (`sermon-prep`), or null if nothing is left. */
export function normalizeTag(raw: string): string | null {
	const tag = raw
		.trim()
		.replace(/^#+/, '')
		.toLowerCase()
		.replace(/\s+/g, '-')
		.replace(/[^\p{L}\p{N}_-]/gu, '')
		.replace(/-{2,}/g, '-')
		.replace(/^-|-$/g, '')
		.slice(0, MAX_TAG_LENGTH);
	return tag || null;
}

/** Adds a tag once, keeping the list in the order it was built and within MAX_TAGS. */
export function withTag(tags: readonly string[], raw: string): string[] {
	const tag = normalizeTag(raw);
	if (!tag || tags.includes(tag) || tags.length >= MAX_TAGS) return [...tags];
	return [...tags, tag];
}

/** What an envelope is bound to: the passage, since tracking rows are keyed by passage. */
function context(
	userId: string,
	p: { bookAbbrev: string; chapter: number; verseStart: number; verseEnd: number }
) {
	return {
		userId,
		table: 'passage_tracking',
		rowId: `${p.bookAbbrev}.${p.chapter}.${p.verseStart}-${p.verseEnd}`,
		field: 'tags_enc'
	};
}

export async function sealTags(
	key: CryptoKey,
	userId: string,
	passage: { bookAbbrev: string; chapter: number; verseStart: number; verseEnd: number },
	tags: readonly string[]
): Promise<string | null> {
	if (tags.length === 0) return null;
	return encryptField(key, JSON.stringify(tags), context(userId, passage));
}

/** The tags in an envelope; an empty list when there is none, null when it cannot be opened. */
export async function openTags(
	key: CryptoKey,
	userId: string,
	passage: { bookAbbrev: string; chapter: number; verseStart: number; verseEnd: number },
	tagsEnc: string | null | undefined
): Promise<string[] | null> {
	if (!tagsEnc) return [];
	try {
		const parsed: unknown = JSON.parse(await decryptField(key, tagsEnc, context(userId, passage)));
		if (!Array.isArray(parsed)) return null;
		return parsed.flatMap((t) => (typeof t === 'string' && normalizeTag(t) ? [normalizeTag(t)!] : []));
	} catch {
		return null;
	}
}

export interface QueueQuery {
	/** Every one of these tags must be on the passage. */
	tags: string[];
	/** Words that must each appear in the passage's name or its tags. */
	words: string[];
}

/** Reads `tag:#covenant`, `#covenant` and plain words out of the queue's search field. */
export function parseQueueQuery(input: string): QueueQuery {
	const tags: string[] = [];
	const words: string[] = [];
	for (const token of input.trim().split(/\s+/).filter(Boolean)) {
		const tagged = /^(?:tag:)?#(.+)$/i.exec(token) ?? /^tag:(.+)$/i.exec(token);
		const tag = tagged ? normalizeTag(tagged[1]) : null;
		if (tag) tags.push(tag);
		else if (!tagged) words.push(token.toLowerCase());
	}
	return { tags, words };
}

/** Whether a passage matches a query. `tags` null means they are locked and cannot be matched. */
export function matchesQuery(query: QueueQuery, label: string, tags: readonly string[] | null): boolean {
	if (query.tags.length && (!tags || !query.tags.every((t) => tags.includes(t)))) return false;
	const haystack = `${label} ${(tags ?? []).map((t) => `#${t}`).join(' ')}`.toLowerCase();
	return query.words.every((w) => haystack.includes(w));
}
