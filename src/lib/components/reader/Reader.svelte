<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Passage, TextId } from '#lib/data/passages.js';
	import { texts, englishTexts, originalFor } from '#lib/data/texts.js';
	import { hebrewDisplay } from '#lib/hebrew.js';
	import { setChapter, type LayoutMode, type Piece } from '#lib/layout.js';

	let {
		passage,
		panes = $bindable(),
		selected = $bindable(),
		points = $bindable(true),
		accents = $bindable(true),
		english = englishTexts,
		onselect,
		heading,
		opening,
		atOpening = $bindable(true),
		after,
		detail,
		flow = false,
		columns = true,
		tools
	}: {
		passage: Passage;
		panes: TextId[];
		/** The chosen verse, or null when none is chosen. */
		selected: number | null;
		points?: boolean;
		accents?: boolean;
		/** English texts the column menus offer. */
		english?: TextId[];
		onselect?: (verse: number | null) => void;
		/** Replaces the passage reference in the top bar. */
		heading?: Snippet;
		/** A chapter opening, shown above the first verse and scrolled away with it. */
		opening?: Snippet;
		/** True while the chapter opening is still on screen. */
		atOpening?: boolean;
		/** Shown after the last verse, inside the scrolling text. */
		after?: Snippet;
		/** Shown directly under the chosen verse when there is no room for a side panel. */
		detail?: Snippet;
		/** Set the first column as running text, the way a printed Bible is read, instead of verse rows. */
		flow?: boolean;
		/** Whether the bar offers the one-, two- and three-column switch. */
		columns?: boolean;
		/** Extra controls at the end of the bar. */
		tools?: Snippet;
	} = $props();

	let grid = $state<HTMLElement>();
	let opener = $state<HTMLElement>();

	// The top bar shows the chapter only once its opening has scrolled out of sight.
	$effect(() => {
		if (!grid || !opener) return;
		const watcher = new IntersectionObserver(([entry]) => (atOpening = entry.isIntersecting), {
			root: grid,
			rootMargin: '-56px 0px 0px 0px'
		});
		watcher.observe(opener);
		return () => watcher.disconnect();
	});

	const available = $derived<TextId[]>([...english, originalFor(passage.testament)]);
	const verseNumbers = $derived(
		Array.from({ length: passage.to - passage.from + 1 }, (_, i) => passage.from + i)
	);
	const hasHebrew = $derived(panes.includes('wlc'));

	function setCount(count: number) {
		const next = panes.slice(0, count);
		for (const id of available) {
			if (next.length >= count) break;
			if (!next.includes(id)) next.push(id);
		}
		panes = next;
	}

	function setText(index: number, id: TextId) {
		const next = [...panes];
		const clash = next.indexOf(id);
		if (clash !== -1 && clash !== index) next[clash] = next[index];
		next[index] = id;
		panes = next;
	}

	/** Splits off a verse's first word, so its number can be kept on the same line as the word. */
	function lead(words: string): [string, string] {
		const at = words.search(/\s/);
		return at === -1 ? [words, ''] : [words.slice(0, at), words.slice(at)];
	}

	/** The BSB is set with its own headings and line breaks; another English text keeps only the
	 *  paragraphs and poetry lines that start where its verses start; Hebrew and Greek run on. */
	function modeFor(id: TextId): LayoutMode {
		if (id === 'bsb') return 'full';
		return texts[id].lang === 'en' ? 'verses' : 'none';
	}

	/** The verse under the mouse, so every line of a verse set over several lines lights together. */
	let hovered = $state<number | null>(null);

	function verseText(id: TextId, i: number): string {
		const raw = passage.text[id]?.[i] ?? '';
		return id === 'wlc' ? hebrewDisplay(raw, { points, accents }) : raw;
	}

	/** Read mode's chapter, as headings, titles, paragraphs and poems. */
	const units = $derived(
		flow
			? setChapter(
					verseNumbers.map((_, i) => verseText(panes[0], i)),
					passage.from,
					passage.layout,
					modeFor(panes[0])
				)
			: []
	);

	/** Choosing the chosen verse again lets it go, so a reader can always return to plain text. */
	function choose(verse: number) {
		const next = selected === verse ? null : verse;
		selected = next;
		onselect?.(next);
	}

	/** In running text a tap chooses its verse, but a drag that selects words is left alone, so
	 *  Scripture can be selected and copied. */
	function tap(verse: number) {
		const picked = window.getSelection();
		if (picked && !picked.isCollapsed && picked.toString().trim()) return;
		choose(verse);
	}

	/** Scrolls a verse into view, e.g. after it was chosen from the keyboard or opened from a link. */
	export function reveal(verse: number, block: ScrollLogicalPosition = 'nearest') {
		const row = grid?.querySelector<HTMLElement>(`[data-verse="${verse}"]`);
		if (!row || !grid) return;
		if (block === 'start' && verse === passage.from) {
			grid.scrollTop = 0;
			return;
		}
		row.scrollIntoView({ block, behavior: 'instant' as ScrollBehavior });
	}

	/** Scrolls just enough that a verse sits above anything covering the lowest `covered` pixels of the
	 *  window (a phone's Compare sheet), leaving it alone when it is already clear. */
	export function keepClear(verse: number, covered: number) {
		const rows = grid?.querySelectorAll<HTMLElement>(`[data-verse="${verse}"]`);
		if (!rows?.length || !grid) return;
		const limit = window.innerHeight - covered - 16;
		// A verse set over several lines is kept clear as a whole.
		const boxes = [...rows].map((r) => r.getBoundingClientRect());
		const box = {
			top: Math.min(...boxes.map((b) => b.top)),
			bottom: Math.max(...boxes.map((b) => b.bottom))
		};
		const top = grid.getBoundingClientRect().top + 56;
		const by = box.bottom > limit ? Math.min(box.bottom - limit, box.top - top) : 0;
		if (by > 0)
			grid.scrollBy({
				top: by,
				behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
			});
	}

	/** Returns the reading position to the top, used when a new chapter opens. */
	export function toTop() {
		if (grid) grid.scrollTop = 0;
	}
