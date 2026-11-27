import type { TextId } from './passages';

export interface TextInfo {
	id: TextId;
	/** Short label shown on a column, e.g. "KJV" or "Hebrew". */
	code: string;
	name: string;
	/** One plain word a reader can use to choose between texts. */
	kind: string;
	lang: 'en' | 'he' | 'grc';
	dir: 'ltr' | 'rtl';
}

export const texts: Record<TextId, TextInfo> = {
	bsb: { id: 'bsb', code: 'BSB', name: 'Berean Standard Bible', kind: 'Modern', lang: 'en', dir: 'ltr' },
	web: { id: 'web', code: 'WEB', name: 'World English Bible', kind: 'Modern', lang: 'en', dir: 'ltr' },
	kjv: { id: 'kjv', code: 'KJV', name: 'King James Version', kind: 'Classic', lang: 'en', dir: 'ltr' },
	asv: { id: 'asv', code: 'ASV', name: 'American Standard Version', kind: 'Classic', lang: 'en', dir: 'ltr' },
	darby: { id: 'darby', code: 'Darby', name: 'Darby Translation', kind: 'Literal', lang: 'en', dir: 'ltr' },
	ylt: { id: 'ylt', code: 'YLT', name: 'Young’s Literal Translation', kind: 'Word for word', lang: 'en', dir: 'ltr' },
	wlc: { id: 'wlc', code: 'Hebrew', name: 'Westminster Leningrad Codex', kind: 'Original', lang: 'he', dir: 'rtl' },
	tr: { id: 'tr', code: 'Greek', name: 'Textus Receptus', kind: 'Original', lang: 'grc', dir: 'ltr' }
};

/** The English texts in the sample passages (landing page). The live reader's list is in src/lib/bible.ts. */
export const englishTexts: TextId[] = ['bsb', 'kjv', 'ylt'];

export function isEnglish(id: TextId): boolean {
	return texts[id].lang === 'en';
}

/** The original-language text that exists for a testament. */
export function originalFor(testament: 'OT' | 'NT'): TextId {
	return testament === 'OT' ? 'wlc' : 'tr';
}
