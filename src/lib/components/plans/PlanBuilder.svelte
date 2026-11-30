<script lang="ts">
	import { page } from '$app/state';
	import { untrack } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { bible } from '#lib/bible.js';
	import SignInPrompt from '#lib/components/account/SignInPrompt.svelte';
	import type { Division } from '#lib/data/canon.js';
	import { templateById } from '#lib/plans/catalog.js';
	import {
		EVERY_DAY,
		MAX_PER_DAY,
		MAX_READING_DAYS,
		PLAN_ORDERS,
		addDays,
		buildSchedule,
		describeBooks,
		describeReadDays,
		formatPlanDate,
		localToday,
		orderedChapters,
		readingMinutes,
		type Pace,
		type PlanOrder
	} from '#lib/plans/schedule.js';
	import { plansNav } from '#lib/stores/plans.svelte.js';
	import { vault } from '#lib/stores/vault.svelte.js';
	import PriorReading from './PriorReading.svelte';
	import ReadDaysPicker from './ReadDaysPicker.svelte';
	import SchedulePreview from './SchedulePreview.svelte';
	import VaultGate from './VaultGate.svelte';

	// `from` fills the form in from a library plan, to change its books, order or pace.
	let { from }: { from?: string } = $props();

	const today = localToday();
	const base = untrack(() => templateById(from));

	let title = $state('');
	const books = new SvelteSet<string>(base?.books ?? []);
	let order = $state<PlanOrder>(base?.order ?? 'canonical');
	let paceKind = $state<Pace['kind']>('days');
	let days = $state(base?.days ?? 30);
	let fresh = $state(false);
	let perDay = $state(3);
	let endDate = $state(addDays(today, 89));
	let readDays = $state(EVERY_DAY);
	let startDate = $state(today);
	let creating = $state(false);
	let message = $state('');

	const QUICK: { label: string; pick: (b: (typeof bible)[number]) => boolean }[] = [
		{ label: 'Whole Bible', pick: () => true },
		{ label: 'Old Testament', pick: (b) => b.testament === 'OT' },
		{ label: 'New Testament', pick: (b) => b.testament === 'NT' },
		{ label: 'Law', pick: (b) => b.division === 'Law' },
		{ label: 'History', pick: (b) => b.division === 'History' },
		{ label: 'Wisdom', pick: (b) => b.division === 'Wisdom' },
		{ label: 'Prophets', pick: (b) => b.division === 'Major Prophets' || b.division === 'Minor Prophets' },
		{ label: 'Gospels', pick: (b) => b.division === 'Gospels' },
		{ label: 'Letters', pick: (b) => b.division === 'Letters' }
	];

	const groups = $derived.by(() => {
		const out: { name: Division; books: (typeof bible)[number][] }[] = [];
		for (const b of bible) {
			const last = out.at(-1);
			if (last && last.name === b.division) last.books.push(b);
			else out.push({ name: b.division, books: [b] });
		}
		return out;
	});

	function quickState(pick: (typeof QUICK)[number]['pick']): 'all' | 'some' | 'none' {
		const set = bible.filter(pick);
		const n = set.filter((b) => books.has(b.abbrev)).length;
		return n === 0 ? 'none' : n === set.length ? 'all' : 'some';
	}

	function toggleQuick(pick: (typeof QUICK)[number]['pick']) {
		const set = bible.filter(pick);
		const on = quickState(pick) !== 'all';
		for (const b of set) {
			if (on) books.add(b.abbrev);
			else books.delete(b.abbrev);
		}
	}

	const PACE_KINDS: { id: Pace['kind']; label: string }[] = [
		{ id: 'days', label: 'Number of days' },
		{ id: 'end', label: 'Finish by' },
		{ id: 'perDay', label: 'Chapters a day' }
	];
	const ORDER_KEYS = Object.keys(PLAN_ORDERS) as PlanOrder[];

	/**
	 * Arrow keys (and Home, End) move the choice within a radio group and take focus with it, as
	 * native radio buttons do; only the chosen radio is in the tab order.
	 */
	function radioKey<T>(event: KeyboardEvent, values: readonly T[], current: T, choose: (value: T) => void) {
		const i = values.indexOf(current);
		const n = values.length;
		const to =
			event.key === 'ArrowRight' || event.key === 'ArrowDown'
				? (i + 1) % n
				: event.key === 'ArrowLeft' || event.key === 'ArrowUp'
					? (i - 1 + n) % n
					: event.key === 'Home'
						? 0
						: event.key === 'End'
							? n - 1
							: null;
		if (to === null) return;
		event.preventDefault();
		choose(values[to]);
		const group = (event.currentTarget as HTMLElement).closest('[role="radiogroup"]');
		group?.querySelectorAll<HTMLElement>('[role="radio"]')[to]?.focus();
	}

	function toggleBook(abbrev: string) {
		if (books.has(abbrev)) books.delete(abbrev);
		else books.add(abbrev);
	}

	const pace = $derived<Pace>(
		paceKind === 'days'
			? { kind: 'days', days: Math.min(MAX_READING_DAYS, Math.max(1, Math.round(days || 1))) }
			: paceKind === 'perDay'
				? { kind: 'perDay', perDay: Math.min(MAX_PER_DAY, Math.max(1, Math.round(perDay || 1))) }
				: { kind: 'end', endDate }
	);
	const chapters = $derived(orderedChapters(books, order));
	const schedule = $derived(
		chapters.length > 0 && startDate && (paceKind !== 'end' || endDate)
			? buildSchedule({ chapters, startDate, pace, readDays })
			: null
	);
	const problem = $derived(
		books.size === 0
			? 'Choose at least one book.'
			: !schedule
				? 'Those dates leave no reading day. Move the finish date or add reading days.'
				: ''
	);
	const autoName = $derived(describeBooks(books));

	async function create() {
		if (problem) {
			message = problem;
			return;
		}
		creating = true;
		message = '';
		const error = await plansNav.start(
			{ books: [...books], order, pace, startDate, readDays, fresh },
			vault.status === 'unlocked' ? title : '',
			vault.key
		);
		creating = false;
		if (error) message = error;
	}
