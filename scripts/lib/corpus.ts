// Reads, checks and normalises the ten corpus files. Shared by the corpus, echoes and embeddings seeders.

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
	ALLOWED_TRANSLATIONS,
	BOOKS,
	HEBREW_CHAPTER_COUNTS,
	KNOWN_SOURCE_GAPS,
	bookFromSource,
	isAllowedFile,
	verseNumbers,
	type TranslationDescriptor
} from '../../src/lib/server/corpus-allowlist.ts';
import { cleanVerse } from '../../src/lib/server/corpus-text.ts';

export const CORPUS_DIR = 'data/corpus';
export const STRUCTURE_DIR = 'data/structure';

export interface LoadedVerse {
	book: string;
	chapter: number;
	verse: number;
	text: string;
}

export interface LoadedTranslation {
	descriptor: TranslationDescriptor;
	verses: LoadedVerse[];
	books: number;
	warnings: string[];
}

interface SourceBook {
	abbrev: string;
	name?: string;
	book?: string;
	chapters: string[][];
}

export function sha256(buffer: Buffer): string {
	return createHash('sha256').update(buffer).digest('hex');
}

/** Lists files in the corpus folder that are not on the allowlist. They are never read. */
export function rejectedFiles(): string[] {
	if (!existsSync(CORPUS_DIR)) return [];
	return readdirSync(CORPUS_DIR).filter((f) => !f.startsWith('.') && !isAllowedFile(f));
}

function expectedChapters(t: TranslationDescriptor, abbrev: string, englishCount: number): number {
	return t.code === 'he_wlc' ? (HEBREW_CHAPTER_COUNTS[abbrev] ?? englishCount) : englishCount;
}

function booksInScope(t: TranslationDescriptor) {
	switch (t.testamentScope) {
		case 'OT':
			return BOOKS.filter((b) => b.section === 'OT');
		case 'NT':
			return BOOKS.filter((b) => b.section === 'NT');
		case 'FULL':
			return BOOKS.filter((b) => b.section !== 'APOCRYPHA');
		case 'FULL_APOCRYPHA':
			return [...BOOKS];
	}
}

/** Loads one approved translation. Throws on anything that should stop the seed. */
export function loadTranslation(t: TranslationDescriptor): LoadedTranslation {
	const path = join(CORPUS_DIR, t.file);
	if (!existsSync(path)) throw new Error(`${t.file} is missing. Run: npm run data:fetch`);

	const buffer = readFileSync(path);
	const digest = sha256(buffer);
	if (digest !== t.sha256) {
		throw new Error(
			`${t.file} does not match its pinned checksum (got ${digest.slice(0, 12)}…). Refusing to load it.`
		);
	}

	const raw = buffer.toString('utf8').replace(/^\uFEFF/, '');
	const parsed = JSON.parse(raw) as SourceBook[];
	if (!Array.isArray(parsed)) throw new Error(`${t.file} is not a list of books`);
	if (parsed.length !== t.expectedBooks) {
		throw new Error(`${t.file} has ${parsed.length} books; expected ${t.expectedBooks}`);
	}

	const scope = booksInScope(t);
	const warnings: string[] = [];
	const verses: LoadedVerse[] = [];

	parsed.forEach((sourceBook, i) => {
		const book = bookFromSource(sourceBook.abbrev);
		const expected = scope[i];
		const label = sourceBook.name ?? sourceBook.book ?? sourceBook.abbrev;
		if (!book || book.abbrev !== expected.abbrev) {
			throw new Error(
				`${t.file}: book ${i + 1} is "${label}" (${sourceBook.abbrev}); expected ${expected.displayName}`
			);
		}

		const want = expectedChapters(t, book.abbrev, book.chapters);
		const got = sourceBook.chapters.length;
		if (got !== want) {
			const gap = KNOWN_SOURCE_GAPS.find((g) => g.translation === t.code && g.book === book.abbrev);
			if (!gap) throw new Error(`${t.file}: ${book.displayName} has ${got} chapters; expected ${want}`);
			warnings.push(gap.note);
		}

		sourceBook.chapters.forEach((chapter, c) => {
			// The file lists a chapter's verse texts without numbers and drops any verse the translation
			// leaves out, so a verse's place in the list is not always its number (see OMITTED_VERSES).
			const numbers = verseNumbers(t.code, book.abbrev, c + 1, chapter.length);
			chapter.forEach((text, v) => {
				const clean = cleanVerse(t.code, text ?? '');
				if (!clean) throw new Error(`${t.file}: ${book.displayName} ${c + 1}:${numbers[v]} is empty`);
				verses.push({ book: book.abbrev, chapter: c + 1, verse: numbers[v], text: clean });
			});
		});
	});

	return { descriptor: t, verses, books: parsed.length, warnings };
}

export function loadAll(): LoadedTranslation[] {
	return ALLOWED_TRANSLATIONS.map(loadTranslation);
}
