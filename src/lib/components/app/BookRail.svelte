<script lang="ts">
	import { tick } from 'svelte';
	import { page } from '$app/state';
	import Mark from '#lib/components/Mark.svelte';
	import AccountControl from '#lib/components/account/AccountControl.svelte';
	import { bible, placeHref, type BibleBook } from '#lib/bible.js';
	import { ECHOES_PATH, plansHref, type WorkspaceView } from '#lib/plans/nav.js';
	import { plansNav, type PlansSection } from '#lib/stores/plans.svelte.js';

	type View = WorkspaceView;

	let {
		view,
		book,
		chapter,
		readChapters = new Set<number>(),
		bookProgress = {},
		readerHref,
		ongoto,
		oncollapse
	}: {
		view: View;
		/** The book being read, or last read; null before this browser has read anything. */
		book: BibleBook | null;
		chapter: number;
		readChapters?: Set<number>;
		bookProgress?: Record<string, number>;
		/** Where Reader goes: the chapter being read, or the one last read. */
		readerHref: string;
		ongoto: () => void;
		oncollapse?: () => void;
	} = $props();

	// The book whose chapter keys are unfolded, or null for none. The current book stays folded,
	// shown as one row with the chapter being read; its keys open on a click (or from Go to).
	let open = $derived.by<BibleBook | null>(() => (void book, null));
	let list = $state<HTMLElement>();
	// The testament whose books are listed: the current book's, until the visitor switches.
	let testament = $derived<'OT' | 'NT'>(book?.testament ?? 'OT');
	const shown = $derived(open);
	const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

	// Opening a chapter elsewhere (the palette, a link, the arrow keys) brings its book into view here.
	$effect(() => {
		void book;
		tick().then(() => {
			const here = list?.querySelector<HTMLElement>('[data-here]');
			if (here && list) list.scrollTop = Math.max(0, here.offsetTop - 44);
		});
	});

	const divisions = $derived.by(() => {
		const groups: { name: string; books: BibleBook[] }[] = [];
		for (const b of bible) {
			if (b.testament !== testament) continue;
			const last = groups.at(-1);
			if (last && last.name === b.division) last.books.push(b);
			else groups.push({ name: b.division, books: [b] });
		}
		return groups;
	});

	const planLinks: { label: string; section: PlansSection; match: PlansSection['kind'][] }[] = [
		{ label: 'Your plans', section: { kind: 'yours' }, match: ['yours', 'plan'] },
		{ label: 'Discover', section: { kind: 'discover', shelf: 'all' }, match: ['discover', 'template'] },
		{ label: 'Create a plan', section: { kind: 'create' }, match: ['create'] },
		{ label: 'Study queue', section: { kind: 'study' }, match: ['study'] }
	];

	function switchTestament(next: 'OT' | 'NT') {
		testament = next;
		if (list) list.scrollTop = 0;
	}
</script>

