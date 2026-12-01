// Note writing that has not reached the server yet (CC-003-02, Subphase 3.4).
//
// Notes save themselves a moment after typing stops. Until a save is confirmed the words are kept
// here, keyed by passage and by the note they belong to, so choosing another verse or another note
// on the same verse never moves or replaces them, and coming back finds them. They live only in
// this page's memory: they are plaintext, so they are never written to browser storage, and they
// are dropped when the vault locks or the visitor changes. Leaving the page while any are waiting
// asks first (CC-003-10).

export interface NoteDraft {
	/** The note these words belong to (an id made in the browser for a note not yet saved). */
	id: string;
	text: string;
}

class NoteDrafts {
	// Per passage: one entry for each note with unsaved words, the most recently written last.
	#drafts = $state<Record<string, NoteDraft[]>>({});

	/** One passage's key; the visitor's id is part of it so drafts never cross accounts. */
	key(userId: string, bookAbbrev: string, chapter: number, verse: number): string {
		return `${userId}:${bookAbbrev}.${chapter}.${verse}`;
	}

	/** The unsaved words for one note on a passage, or null when it has none. */
	get(key: string, id: string): NoteDraft | null {
		return this.#drafts[key]?.find((d) => d.id === id) ?? null;
	}

	/** Every note on a passage with unsaved words, the most recently written last. */
	list(key: string): NoteDraft[] {
		return this.#drafts[key] ?? [];
	}

	/** The passage's most recently written draft: the one the editor takes up again. */
	latest(key: string): NoteDraft | null {
		return this.#drafts[key]?.at(-1) ?? null;
	}

	/** Keeps a note's unsaved words. Another note's words on the same passage are left alone. */
	set(key: string, draft: NoteDraft): void {
		const rest = (this.#drafts[key] ?? []).filter((d) => d.id !== draft.id);
		this.#drafts[key] = [...rest, { id: draft.id, text: draft.text }];
	}

	/** Forgets a draft once the server holds exactly these words for that note. */
	settle(key: string, id: string, text: string): void {
		if (this.get(key, id)?.text === text) this.drop(key, id);
	}

	/** Forgets a note's draft whatever it holds: the note was deleted, or has nothing unsaved. */
	drop(key: string, id: string): void {
		const held = this.#drafts[key];
		if (!held) return;
		const rest = held.filter((d) => d.id !== id);
		if (rest.length === held.length) return;
		if (rest.length > 0) this.#drafts[key] = rest;
		else delete this.#drafts[key];
	}

	/** Whether any writing is still waiting to be saved. */
	get pending(): boolean {
		return Object.keys(this.#drafts).length > 0;
	}

	clear(): void {
		this.#drafts = {};
	}
}

export const noteDrafts = new NoteDrafts();
