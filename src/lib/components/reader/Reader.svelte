<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Passage, TextId } from '#lib/data/passages.js';
	import { texts, englishTexts, originalFor } from '#lib/data/texts.js';
	import { hebrewDisplay } from '#lib/hebrew.js';
	import { setChapter, type LayoutMode } from '#lib/layout.js';
	import type { VerseTracking } from '#lib/study/taxonomy.js';
	import ReaderFlow from './ReaderFlow.svelte';
	import VerseHoverRail from './VerseHoverRail.svelte';

	let {
		passage,
		panes = $bindable(),
		selected = $bindable(),
		points = $bindable(true),
		accents = $bindable(true),
		english = englishTexts,
		tracking = {},
		onselect,
		onaction,
		heading,
		opening,
		atOpening = $bindable(true),
		after,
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
		tracking?: Record<number, VerseTracking>;
		onselect?: (verse: number | null) => void;
		onaction?: (action: 'compare' | 'status' | 'priority' | 'note' | 'echoes', verse: number) => void;
		/** Replaces the passage reference in the top bar. */
		heading?: Snippet;
		/** A chapter opening, shown above the first verse and scrolled away with it. */
		opening?: Snippet;
		/** True while the chapter opening is still on screen. */
		atOpening?: boolean;
		/** Shown after the last verse, inside the scrolling text. */
		after?: Snippet;
		/** Set the first column as running text, the way a printed Bible is read, instead of verse rows. */
		flow?: boolean;
		/** Whether the bar offers the one-, two- and three-column switch. */
		columns?: boolean;
		/** Extra controls at the end of the bar. */
		tools?: Snippet;
	} = $props();

	let grid = $state<HTMLElement>();
	let opener = $state<HTMLElement>();
	let hoveredVerse = $state<number | null>(null);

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

	/** The BSB is set with its own headings and line breaks; another English text keeps only the
	 *  paragraphs and poetry lines that start where its verses start; Hebrew and Greek run on. */
	function modeFor(id: TextId): LayoutMode {
		if (id === 'bsb') return 'full';
		return texts[id].lang === 'en' ? 'verses' : 'none';
	}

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

	/** The first verse whose text shows below the top bar: what a key acts on when no verse is chosen. */
	export function firstInView(): number | null {
		if (!grid) return null;
		const top = grid.getBoundingClientRect().top + 56;
		for (const row of grid.querySelectorAll<HTMLElement>('[data-verse]')) {
			if (row.getBoundingClientRect().bottom > top) return Number(row.dataset.verse);
		}
		return null;
	}

	/** Returns the reading position to the top, used when a new chapter opens. */
	export function toTop() {
		if (grid) grid.scrollTop = 0;
	}
</script>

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
			<ReaderFlow
				id={panes[0]}
				book={passage.book}
				chapter={passage.chapter}
				{units}
				{selected}
				{tracking}
				{onaction}
				onchoose={choose}
				ontap={tap}
			/>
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
						onpointerenter={(e) => e.pointerType === 'mouse' && (hoveredVerse = verse)}
						onpointerleave={() => hoveredVerse === verse && (hoveredVerse = null)}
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
						<!-- Only under the mouse: columns have no margin, so a rail left showing would sit on the
						     text. Keyboard readers reach the same actions with D, S, P, N and E. -->
						{#if index === panes.length - 1 && onaction && hoveredVerse === verse}
							<div class="rail-slot">
								<VerseHoverRail
									bookName={passage.book}
									chapter={passage.chapter}
									{verse}
									tracked={tracking[verse] ?? null}
									oncompare={(v) => onaction('compare', v)}
									ontrack={(v, m) => onaction(m, v)}
									onnote={(v) => onaction('note', v)}
									onechoes={(v) => onaction('echoes', v)}
								/>
							</div>
						{/if}
					</div>
				{/each}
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
	.verse.last {
		position: relative;
	}
	/* Set on the verse's last line, which usually ends short of the column's edge. */
	.rail-slot {
		position: absolute;
		bottom: 0.125rem;
		right: var(--pad);
		z-index: 2;
		animation: rail-in 0.15s var(--ease-out);
	}
	@keyframes rail-in {
		from {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.rail-slot {
			animation: none;
		}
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
		font-size: calc(1.125rem * var(--reader-scale, 1));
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
		font-size: calc(1.375rem * var(--reader-scale, 1));
		line-height: 1.95;
	}
	.verse.grc .text {
		font-family: var(--greek);
		font-size: calc(1.1875rem * var(--reader-scale, 1));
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

	.after {
		grid-column: 1 / -1;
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
