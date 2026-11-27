<script lang="ts">
	import type { TextId } from '#lib/data/passages.js';
	import { texts } from '#lib/data/texts.js';
	import type { Piece, Unit } from '#lib/layout.js';

	let {
		id,
		book,
		chapter,
		units,
		selected,
		onchoose,
		ontap
	}: {
		id: TextId;
		book: string;
		chapter: number;
		units: Unit[];
		selected: number | null;
		onchoose: (verse: number) => void;
		ontap: (verse: number) => void;
	} = $props();

	/** The verse under the mouse, so every line of a verse set over several lines lights together. */
	let hovered = $state<number | null>(null);

	/** Splits off a verse's first word, so its number can be kept on the same line as the word. */
	function lead(words: string): [string, string] {
		const at = words.search(/\s/);
		return at === -1 ? [words, ''] : [words.slice(0, at), words.slice(at)];
	}
</script>

{#snippet number(verse: number)}<button
		type="button"
		class="n"
		aria-pressed={selected === verse}
		aria-label="{book} {chapter}:{verse}"
		onclick={(e) => {
			e.stopPropagation();
			onchoose(verse);
		}}
	>
		{verse}
	</button>{/snippet}

{#snippet run(piece: Piece)}
	{@const [first, rest] = piece.numbered ? lead(piece.text) : ['', piece.text]}
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (the verse number is the keyboard control; j and k also choose verses) -->
	<span
		class="v"
		class:on={selected === piece.verse}
		class:lit={hovered === piece.verse}
		data-verse={piece.verse}
		onclick={() => ontap(piece.verse)}
		onpointerenter={(e) => e.pointerType === 'mouse' && (hovered = piece.verse)}
		onpointerleave={() => hovered === piece.verse && (hovered = null)}
	>
		{#if !piece.numbered}{piece.text}{:else if piece.text}<span class="lead">
				{@render number(piece.verse)}{first}
			</span>{rest}{:else}<span class="lead">{@render number(piece.verse)}</span><span class="missing">
				Not in the {texts[id].code}
			</span>{/if}
	</span>
{/snippet}

<!-- Running text, set as a printed Bible sets it: paragraphs, poetry lines and section headings.
     A verse set over several lines is one span per line, all sharing its data-verse. -->
<div class="flow {texts[id].lang}" lang={texts[id].lang} dir={texts[id].dir}>
	{#each units as unit, u (u)}
		{#if unit.type === 'heading'}
			<h2 class="section">{unit.text}</h2>
		{:else if unit.type === 'title'}
			<p class="title">
				{#each unit.pieces as piece, k (k)}{#if k > 0}{' '}{/if}{@render run(piece)}{/each}
			</p>
		{:else if unit.type === 'para'}
			<p class="para {unit.kind}" class:indent={unit.indent} class:space={unit.space}>
				{#each unit.pieces as piece, k (k)}{#if k > 0}{' '}{/if}{@render run(piece)}{/each}
			</p>
		{:else}
			<p class="poem" class:space={unit.space}>
				{#each unit.lines as line, l (l)}<span class="line {line.kind} level-{line.level}">
						{#each line.pieces as piece, k (k)}{#if k > 0}{' '}{/if}{@render run(piece)}{/each}
					</span>{/each}
			</p>
		{/if}
	{/each}
</div>

<style>
	.flow {
		/* Poetry lines hang: a line that wraps continues deeper than the next line's start. */
		--hang: 2em;
		--step: 1.25em;
		--num: 1.5rem;
		margin: 0;
		padding: 0 var(--pad);
		font-family: var(--serif);
		font-size: 1.25rem;
		line-height: 1.8;
		color: var(--text-primary);
		font-variant-numeric: oldstyle-nums;
		font-kerning: normal;
		hyphens: auto;
		text-wrap: pretty;
		text-align: start;
	}
	.flow p {
		margin: 0;
	}
	/* Paragraphs follow one another without a gap, each opened by an indent, as in a printed Bible;
	   the first after a heading or title, and the first of the chapter, start flush. */
	.para.indent {
		text-indent: 1.5em;
	}
	.para.pc {
		text-align: center;
	}
	.flow .space {
		margin-top: 0.875em;
	}
	/* Section headings: the BSB's own, set above their paragraph in the Scripture voice. */
	.section {
		margin: 2rem 0 0.375rem;
		font-family: var(--serif);
		font-size: 1.0625rem;
		font-weight: 500;
		line-height: 1.4;
		color: var(--text-primary);
		text-wrap: balance;
		hyphens: manual;
	}
	.section:first-child {
		margin-top: 0;
	}
	.section + .section {
		margin-top: 0.25rem;
	}
	/* A psalm's title stands above it in quiet italic and carries no verse number. */
	.title {
		font-size: 1.0625rem;
		font-style: italic;
		line-height: 1.6;
		color: var(--text-secondary);
	}
	.flow .title {
		margin-bottom: 0.5rem;
	}
	.poem {
		hyphens: manual;
	}
	/* A poem stands a numeral's width in from the prose, and its verse numbers hang in that gutter,
	   so every line of a stanza starts on one edge whether or not it opens a verse. */
	.flow .poem {
		margin-block: 0.5em;
		padding-inline-start: var(--num);
	}
	.line > .v:first-child .n {
		display: inline-block;
		box-sizing: border-box;
		width: var(--num);
		margin-inline: calc(-1 * var(--num)) 0;
		padding-inline-end: 0.375rem;
		text-align: end;
	}
	.line {
		display: block;
		padding-inline-start: var(--hang);
		text-indent: calc(-1 * var(--hang));
	}
	.line.level-2 {
		padding-inline-start: calc(var(--hang) + var(--step));
	}
	/* "Selah" and the prophets' "declares the LORD" sit at the end of the line. */
	.line.qr {
		padding-inline-start: 0;
		text-indent: 0;
		text-align: end;
	}
	/* A verse number never ends a line apart from its verse. */
	.lead {
		white-space: nowrap;
	}
	.v {
		border-radius: 4px;
		-webkit-box-decoration-break: clone;
		box-decoration-break: clone;
		transition: background-color 0.2s var(--ease-out);
	}
	/* Hover is tracked per verse, so a verse set over several lines lights as one. */
	@media (hover: hover) {
		.v.lit {
			background: rgba(255, 255, 255, 0.03);
		}
	}
	/* The chosen verse is washed in the lamp's light; nothing else in the text is gold. */
	.v.on,
	.v.on.lit {
		background: rgba(212, 163, 89, 0.1);
	}
	/* Verse numbers ride above the line without opening up its leading. */
	.n {
		position: relative;
		top: -0.62em;
		margin: 0 0.3em 0 0.1em;
		padding: 0 0.05em;
		font-family: var(--serif);
		font-size: 0.62em;
		font-style: italic;
		line-height: 0;
		color: var(--text-secondary);
		font-variant-numeric: lining-nums;
		transition: color 0.15s var(--ease-out);
	}
	.v:first-child .n {
		margin-left: 0;
	}
	.v.lit .n {
		color: var(--text-body);
	}
	.v.on .n {
		color: var(--accent-gold);
	}
	.n:focus-visible {
		outline-offset: 1px;
	}
	.flow .missing {
		font-family: var(--sans);
		font-size: 0.8125rem;
		color: var(--text-secondary);
	}
	@container workspace (max-width: 40rem) {
		.flow {
			font-size: 1.1875rem;
			line-height: 1.75;
		}
	}
</style>