</script>

{#snippet number(verse: number)}<button
		type="button"
		class="n"
		aria-pressed={selected === verse}
		aria-label="{passage.book} {passage.chapter}:{verse}"
		onclick={(e) => {
			e.stopPropagation();
			choose(verse);
		}}
	>
		{verse}
	</button>{/snippet}

{#snippet run(id: TextId, piece: Piece)}
	{@const [first, rest] = piece.numbered ? lead(piece.text) : ['', piece.text]}
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (the verse number is the keyboard control; j and k also choose verses) -->
	<span
		class="v"
		class:on={selected === piece.verse}
		class:lit={hovered === piece.verse}
		data-verse={piece.verse}
		onclick={() => tap(piece.verse)}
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

{#snippet marks()}
	<button type="button" class="chip" aria-pressed={points} onclick={() => (points = !points)}>
		Vowel points
	</button>
	<button type="button" class="chip" aria-pressed={accents} onclick={() => (accents = !accents)}>
		Cantillation
	</button>
{/snippet}

<section class="reader" aria-label="Reader">
	<header class="bar">
		{#if heading}
			{@render heading()}
		{:else}
			<h2 class="ref">{passage.book} {passage.chapter}<span>:{passage.from}–{passage.to}</span></h2>
		{/if}

		<div class="tools">
			{#if hasHebrew}
				<div class="group in-bar" role="group" aria-label="Hebrew marks">{@render marks()}</div>
			{/if}
			{#if columns}
				<div class="group seg" role="group" aria-label="Columns">
					{#each [1, 2, 3] as count (count)}
						<button type="button" aria-pressed={panes.length === count} onclick={() => setCount(count)}>
							<span class="sr-only">{count} {count === 1 ? 'column' : 'columns'}</span>
							<span class="cols" aria-hidden="true">
								{#each Array(count) as _, i (i)}<i></i>{/each}
							</span>
						</button>
					{/each}
				</div>
			{/if}
			{#if tools}{@render tools()}{/if}
		</div>
	</header>

	<div class="grid cols-{panes.length}" class:flowing={flow} bind:this={grid}>
		{#if opening}
			<div class="opening" bind:this={opener}>{@render opening()}</div>
		{/if}

		{#each flow ? panes.slice(0, 1) : panes as id, index (index)}
			<div class="head {texts[id].lang}" class:first={index === 0} class:quiet={flow}>
				<label class="pick">
					<span class="sr-only">Text in column {index + 1}</span>
					<span class="shown" aria-hidden="true">
						<b>{texts[id].code}</b>
						<span>{texts[id].name}</span>
						<svg viewBox="0 0 16 16" fill="none">
							<path
								d="m4.5 6.5 3.5 3.5 3.5-3.5"
								stroke="currentColor"
								stroke-width="1.25"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
						</svg>
					</span>
					<select value={id} onchange={(e) => setText(index, e.currentTarget.value as TextId)}>
						{#each available as option (option)}
							<option value={option}>{texts[option].code} · {texts[option].name}</option>
						{/each}
					</select>
				</label>
				<span class="kind">{texts[id].kind}</span>
			</div>
		{/each}
		{#if hasHebrew && !flow}
			<div class="group in-text" role="group" aria-label="Hebrew marks">{@render marks()}</div>
		{/if}

		{#if flow}
			{@const id = panes[0]}
			<!-- Running text, set as a printed Bible sets it: paragraphs, poetry lines and section headings.
			     A verse set over several lines is one span per line, all sharing its data-verse. -->
			<div class="flow {texts[id].lang}" lang={texts[id].lang} dir={texts[id].dir}>
				{#each units as unit, u (u)}
					{#if unit.type === 'heading'}
						<h2 class="section">{unit.text}</h2>
					{:else if unit.type === 'title'}
						<p class="title">
							{#each unit.pieces as piece, k (k)}{#if k > 0}{' '}{/if}{@render run(id, piece)}{/each}
						</p>
					{:else if unit.type === 'para'}
						<p class="para {unit.kind}" class:indent={unit.indent} class:space={unit.space}>
							{#each unit.pieces as piece, k (k)}{#if k > 0}{' '}{/if}{@render run(id, piece)}{/each}
						</p>
					{:else}
						<p class="poem" class:space={unit.space}>
							{#each unit.lines as line, l (l)}<span class="line {line.kind} level-{line.level}">
									{#each line.pieces as piece, k (k)}{#if k > 0}{' '}{/if}{@render run(id, piece)}{/each}
								</span>{/each}
						</p>
					{/if}
				{/each}
			</div>
		{:else}
			{#each verseNumbers as verse, i (verse)}
				{#each panes as id, index (index)}
					{@const words = verseText(id, i)}
					<!-- A row is text, so its words can be selected and copied; a tap that selects nothing chooses
				     the verse. Its number in the first column is the keyboard control (j and k step too). -->
					<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
					<div
						class="verse {texts[id].lang}"
						class:first={index === 0}
						class:last={index === panes.length - 1}
						class:on={selected === verse}
						data-verse={index === 0 ? verse : undefined}
						onclick={() => tap(verse)}
					>
						{#if index === 0}
							<button
								type="button"
								class="num"
								aria-pressed={selected === verse}
								aria-label="{passage.book} {passage.chapter}:{verse}"
								onclick={(e) => {
									e.stopPropagation();
									choose(verse);
								}}
							>
								{verse}
							</button>
						{:else}
							<span class="num" aria-hidden="true">{verse}</span>
						{/if}
						{#if words}
							<span class="text" lang={texts[id].lang} dir={texts[id].dir}>{words}</span>
						{:else}
							<span class="text missing">Not in the {texts[id].code}</span>
						{/if}
					</div>
				{/each}
				{#if detail && selected === verse}
					<div class="detail">{@render detail()}</div>
				{/if}
			{/each}
		{/if}

		{#if after}
			<div class="after">{@render after()}</div>
		{/if}
	</div>
</section>

<style>
	.reader {
		/* Verse numerals hang in a gutter; headings and column names line up with the words. */
		--pad: 1.25rem;
		--gutter: 1.75rem;
		--gap: 0.625rem;
		--inset: calc(var(--pad) + var(--gutter) + var(--gap));
		display: flex;
		flex-direction: column;
		min-width: 0;
		min-height: 0;
		height: 100%;
		background: var(--bg-canvas);
		timeline-scope: --reading;
	}
	.bar {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 0.5rem 1rem;
		min-height: 3rem;
		padding: 0.5rem var(--pad);
		/* No hairline: the gold progress line is the bar's only edge, and Study's column heads draw
		   their own rule beneath it. */
		border-bottom: 1px solid transparent;
	}
	/* How far through the chapter the reader is, drawn along the bar's lower edge. */
	@supports (animation-timeline: scroll()) {
		.bar::after {
			content: '';
			position: absolute;
			inset: auto 0 -1px;
			height: 1px;
			background: var(--gold-edge);
			transform: scaleX(0);
			transform-origin: 0 50%;
			animation: reading linear both;
			animation-timeline: --reading;
			pointer-events: none;
		}
	}
	@keyframes reading {
		to {
			transform: scaleX(1);
		}
	}
	.ref {
		margin: 0;
		font-family: var(--serif);
		font-size: 1.1875rem;
		font-weight: 500;
		line-height: 1.2;
		letter-spacing: -0.01em;
		color: var(--text-primary);
	}
	.ref span {
		color: var(--text-secondary);
		font-weight: 400;
	}
	.tools {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.5rem 0.75rem;
		margin-left: auto;
	}
	.group {
		display: inline-flex;
		gap: 0.375rem;
	}
	.group.in-text {
		display: none;
	}
	.chip {
		min-height: 1.75rem;
		padding: 0 0.625rem;
		border: 1px solid var(--border-strong);
		border-radius: 999px;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-secondary);
		white-space: nowrap;
		transition:
			color 0.15s var(--ease-out),
			border-color 0.15s var(--ease-out),
			background-color 0.15s var(--ease-out),
			transform 0.12s var(--ease-out);
	}
	.chip:hover {
		color: var(--text-primary);
		border-color: var(--border-active);
	}
	.chip:active {
		transform: translateY(1px);
	}
	/* A mark that is shown is plainly on, without spending the gold. */
	.chip[aria-pressed='true'] {
		color: var(--text-primary);
		border-color: var(--border-active);
		background: var(--bg-hover);
	}
	.seg {
		gap: 0;
		padding: 2px;
		border: 1px solid var(--border-strong);
		border-radius: 7px;
		background: var(--bg-input);
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45);
	}
	.seg button {
		display: grid;
		place-items: center;
		width: 2rem;
		height: 1.5rem;
		border-radius: 5px;
		color: var(--text-secondary);
		transition:
			color 0.15s var(--ease-out),
			background-color 0.15s var(--ease-out);
	}
	.seg button:hover {
		color: var(--text-primary);
	}
	.seg button:active {
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.5);
	}
	.seg button[aria-pressed='true'] {
		background: var(--bg-hover);
		color: var(--text-primary);
		box-shadow:
			0 1px 2px rgba(0, 0, 0, 0.5),
			inset 0 1px 0 var(--edge-light);
	}
	.cols {
		display: inline-flex;
		gap: 2px;
	}
	.cols i {
		width: 3px;
		height: 10px;
		border-radius: 1px;
		background: currentColor;
	}

	.grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		flex: 1;
		min-height: 0;
		overflow: var(--reader-overflow, auto);
		overscroll-behavior: contain;
		/* Room to scroll the last verses above a phone's Compare sheet when it is open. */
		padding-bottom: max(3rem, var(--sheet-space, 0px));
		scroll-padding-block: 3.5rem 4rem;
		scroll-timeline: --reading block;
		scrollbar-width: thin;
		/* Text fades out at the lower edge instead of being cut mid-line. */
		mask-image: var(--reader-mask, linear-gradient(to bottom, #000 calc(100% - 3rem), transparent));
	}
	/* One column keeps a book's measure instead of running the full width of the canvas. */
	.grid.cols-1 {
		grid-template-columns: minmax(0, 41rem);
		justify-content: center;
	}
	.grid.cols-2 {
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}
	.grid.cols-3 {
		grid-template-columns: repeat(3, minmax(0, 1fr));
	}
	.opening {
		grid-column: 1 / -1;
		padding: 2.75rem var(--pad) 1.75rem var(--inset);
	}
	.head {
		position: sticky;
		top: 0;
		z-index: 1;
		container-type: inline-size;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		min-height: 2.5rem;
		margin-bottom: 0.75rem;
		padding: 0 var(--pad) 0 var(--inset);
		/* Opaque, so scrolled text never shows through the column names. */
		background: var(--bg-canvas);
		border-block: 1px solid var(--border-subtle);
		border-left: 1px solid var(--border-subtle);
	}
	/* Hebrew is set from the right, so its name sits at the outer edge of its own text. */
	.head.he {
		padding-left: var(--pad);
	}
	.head.first,
	.verse.first {
		border-left-color: transparent;
	}
	/* The column's text is named in two weights; the menu itself lies unseen over the name. */
	.pick {
		position: relative;
		display: flex;
		flex: 0 1 auto;
		min-width: 0;
		margin-left: -0.5rem;
		padding: 0.25rem 0.25rem 0.25rem 0.5rem;
		border-radius: 6px;
		transition: background-color 0.15s var(--ease-out);
	}
	.pick:hover {
		background: var(--bg-hover);
	}
	.pick:active {
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45);
	}
	.pick:has(select:focus-visible) {
		outline: 2px solid var(--accent-gold);
		outline-offset: 2px;
	}
	.shown {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-width: 0;
		font-size: 0.8125rem;
		line-height: 1.25rem;
		white-space: nowrap;
	}
	.shown b {
		flex: none;
		font-weight: 600;
		letter-spacing: -0.005em;
		color: var(--text-primary);
	}
	.shown span {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		color: var(--text-secondary);
	}
	.shown svg {
		flex: none;
		width: 1rem;
		height: 1rem;
		margin-left: -0.25rem;
		color: var(--text-secondary);
		transition:
			transform 0.15s var(--ease-out),
			color 0.15s var(--ease-out);
	}
	.pick:hover .shown span {
		color: var(--text-body);
	}
	.pick:hover .shown svg {
		color: var(--accent-gold);
		transform: translateY(1px);
	}
	select {
		appearance: none;
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		border: 0;
		opacity: 0;
		font-size: 0.875rem;
		cursor: pointer;
	}
	.kind {
		flex: none;
		font-size: 0.75rem;
		color: var(--text-secondary);
		white-space: nowrap;
	}
	/* A narrow column keeps the text's name and lets its kind go. */
	@container (max-width: 15rem) {
		.kind {
			display: none;
		}
	}

	.verse {
		--rule: transparent;
		display: grid;
		grid-template-columns: var(--gutter) minmax(0, 1fr);
		align-items: baseline;
		column-gap: var(--gap);
		padding: 0.375rem var(--pad);
		border-left: 1px solid var(--border-subtle);
		box-shadow:
			inset 0 1px 0 var(--rule),
			inset 0 -1px 0 var(--rule);
		text-align: start;
		transition:
			background-color 0.18s var(--ease-out),
			box-shadow 0.18s var(--ease-out);
	}
	.verse:hover {
		background: rgba(255, 255, 255, 0.022);
	}
	.num:focus-visible {
		outline-offset: 1px;
	}
	/* Pressing a verse sets its number down, like a key. */
	.verse:active .num {
		transform: scale(0.88);
	}
	/* The chosen verse is a lit band between two fine gold rules, running across every column. */
	.verse.on {
		--rule: rgba(212, 163, 89, 0.2);
		background: linear-gradient(rgba(212, 163, 89, 0.085), rgba(212, 163, 89, 0.06));
	}
	.num {
		justify-self: end;
		min-width: 1.375rem;
		height: 1.375rem;
		padding: 0 0.125rem;
		font-family: var(--serif);
		font-size: 0.8125rem;
		font-style: italic;
		line-height: 1.375rem;
		text-align: center;
		/* Quiet at rest: gold is kept for the verse a reader has chosen. */
		color: var(--text-secondary);
		border-radius: 999px;
		font-variant-numeric: lining-nums;
		transition:
			background-color 0.15s var(--ease-out),
			color 0.15s var(--ease-out),
			transform 0.12s var(--ease-out);
	}
	/* The chosen verse wears a filled marker, so it is clear at rest that a verse can be chosen. */
	.verse:hover .num {
		background: var(--gold-dim);
		color: var(--accent-gold);
	}
	.verse.on .num {
		background: var(--accent-gold);
		color: var(--bg-canvas);
		font-style: normal;
		font-weight: 600;
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.35);
	}
	.text {
		font-family: var(--serif);
		font-size: 1.125rem;
		line-height: 1.7;
		color: var(--text-primary);
		font-variant-numeric: oldstyle-nums;
		font-kerning: normal;
		text-wrap: pretty;
	}
	.text.missing {
		font-family: var(--sans);
		font-size: 0.8125rem;
		font-style: normal;
		color: var(--text-secondary);
	}
	.verse.he .text {
		font-family: var(--hebrew);
		font-size: 1.375rem;
		line-height: 1.95;
	}
	.verse.grc .text {
		font-family: var(--greek);
		font-size: 1.1875rem;
		line-height: 1.75;
	}
	.verse.he {
		grid-template-columns: minmax(0, 1fr) var(--gutter);
	}
	.verse.he .num {
		order: 2;
		justify-self: start;
	}

	/* ---------- running text (Read) ---------- */
	.grid.flowing {
		grid-template-columns: minmax(0, 38rem);
		justify-content: center;
	}
	.grid.flowing .opening,
	.grid.flowing .after {
		--inset: var(--pad);
	}
	.grid.flowing .opening {
		padding-bottom: 0.5rem;
	}
	/* While reading, the gold progress line is the bar's only edge. */
	.reader:has(.grid.flowing) .bar {
		border-bottom-color: transparent;
	}
	/* The text being read is named once, quietly, as a menu under the opening. */
	.head.quiet {
		position: static;
		min-height: 0;
		margin: 0.5rem 0 1.75rem;
		padding: 0 var(--pad);
		border: 0;
		background: none;
		backdrop-filter: none;
	}
	.head.quiet .kind {
		display: none;
	}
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

	.after {
		grid-column: 1 / -1;
	}
	.detail {
		display: none;
	}
	@container workspace (max-width: 44rem) {
		.detail {
			display: block;
			grid-column: 1 / -1;
			margin: 0.5rem 0 0.75rem;
			padding: 0.875rem var(--pad) 1rem;
			background: var(--bg-surface);
			border-block: 1px solid var(--border-subtle);
		}
	}
	/* Narrow: each verse shows its texts one under another instead of side by side. */
	@container workspace (max-width: 40rem) {
		.reader {
			--pad: 1rem;
			--gutter: 1.5rem;
			--gap: 0.5rem;
		}
		.bar {
			flex-wrap: nowrap;
			gap: 0.5rem;
			padding-block: 0.375rem;
		}
		.group.in-bar {
			display: none;
		}
		.grid.cols-2,
		.grid.cols-3 {
			grid-template-columns: minmax(0, 1fr);
		}
		.opening {
			padding-block: 1.75rem 1.25rem;
		}
		.flow {
			font-size: 1.1875rem;
			line-height: 1.75;
		}
		/* The texts being read are listed once above the chapter, with the Hebrew marks beneath. */
		.head {
			position: static;
			min-height: 2.25rem;
			margin: 0;
			border: 0;
			backdrop-filter: none;
			background: none;
		}
		.head.he {
			padding-left: var(--inset);
		}
		.head.first {
			border-top: 1px solid var(--border-subtle);
			padding-top: 0.375rem;
		}
		.head.quiet {
			min-height: 0;
			margin: 0.25rem 0 1.25rem;
			padding-top: 0;
			border: 0;
		}
		.group.in-text {
			display: flex;
			grid-column: 1 / -1;
			padding: 0.375rem var(--pad) 0 var(--inset);
		}
		.verse {
			padding-block: 0.125rem;
			border-left: 0;
			box-shadow: none;
		}
		.verse.on {
			background: rgba(212, 163, 89, 0.07);
		}
		.verse.first {
			margin-top: 0.625rem;
			padding-top: 0.5rem;
			box-shadow: inset 0 1px 0 var(--rule);
		}
		.verse.last {
			padding-bottom: 0.5rem;
			box-shadow: inset 0 -1px 0 var(--rule);
		}
		.verse.first.last {
			box-shadow:
				inset 0 1px 0 var(--rule),
				inset 0 -1px 0 var(--rule);
		}
		.verse:not(.first) .num {
			visibility: hidden;
		}
	}
	@media (pointer: coarse) {
		.chip,
		.seg button {
			min-height: 2.75rem;
		}
		.seg button {
			width: 2.75rem;
		}
		.pick {
			min-height: 2.75rem;
			align-items: center;
		}
	}
	/* A phone keeps the full touch height and gives up a little width, so the bar stays one row. */
	@container workspace (max-width: 40rem) {
		@media (pointer: coarse) {
			.seg button {
				width: 2.375rem;
			}
		}
	}
</style>