<nav class="rail" aria-label="Workspace">
	<div class="head-row">
		<a class="brand" href="/" data-sveltekit-reload>
			<Mark size={20} />
			<span>scripture<b>.works</b></span>
		</a>
		{#if oncollapse}
			<button
				type="button"
				class="collapse"
				onclick={oncollapse}
				aria-label="Collapse sidebar"
				title="Collapse sidebar ([)"
			>
				<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
					<rect x="2" y="2.5" width="12" height="11" rx="1.75" stroke="currentColor" stroke-width="1.25" />
					<path d="M6 2.5v11" stroke="currentColor" stroke-width="1.25" />
				</svg>
			</button>
		{/if}
	</div>

	<button type="button" class="goto" onclick={ongoto}>
		<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
			<circle cx="7" cy="7" r="4.25" stroke="currentColor" stroke-width="1.25" /><path
				d="m10.25 10.25 3 3"
				stroke="currentColor"
				stroke-width="1.25"
				stroke-linecap="round"
			/>
		</svg>
		<span>Go to</span>
		<kbd aria-hidden="true">{mac ? '⌘' : 'Ctrl'} K</kbd>
	</button>

	<ul class="views">
		<li>
			<a class="v" href={readerHref} aria-current={view === 'reader' ? 'page' : undefined}>
				<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
					<path
						d="M2.5 3.5 8 5l5.5-1.5v8.5L8 13.5 2.5 12Z M8 5v8.5"
						stroke="currentColor"
						stroke-width="1.25"
						stroke-linejoin="round"
					/>
				</svg>
				Reader
			</a>
		</li>
		<li>
			<a class="v" href={plansNav.href} aria-current={view === 'plan' ? 'page' : undefined}>
				<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
					<rect
						x="2.5"
						y="3.5"
						width="11"
						height="10"
						rx="1.5"
						stroke="currentColor"
						stroke-width="1.25"
					/><path
						d="M2.5 6.5h11M5.5 2v3M10.5 2v3"
						stroke="currentColor"
						stroke-width="1.25"
						stroke-linecap="round"
					/>
				</svg>
				Plans
				{#if plansNav.active.length > 0}
					<small aria-label="{plansNav.active.length} active">{plansNav.active.length}</small>
				{/if}
			</a>
			{#if view === 'plan'}
				<ul class="sub" aria-label="Plans">
					{#each planLinks as l (l.label)}
						<li>
							<a
								class="v"
								href={plansHref(l.section)}
								aria-current={l.match.includes(plansNav.section.kind) ? 'page' : undefined}
							>
								{l.label}
							</a>
						</li>
					{/each}
				</ul>
			{/if}
		</li>
		<li>
			<a class="v" href={ECHOES_PATH} aria-current={view === 'echoes' ? 'page' : undefined}>
				<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
					<circle cx="3.5" cy="8" r="1.5" stroke="currentColor" stroke-width="1.25" /><circle
						cx="12.5"
						cy="4"
						r="1.5"
						stroke="currentColor"
						stroke-width="1.25"
					/><circle cx="12.5" cy="12" r="1.5" stroke="currentColor" stroke-width="1.25" /><path
						d="M5 8c3 0 3-4 6-4M5 8c3 0 3 4 6 4"
						stroke="currentColor"
						stroke-width="1.25"
					/>
				</svg>
				Echoes timeline
			</a>
		</li>
	</ul>

	<div class="canon" hidden={view === 'plan'}>
		<div class="testaments" role="group" aria-label="Testament">
			<button type="button" aria-pressed={testament === 'OT'} onclick={() => switchTestament('OT')}>
				Old
			</button>
			<button type="button" aria-pressed={testament === 'NT'} onclick={() => switchTestament('NT')}>
				New
			</button>
		</div>

		<div class="books" bind:this={list}>
			{#each divisions as group (group.name)}
				<p class="label">{group.name}</p>
				<ul>
					{#each group.books as b (b.slug)}
						{@const expanded = shown === b}
						{@const isHere = b === book}
						<li>
							{#if b.chapters === 1}
								<a
									class="book single"
									class:here={isHere}
									data-here={isHere ? '' : undefined}
									href={placeHref({ book: b, chapter: 1 })}
									aria-current={isHere && view === 'reader' ? 'page' : undefined}
								>
									<span class="book-title">
										<i class="dot" aria-hidden="true"></i>
										<span>{b.name}</span>
									</span>
									<small aria-hidden="true">1 ch</small>
								</a>
							{:else}
								<button
									type="button"
									class="book"
									class:here={isHere}
									data-here={isHere ? '' : undefined}
									aria-expanded={expanded}
									aria-controls="chapters-{b.slug}"
									onclick={() => (open = expanded ? null : b)}
								>
									<span class="book-title">
										<svg class="chev" viewBox="0 0 16 16" fill="none" aria-hidden="true">
											<path
												d="m6 4 4 4-4 4"
												stroke="currentColor"
												stroke-width="1.25"
												stroke-linecap="round"
												stroke-linejoin="round"
											/>
										</svg>
										<span>{b.name}</span>
										{#if (bookProgress[b.abbrev] ?? 0) > 0}
											{@const done = Math.min(b.chapters, bookProgress[b.abbrev] ?? 0)}
											{@const ratio = done / b.chapters}
											<svg
												class="ring"
												class:complete={done >= b.chapters}
												viewBox="0 0 14 14"
												aria-label="{done} of {b.chapters} chapters read"
											>
												<circle cx="7" cy="7" r="5" class="ring-track" />
												<circle
													cx="7"
													cy="7"
													r="5"
													class="ring-fill"
													stroke-dasharray={`${(ratio * 31.416).toFixed(2)} 31.416`}
												/>
											</svg>
										{/if}
									</span>
									<small aria-hidden="true">{isHere ? `${chapter} of ${b.chapters}` : b.chapters}</small>
								</button>
								{#if expanded}
									<div class="keys" id="chapters-{b.slug}" role="group" aria-label="Chapters of {b.name}">
										{#each Array.from({ length: b.chapters }, (_, i) => i + 1) as n (n)}
											<a
												class="key"
												class:read={isHere && readChapters.has(n)}
												href={placeHref({ book: b, chapter: n })}
												aria-current={isHere && n === chapter && view === 'reader' ? 'page' : undefined}
												aria-label="{b.name} {n}{isHere && readChapters.has(n) ? ' (read)' : ''}"
											>
												{n}
											</a>
										{/each}
									</div>
								{/if}
							{/if}
						</li>
					{/each}
				</ul>
			{/each}
		</div>
	</div>

	<AccountControl user={page.data.user ?? null} next={page.url.pathname} />
</nav>

<style>
	.rail {
		display: flex;
		flex-direction: column;
		min-height: 0;
		padding: 0.625rem 0.625rem 0.75rem;
		background: var(--bg-surface);
		border-right: 1px solid var(--border-subtle);
	}
	.head-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.25rem;
		min-height: 2.25rem;
		margin-bottom: 0.5rem;
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 2rem;
		padding: 0 0.5rem;
		border-radius: 6px;
		font-size: 0.875rem;
		font-weight: 500;
		letter-spacing: -0.02em;
		color: var(--text-primary);
		text-decoration: none;
		transition: background-color 0.15s var(--ease-out);
	}
	.brand:hover {
		background: var(--bg-hover);
	}
	.brand b {
		font-weight: inherit;
		color: var(--accent-gold);
	}
	.collapse {
		display: grid;
		place-items: center;
		flex: none;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: 6px;
		color: var(--text-secondary);
		transition:
			color 0.15s var(--ease-out),
			background-color 0.15s var(--ease-out);
	}
	.collapse:hover {
		color: var(--text-primary);
		background: var(--bg-hover);
	}
	.collapse:active {
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45);
	}
	.goto {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 2rem;
		margin-bottom: 0.75rem;
		padding: 0 0.375rem 0 0.5rem;
		border: 1px solid var(--border-strong);
		border-radius: 7px;
		background: var(--bg-input);
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45);
		font-size: 0.8125rem;
		color: var(--text-secondary);
		transition:
			border-color 0.15s var(--ease-out),
			color 0.15s var(--ease-out);
	}
	.goto:hover {
		border-color: var(--border-active);
		color: var(--text-primary);
	}
	.goto:active {
		box-shadow: inset 0 2px 3px rgba(0, 0, 0, 0.55);
	}
	.goto span {
		flex: 1;
		text-align: start;
	}
	kbd {
		padding: 0.0625rem 0.3125rem;
		border: 1px solid var(--border-strong);
		border-radius: 4px;
		background: var(--bg-raised);
		box-shadow: 0 1px 0 rgba(0, 0, 0, 0.6);
		font: inherit;
		font-size: 0.6875rem;
		color: var(--text-secondary);
	}
	ul {
		display: grid;
		gap: 1px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.views .v,
	.book {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		width: 100%;
		min-height: 2rem;
		padding: 0 0.5rem;
		border-radius: 6px;
		font-size: 0.8125rem;
		font-weight: 500;
		letter-spacing: -0.005em;
		color: var(--text-secondary);
		text-align: start;
		text-decoration: none;
		transition:
			color 0.15s var(--ease-out),
			background-color 0.15s var(--ease-out);
	}
	.views .v:hover,
	.book:hover {
		color: var(--text-primary);
		background: var(--bg-hover);
	}
	.views .v:active,
	.book:active {
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45);
	}
	.views .v[aria-current] {
		color: var(--text-primary);
		background: var(--bg-hover);
		box-shadow: inset 0 1px 0 var(--edge-light);
	}
	svg {
		flex: none;
		width: 1rem;
		height: 1rem;
	}
	.views .v[aria-current] svg {
		color: var(--accent-gold);
	}
	.views small {
		margin-left: auto;
		font-size: 0.6875rem;
		font-weight: 400;
		color: var(--text-secondary);
	}

	.sub {
		margin: 1px 0 0.25rem;
		padding-left: 1.5rem;
	}
	.sub .v {
		display: flex;
		align-items: center;
		width: 100%;
		min-height: 1.875rem;
		padding: 0 0.5rem;
		border-radius: 6px;
		font-size: 0.8125rem;
		color: var(--text-secondary);
		text-align: start;
		transition:
			color 0.15s var(--ease-out),
			background-color 0.15s var(--ease-out);
	}
	.sub .v:hover {
		color: var(--text-primary);
		background: var(--bg-hover);
	}
	.sub .v[aria-current] {
		color: var(--gold-pale);
	}
	.canon[hidden] {
		display: none;
	}
	.canon {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-height: 0;
		margin-top: 0.75rem;
		padding-top: 0.75rem;
		border-top: 1px solid var(--border-subtle);
	}
	.testaments {
		display: grid;
		grid-template-columns: 1fr 1fr;
		padding: 2px;
		margin-bottom: 0.25rem;
		border: 1px solid var(--border-strong);
		border-radius: 7px;
		background: var(--bg-input);
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45);
	}
	.testaments button {
		height: 1.5rem;
		border-radius: 5px;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-secondary);
		white-space: nowrap;
		transition:
			color 0.15s var(--ease-out),
			background-color 0.15s var(--ease-out);
	}
	.testaments button:hover {
		color: var(--text-primary);
	}
	.testaments button[aria-pressed='true'] {
		background: var(--bg-hover);
		color: var(--text-primary);
		box-shadow:
			0 1px 2px rgba(0, 0, 0, 0.5),
			inset 0 1px 0 var(--edge-light);
	}
	.books {
		position: relative;
		flex: 1;
		min-height: 0;
		margin: 0 -0.625rem;
		padding: 0 0.625rem 1.5rem;
		overflow: auto;
		overscroll-behavior: contain;
		scrollbar-width: thin;
		mask-image: linear-gradient(to bottom, #000 calc(100% - 1.5rem), transparent);
	}
	.label {
		position: sticky;
		top: 0;
		z-index: 1;
		margin: 0 -0.625rem;
		padding: 0.875rem 1.125rem 0.25rem;
		background: linear-gradient(var(--bg-surface) 78%, transparent);
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-secondary);
	}
	.books > .label:first-child {
		padding-top: 0.5rem;
	}
	/* The canon reads as an index: each book with its number of chapters. */
	.book {
		justify-content: space-between;
		min-height: 1.75rem;
		font-weight: 400;
		color: var(--text-body);
		text-decoration: none;
	}
	.book-title {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.chev {
		width: 0.75rem;
		height: 0.75rem;
		margin-left: -0.125rem;
		color: var(--text-secondary);
		transition:
			transform 0.15s var(--ease-out),
			color 0.15s var(--ease-out);
	}
	.book[aria-expanded='true'] .chev {
		transform: rotate(90deg);
		color: var(--accent-gold);
	}
	.dot {
		flex: none;
		width: 4px;
		height: 4px;
		margin: 0 0.1875rem 0 0.0625rem;
		border-radius: 50%;
		background: var(--text-secondary);
		opacity: 0.55;
	}
	.book.here .dot {
		background: var(--accent-gold);
		opacity: 1;
	}
	.book small {
		flex: none;
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
		color: var(--text-secondary);
		opacity: 0;
		transition: opacity 0.15s var(--ease-out);
	}
	.book:hover small,
	.book:focus-visible small,
	.book[aria-expanded='true'] small {
		opacity: 1;
	}
	.book.here {
		color: var(--text-primary);
		font-weight: 500;
		background: var(--gold-dim);
		box-shadow: inset 0 1px 0 var(--edge-light);
	}
	.book.here small {
		color: var(--accent-gold);
		opacity: 1;
	}
	.keys {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 4px;
		padding: 0.375rem 0.25rem 0.75rem 0.5rem;
	}
	/* Chapter keys: raised, and pressed down when touched. */
	.key {
		display: grid;
		place-items: center;
		height: 1.75rem;
		border: 1px solid var(--border-subtle);
		border-radius: 5px;
		background: var(--bg-raised);
		box-shadow:
			0 1px 2px rgba(0, 0, 0, 0.5),
			inset 0 1px 0 var(--edge-light);
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
		color: var(--text-body);
		text-decoration: none;
		transition:
			background-color 0.15s var(--ease-out),
			color 0.15s var(--ease-out),
			transform 0.12s var(--ease-out),
			box-shadow 0.12s var(--ease-out);
	}
	.key:hover {
		background: var(--bg-hover);
		color: var(--text-primary);
		border-color: var(--border-strong);
	}
	.key:active {
		transform: translateY(1px);
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.5);
	}
	.key[aria-current] {
		background: var(--accent-gold);
		border-color: var(--gold-edge);
		color: var(--bg-canvas);
		font-weight: 600;
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.35),
			0 1px 2px rgba(0, 0, 0, 0.6);
	}
	.key.read {
		color: var(--gold-pale);
		box-shadow: inset 0 -2px 0 var(--accent-gold);
	}
	.ring {
		width: 14px;
		height: 14px;
		flex: none;
		transform: rotate(-90deg);
	}
	.ring-track {
		fill: none;
		stroke: var(--border-subtle);
		stroke-width: 1.75;
	}
	.ring-fill {
		fill: none;
		stroke: var(--accent-gold);
		stroke-width: 1.75;
		stroke-linecap: round;
	}
	.ring.complete .ring-fill {
		stroke: #3ecf8e;
	}
	@media (pointer: coarse) {
		.views .v,
		.book,
		.goto,
		.brand {
			min-height: 2.75rem;
		}
		.key {
			height: 2.75rem;
		}
		.keys {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
	}
</style>
