<script lang="ts">
	import type { Passage, TextId } from '#lib/data/passages.js';
	import { texts, englishTexts, originalFor } from '#lib/data/texts.js';
	import { diffWords } from '#lib/diff.js';

	let {
		passage,
		verse,
		base = 'bsb',
		omit = [],
		english = englishTexts,
		heading = true,
		measured = false
	}: {
		passage: Passage;
		verse: number;
		base?: TextId;
		/** Texts already on screen beside this panel, which it should not repeat. */
		omit?: TextId[];
		/** English texts to compare. */
		english?: TextId[];
		/** Show the verse reference above the stack. */
		heading?: boolean;
		/**
		 * Measure each text against the base: a figure and bar on every row, the rows ordered from
		 * closest to freest, and a scale above placing each text by how far it reads from the base.
		 */
		measured?: boolean;
	} = $props();

	const index = $derived(verse - passage.from);
	const baseId = $derived<TextId>(english.includes(base) ? base : 'bsb');
	const baseText = $derived(passage.text[baseId]?.[index] ?? '');
	const others = $derived(
		english.filter((id) => id !== baseId && !omit.includes(id) && passage.text[id]?.[index])
	);

	const STEPS = 11;
	/** The words alone, so two texts that differ only in capitals or punctuation count as the same words. */
	const wordsOf = (text: string) =>
		text
			.toLowerCase()
			.replace(/[^\p{L}\p{N}\s]/gu, '')
			.split(/\s+/)
			.filter(Boolean)
			.join(' ');

	// Neighbouring words that differ are marked as one run, so a reworded phrase reads as a phrase.
	// Each run gets a step from 0 to 11 by its place among that verse's runs, so the draw-in runs
	// evenly across a long verse and stays brisk on a short one.
	const rows = $derived(
		others.map((id) => {
			const text = passage.text[id]?.[index] ?? '';
			const runs: { text: string; changed: boolean; step: number }[] = [];
			for (const token of diffWords(baseText, text)) {
				const last = runs.at(-1);
				if (last && last.changed === token.changed) last.text += ` ${token.text}`;
				else runs.push({ text: token.text, changed: token.changed, step: 0 });
			}
			const marked = runs.filter((run) => run.changed);
			const stride = marked.length > 1 ? Math.min(STEPS / (marked.length - 1), 2) : 0;
			marked.forEach((run, place) => (run.step = Math.round(place * stride)));
			// Words, not punctuation: how many there are, and how many have no counterpart in the base.
			const tokens = diffWords(baseText, text).filter((t) => /[\p{L}\p{N}]/u.test(t.text));
			const changed = tokens.filter((t) => t.changed).length;
			const same = wordsOf(text) === wordsOf(baseText);
			return {
				id,
				runs,
				same,
				words: tokens.length,
				changed: same ? 0 : changed,
				share: same || !tokens.length ? 0 : changed / tokens.length
			};
		})
	);
	const differ = $derived.by(() => {
		const list = rows.filter((row) => !row.same);
		return measured ? [...list].sort((a, b) => a.share - b.share || a.id.localeCompare(b.id)) : list;
	});
	const figure = (row: { changed: number; words: number }) =>
		row.changed === 0 ? 'Same words' : `${row.changed} of ${row.words} words`;

	// ---- the scale: one lane per text, in the order of the rows, each dot placed by how much of
	// that text differs from the base. Every text has its own line, so no label meets another at
	// any width. Drawn one unit to a pixel once measured.
	let sw = $state(0);
	let pointed = $state<TextId[]>([]);
	const isPointed = (ids: TextId[]) => ids.some((id) => pointed.includes(id));
	const GUTTER = 48;
	const LANE = 14;
	const lanes = $derived(
		measured
			? [
					{ id: baseId, share: 0 },
					...differ.map((r) => ({ id: r.id, share: r.share })),
					...rows.filter((r) => r.same).map((r) => ({ id: r.id, share: 0 }))
				]
			: []
	);
	const xAt = (share: number) => GUTTER + 6 + share * Math.max(0, sw - GUTTER - 12);
	const alike = $derived(rows.filter((row) => row.same));
	/** "WEB, KJV and ASV" */
	const alikeNames = $derived.by(() => {
		const codes = alike.map((row) => texts[row.id].code);
		return codes.length > 1 ? `${codes.slice(0, -1).join(', ')} and ${codes.at(-1)}` : (codes[0] ?? '');
	});
	// Texts with the same words fold into one line, so the ones that differ are what is read.
	// Folded again for every new verse; a click unfolds them until then.
	let showAlike = $derived.by(() => (void passage.id, void verse, false));
	const original = $derived(originalFor(passage.testament));
	const originalText = $derived(passage.text[original]?.[index] ?? '');

	// The words rest marked. The draw-in belongs to choosing a verse, so it plays only after the
	// first change, never while the page is loading, and a still of the page always shows them marked.
	// The stack is re-created for each verse (the {#key} below), which is what replays the draw-in.
	let first = true;
	let drawIn = $state(false);
	$effect(() => {
		void passage.id;
		void verse;
		void baseId;
		if (first) {
			first = false;
			return;
		}
		drawIn = true;
	});
