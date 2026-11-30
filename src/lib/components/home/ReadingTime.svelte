<script lang="ts">
	// How long the Bible takes to read, counted from its words, at a pace the reader chooses: the
	// whole Bible laid out as a calendar of days, a few totals, and every book grouped by how long it
	// takes at that pace. The chosen book, shared with the measurement section above, is lit in both.
	//
	// Every size is an SVG attribute or a stylesheet rule, not an inline style, so the strict style
	// policy (PS-8) holds.
	import { crossfade, fade } from 'svelte/transition';
	import { flip } from 'svelte/animate';
	import { cubicOut } from 'svelte/easing';
	import { Tween } from 'svelte/motion';
	import { untrack } from 'svelte';
	import { bible, placeHref } from '#lib/bible.js';
	import {
		WORDS_PER_MINUTE,
		chapterAtWord,
		chapterSpans,
		daysToRead,
		formatDays,
		formatMinutes,
		minutesFor,
		paceGroupOf,
		paceGroups,
		type Atlas,
		type ChapterSpan
	} from '#lib/atlas.js';
	import { PACES, homeView, setView } from '#lib/home-view.svelte.js';

	let { atlas }: { atlas: Atlas } = $props();

	const N = bible.length;
	const pace = $derived(homeView.pace);
	const chosen = $derived(homeView.chosen);
	const paceLabel = (m: number) => (m < 60 ? `${m} min` : '1 hr');
	const fmt = (n: number) => n.toLocaleString('en-US');

	// ---- a few totals ----
	const minutesOf = (from: number, to: number) =>
		minutesFor(atlas.books.slice(from, to).reduce((n, b) => n + b.words, 0));
	const firstNew = bible.findIndex((b) => b.testament === 'NT');
	const psalms = bible.findIndex((b) => b.slug === 'psalms');
	// The fourth total is the chosen book when there is one, in the gold it has everywhere else.
	const totals = $derived([
		{ key: 'bible', what: 'The whole Bible', minutes: minutesOf(0, N), chosen: false },
		{ key: 'new', what: 'The New Testament', minutes: minutesOf(firstNew, N), chosen: false },
		{ key: 'psalms', what: 'The Psalms', minutes: minutesOf(psalms, psalms + 1), chosen: false },
		chosen === null
			? {
					key: 'gospels',
					what: 'The four Gospels',
					minutes: minutesOf(firstNew, firstNew + 4),
					chosen: false
				}
			: {
					key: `book:${chosen}`,
					what: bible[chosen].name,
					minutes: minutesOf(chosen, chosen + 1),
					chosen: true
				}
	]);

	// A new pace counts each total to its new length; a new subject in the fourth place is shown at once.
	// Reduced motion is a browser setting, so it is read (and followed as it changes) once mounted.
	let still = $state(false);
	$effect(() => {
		const query = matchMedia('(prefers-reduced-motion: reduce)');
		const update = () => (still = query.matches);
		update();
		query.addEventListener('change', update);
		return () => query.removeEventListener('change', update);
	});
	// The counters start where the page renders, so the server's figures and the browser's agree.
	const first = untrack(() => totals.map((t) => ({ key: t.key, days: t.minutes / pace })));
	const counters = first.map(
		(t) => new Tween(t.days, { duration: () => (still ? 0 : 520), easing: cubicOut })
	);
	const counted = first.map((t) => t.key);
	$effect(() => {
		totals.forEach((t, i) => {
			const days = t.minutes / pace;
			if (t.key === counted[i]) counters[i].target = days;
			else {
				counted[i] = t.key;
				counters[i].set(days, { duration: 0 });
			}
		});
	});

	// ---- the calendar: one cell a day, thirty to a row, so each row is a month ----
	// The Bible is read straight through at the chosen pace. Each book is a run of days, drawn as
	// one continuous band cut into days, so a day that finishes one book and starts the next shows
	// both. Every day is a door into the reader at the chapter that day begins.
	const ROW = 30;
	const spans = $derived(chapterSpans(atlas.chapterWords));
	const bookStart = $derived.by(() => {
		const starts = [0];
		for (const list of atlas.chapterWords) starts.push(starts.at(-1)! + list.reduce((n, w) => n + w, 0));
		return starts;
	});
	const total = $derived(bookStart[N]);
	const perDay = $derived(pace * WORDS_PER_MINUTE);
	const days = $derived(Math.ceil(total / perDay));
	// The calendar always spans as many months as the slowest pace needs, so the card keeps one size
	// whatever the pace; days a faster pace leaves unread stay as empty cells.
	const rows = $derived(Math.ceil(Math.ceil(total / (Math.min(...PACES) * WORDS_PER_MINUTE)) / ROW));

	/** The chapters a day's reading runs across. */
	const dayAt = (d: number) => ({
		from: chapterAtWord(spans, d * perDay),
		to: chapterAtWord(spans, Math.min(total, (d + 1) * perDay) - 1)
	});
	const one = (s: ChapterSpan) => {
		const b = bible[s.book];
		return b.chapters === 1 ? b.name : `${b.slug === 'psalms' ? 'Psalm' : b.name} ${s.chapter}`;
	};
	const across = (from: ChapterSpan, to: ChapterSpan) =>
		from === to
			? one(from)
			: from.book === to.book
				? `${bible[from.book].name} ${from.chapter}–${to.chapter}`
				: `${one(from)} – ${one(to)}`;
	const dayHref = (d: number) => {
		const { from } = dayAt(d);
		return placeHref({ book: bible[from.book], chapter: from.chapter });
	};
	const dayLabel = (d: number) => {
		const { from, to } = dayAt(d);
		return `Day ${d + 1}: ${across(from, to)}`;
	};
	/** The first and last day that touch a book. */
	const daysOf = (b: number) => [
		Math.floor(bookStart[b] / perDay),
		Math.floor((bookStart[b + 1] - 1) / perDay)
	];

	// Drawn one unit to a pixel once the plot is measured; rows are shorter on a phone.
	let pw = $state(0);
	const small = $derived(
		pw > 0 && typeof matchMedia !== 'undefined' && matchMedia('(max-width: 36rem)').matches
	);
	const rowH = $derived(small ? 16 : 22);
	const cellH = $derived(small ? 12 : 16);
	const cw = $derived(pw / ROW);
	const gap = $derived(cw >= 14 ? 2 : 1);
	const cell = (d: number) => ({ x: (d % ROW) * cw + gap / 2, y: Math.floor(d / ROW) * rowH, w: cw - gap });
	const cells = $derived(Array.from({ length: rows * ROW }, (_, d) => ({ d, real: d < days, ...cell(d) })));
	const bands = $derived.by(() => {
		const out: { key: string; book: number; x: number; y: number; w: number }[] = [];
		for (let r = 0; r < rows; r++) {
			const from = r * ROW * perDay;
			const to = Math.min(total, from + ROW * perDay);
			for (let b = 0; b < N; b++) {
				const s = Math.max(bookStart[b], from);
				const e = Math.min(bookStart[b + 1], to);
				if (e <= s) continue;
				out.push({
					key: `${r}:${b}`,
					book: b,
					x: ((s - from) / perDay) * cw,
					y: r * rowH,
					w: ((e - s) / perDay) * cw
				});
			}
		}
		return out;
	});

	// ---- pointing: a day in the calendar, or a book in the lists below ----
	let hoverDay = $state<number | null>(null);
	let hoverBook = $state<number | null>(null);
	let focusPick = $state(0);
	// The calendar day that takes Tab focus, kept inside the calendar when a faster pace shortens it.
	const focusDay = $derived(Math.min(focusPick, days - 1));
	const litBook = $derived(hoverDay !== null ? dayAt(hoverDay).from.book : hoverBook);
	let dayLinks: HTMLAnchorElement[] = $state([]);
	function moveDay(event: KeyboardEvent, d: number) {
		const step: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: ROW, ArrowUp: -ROW };
		let to: number;
		if (event.key in step) to = d + step[event.key];
		else if (event.key === 'Home') to = 0;
		else if (event.key === 'End') to = days - 1;
		else return;
		event.preventDefault();
		focusPick = Math.max(0, Math.min(days - 1, to));
		dayLinks[focusPick]?.focus();
	}

	/** What the line above the calendar says: the day pointed at, else the chosen book, else how to read it. */
	const readout = $derived.by(() => {
		if (hoverDay !== null) {
			const { from, to } = dayAt(hoverDay);
			return {
				text: `Day ${fmt(hoverDay + 1)} of ${fmt(days)} · ${across(from, to)}`,
				book: null,
				hint: false
			};
		}
		const b = hoverBook ?? chosen;
		if (b !== null) {
			const [first, last] = daysOf(b);
			const span = first === last ? `day ${fmt(first + 1)}` : `days ${fmt(first + 1)}–${fmt(last + 1)}`;
			return {
				text: `${bible[b].name} · ${span} of ${fmt(days)}`,
				book: hoverBook === null ? b : null,
				hint: false
			};
		}
		return { text: 'Each block is one day’s reading.', book: null, hint: true };
	});

	// ---- every book, grouped by how long it takes at this pace ----
	const groups = $derived.by(() => {
		const all = bible.map((_, i) => ({
			book: i,
			minutes: minutesFor(atlas.books[i].words),
			days: daysToRead(atlas.books[i].words, pace)
		}));
		const longest = Math.max(...all.map((r) => r.days));
		const ranges = [`up to ${paceLabel(pace)}`, '2 to 7 days', '8 to 30 days', 'more than 30 days'];
		const ceilings = [pace, 7, 30, longest];
		return paceGroups.map((g, gi) => ({
			label: g.label,
			range: ranges[gi],
			books: all
				.filter((r) => paceGroupOf(r.days) === gi)
				.sort((x, y) => x.minutes - y.minutes)
				.map((r) => ({
					...r,
					value: gi === 0 ? formatMinutes(r.minutes) : `${r.days} days`,
					share: Math.min(1, (gi === 0 ? r.minutes : r.days) / ceilings[gi])
				}))
		}));
	});
	const rowLabel = (r: { book: number; minutes: number; days: number }) =>
		`${bible[r.book].name}: ${formatMinutes(r.minutes)} in all, ${r.days === 1 ? 'one day' : `${r.days} days`} at ${paceLabel(pace)} a day`;

	// When the pace changes, books move between groups: each glides from its old place to its new one.
	const [send, receive] = crossfade({
		duration: () => (still ? 0 : 340),
		easing: cubicOut,
		fallback: (node) => fade(node, { duration: still ? 0 : 160 })
	});
