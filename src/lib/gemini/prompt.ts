// Builds the request sent to Gemini (Subphase 5.2): the reader's question, grounded in the exact
// verses on screen. Pure: the caller supplies the text, this only arranges it.

import type { Depth } from './models.js';

export interface GroundedVerse {
	/** "John 3:16" */
	ref: string;
	/** One entry per text shown, e.g. { code: 'BSB', text: '…' }, the original language last. */
	texts: { code: string; text: string }[];
}

export interface Grounding {
	/** What the context bar shows, e.g. "John 3:16". */
	scope: string;
	verses: GroundedVerse[];
	/** Known cross-references among the verses, one line each. */
	relations?: string[];
	/** The reader's own note, only when they chose to include it. */
	note?: string;
}

export interface Turn {
	question: string;
	answer: string;
}

export interface GeminiRequest {
	systemInstruction: { parts: { text: string }[] };
	contents: { role: 'user' | 'model'; parts: { text: string }[] }[];
	generationConfig: { thinkingConfig?: { thinkingLevel: string } };
}

/** The four one-press questions. */
export const QUICK_PROMPTS: readonly { id: string; label: string; question: string }[] = [
	{
		id: 'differ',
		label: 'Why do these translations differ?',
		question:
			'Why do these translations differ here? Compare their wording against the original-language text and explain each real difference.'
	},
	{
		id: 'syntax',
		label: 'Original Hebrew/Greek syntax nuance',
		question:
			'What does the original-language syntax and vocabulary of this passage convey that the English may not? Cite the forms you discuss.'
	},
	{
		id: 'setting',
		label: 'Historical and cultural setting',
		question:
			'What is the historical and cultural setting of this passage, and how does it bear on its meaning?'
	},
	{
		id: 'crossrefs',
		label: 'Related Old/New Testament cross-references',
		question:
			'Which other passages in the Old and New Testaments quote, allude to or develop this passage? Say how each one uses it.'
	}
];

export const TRACE_QUESTION =
	'Trace how this passage is taken up across the canon, from the earliest passage here to the latest. For each step say whether it quotes, alludes to, parallels or presents a fulfilment of the earlier text, and what changes.';

/** Most characters of Scripture and note text sent with one question. */
export const GROUNDING_LIMIT = 60_000;
/** Earlier questions and answers sent along, newest last. */
export const HISTORY_TURNS = 4;

const RULES = `You are a research assistant inside a Bible study tool. Work with tool-grade rigour: linguistic, historical, textual-critical and canonical precision.

Rules:
- Ground every claim in the passage text supplied below. When you go beyond it, say that you are doing so.
- Quote the supplied texts exactly. Never invent or alter the wording of a verse. If you are not sure of a verse's wording, cite the reference without quoting it.
- Cite every Scripture reference in full canonical form, such as Isaiah 40:3, Hebrews 11:17 or Genesis 22:1-14. Spell the book name out.
- Where scholars or traditions disagree, set out the main views fairly and say what each rests on. Do not preach, exhort or offer devotional application.
- If the question cannot be answered from the text and well-established scholarship, say so.
- Answer in Markdown with short paragraphs and lists. No HTML.`;

function groundingText(grounding: Grounding | null): { text: string; cut: boolean } {
	if (!grounding || (!grounding.verses.length && !grounding.note)) {
		return { text: 'No passage is attached to this question.', cut: false };
	}
	const lines: string[] = [`Passage in view: ${grounding.scope}`, ''];
	let size = 0;
	let cut = false;
	for (const verse of grounding.verses) {
		const block = [
			verse.ref,
			...verse.texts.filter((t) => t.text.trim()).map((t) => `  [${t.code}] ${t.text.trim()}`)
		];
		const length = block.join('\n').length;
		if (size + length > GROUNDING_LIMIT) {
			cut = true;
			break;
		}
		size += length;
		lines.push(...block);
	}
	if (cut) lines.push('', '(The passage was longer than can be sent; the verses above are its first part.)');
	if (grounding.relations?.length) {
		lines.push(
			'',
			'Known cross-references among these passages:',
			...grounding.relations.map((r) => `- ${r}`)
		);
	}
	if (grounding.note?.trim()) {
		const room = Math.max(0, GROUNDING_LIMIT - size);
		lines.push(
			'',
			"The reader's own note on this passage (their words, not Scripture):",
			grounding.note.trim().slice(0, room)
		);
	}
	return { text: lines.join('\n'), cut };
}

export function buildRequest(input: {
	grounding: Grounding | null;
	question: string;
	history?: readonly Turn[];
	depth: Depth;
}): GeminiRequest {
	const { text } = groundingText(input.grounding);
	const history = (input.history ?? []).slice(-HISTORY_TURNS);
	return {
		systemInstruction: { parts: [{ text: `${RULES}\n\n${text}` }] },
		contents: [
			...history.flatMap((turn) => [
				{ role: 'user' as const, parts: [{ text: turn.question }] },
				{ role: 'model' as const, parts: [{ text: turn.answer }] }
			]),
			{ role: 'user' as const, parts: [{ text: input.question.trim() }] }
		],
		generationConfig: { thinkingConfig: { thinkingLevel: input.depth.toUpperCase() } }
	};
}

/** Whether the passage was too long to send whole. */
export const groundingCut = (grounding: Grounding | null): boolean => groundingText(grounding).cut;
