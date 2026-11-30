// The text ids and passage shape the reader shares, and the Berean Standard Bible wording shown in
// the Scripture Echoes previews. Verse text comes unaltered from the corpus (whitespace collapsed,
// NFC-normalised): regenerate it from the corpus instead of editing it by hand.

import type { VerseLayout } from '#lib/layout.js';

export type TextId = 'bsb' | 'web' | 'kjv' | 'asv' | 'darby' | 'ylt' | 'wlc' | 'tr';

export interface Passage {
	id: string;
	book: string;
	short: string;
	chapter: number;
	from: number;
	to: number;
	testament: 'OT' | 'NT';
	text: Partial<Record<TextId, string[]>>;
	/** Where the BSB's paragraphs, poetry lines and headings start, for Read mode. Without it the
	 *  passage runs as one paragraph. */
	layout?: VerseLayout[];
}

/** Berean Standard Bible wording for the Scripture Echoes previews. */
export const echoVerses: Record<string, string> = {
	"Isaiah 40:3": "A voice of one calling: \"Prepare the way for the LORD in the wilderness; make a straight highway for our God in the desert.",
	"Malachi 3:1": "\"Behold, I will send My messenger, who will prepare the way before Me. Then the Lord whom you seek will suddenly come to His temple — the Messenger of the covenant, in whom you delight — see, He is coming,\" says the LORD of Hosts.",
	"Matthew 3:1–3": "In those days John the Baptist came, preaching in the wilderness of Judea and saying, \"Repent, for the kingdom of heaven is near.\" This is he who was spoken of through the prophet Isaiah: \"A voice of one calling in the wilderness, ‘Prepare the way for the Lord, make straight paths for Him.’\"",
	"Matthew 3:3": "This is he who was spoken of through the prophet Isaiah: \"A voice of one calling in the wilderness, ‘Prepare the way for the Lord, make straight paths for Him.’\"",
	"Mark 1:3": "\"A voice of one calling in the wilderness, ‘Prepare the way for the Lord, make straight paths for Him.’\"",
	"Luke 1:76": "And you, child, will be called a prophet of the Most High; for you will go on before the Lord to prepare the way for Him,",
	"Luke 3:4": "as it is written in the book of the words of Isaiah the prophet: \"A voice of one calling in the wilderness, ‘Prepare the way for the Lord, make straight paths for Him.",
	"John 1:23": "John replied in the words of Isaiah the prophet: \"I am a voice of one calling in the wilderness, ‘Make straight the way for the Lord.’\""
};
