<script lang="ts">
	import StatusIcon from './StatusIcon.svelte';
	import { tick } from 'svelte';
	import { page } from '$app/state';
	import { placeLabel, type BibleBook } from '#lib/bible.js';
	import SignInPrompt from '#lib/components/account/SignInPrompt.svelte';
	import {
		PRIORITY_OPTIONS,
		STATUS_OPTIONS,
		type TrackingPriority,
		type TrackingStatus,
		type VerseTracking
	} from '#lib/study/taxonomy.js';

	let {
		book,
		chapter,
		onsaved
	}: {
		book: BibleBook;
		chapter: number;
		/** Called with the saved row and the field the reader changed. */
		onsaved?: (item: VerseTracking, field: 'status' | 'priority') => void;
	} = $props();

	let dialog = $state<HTMLDialogElement>();
	let listEl = $state<HTMLDivElement>();
	let verse = $state(1);
	let mode = $state<'status' | 'priority'>('status');
	let status = $state<TrackingStatus>('unread');
	let priority = $state<TrackingPriority>('none');
	let activeIndex = $state(0);
	let saving = $state(false);
	let errorMsg = $state('');
	let previousFocus: HTMLElement | null = null;
	// Bumped each time the picker opens, so a save still running from an earlier opening (another
	// verse, or a chapter since left) cannot close or overwrite this one.
	let opening = 0;

	const optionCount = 5;

	export function open(
		v: number,
		initialMode: 'status' | 'priority',
		current?: Pick<VerseTracking, 'status' | 'priority'> | null
	) {
		previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
		opening++;
		verse = v;
		mode = initialMode;
		status = current?.status ?? 'unread';
		priority = current?.priority ?? 'none';
		errorMsg = '';
		saving = false;
		activeIndex =
			initialMode === 'status'
				? Math.max(
						0,
						STATUS_OPTIONS.findIndex((o) => o.value === status)
					)
				: Math.max(
						0,
						PRIORITY_OPTIONS.findIndex((o) => o.value === priority)
					);
		dialog?.showModal();
		void focusOption(activeIndex);
	}

	async function focusOption(index: number) {
		await tick();
		const buttons = listEl?.querySelectorAll<HTMLButtonElement>('button[data-opt]');
		buttons?.[index]?.focus();
	}

	function switchMode(next: 'status' | 'priority') {
		if (mode === next) return;
		mode = next;
		activeIndex =
			next === 'status'
				? Math.max(
						0,
						STATUS_OPTIONS.findIndex((o) => o.value === status)
					)
				: Math.max(
						0,
						PRIORITY_OPTIONS.findIndex((o) => o.value === priority)
					);
		void focusOption(activeIndex);
	}

	function close() {
		dialog?.close();
	}

	function onclose() {
		// The rail that opened the picker may be gone (in Study it shows only under the mouse); the
		// verse's number then takes focus back.
		const back =
			previousFocus?.isConnected && previousFocus !== document.body
				? previousFocus
				: document.querySelector<HTMLElement>(`[data-verse="${verse}"] button`);
		back?.focus({ preventScroll: true });
		previousFocus = null;
	}

	async function save(
		nextStatus: TrackingStatus,
		nextPriority: TrackingPriority,
		field: 'status' | 'priority'
	) {
		if (saving || !page.data.user) return;
		const at = opening;
		saving = true;
		errorMsg = '';
		const res = await fetch('/api/tracking', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({
				bookAbbrev: book.abbrev,
				chapter,
				verseStart: verse,
				verseEnd: verse,
				status: nextStatus,
				priority: nextPriority
			})
		}).catch(() => null);
		const data = res?.ok ? ((await res.json().catch(() => null)) as { item?: VerseTracking } | null) : null;
		// The parent keeps the row only if its chapter is still open.
		if (data?.item) onsaved?.(data.item, field);
		if (at !== opening) return;
		saving = false;
		if (!data?.item) {
			errorMsg = "Couldn't save right now. Check your connection and try again.";
			return;
		}
		status = data.item.status;
		priority = data.item.priority;
		close();
	}

	function chooseStatus(next: TrackingStatus) {
		void save(next, priority, 'status');
	}

	function choosePriority(next: TrackingPriority) {
		void save(status, next, 'priority');
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.metaKey || e.ctrlKey || e.altKey) return;
		const key = e.key.toLowerCase();
		if (key === 's') {
			e.preventDefault();
			switchMode('status');
			return;
		}
		if (key === 'p') {
			e.preventDefault();
			switchMode('priority');
			return;
		}
		if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
			e.preventDefault();
			switchMode(mode === 'status' ? 'priority' : 'status');
			return;
		}
		if (!page.data.user) return;
		if (e.key === 'ArrowDown' || key === 'j') {
			e.preventDefault();
			activeIndex = (activeIndex + 1) % optionCount;
			void focusOption(activeIndex);
		} else if (e.key === 'ArrowUp' || key === 'k') {
			e.preventDefault();
			activeIndex = (activeIndex - 1 + optionCount) % optionCount;
			void focusOption(activeIndex);
		} else if (/^[1-5]$/.test(e.key)) {
			e.preventDefault();
			const idx = Number(e.key) - 1;
			if (mode === 'status') chooseStatus(STATUS_OPTIONS[idx].value);
			else choosePriority(PRIORITY_OPTIONS[idx].value);
		} else if (e.key === 'Enter' && !saving) {
			// Enter on any button (an option, Close, the Status / Priority tabs) is that button's own
			// click. Only when focus is on nothing pressable does Enter choose the highlighted option.
			const focused = document.activeElement as HTMLElement | null;
			if (focused?.closest('button')) return;
			e.preventDefault();
			if (mode === 'status') chooseStatus(STATUS_OPTIONS[activeIndex].value);
			else choosePriority(PRIORITY_OPTIONS[activeIndex].value);
		}
	}