</script>

<div class="stack" class:draw-in={drawIn}>
	{#if heading && omit.length === 0}
		<p class="where">{passage.book} {passage.chapter}:{verse}</p>
	{/if}

	{#if measured}
		<!-- A pointer view of the figures on each row; they carry the same numbers for every reader. -->
		<div class="scale" aria-hidden="true" bind:clientWidth={sw}>
			{#key `${passage.id}:${verse}:${baseId}`}
				<svg viewBox="0 0 {sw || 100} {lanes.length * LANE}" height={lanes.length * LANE}>
					{#if sw}
						{#each [0, 0.25, 0.5, 0.75, 1] as q (q)}
							<line
								class="tick"
								class:edge={q === 0 || q === 1}
								x1={xAt(q)}
								x2={xAt(q)}
								y1="0"
								y2={lanes.length * LANE}
							/>
						{/each}
						{#each lanes as lane, i (lane.id)}
							<!-- svelte-ignore a11y_no_static_element_interactions -->
							<g
								class="lane"
								class:pointed={isPointed([lane.id])}
								class:base={lane.id === baseId}
								onpointerenter={(e) => e.pointerType === 'mouse' && (pointed = [lane.id])}
								onpointerleave={() => (pointed = [])}
							>
								<rect class="hit" x="0" y={i * LANE} width={sw} height={LANE} />
								<text x={GUTTER - 4} y={i * LANE + LANE / 2} text-anchor="end" dominant-baseline="central">
									{texts[lane.id].code}
								</text>
								<line
									class="run"
									x1={xAt(0)}
									x2={xAt(lane.share)}
									y1={i * LANE + LANE / 2}
									y2={i * LANE + LANE / 2}
								/>
								<circle cx={xAt(lane.share)} cy={i * LANE + LANE / 2} r="3.5" />
							</g>
						{/each}
					{/if}
				</svg>
			{/key}
			<p class="ends"><span>Same words as the {texts[baseId].code}</span><span>Every word different</span></p>
		</div>
	{/if}

	{#key `${passage.id}:${verse}:${baseId}`}
		{#if !omit.includes(baseId)}
			<dl class="base">
				<div>
					<dt><b>{texts[baseId].code}</b><span>{texts[baseId].name}</span></dt>
					<dd>{baseText}</dd>
				</div>
			</dl>
		{/if}

		{#if differ.length && !measured}
			<p class="legend"><mark>Marked</mark> words differ from the {texts[baseId].code}.</p>
		{/if}

		<dl>
			{#each differ as row (row.id)}
				<div
					class:pointed={measured && pointed.includes(row.id)}
					onpointerenter={(e) => measured && e.pointerType === 'mouse' && (pointed = [row.id])}
					onpointerleave={() => (pointed = [])}
					role="group"
				>
					<dt>
						<b>{texts[row.id].code}</b><span>{texts[row.id].name}</span>
						{#if measured}
							<i class="figure">
								<svg viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true">
									<rect class="track" width="100" height="4" /><rect
										class="fill"
										width={100 * row.share}
										height="4"
									/>
								</svg>
								{figure(row)} <em class="sr-only">differ from the {texts[baseId].code}</em>
							</i>
						{/if}
					</dt>
					<dd>
						{#each row.runs as run, i (i)}{#if run.changed}<mark class="s{run.step}">
									{run.text}
								</mark>{:else}{run.text}{/if}{' '}{/each}
					</dd>
				</div>
			{/each}

			{#if alike.length}
				<div class="alike" class:pointed={measured && isPointed(alike.map((row) => row.id))}>
					<dt>
						<button type="button" aria-expanded={showAlike} onclick={() => (showAlike = !showAlike)}>
							<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
								<path
									d="m6 4 4 4-4 4"
									stroke="currentColor"
									stroke-width="1.25"
									stroke-linecap="round"
									stroke-linejoin="round"
								/>
							</svg>
							<span>
								{alikeNames}
								{alike.length === 1 ? 'reads' : 'read'} the same as the {texts[baseId].code}
							</span>
						</button>
					</dt>
				</div>
				{#if showAlike}
					{#each alike as row (row.id)}
						<div class="same">
							<dt><b>{texts[row.id].code}</b><span>{texts[row.id].name}</span></dt>
							<dd>{passage.text[row.id]?.[index] ?? ''}</dd>
						</div>
					{/each}
				{/if}
			{/if}

			{#if !omit.includes(original)}
				<div class="original">
					<dt><b>{texts[original].code}</b><span>{texts[original].name}</span></dt>
					<dd class={texts[original].lang} lang={texts[original].lang} dir={texts[original].dir}>
						{originalText}
					</dd>
				</div>
			{/if}
		</dl>
	{/key}
</div>

<style>
	.where {
		margin: 0 0 0.125rem;
		font-family: var(--serif);
		font-size: 1.0625rem;
		font-weight: 500;
		color: var(--text-primary);
	}
	dl {
		margin: 0;
	}
	dl > div {
		padding: 0.75rem 0 0.875rem;
		border-top: 1px solid var(--border-subtle);
	}
	/* The text everything else is measured against stands first, above the key to the marks. */
	.base > div {
		padding-top: 0.125rem;
		border-top: 0;
	}
	.where + .base > div {
		padding-top: 0.5rem;
	}
	dt {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.75rem;
		margin-bottom: 0.3125rem;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	dt b {
		flex: none;
		font-weight: 600;
		font-size: 0.8125rem;
		color: var(--text-primary);
	}
	dt span {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	dd {
		margin: 0;
		font-family: var(--serif);
		font-size: 1rem;
		line-height: 1.6;
		color: var(--text-primary);
		font-variant-numeric: oldstyle-nums;
		text-wrap: pretty;
	}
	/* A text with the same words steps back, so the ones that differ are the ones that are read. */
	.same b,
	.same dd {
		color: var(--text-secondary);
	}
	.original {
		border-top-color: var(--border-strong);
	}
	.alike {
		padding: 0.375rem 0;
	}
	.alike dt {
		margin: 0;
	}
	.alike button {
		display: flex;
		align-items: flex-start;
		gap: 0.375rem;
		width: calc(100% + 0.75rem);
		min-height: 2rem;
		margin-inline: -0.375rem;
		padding: 0 0.375rem;
		border-radius: 6px;
		font-size: 0.75rem;
		color: var(--text-secondary);
		text-align: start;
		transition:
			background-color 0.15s var(--ease-out),
			color 0.15s var(--ease-out);
	}
	.alike button:hover {
		background: var(--bg-hover);
		color: var(--text-body);
	}
	.alike svg {
		flex: none;
		width: 0.875rem;
		height: 0.875rem;
		margin-top: 0.4375rem;
		transition: transform 0.2s var(--ease-out);
	}
	.alike button[aria-expanded='true'] svg {
		transform: rotate(90deg);
	}
	.alike span {
		min-width: 0;
		padding-block: 0.375rem;
		line-height: 1.4;
		text-wrap: pretty;
	}
	dd.he {
		font-family: var(--hebrew);
		font-size: 1.25rem;
		line-height: 1.9;
	}
	dd.grc {
		font-family: var(--greek);
		font-size: 1.0625rem;
		line-height: 1.7;
	}
	mark {
		color: var(--gold-pale);
		border-bottom: 1px solid var(--gold-line);
		border-radius: 2px;
		padding: 0.0625rem 0.1875rem;
		margin-inline: -0.0625rem;
		background: linear-gradient(var(--gold-dim), var(--gold-dim)) no-repeat 0 0 / 100% 100%;
		/* A marked phrase that runs over a line keeps its edges on both lines. */
		box-decoration-break: clone;
		-webkit-box-decoration-break: clone;
	}
	/* The one authored moment: when a verse is chosen, its differing words are drawn in, left to right. */
	.draw-in dd mark {
		animation: mark-in 0.55s var(--ease-out) both;
	}
	.draw-in dd mark.s1 {
		animation-delay: 0.027s;
	}
	.draw-in dd mark.s2 {
		animation-delay: 0.055s;
	}
	.draw-in dd mark.s3 {
		animation-delay: 0.082s;
	}
	.draw-in dd mark.s4 {
		animation-delay: 0.109s;
	}
	.draw-in dd mark.s5 {
		animation-delay: 0.136s;
	}
	.draw-in dd mark.s6 {
		animation-delay: 0.164s;
	}
	.draw-in dd mark.s7 {
		animation-delay: 0.191s;
	}
	.draw-in dd mark.s8 {
		animation-delay: 0.218s;
	}
	.draw-in dd mark.s9 {
		animation-delay: 0.245s;
	}
	.draw-in dd mark.s10 {
		animation-delay: 0.273s;
	}
	.draw-in dd mark.s11 {
		animation-delay: 0.3s;
	}
	@keyframes mark-in {
		from {
			background-size: 0% 100%;
			color: var(--text-primary);
			border-bottom-color: transparent;
		}
	}
	/* Its own stacking layer, so a pointed row's ground sits behind the row and above the panel. */
	.stack {
		isolation: isolate;
	}

	/* ---------- measured ---------- */
	.scale {
		margin: 0 0 0.875rem;
		padding-bottom: 0.75rem;
		border-bottom: 1px solid var(--border-subtle);
	}
	.scale svg {
		display: block;
		width: 100%;
		overflow: visible;
		animation: scale-in 0.3s var(--ease-out);
	}
	@keyframes scale-in {
		from {
			opacity: 0;
		}
	}
	.tick {
		stroke: var(--border-subtle);
		stroke-width: 1;
	}
	.tick.edge {
		stroke: var(--border-strong);
	}
	.lane text {
		font-size: 11px;
		font-weight: 600;
		fill: var(--text-secondary);
		transition: fill 0.15s var(--ease-out);
	}
	.lane .run {
		stroke: var(--gold-line);
		stroke-width: 1.5;
		stroke-linecap: round;
		transition: stroke 0.15s var(--ease-out);
	}
	.lane circle {
		fill: var(--bg-surface);
		stroke: var(--gold-line);
		stroke-width: 1.5;
		transition:
			fill 0.15s var(--ease-out),
			stroke 0.15s var(--ease-out);
	}
	.lane.base text {
		fill: var(--text-body);
	}
	.lane.base circle {
		fill: var(--text-secondary);
		stroke: var(--text-secondary);
	}
	.lane .hit {
		fill: transparent;
	}
	.lane.pointed text {
		fill: var(--gold-pale);
	}
	.lane.pointed .run {
		stroke: var(--gold-pale);
	}
	.lane.pointed circle {
		fill: var(--gold-pale);
		stroke: var(--gold-pale);
	}
	.ends {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		margin: 0.375rem 0 0;
		padding-inline-start: 3.375rem;
		font-size: 0.6875rem;
		color: var(--text-secondary);
	}
	.figure {
		display: inline-flex;
		flex: none;
		align-items: center;
		gap: 0.5rem;
		margin-inline-start: auto;
		font-style: normal;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.figure svg {
		width: 2.5rem;
		height: 4px;
		border-radius: 2px;
	}
	.track {
		fill: var(--bg-hover);
	}
	.fill {
		fill: var(--gold-line);
	}
	.figure em {
		font-style: normal;
	}
	/* A pointed-at row lifts onto a soft ground that reaches past its edges, without moving its rules. */
	dl > div {
		position: relative;
	}
	dl > div::before {
		content: '';
		position: absolute;
		inset: 0.25rem -0.625rem;
		z-index: -1;
		border-radius: 6px;
		background: var(--bg-hover);
		opacity: 0;
		transition: opacity 0.15s var(--ease-out);
	}
	dl > div.pointed::before {
		opacity: 1;
	}
	.pointed .figure {
		color: var(--gold-pale);
	}
	.pointed .fill {
		fill: var(--gold-pale);
	}
	.legend {
		margin: 0;
		padding: 0.5625rem 0 0.625rem;
		border-top: 1px solid var(--border-subtle);
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	.legend mark {
		margin-right: 0.125rem;
	}
	.stack > .legend:first-child,
	.stack > dl:first-child > div:first-child {
		padding-top: 0;
		border-top: 0;
	}
</style>