</script>

<div class="time">
	<div class="pace">
		<div class="ask">
			<p id="pace-label">If I read</p>
			<div class="seg at-{PACES.indexOf(pace)}" role="group" aria-labelledby="pace-label">
				{#each PACES as m (m)}
					<button type="button" aria-pressed={pace === m} onclick={() => setView({ pace: m })}>
						{paceLabel(m)}
					</button>
				{/each}
			</div>
			<p>a day</p>
			<p class="readout" class:pointing={hoverDay !== null || hoverBook !== null}>
				<span>
					{readout.text}{#if readout.hint}<span class="hint">
							{' Point to one to see where it falls.'}
						</span>{/if}
				</span>
				{#if readout.book !== null}
					<a href={placeHref({ book: bible[readout.book], chapter: 1 })} data-sveltekit-reload>
						Read {bible[readout.book].name} <span aria-hidden="true">→</span>
					</a>
				{/if}
			</p>
		</div>

		<div class="cal" class:small>
			<ol class="months" aria-hidden="true">
				{#each { length: rows } as _, r (r)}
					<li>{r === 0 ? 'Month 1' : r + 1}</li>
				{/each}
			</ol>
			<div class="plot" bind:clientWidth={pw}>
				{#if pw}
					<svg viewBox="0 0 {pw} {rows * rowH - (rowH - cellH)}" aria-hidden="true">
						<defs>
							<clipPath id="reading-days">
								{#each cells as c (c.d)}
									{#if c.real}<rect x={c.x} y={c.y} width={c.w} height={cellH} rx="2" />{/if}
								{/each}
							</clipPath>
						</defs>
						{#each cells as c (c.d)}
							{#if !c.real}<rect class="rest" x={c.x} y={c.y} width={c.w} height={cellH} rx="2" />{/if}
						{/each}
						<g clip-path="url(#reading-days)">
							{#each bands as s (s.key)}
								<rect
									class={[
										'band',
										s.book % 2 ? 'odd' : 'even',
										s.book === litBook && 'lit',
										s.book === chosen && 'chosen'
									]}
									x={s.x}
									y={s.y}
									width={s.w}
									height={cellH}
								/>
							{/each}
						</g>
						{#if hoverDay !== null && hoverDay < days}
							{@const c = cell(hoverDay)}
							<rect class="ring" x={c.x - 0.5} y={c.y - 0.5} width={c.w + 1} height={cellH + 1} rx="2.5" />
						{/if}
					</svg>
				{/if}
				<div
					class="days"
					role="group"
					onpointerleave={() => (hoverDay = null)}
					aria-label="The whole Bible read straight through at {paceLabel(pace)} a day: {fmt(
						days
					)} days. Use the arrow keys to move between them."
				>
					{#each { length: days } as _, d (d)}
						<a
							bind:this={dayLinks[d]}
							href={dayHref(d)}
							data-sveltekit-reload
							tabindex={d === focusDay ? 0 : -1}
							aria-label={dayLabel(d)}
							onpointerenter={(e) => e.pointerType === 'mouse' && (hoverDay = d)}
							onfocus={() => {
								focusPick = d;
								hoverDay = d;
							}}
							onblur={() => (hoverDay = null)}
							onkeydown={(e) => moveDay(e, d)}
						></a>
					{/each}
					{#each { length: rows * ROW - days } as _, k (k)}<span aria-hidden="true"></span>{/each}
				</div>
			</div>
		</div>

		<dl>
			{#each totals as s, i (i)}
				<div class:chosen={s.chosen}>
					<dt>{s.what}</dt>
					<dd><b>{formatDays(counters[i].current)}</b><span>{formatMinutes(s.minutes)} in all</span></dd>
				</div>
			{/each}
		</dl>
		<p class="basis">
			Times assume an unhurried {WORDS_PER_MINUTE} words a minute, counted from the Berean Standard Bible.
		</p>
	</div>

	<div class="groups">
		{#each groups as g, gi (g.label)}
			<section aria-labelledby="pace-group-{gi}">
				<div class="head">
					<h3 id="pace-group-{gi}">{g.label}</h3>
					<p class="range">{g.range} · {g.books.length} {g.books.length === 1 ? 'book' : 'books'}</p>
				</div>
				<ul>
					{#each g.books as r (r.book)}
						<li
							animate:flip={{ duration: still ? 0 : 340, easing: cubicOut }}
							in:receive={{ key: r.book }}
							out:send={{ key: r.book }}
						>
							<button
								type="button"
								class="row"
								class:lit={litBook === r.book}
								aria-pressed={chosen === r.book}
								aria-label={rowLabel(r)}
								onclick={() => setView({ book: chosen === r.book ? null : r.book })}
								onpointerenter={(e) => e.pointerType === 'mouse' && (hoverBook = r.book)}
								onpointerleave={() => (hoverBook = null)}
								onfocus={() => (hoverBook = r.book)}
								onblur={() => (hoverBook = null)}
							>
								<span class="name">{bible[r.book].name}</span>
								<svg viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true">
									<rect class="track" width="100" height="4" /><rect
										class="fill"
										width={100 * r.share}
										height="4"
									/>
								</svg>
								<span class="n">{r.value}</span>
							</button>
						</li>
					{:else}
						<li class="none">
							Nothing takes longer than {['', 'a day', 'a week', 'a month'][gi]} at {paceLabel(pace)} a day.
						</li>
					{/each}
				</ul>
			</section>
		{/each}
	</div>
</div>

<style>
	/* One column that never grows past the page, so a long line in the card trims instead of widening it. */
	.time {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 2.5rem;
	}
	.pace {
		padding: 1.25rem 1.5rem 1.125rem;
		border: 1px solid var(--border-strong);
		border-radius: 14px;
		background: linear-gradient(180deg, #16191e 0, var(--bg-surface) 8rem);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.08),
			0 0 0 1px rgba(0, 0, 0, 0.6),
			0 18px 40px -18px rgba(0, 0, 0, 0.8);
	}

	/* ---------- the question, and what the calendar is showing ---------- */
	.ask {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.625rem;
		margin-bottom: 1.25rem;
	}
	.ask > p {
		margin: 0;
		font-size: 0.875rem;
		color: var(--text-body);
	}
	/* Four equal keys on a sunken track, with one raised thumb that slides to the chosen pace. */
	.seg {
		position: relative;
		display: inline-grid;
		grid-template-columns: repeat(4, minmax(3.75rem, 1fr));
		padding: 2px;
		border-radius: 7px;
		background: var(--bg-input);
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45);
	}
	.seg::before {
		content: '';
		position: absolute;
		top: 2px;
		bottom: 2px;
		left: 2px;
		width: calc((100% - 4px) / 4);
		border-radius: 5px;
		background: var(--bg-hover);
		box-shadow:
			0 1px 2px rgba(0, 0, 0, 0.5),
			inset 0 1px 0 rgba(255, 255, 255, 0.07);
		transform: translateX(calc(100% * var(--at, 1)));
		transition: transform 0.32s var(--ease-out);
	}
	.at-0 {
		--at: 0;
	}
	.at-1 {
		--at: 1;
	}
	.at-2 {
		--at: 2;
	}
	.at-3 {
		--at: 3;
	}
	.seg button {
		all: unset;
		position: relative;
		box-sizing: border-box;
		min-height: 2rem;
		padding: 0 0.75rem;
		border-radius: 5px;
		text-align: center;
		font-size: 0.8125rem;
		font-weight: 500;
		line-height: 2rem;
		color: var(--text-secondary);
		cursor: pointer;
		transition:
			color 0.15s var(--ease-out),
			transform 0.12s var(--ease-out);
	}
	.seg button:hover {
		color: var(--text-primary);
	}
	.seg button:active {
		transform: translateY(1px);
	}
	.seg button[aria-pressed='true'] {
		color: var(--text-primary);
	}
	.seg button:focus-visible {
		outline: 2px solid var(--accent-gold);
		outline-offset: 1px;
	}
	/* Takes the rest of the line and trims what does not fit, so a long day never wraps the row. */
	.ask > .readout {
		display: flex;
		flex: 1 1 0;
		justify-content: flex-end;
		align-items: baseline;
		gap: 0.875rem;
		min-width: 0;
		font-size: 0.8125rem;
		color: var(--text-secondary);
		font-variant-numeric: tabular-nums;
	}
	.readout > span {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.readout.pointing {
		color: var(--text-primary);
	}
	.readout a {
		flex: none;
		font-weight: 500;
		color: var(--gold-pale);
		text-decoration: none;
	}
	.readout a:hover {
		color: #fff;
	}

	/* ---------- the calendar ---------- */
	.cal {
		display: grid;
		grid-template-columns: 3.75rem minmax(0, 1fr);
		gap: 0 0.75rem;
		margin-bottom: 1.5rem;
	}
	.months,
	.days {
		display: grid;
		grid-auto-rows: 22px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.months li {
		font-size: 0.6875rem;
		line-height: 16px;
		color: var(--text-secondary);
		text-align: right;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.plot {
		position: relative;
		min-width: 0;
	}
	.plot svg {
		position: absolute;
		inset: 0 0 auto;
		display: block;
		width: 100%;
		overflow: visible;
		pointer-events: none;
	}
	.days {
		grid-template-columns: repeat(30, minmax(0, 1fr));
	}
	.days a {
		display: block;
		height: 16px;
		border-radius: 2px;
	}
	.days a:focus-visible {
		outline: 2px solid var(--accent-gold);
		outline-offset: 1px;
	}
	.band {
		transition: fill 0.15s var(--ease-out);
	}
	.even {
		fill: rgba(255, 255, 255, 0.12);
	}
	.odd {
		fill: rgba(255, 255, 255, 0.19);
	}
	.band.lit {
		fill: rgba(240, 217, 168, 0.55);
	}
	.band.chosen {
		fill: var(--accent-gold);
	}
	.rest {
		fill: rgba(255, 255, 255, 0.035);
	}
	.ring {
		fill: none;
		stroke: var(--gold-pale);
		stroke-width: 1.25;
	}
	.small .months,
	.small .days {
		grid-auto-rows: 16px;
	}
	.small .months li {
		line-height: 12px;
	}
	.small .days a {
		height: 12px;
	}

	/* ---------- totals ---------- */
	dl {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 1rem 1.5rem;
		margin: 0;
	}
	dl > div {
		padding-top: 0.75rem;
		border-top: 1px solid var(--border-subtle);
	}
	dt {
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	dl > .chosen dt {
		color: var(--accent-gold);
	}
	dd b {
		font-variant-numeric: lining-nums tabular-nums;
	}
	dd {
		margin: 0.25rem 0 0;
	}
	dd b {
		display: block;
		font-family: var(--serif);
		font-size: 1.375rem;
		font-weight: 400;
		line-height: 1.2;
		color: var(--text-primary);
		font-variant-numeric: lining-nums;
	}
	dd span {
		display: block;
		margin-top: 0.25rem;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	.basis {
		margin: 1.125rem 0 0;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}

	/* ---------- the books, by how long they take at this pace ---------- */
	.groups {
		display: grid;
		border-top: 1px solid var(--border-subtle);
	}
	.groups section {
		display: grid;
		grid-template-columns: minmax(0, 13rem) minmax(0, 1fr);
		gap: 0 2rem;
		padding: 1.25rem 0;
		border-bottom: 1px solid var(--border-subtle);
	}
	h3 {
		margin: 0;
		font-family: var(--serif);
		font-size: 1.1875rem;
		font-weight: 500;
		line-height: 1.2;
		letter-spacing: -0.01em;
		color: var(--text-primary);
	}
	.range {
		margin: 0.3125rem 0 0;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	.groups ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(16.5rem, 1fr));
		gap: 0 1.75rem;
		align-content: start;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.row {
		all: unset;
		box-sizing: border-box;
		display: grid;
		grid-template-columns: minmax(0, 1fr) 3rem 3.75rem;
		align-items: center;
		gap: 0.75rem;
		width: calc(100% + 0.75rem);
		min-height: 1.875rem;
		padding: 0 0.375rem;
		margin-inline: -0.375rem;
		border-radius: 6px;
		cursor: pointer;
		transition: background-color 0.15s var(--ease-out);
	}
	.row:hover,
	.row.lit {
		background: var(--bg-hover);
	}
	.row:focus-visible {
		outline: 2px solid var(--accent-gold);
		outline-offset: 0;
	}
	.name {
		overflow: hidden;
		font-family: var(--serif);
		font-size: 0.9375rem;
		color: var(--text-primary);
		text-overflow: ellipsis;
		white-space: nowrap;
		transition: color 0.15s var(--ease-out);
	}
	.row.lit .name {
		color: var(--gold-pale);
	}
	.row svg {
		width: 100%;
		height: 4px;
		border-radius: 2px;
	}
	.track {
		fill: var(--bg-hover);
	}
	.fill {
		fill: var(--gold-line);
	}
	.n {
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
		color: var(--text-secondary);
		text-align: right;
		white-space: nowrap;
	}
	/* The chosen book keeps the gold it has on the shelf above. */
	.row[aria-pressed='true'] .name {
		color: var(--accent-gold);
	}
	.row[aria-pressed='true'] .fill {
		fill: var(--accent-gold);
	}
	.none {
		padding-top: 0.25rem;
		font-family: var(--serif);
		font-size: 0.9375rem;
		color: var(--text-secondary);
	}

	@media (max-width: 64rem) {
		dl {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	/* Pointing needs a mouse; on a touch screen a day opens with a tap. */
	@media (max-width: 52rem), (pointer: coarse) {
		.hint {
			display: none;
		}
	}
	@media (max-width: 52rem) {
		.ask > .readout {
			flex-basis: 100%;
			justify-content: flex-start;
		}
	}
	@media (max-width: 36rem) {
		.pace {
			padding: 1.125rem 1.125rem 1rem;
		}
		/* On a phone the question breaks after "If I read", keeping the keys and "a day" together. */
		.ask {
			gap: 0.5rem;
		}
		.ask > p:first-child {
			flex-basis: 100%;
		}
		.seg {
			grid-template-columns: repeat(4, minmax(3.25rem, 1fr));
		}
		.seg button {
			padding: 0 0.5rem;
		}
		.cal {
			grid-template-columns: 2.5rem minmax(0, 1fr);
			gap: 0 0.5rem;
		}
		dl {
			grid-template-columns: minmax(0, 1fr);
			gap: 0.75rem;
		}
		dl > div {
			display: flex;
			align-items: baseline;
			justify-content: space-between;
			gap: 1rem;
		}
		dd {
			text-align: right;
		}
		.groups section {
			grid-template-columns: minmax(0, 1fr);
		}
		/* Two to a line on a phone, each name with its time beneath, so the list stays short. */
		.groups ul {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 0 1rem;
			margin-top: 0.75rem;
		}
		.row {
			grid-template-columns: minmax(0, 1fr);
			gap: 0;
			align-content: center;
			padding-block: 0.25rem;
		}
		.row svg {
			display: none;
		}
		.n {
			text-align: left;
		}
	}
	@media (pointer: coarse) {
		.seg button {
			min-height: 2.75rem;
			line-height: 2.75rem;
		}
		.row {
			min-height: 2.75rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.seg::before,
		.seg button,
		.band,
		.row,
		.name {
			transition: none;
		}
	}
</style>