</script>

<div class="builder">
	<header>
		<h2>Create a plan</h2>
		{#if base}
			<p>
				Starting from <b>{base.title}</b>. Change any of it; the library plan itself stays as it is.
			</p>
		{:else}
			<p>
				Choose what to read, in what order, and how fast. You can rebalance it any time without losing what
				you've read.
			</p>
		{/if}
	</header>

	<div class="layout">
		<div class="form">
			<section>
				<h3>Name</h3>
				{#if page.data.user}
					<VaultGate>
						<input
							type="text"
							bind:value={title}
							maxlength="120"
							placeholder={autoName === 'No books' ? 'Psalms at dusk' : autoName}
							aria-label="Plan name"
						/>
						<p class="hint">Encrypted on this device before it's saved, like your notes.</p>
						{#snippet locked()}
							The plan will be called <b>{autoName === 'No books' ? 'by its books' : autoName}</b>. Private
							names are encrypted with your notes passphrase.
						{/snippet}
					</VaultGate>
				{:else}
					<p class="hint">
						The plan will be called <b>{autoName === 'No books' ? 'by its books' : autoName}</b>.
					</p>
				{/if}
			</section>

			<section>
				<h3>Books <span class="count">{chapters.length.toLocaleString('en-US')} chapters</span></h3>
				<div class="quick" role="group" aria-label="Choose a group of books">
					{#each QUICK as q (q.label)}
						{@const state = quickState(q.pick)}
						<button
							type="button"
							aria-pressed={state === 'all' ? true : state === 'some' ? 'mixed' : false}
							class:some={state === 'some'}
							onclick={() => toggleQuick(q.pick)}
						>
							{q.label}
						</button>
					{/each}
					{#if books.size > 0}
						<button type="button" class="clear" onclick={() => books.clear()}>Clear</button>
					{/if}
				</div>
				<div class="books">
					{#each groups as g (g.name)}
						<div class="division">
							<p>{g.name}</p>
							<ul>
								{#each g.books as b (b.abbrev)}
									<li>
										<button
											type="button"
											aria-pressed={books.has(b.abbrev)}
											title="{b.name}, {b.chapters} {b.chapters === 1 ? 'chapter' : 'chapters'}"
											onclick={() => toggleBook(b.abbrev)}
										>
											{b.short}
										</button>
									</li>
								{/each}
							</ul>
						</div>
					{/each}
				</div>
			</section>

			<section>
				<h3>Order</h3>
				<div class="orders" role="radiogroup" aria-label="Order">
					{#each ORDER_KEYS as key (key)}
						{@const o = PLAN_ORDERS[key]}
						<button
							type="button"
							role="radio"
							aria-checked={order === key}
							tabindex={order === key ? 0 : -1}
							aria-label="{o.label}: {o.blurb}"
							onclick={() => (order = key)}
							onkeydown={(e) => radioKey(e, ORDER_KEYS, order, (v) => (order = v))}
						>
							<strong>{o.label}</strong>
							<small>{o.blurb}</small>
						</button>
					{/each}
				</div>
			</section>

			<section>
				<h3>Pace</h3>
				<div class="seg" role="radiogroup" aria-label="Pace">
					{#each PACE_KINDS as k (k.id)}
						<button
							type="button"
							role="radio"
							aria-checked={paceKind === k.id}
							tabindex={paceKind === k.id ? 0 : -1}
							onclick={() => (paceKind = k.id)}
							onkeydown={(e) =>
								radioKey(
									e,
									PACE_KINDS.map((p) => p.id),
									paceKind,
									(v) => (paceKind = v)
								)}
						>
							{k.label}
						</button>
					{/each}
				</div>
				<div class="pace">
					{#if paceKind === 'days'}
						<label>
							<input type="number" min="1" max={MAX_READING_DAYS} bind:value={days} /> reading days
						</label>
					{:else if paceKind === 'end'}
						<label>Finish by <input type="date" min={startDate} bind:value={endDate} /></label>
					{:else}
						<label>
							<input type="number" min="1" max={MAX_PER_DAY} bind:value={perDay} /> chapters a day
						</label>
					{/if}
				</div>
			</section>

			<section>
				<h3>Reading days</h3>
				<ReadDaysPicker bind:value={readDays} />
			</section>

			<section>
				<h3>Start</h3>
				<input type="date" bind:value={startDate} min={today} aria-label="Start date" />
			</section>
		</div>

		<aside class="summary" aria-label="Your plan" aria-live="polite">
			<p class="name">{title.trim() || autoName}</p>
			{#if schedule}
				<dl>
					<div>
						<dt>Chapters</dt>
						<dd>{schedule.items.length.toLocaleString('en-US')}</dd>
					</div>
					<div>
						<dt>Reading days</dt>
						<dd>{schedule.days.length.toLocaleString('en-US')}</dd>
					</div>
					<div>
						<dt>Each day</dt>
						<dd>
							{schedule.dailyTarget === 1 ? 'about 1 chapter' : `up to ${schedule.dailyTarget} chapters`}, {readingMinutes(
								schedule.dailyTarget
							)} min
						</dd>
					</div>
					<div>
						<dt>Runs</dt>
						<dd>{formatPlanDate(schedule.startDate, false)} – {formatPlanDate(schedule.endDate)}</dd>
					</div>
					<div>
						<dt>Read on</dt>
						<dd>{describeReadDays(readDays)}</dd>
					</div>
				</dl>
				<SchedulePreview {schedule} />
			{:else}
				<p class="hint">{problem}</p>
			{/if}

			{#if page.data.user && books.size > 0}
				<PriorReading {books} total={chapters.length} bind:fresh />
			{/if}
			{#if page.data.user}
				<button type="button" class="pbtn primary" disabled={creating} onclick={create}>
					{creating ? 'Creating…' : 'Create plan'}
				</button>
			{:else}
				<SignInPrompt message="Sign in to save this plan." />
			{/if}
			{#if message}<p class="error" role="alert">{message}</p>{/if}
		</aside>
	</div>
</div>

<style>
	.builder {
		display: grid;
		gap: 1.5rem;
		padding: 1.5rem;
		max-width: 72rem;
		container: builder / inline-size;
	}
	header {
		display: grid;
		gap: 0.375rem;
	}
	h2 {
		margin: 0;
		font-family: var(--serif);
		font-size: 1.75rem;
		font-weight: 400;
		color: var(--text-primary);
	}
	header p {
		margin: 0;
		max-width: 40rem;
		font-size: 0.9375rem;
		color: var(--text-secondary);
	}
	header b {
		font-weight: 500;
		color: var(--text-primary);
	}
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1.7fr) minmax(16rem, 1fr);
		gap: 2rem;
		align-items: start;
	}
	.form {
		display: grid;
		gap: 1.75rem;
	}
	section {
		display: grid;
		gap: 0.625rem;
	}
	h3 {
		display: flex;
		justify-content: space-between;
		margin: 0;
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--text-primary);
	}
	.count {
		font-weight: 400;
		color: var(--text-secondary);
		font-variant-numeric: tabular-nums;
	}
	.hint {
		margin: 0;
		font-size: 0.8125rem;
		color: var(--text-secondary);
	}
	.hint b {
		font-weight: 500;
		color: var(--text-primary);
	}
	.quick {
		display: flex;
		flex-wrap: wrap;
		gap: 0.375rem;
	}
	.quick button {
		min-height: 1.875rem;
		padding: 0 0.75rem;
		border: 1px solid var(--border-strong);
		border-radius: 999px;
		background: none;
		color: var(--text-body);
		font-size: 0.8125rem;
		cursor: pointer;
	}
	.quick button.some {
		border-style: dashed;
		border-color: var(--gold-line);
	}
	.quick button[aria-pressed='true'] {
		border-color: var(--gold-line);
		background: var(--gold-dim);
		color: var(--text-primary);
	}
	.quick .clear {
		border-color: transparent;
		color: var(--text-secondary);
	}
	.books {
		display: grid;
		gap: 0.25rem;
	}
	.division {
		display: grid;
		grid-template-columns: 7rem minmax(0, 1fr);
		gap: 0.5rem;
		align-items: start;
	}
	.division p {
		margin: 0;
		font-size: 0.75rem;
		line-height: 2rem;
		color: var(--text-secondary);
	}
	.division ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(3.25rem, 1fr));
		gap: 0.25rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.division button {
		width: 100%;
		min-height: 2rem;
		border: 1px solid transparent;
		border-radius: 6px;
		background: color-mix(in srgb, var(--text-primary) 5%, transparent);
		color: var(--text-secondary);
		font-size: 0.75rem;
		cursor: pointer;
		transition:
			background-color 0.12s var(--ease-out),
			color 0.12s var(--ease-out),
			transform 0.12s var(--ease-out);
	}
	.division button:hover {
		color: var(--text-primary);
	}
	.division button:active {
		transform: scale(0.96);
	}
	.division button[aria-pressed='true'] {
		border-color: var(--gold-line);
		background: var(--gold-dim);
		color: var(--gold-pale);
	}
	.orders {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 11rem), 1fr));
		gap: 0.5rem;
	}
	.orders button {
		display: grid;
		gap: 0.25rem;
		padding: 0.75rem;
		border: 1px solid var(--border-strong);
		border-radius: 8px;
		background: none;
		text-align: left;
		cursor: pointer;
	}
	.orders button[aria-checked='true'] {
		border-color: var(--gold-line);
		background: var(--gold-dim);
	}
	.orders strong {
		font-size: 0.875rem;
		font-weight: 500;
		color: var(--text-primary);
	}
	.orders small {
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	.seg {
		display: inline-flex;
		justify-self: start;
		padding: 0.1875rem;
		border: 1px solid var(--border-subtle);
		border-radius: 8px;
		background: var(--bg-surface);
	}
	.seg button {
		min-height: 1.875rem;
		padding: 0 0.75rem;
		border: 0;
		border-radius: 6px;
		background: none;
		color: var(--text-secondary);
		font-size: 0.8125rem;
		cursor: pointer;
	}
	.seg button[aria-checked='true'] {
		background: var(--bg-hover);
		color: var(--text-primary);
	}
	.pace label {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.875rem;
		color: var(--text-body);
	}
	.pace input[type='number'] {
		width: 5.5rem;
	}
	.summary {
		position: sticky;
		top: 1rem;
		display: grid;
		gap: 0.875rem;
		padding: 1.125rem;
		border: 1px solid var(--border-subtle);
		border-radius: 10px;
		background: var(--bg-raised);
		box-shadow: inset 0 1px 0 var(--edge-light);
	}
	.name {
		margin: 0;
		font-family: var(--serif);
		font-size: 1.375rem;
		line-height: 1.2;
		color: var(--text-primary);
	}
	dl {
		display: grid;
		gap: 0.375rem;
		margin: 0;
	}
	dl div {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		font-size: 0.8125rem;
	}
	dt {
		color: var(--text-secondary);
	}
	dd {
		margin: 0;
		color: var(--text-primary);
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	.error {
		margin: 0;
		font-size: 0.8125rem;
		color: var(--status-revisit);
	}
	@container builder (max-width: 50rem) {
		.layout {
			grid-template-columns: minmax(0, 1fr);
		}
		.summary {
			position: static;
		}
		.division {
			grid-template-columns: minmax(0, 1fr);
			gap: 0;
		}
	}
</style>
