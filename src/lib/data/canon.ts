// The 66-book canon in order, with chapter counts and the divisions used by the plan matrix.

export type Division =
	| 'Law'
	| 'History'
	| 'Wisdom'
	| 'Major Prophets'
	| 'Minor Prophets'
	| 'Gospels'
	| 'Acts'
	| 'Letters'
	| 'Revelation';

export interface Book {
	name: string;
	short: string;
	chapters: number;
	division: Division;
	testament: 'OT' | 'NT';
	/** Index of this book's first chapter in the whole canon (0-based). */
	start: number;
}

const table: [string, string, number, Division][] = [
	['Genesis', 'Gen', 50, 'Law'],
	['Exodus', 'Exod', 40, 'Law'],
	['Leviticus', 'Lev', 27, 'Law'],
	['Numbers', 'Num', 36, 'Law'],
	['Deuteronomy', 'Deut', 34, 'Law'],
	['Joshua', 'Josh', 24, 'History'],
	['Judges', 'Judg', 21, 'History'],
	['Ruth', 'Ruth', 4, 'History'],
	['1 Samuel', '1 Sam', 31, 'History'],
	['2 Samuel', '2 Sam', 24, 'History'],
	['1 Kings', '1 Kgs', 22, 'History'],
	['2 Kings', '2 Kgs', 25, 'History'],
	['1 Chronicles', '1 Chr', 29, 'History'],
	['2 Chronicles', '2 Chr', 36, 'History'],
	['Ezra', 'Ezra', 10, 'History'],
	['Nehemiah', 'Neh', 13, 'History'],
	['Esther', 'Esth', 10, 'History'],
	['Job', 'Job', 42, 'Wisdom'],
	['Psalms', 'Ps', 150, 'Wisdom'],
	['Proverbs', 'Prov', 31, 'Wisdom'],
	['Ecclesiastes', 'Eccl', 12, 'Wisdom'],
	['Song of Songs', 'Song', 8, 'Wisdom'],
	['Isaiah', 'Isa', 66, 'Major Prophets'],
	['Jeremiah', 'Jer', 52, 'Major Prophets'],
	['Lamentations', 'Lam', 5, 'Major Prophets'],
	['Ezekiel', 'Ezek', 48, 'Major Prophets'],
	['Daniel', 'Dan', 12, 'Major Prophets'],
	['Hosea', 'Hos', 14, 'Minor Prophets'],
	['Joel', 'Joel', 3, 'Minor Prophets'],
	['Amos', 'Amos', 9, 'Minor Prophets'],
	['Obadiah', 'Obad', 1, 'Minor Prophets'],
	['Jonah', 'Jonah', 4, 'Minor Prophets'],
	['Micah', 'Mic', 7, 'Minor Prophets'],
	['Nahum', 'Nah', 3, 'Minor Prophets'],
	['Habakkuk', 'Hab', 3, 'Minor Prophets'],
	['Zephaniah', 'Zeph', 3, 'Minor Prophets'],
	['Haggai', 'Hag', 2, 'Minor Prophets'],
	['Zechariah', 'Zech', 14, 'Minor Prophets'],
	['Malachi', 'Mal', 4, 'Minor Prophets'],
	['Matthew', 'Matt', 28, 'Gospels'],
	['Mark', 'Mark', 16, 'Gospels'],
	['Luke', 'Luke', 24, 'Gospels'],
	['John', 'John', 21, 'Gospels'],
	['Acts', 'Acts', 28, 'Acts'],
	['Romans', 'Rom', 16, 'Letters'],
	['1 Corinthians', '1 Cor', 16, 'Letters'],
	['2 Corinthians', '2 Cor', 13, 'Letters'],
	['Galatians', 'Gal', 6, 'Letters'],
	['Ephesians', 'Eph', 6, 'Letters'],
	['Philippians', 'Phil', 4, 'Letters'],
	['Colossians', 'Col', 4, 'Letters'],
	['1 Thessalonians', '1 Thess', 5, 'Letters'],
	['2 Thessalonians', '2 Thess', 3, 'Letters'],
	['1 Timothy', '1 Tim', 6, 'Letters'],
	['2 Timothy', '2 Tim', 4, 'Letters'],
	['Titus', 'Titus', 3, 'Letters'],
	['Philemon', 'Phlm', 1, 'Letters'],
	['Hebrews', 'Heb', 13, 'Letters'],
	['James', 'Jas', 5, 'Letters'],
	['1 Peter', '1 Pet', 5, 'Letters'],
	['2 Peter', '2 Pet', 3, 'Letters'],
	['1 John', '1 John', 5, 'Letters'],
	['2 John', '2 John', 1, 'Letters'],
	['3 John', '3 John', 1, 'Letters'],
	['Jude', 'Jude', 1, 'Letters'],
	['Revelation', 'Rev', 22, 'Revelation']
];

export const OT_BOOKS = 39;

let running = 0;
export const books: Book[] = table.map(([name, short, chapters, division], index) => {
	const book: Book = { name, short, chapters, division, testament: index < OT_BOOKS ? 'OT' : 'NT', start: running };
	running += chapters;
	return book;
});

export const TOTAL_CHAPTERS = running;
export const OT_CHAPTERS = books.filter((b) => b.testament === 'OT').reduce((n, b) => n + b.chapters, 0);
export const NT_CHAPTERS = TOTAL_CHAPTERS - OT_CHAPTERS;

export const divisions: Division[] = [
	'Law',
	'History',
	'Wisdom',
	'Major Prophets',
	'Minor Prophets',
	'Gospels',
	'Acts',
	'Letters',
	'Revelation'
];

/** The book and 1-based chapter at a position in the whole canon. */
export function chapterAt(index: number): { book: Book; chapter: number } {
	for (const book of books) {
		if (index < book.start + book.chapters) return { book, chapter: index - book.start + 1 };
	}
	throw new RangeError(`No chapter at index ${index}`);
}
