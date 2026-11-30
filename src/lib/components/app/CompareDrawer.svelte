<script lang="ts">
	import CompareStack from '#lib/components/reader/CompareStack.svelte';
	import PassageNotes from '#lib/components/study/PassageNotes.svelte';
	import EchoList from './EchoList.svelte';
	import { placeLabel, readerEnglish, type BibleBook } from '#lib/bible.js';
	import type { Passage, TextId } from '#lib/data/passages.js';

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
		onclose: () => void;
	} = $props();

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
			<div class="panel">
				{#if study && selected === null}
					<p class="hint">Choose a verse to compare it across every translation and trace its echoes.</p>
				{:else if shown !== null}
					<CompareStack {passage} verse={shown} {base} omit={panes} english={readerEnglish} />
					<EchoList {book} {chapter} verse={shown} />
					<PassageNotes bookAbbrev={book.abbrev} {chapter} verse={shown} />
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
		<div class="sheet-body">
			{#if shown !== null}
				<CompareStack {passage} verse={shown} {base} omit={panes} english={readerEnglish} />
				<EchoList {book} {chapter} verse={shown} />
				<PassageNotes bookAbbrev={book.abbrev} {chapter} verse={shown} />
			{/if}
		</div>
	</section>
{/if}

<style>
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
