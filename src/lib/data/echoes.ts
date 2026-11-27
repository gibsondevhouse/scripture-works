// A worked example for Scripture Echoes: how Isaiah 40:3 is taken up in later books.
// Relationships are illustrative classifications for the preview, not the output of the
// cross-reference dataset the full product will load.

export type Relationship = 'quote' | 'allusion' | 'parallel' | 'fulfillment';

export interface Echo {
	ref: string;
	book: string;
	relationship: Relationship;
}

export const relationships: { id: Relationship; label: string; hint: string }[] = [
	{ id: 'quote', label: 'Direct quotation', hint: 'The words themselves are cited' },
	{ id: 'allusion', label: 'Allusion', hint: 'The passage is clearly in view' },
	{ id: 'parallel', label: 'Thematic parallel', hint: 'The same theme, independently' },
	{ id: 'fulfillment', label: 'Fulfillment', hint: 'Presented as coming to pass' }
];

export const origin = { ref: 'Isaiah 40:3', book: 'Isaiah' };

/** Books that appear on the timeline, in canonical order. */
export const echoBooks = ['Isaiah', 'Malachi', 'Matthew', 'Mark', 'Luke', 'John'];

export const echoes: Echo[] = [
	{ ref: 'Malachi 3:1', book: 'Malachi', relationship: 'parallel' },
	{ ref: 'Matthew 3:1–3', book: 'Matthew', relationship: 'fulfillment' },
	{ ref: 'Matthew 3:3', book: 'Matthew', relationship: 'quote' },
	{ ref: 'Mark 1:3', book: 'Mark', relationship: 'quote' },
	{ ref: 'Luke 1:76', book: 'Luke', relationship: 'allusion' },
	{ ref: 'Luke 3:4', book: 'Luke', relationship: 'quote' },
	{ ref: 'John 1:23', book: 'John', relationship: 'quote' }
];