</script>

<dialog
	bind:this={dialog}
	class="track-dialog"
	aria-labelledby="track-title"
	{onclose}
	{onkeydown}
	onclick={(e) => {
		if (e.target === dialog) close();
	}}
>
	<header class="head">
		<div class="title-row">
			<h2 id="track-title">{placeLabel({ book, chapter, verse })}</h2>
			<button type="button" class="close" onclick={close} aria-label="Close (Esc)" title="Close (Esc)">
				<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
					<path d="m4.5 4.5 7 7m0-7-7 7" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" />
				</svg>
			</button>
		</div>
		<div class="tabs" role="group" aria-label="Set">
			<button type="button" aria-pressed={mode === 'status'} onclick={() => switchMode('status')}>
				Status <kbd>S</kbd>
			</button>
			<button type="button" aria-pressed={mode === 'priority'} onclick={() => switchMode('priority')}>
				Priority <kbd>P</kbd>
			</button>
		</div>
	</header>

	<div class="body">
		{#if !page.data.user}
			<SignInPrompt message="Sign in to track passage status and priority." />
		{:else}
			<div
				class="opts"
				bind:this={listEl}
				role="listbox"
				aria-label={mode === 'status' ? 'Status' : 'Priority'}
			>
				{#if mode === 'status'}
					{#each STATUS_OPTIONS as opt, i (opt.value)}
						<button
							type="button"
							role="option"
							data-opt
							class="opt"
							aria-selected={status === opt.value}
							disabled={saving}
							onfocus={() => (activeIndex = i)}
							onclick={() => chooseStatus(opt.value)}
						>
							<span class="glyph"><StatusIcon status={opt.value} /></span>
							<span class="label">{opt.label}</span>
							{#if status === opt.value}
								<span class="check" aria-hidden="true">✓</span>
							{/if}
							<kbd>{opt.key}</kbd>
						</button>
					{/each}
				{:else}
					{#each PRIORITY_OPTIONS as opt, i (opt.value)}
						<button
							type="button"
							role="option"
							data-opt
							class="opt"
							aria-selected={priority === opt.value}
							disabled={saving}
							onfocus={() => (activeIndex = i)}
							onclick={() => choosePriority(opt.value)}
						>
							<span class="dot tone-{opt.tone}" aria-hidden="true"></span>
							<span class="label">{opt.label}</span>
							{#if priority === opt.value}
								<span class="check" aria-hidden="true">✓</span>
							{/if}
							<kbd>{opt.key}</kbd>
						</button>
					{/each}
				{/if}
			</div>
			{#if errorMsg}
				<p class="error" role="alert">{errorMsg}</p>
			{/if}
		{/if}
	</div>
</dialog>

<style>
	.track-dialog {
		width: min(24rem, calc(100vw - 2rem));
		margin: min(16vh, 7.5rem) auto auto;
		padding: 0;
		border: 1px solid var(--border-strong);
		border-radius: 12px;
		background: var(--bg-surface);
		color: var(--text-primary);
		box-shadow:
			inset 0 1px 0 var(--edge-light),
			0 24px 60px rgba(0, 0, 0, 0.72);
	}
	.track-dialog::backdrop {
		background: rgba(7, 8, 10, 0.72);
		backdrop-filter: blur(4px);
	}
	.head {
		display: grid;
		gap: 0.625rem;
		padding: 0.75rem 0.875rem;
		border-bottom: 1px solid var(--border-subtle);
	}
	.title-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}
	h2 {
		margin: 0;
		font-family: var(--serif);
		font-size: 1.0625rem;
		font-weight: 500;
		color: var(--text-primary);
	}
	.close {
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
	.tabs {
		display: grid;
		grid-template-columns: 1fr 1fr;
		padding: 2px;
		border: 1px solid var(--border-strong);
		border-radius: 7px;
		background: var(--bg-input);
	}
	.tabs button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.375rem;
		min-height: 1.75rem;
		border-radius: 5px;
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--text-secondary);
		transition:
			color 0.15s var(--ease-out),
			background-color 0.15s var(--ease-out);
	}
	.tabs button[aria-pressed='true'] {
		background: var(--bg-hover);
		color: var(--text-primary);
		box-shadow:
			0 1px 2px rgba(0, 0, 0, 0.5),
			inset 0 1px 0 var(--edge-light);
	}
	.tabs kbd,
	.opt kbd {
		font-family: var(--mono);
		font-size: 0.6875rem;
		color: var(--text-secondary);
	}
	.body {
		padding: 0.5rem;
	}
	.opts {
		display: grid;
		gap: 2px;
	}
	.opt {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		width: 100%;
		min-height: 2.25rem;
		padding: 0 0.625rem;
		border-radius: 7px;
		font-size: 0.875rem;
		color: var(--text-body);
		text-align: start;
		transition:
			background-color 0.12s var(--ease-out),
			color 0.12s var(--ease-out);
	}
	.opt:hover,
	.opt:focus-visible {
		background: var(--bg-hover);
		color: var(--text-primary);
	}
	.opt[aria-selected='true'] {
		background: var(--gold-dim);
		color: var(--gold-pale);
	}
	.glyph {
		display: grid;
		place-items: center;
		width: 1rem;
	}
	.dot {
		width: 0.5rem;
		height: 0.5rem;
		margin-inline: 0.25rem;
		border-radius: 50%;
		background: currentColor;
	}
	.tone-muted {
		color: var(--text-secondary);
	}
	.tone-gold {
		color: var(--accent-gold);
	}
	.tone-error {
		color: var(--status-error);
	}
	.tone-body {
		color: var(--text-body);
	}
	.label {
		flex: 1;
	}
	.check {
		font-size: 0.75rem;
		color: var(--accent-gold);
	}
	.error {
		margin: 0.5rem 0.25rem 0.25rem;
		font-size: 0.8125rem;
		color: var(--status-error);
	}
</style>
