// The Gemini models a reader can choose, and what each costs (Subphase 5.2, 5.3).
//
// Checked against Google's model and pricing pages on 2026-11-30. Prices are US dollars per
// million tokens on the paid tier; thinking tokens are billed as output. They are an estimate
// only: Google's own billing is the record.

export type Depth = 'low' | 'medium' | 'high';
export const DEPTHS: readonly { id: Depth; label: string }[] = [
	{ id: 'low', label: 'Low' },
	{ id: 'medium', label: 'Medium' },
	{ id: 'high', label: 'High' }
];
export const DEFAULT_DEPTH: Depth = 'medium';

export interface GeminiModel {
	/** The code in the request address: models/<id>:streamGenerateContent. */
	id: string;
	label: string;
	/** What it suits, in the reader's terms. */
	use: string;
	/** Dollars per million tokens; null when the model is not billed by answer. */
	input: number | null;
	output: number | null;
	/** False for the embedding model, which cannot answer a question. */
	answers: boolean;
}

export const PRICES_CHECKED = '2026-11-30';

export const MODELS: readonly GeminiModel[] = [
	{
		id: 'gemini-3.5-flash-lite',
		label: 'Gemini 3.5 Flash-Lite',
		use: 'Instant verse questions and quick lookups, at the lowest cost',
		input: 0.3,
		output: 2.5,
		answers: true
	},
	{
		id: 'gemini-4-hydrogen',
		label: 'Gemini 4 Hydrogen',
		use: 'Balanced: comparing translations and drafting notes',
		input: 1.5,
		output: 7.5,
		answers: true
	},
	{
		id: 'gemini-4-carbon',
		label: 'Gemini 4 Carbon',
		use: 'Deepest reasoning: Hebrew and Greek syntax, hard synthesis',
		// The rate from 1 December 2026.
		input: 4,
		output: 20,
		answers: true
	},
	{
		id: 'gemini-4-neon',
		label: 'Gemini 4 Neon',
		use: 'Strong reasoning across several chapters',
		input: 3,
		output: 15,
		answers: true
	},
	{
		id: 'gemini-embedding-2',
		label: 'Gemini Embedding 2',
		use: 'Search by meaning over your own notes. Not offered yet: see the privacy page',
		input: null,
		output: null,
		answers: false
	}
];

export const DEFAULT_MODEL = 'gemini-4-hydrogen';
export const modelOf = (id: string): GeminiModel | undefined => MODELS.find((m) => m.id === id);
/** A model id is letters, digits, dots and dashes: safe in an address and as a note's source. */
export const isModelId = (value: unknown): value is string =>
	typeof value === 'string' && /^[a-z0-9][a-z0-9._-]{0,63}$/.test(value);

export interface Usage {
	/** Tokens sent. */
	input: number;
	/** Tokens received, thinking included. */
	output: number;
	/** Estimated dollars; null when any answer used a model with no known price. */
	cost: number | null;
}
export const NO_USAGE: Usage = { input: 0, output: 0, cost: 0 };

/** Dollars for one answer, or null when the model's price is not known. */
export function costOf(modelId: string, input: number, output: number): number | null {
	const model = modelOf(modelId);
	if (!model || model.input === null || model.output === null) return null;
	return (input * model.input + output * model.output) / 1_000_000;
}

export function addUsage(total: Usage, modelId: string, input: number, output: number): Usage {
	const cost = costOf(modelId, input, output);
	return {
		input: total.input + input,
		output: total.output + output,
		cost: total.cost === null || cost === null ? null : total.cost + cost
	};
}

/** "Session: 4,210 tokens in / 1,120 tokens out · Est. cost: ~$0.0021" */
export function usageLine(usage: Usage): string {
	const n = (value: number) => value.toLocaleString('en-US');
	const cost = usage.cost === null ? 'not known for this model' : `~$${usage.cost.toFixed(4)}`;
	return `Session: ${n(usage.input)} tokens in / ${n(usage.output)} tokens out · Est. cost: ${cost}`;
}
