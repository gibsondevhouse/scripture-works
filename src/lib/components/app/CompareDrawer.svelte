<script lang="ts">
	import StatusIcon from '#lib/components/study/StatusIcon.svelte';
	import CompareStack from '#lib/components/reader/CompareStack.svelte';
	import PassageNotes from '#lib/components/study/PassageNotes.svelte';
	import TagEditor from '#lib/components/study/TagEditor.svelte';
	import EchoList from './EchoList.svelte';
	import GeminiPanel, { type Scope } from '#lib/components/gemini/GeminiPanel.svelte';
	import { texts } from '#lib/data/texts.js';
	import { tick } from 'svelte';
	import { placeLabel, readerEnglish, type BibleBook } from '#lib/bible.js';
	import type { Passage, TextId } from '#lib/data/passages.js';
	import { priorityOption, statusOption, type VerseTracking } from '#lib/study/taxonomy.js';

	let {
		book,
		chapter,
		passage,
		panes,
		base,
		study,
		narrow,
		selected,
		shown,
		tracking = null,
		onopenTracking,
		ontrackingSaved,
		onclose
	}: {
		book: BibleBook;
		chapter: number;
		passage: Passage;
		panes: TextId[];
		base: TextId;
		study: boolean;
		narrow: boolean;
		selected: number | null;
		shown: number | null;
		tracking?: VerseTracking | null;
		onopenTracking?: (mode: 'status' | 'priority') => void;
		/** A tracking row saved from the drawer (tags), for the reader's chapter map. */
		ontrackingSaved?: (item: VerseTracking) => void;
		onclose: () => void;
	} = $props();

	let panelEl = $state<HTMLElement>();
	let notesRef = $state<ReturnType<typeof PassageNotes>>();

	// The panel holds the study tools or, when asked, Gemini (Phase 5). The study tools stay
	// mounted behind it, so a note being written is not lost by looking at an answer.
	let mode = $state<'study' | 'gemini'>('study');

	/** The texts on screen for this chapter, the original language last. */
	const sent = $derived.by(() => {
		const original: TextId = passage.testament === 'OT' ? 'wlc' : 'tr';
		const ids = [...new Set<TextId>([base, ...panes])].filter((id) => id !== original && passage.text[id]);
		return passage.text[original] ? [...ids, original] : ids;
	});
	function grounded(from: number, to: number) {
		const verses = [];
		for (let n = from; n <= to; n++) {
			verses.push({
				ref: placeLabel({ book, chapter, verse: n }),
				texts: sent.map((id) => ({ code: texts[id].code, text: passage.text[id]?.[n - passage.from] ?? '' }))
			});
		}
		return verses;
	}
	const scopesFor = (v: number): Scope[] => [
		{
			id: 'verse',
			label: placeLabel({ book, chapter, verse: v }),
			grounding: () => ({ scope: placeLabel({ book, chapter, verse: v }), verses: grounded(v, v) })
		},
		{
			id: 'chapter',
			label: `${placeLabel({ book, chapter })} (whole chapter)`,
			grounding: () => ({ scope: placeLabel({ book, chapter }), verses: grounded(passage.from, passage.to) })
		}
	];
	function saveInsight(markdown: string, model: string): 'saved' | 'waiting' {
		const result = notesRef?.appendInsight(markdown, model) ?? 'waiting';
		if (result === 'waiting') {
			// The notes need signing in to, or unlocking, first: show them, and the answer is
			// added as soon as they open.
			mode = 'study';
			void tick().then(() => notesRef?.focusInput());
		}
		return result;
	}

	export function focusSection(section: 'compare' | 'echoes' | 'notes') {
		mode = 'study';
		const behavior: ScrollBehavior = matchMedia('(prefers-reduced-motion: reduce)').matches
			? 'instant'
			: 'smooth';
		if (section === 'compare') {
			panelEl?.scrollTo({ top: 0, behavior });
		} else if (section === 'echoes') {
			panelEl?.querySelector('#echoes-title')?.scrollIntoView({ block: 'start', behavior });
		} else {
			notesRef?.focusInput();
		}
	}

	const activeStatus = $derived(statusOption(tracking?.status ?? 'unread'));
	const activePriority = $derived(priorityOption(tracking?.priority ?? 'none'));

	// Closing from inside the panel hands focus back to the verse it described, so it doesn't drop to
	// the page as the panel goes.
	function close() {
		const verse = selected ?? shown;
		const inside = document.activeElement?.closest('aside.drawer, section.sheet');
		onclose();
		if (verse === null || !inside) return;
		document.querySelector<HTMLElement>(`[data-verse="${verse}"] button`)?.focus({ preventScroll: true });
	}

	// Dragging the sheet's header down past a short distance lets the verse go.
	let drag = $state(0);
	let dragFrom: number | null = null;
	function grab(event: PointerEvent) {
		if ((event.target as HTMLElement).closest('button')) return;
		dragFrom = event.clientY;
		try {
			(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		} catch {
			// The pointer already ended; the drag still works while it stays over the header.
		}
	}
	function pull(event: PointerEvent) {
		if (dragFrom !== null) drag = Math.max(0, event.clientY - dragFrom);
	}
	function letGo() {
		if (dragFrom === null) return;
		dragFrom = null;
		if (drag > 72) close();
		drag = 0;
	}
</script>

{#snippet content(v: number)}
	<div class="modes" role="group" aria-label="Panel">
		<button type="button" aria-pressed={mode === 'study'} onclick={() => (mode = 'study')}>Study</button>
		<button type="button" aria-pressed={mode === 'gemini'} onclick={() => (mode = 'gemini')}>
			<span aria-hidden="true">✦</span> Ask Gemini
		</button>
	</div>
	{#if mode === 'gemini'}
		<GeminiPanel
			scopes={scopesFor(v)}
			translations={sent.map((id) => texts[id].code).join(', ')}
			getNote={() => notesRef?.noteText() ?? ''}
			onsave={saveInsight}
			saveTo={placeLabel({ book, chapter, verse: v })}
		/>
	{/if}
	<div class="study" hidden={mode === 'gemini'}>
		<CompareStack {passage} verse={v} {base} omit={panes} english={readerEnglish} />
		<EchoList {book} {chapter} verse={v} />
		{#if onopenTracking}
			<div class="tracking-bar" role="group" aria-label="Study tracking">
				<button
					type="button"
					class="track-pill"
					aria-label="Status: {activeStatus.label} (S)"
					onclick={() => onopenTracking('status')}
				>
					<StatusIcon status={activeStatus.value} size={13} />
					<span>{activeStatus.label}</span>
					<kbd>S</kbd>
				</button>
				<button
					type="button"
					class="track-pill"
					aria-label="Priority: {activePriority.label} (P)"
					onclick={() => onopenTracking('priority')}
				>
					<span>{activePriority.label}</span>
					<kbd>P</kbd>
				</button>
			</div>
			<TagEditor bookAbbrev={book.abbrev} {chapter} verse={v} {tracking} onsaved={ontrackingSaved} />
		{/if}
		<PassageNotes bind:this={notesRef} bookAbbrev={book.abbrev} {chapter} verse={v} />
	</div>
{/snippet}

{#if !narrow}
	<!-- Compare stays out of the way while reading: it slides in when a verse is chosen,
	     and in Study it stays open. -->
	<aside
		class="drawer"
		class:open={study || selected !== null}
		aria-labelledby="compare-title"
		inert={!study && selected === null}
	>
		<div class="drawer-inner">
			<header class="bar-title">
				<h2 id="compare-title">Compare</h2>
				{#if selected !== null}
					<p>{placeLabel({ book, chapter, verse: selected })}</p>
					<button type="button" class="close" onclick={close} title="Let the verse go (Esc)">
						<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
							<path
								d="m4.5 4.5 7 7m0-7-7 7"
								stroke="currentColor"
								stroke-width="1.25"
								stroke-linecap="round"
							/>
						</svg>
						<span class="sr-only">Close Compare</span>
					</button>
				{/if}
			</header>
			<div class="panel" bind:this={panelEl}>
				{#if study && selected === null}
					<p class="hint">Choose a verse to compare it across every translation and trace its echoes.</p>
				{:else if shown !== null}
					{@render content(shown)}
				{/if}
			</div>
		</div>
	</aside>
{:else}
	<!-- On a phone, Compare rises from below over the lower part of the page; the chosen verse
	     is kept above it. Drag the handle down, tap the verse again or press Esc to let it go. -->
	<section
		class="sheet"
		class:open={selected !== null}
		class:dragging={drag > 0}
		style:--drag="{drag}px"
		aria-labelledby="sheet-title"
		inert={selected === null}
	>
		<!-- svelte-ignore a11y_no_static_element_interactions (dragging is a touch shortcut; the close button and Esc do the same) -->
		<header
			class="sheet-head"
			onpointerdown={grab}
			onpointermove={pull}
			onpointerup={letGo}
			onpointercancel={letGo}
		>
			<span class="handle" aria-hidden="true"></span>
			<h2 id="sheet-title">
				Compare{#if shown !== null}<span>{placeLabel({ book, chapter, verse: shown })}</span>{/if}
			</h2>
			<button type="button" class="close" onclick={close}>
				<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
					<path d="m4.5 4.5 7 7m0-7-7 7" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" />
				</svg>
				<span class="sr-only">Close Compare</span>
			</button>
		</header>
		<div class="sheet-body" bind:this={panelEl}>
			{#if shown !== null}
				{@render content(shown)}
			{/if}
		</div>
	</section>
{/if}

<style>
	.modes {
		display: inline-flex;
		justify-self: start;
		align-self: start;
		margin-bottom: 0.75rem;
		padding: 2px;
		border: 1px solid var(--border-strong);
		border-radius: 6px;
		background: var(--bg-input);
	}
	.modes button {
		min-height: 1.75rem;
		padding: 0 0.625rem;
		border-radius: 3px;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-secondary);
	}
	.modes button span {
		color: var(--accent-gold);
	}
	.modes button[aria-pressed='true'] {
		color: var(--text-primary);
		background: var(--bg-hover);
		box-shadow: inset 0 1px 0 var(--edge-light);
	}
	.study[hidden] {
		display: none;
	}
	@media (pointer: coarse) {
		.modes button {
			min-height: 2.75rem;
		}
	}

	.drawer {
		grid-column: 3;
		grid-row: 2;
		min-width: 0;
		overflow: hidden;
	}
	/* The panel keeps its width while its track opens, so it slides in whole instead of reflowing. */
	.drawer-inner {
		display: flex;
		flex-direction: column;
		width: var(--panel-w, 21rem);
		height: 100%;
		background: var(--bg-surface);
		border-left: 1px solid var(--border-subtle);
		opacity: 0;
		transition: opacity 0.24s var(--ease-out);
	}
	.drawer.open .drawer-inner {
		opacity: 1;
		transition-delay: 0.06s;
	}
	.hint {
		margin: 0.25rem 0 0;
		font-size: 0.8125rem;
		line-height: 1.55;
		color: var(--text-secondary);
		text-wrap: pretty;
	}
	.close {
		flex: none;
		display: grid;
		place-items: center;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: 6px;
		color: var(--text-secondary);
		transition:
			background-color 0.15s var(--ease-out),
			color 0.15s var(--ease-out);
	}
	.close svg {
		width: 1rem;
		height: 1rem;
	}
	.close:hover {
		background: var(--bg-hover);
		color: var(--text-primary);
	}
	.close:active {
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45);
	}
	.bar-title {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-height: 3rem;
		padding: 0.5rem 0.875rem 0.5rem 1.125rem;
		border-bottom: 1px solid var(--border-subtle);
	}
	.bar-title h2 {
		margin: 0 auto 0 0;
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--text-primary);
	}
	.bar-title p {
		margin: 0;
		font-size: 0.8125rem;
		color: var(--text-secondary);
	}
	.panel {
		flex: 1;
		min-height: 0;
		overflow: auto;
		overscroll-behavior: contain;
		padding: 1rem 1.125rem 3rem;
		scrollbar-width: thin;
		mask-image: linear-gradient(to bottom, #000 calc(100% - 2.5rem), transparent);
	}

	/* ---------- phone: Compare as a sheet from below ---------- */
	.sheet {
		position: fixed;
		inset: auto 0 0;
		z-index: 20;
		display: flex;
		flex-direction: column;
		max-height: 60dvh;
		background: var(--bg-surface);
		border-top: 1px solid var(--border-strong);
		border-radius: 14px 14px 0 0;
		box-shadow:
			inset 0 1px 0 var(--edge-light),
			0 -16px 40px -16px rgba(0, 0, 0, 0.75);
		transform: translateY(calc(100% + 1rem));
		visibility: hidden;
		transition:
			transform 0.34s var(--ease-out),
			visibility 0s 0.34s;
	}
	.sheet.open {
		transform: translateY(var(--drag, 0px));
		visibility: visible;
		transition:
			transform 0.38s var(--ease-out),
			visibility 0s;
	}
	.sheet.dragging {
		transition: none;
	}
	.sheet-head {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.25rem 0.75rem;
		padding: 0.375rem 0.625rem 0.5rem 1rem;
		border-bottom: 1px solid var(--border-subtle);
		touch-action: none;
		cursor: grab;
	}
	.handle {
		grid-column: 1 / -1;
		justify-self: center;
		width: 2.25rem;
		height: 4px;
		border-radius: 999px;
		background: var(--control);
		opacity: 0.6;
	}
	.sheet-head h2 {
		margin: 0;
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--text-primary);
	}
	.sheet-head h2 span {
		margin-left: 0.5rem;
		font-weight: 400;
		color: var(--text-secondary);
	}
	.sheet-body {
		flex: 1;
		min-height: 0;
		overflow: auto;
		overscroll-behavior: contain;
		padding: 0.875rem 1rem calc(1.5rem + env(safe-area-inset-bottom));
	}
	.tracking-bar {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-bottom: 0.625rem;
		margin-top: 1rem;
		padding-top: 1rem;
		border-top: 1px solid var(--border-subtle);
	}
	.track-pill {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		min-height: 1.75rem;
		padding: 0 0.625rem;
		border: 1px solid var(--border-strong);
		border-radius: 999px;
		background: var(--bg-raised);
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-body);
		transition:
			background-color 0.15s var(--ease-out),
			color 0.15s var(--ease-out),
			border-color 0.15s var(--ease-out);
	}
	.track-pill:hover {
		background: var(--bg-hover);
		color: var(--text-primary);
		border-color: var(--border-active);
	}
	.track-pill kbd {
		font-family: var(--mono);
		font-size: 0.6875rem;
		color: var(--text-secondary);
	}

	@container workspace (max-width: 62rem) {
		.drawer-inner {
			--panel-w: 19rem;
		}
	}
	@container workspace (max-width: 44rem) {
		.drawer {
			display: none;
		}
	}
	@media (pointer: coarse) {
		.close {
			width: 2.75rem;
			height: 2.75rem;
		}
	}
</style>
