<script lang="ts">
	import { isTracked, type VerseTracking } from '#lib/study/taxonomy.js';

	let {
		bookName,
		chapter,
		verse,
		tracked = null,
		oncompare,
		ontrack,
		onnote,
		onechoes
	}: {
		bookName: string;
		chapter: number;
		verse: number;
		tracked?: Pick<VerseTracking, 'status' | 'priority'> | null;
		oncompare: (verse: number) => void;
		ontrack: (verse: number, mode: 'status' | 'priority') => void;
		onnote: (verse: number) => void;
		onechoes: (verse: number) => void;
	} = $props();

	const hasTracking = $derived(isTracked(tracked));
</script>

<!-- A span, since the rail sits inside a line of running text (a <p>). -->
<span class="hover-rail" role="toolbar" aria-label="Actions for {bookName} {chapter}:{verse}">
	<button
		type="button"
		title="Compare translations (D)"
		aria-label="Compare {bookName} {chapter}:{verse} (D)"
		onclick={(e) => {
			e.stopPropagation();
			oncompare(verse);
		}}
	>
		<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
			<path
				d="M3 5.5h9.5m0 0L10 3m2.5 2.5L10 8M13 10.5H3.5m0 0L6 8m-2.5 2.5L6 13"
				stroke="currentColor"
				stroke-width="1.35"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
		</svg>
	</button>
	<button
		type="button"
		class:active={hasTracking}
		title="Status & priority (S / P)"
		aria-label="Track status and priority for {bookName} {chapter}:{verse} (S or P)"
		onclick={(e) => {
			e.stopPropagation();
			ontrack(verse, 'status');
		}}
	>
		<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
			<path
				d="M4 2.75v10.5M4 3.5h7.25L9.5 6.25 11.25 9H4"
				stroke="currentColor"
				stroke-width="1.35"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
		</svg>
	</button>
	<button
		type="button"
		title="Add or view note (N)"
		aria-label="Notes for {bookName} {chapter}:{verse} (N)"
		onclick={(e) => {
			e.stopPropagation();
			onnote(verse);
		}}
	>
		<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
			<path
				d="M11.5 2.75 13.25 4.5 6 11.75l-2.5.75.75-2.5L11.5 2.75Z"
				stroke="currentColor"
				stroke-width="1.35"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
		</svg>
	</button>
	<button
		type="button"
		title="Trace echoes (E)"
		aria-label="Echoes for {bookName} {chapter}:{verse} (E)"
		onclick={(e) => {
			e.stopPropagation();
			onechoes(verse);
		}}
	>
		<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
			<circle cx="3.5" cy="8" r="1.5" stroke="currentColor" stroke-width="1.35" />
			<circle cx="12.5" cy="4" r="1.5" stroke="currentColor" stroke-width="1.35" />
			<circle cx="12.5" cy="12" r="1.5" stroke="currentColor" stroke-width="1.35" />
			<path d="M5 8c3 0 3-4 6-4M5 8c3 0 3 4 6 4" stroke="currentColor" stroke-width="1.35" />
		</svg>
	</button>
</span>

<style>
	.hover-rail {
		display: inline-flex;
		align-items: center;
		gap: 2px;
		padding: 2px;
		border: 1px solid var(--border-strong);
		border-radius: 7px;
		background: var(--bg-raised);
		box-shadow:
			0 4px 14px rgba(0, 0, 0, 0.45),
			inset 0 1px 0 var(--edge-light);
	}
	button {
		display: grid;
		place-items: center;
		width: 1.625rem;
		height: 1.625rem;
		border-radius: 5px;
		color: var(--text-secondary);
		transition:
			background-color 0.12s var(--ease-out),
			color 0.12s var(--ease-out);
	}
	button svg {
		width: 0.9375rem;
		height: 0.9375rem;
	}
	button:hover,
	button:focus-visible {
		background: var(--bg-hover);
		color: var(--text-primary);
	}
	button.active {
		color: var(--accent-gold);
	}
	@media (pointer: coarse) {
		.hover-rail {
			display: none;
		}
	}
</style>
