<script lang="ts">
	// A few things the counting turns up, each with a small figure drawn to scale from the same
	// counts. With no book chosen, they are about the whole Bible; once a book is chosen anywhere on
	// the page, they are counted again for that book. A book's name chooses it (the whole page
	// follows); a chapter or verse opens the reader there. The facts about links follow the kind of
	// link shown in the measurement section above.
	//
	// Figures are SVG attributes in a fixed box, never inline styles (PS-8).
	import { bible, placeHref } from '#lib/bible.js';
	import { TOTAL_CHAPTERS, chapterAt } from '#lib/data/canon.js';
	import { formatMinutes, minutesFor, refLabel, type Atlas, type Pair } from '#lib/atlas.js';
	import { homeView, setView, type Show } from '#lib/home-view.svelte.js';
	import { bookVerse as verseFor, fetchBookVerse, type BookVerse } from '#lib/book-verses.svelte.js';
	import { ease } from '#lib/ease.js';

	let { atlas, bookVerse = null }: { atlas: Atlas; bookVerse?: BookVerse | null } = $props();

	const N = bible.length;
	const chosen = $derived(homeView.chosen);
	const show = $derived(homeView.show);
	const fmt = (n: number) => n.toLocaleString('en-US');
	const pct = (part: number, whole: number) => Math.round((100 * part) / Math.max(1, whole));
	const ordinal = (n: number) => {
		const t = n % 100;
		const s =
			t >= 11 && t <= 13 ? 'th' : (({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th');
		return `${n}${s}`;
	};
	const MANY: Record<Show, string> = {
		all: 'links',
		direct_quote: 'quotations',
		fulfillment: 'fulfillments',
		allusion: 'allusions'
	};
	const many = $derived(MANY[show]);

	// ---- counts shared by both views ----
	const set = $derived<Pair[]>(show === 'all' ? atlas.pairs : atlas.kinds[show].pairs);
	const firstNew = bible.findIndex((b) => b.testament === 'NT');
	const isOld = (b: number) => b < firstNew;
	/** Links each Old Testament book sends into the New, and each New Testament book draws from the Old. */
	const across = $derived.by(() => {
		const out = bible.map(() => 0);
		for (const [a, b, n] of set)
			if (isOld(a) !== isOld(b)) {
				out[a] += n;
				out[b] += n;
			}
		return out;
	});
	const byLength = $derived([...bible.keys()].sort((x, y) => atlas.books[y].words - atlas.books[x].words));
	const totalVerses = $derived(atlas.totals.verses);
	const biblePoetry = $derived(pct(atlas.totals.poetry, totalVerses));

	// ---- the figures, all in one small vocabulary ----
	type Figure =
		| { kind: 'bars'; rows: { share: number; lit: boolean }[] }
		| { kind: 'track'; at: number; of: number }
		| { kind: 'rank'; values: number[]; lit: Set<number> }
		| { kind: 'arc'; a: number; b: number };
	type Name = { book: number };
	type Fact = {
		what: string;
		/** A chapter or verse that opens the reader, or book names that choose the book, or a figure. */
		ref?: { label: string; href: string };
		refs?: { label: string; href: string }[];
		names?: Name[];
		big?: string;
		figure?: Figure;
		say: string;
		quote?: { text: string | null; ref: { label: string; href: string } };
	};
	const place = (book: number, chapter: number, verse?: number) => {
		const p = { book: bible[book], chapter, verse };
		return { label: refLabel(p), href: placeHref(p) };
	};
	const rankOf = (values: number[], subjects: number[]) => {
		const order = [...values.keys()].sort((x, y) => values[y] - values[x]);
		return { values: order.map((i) => values[i]), lit: new Set(subjects.map((s) => order.indexOf(s))) };
	};

	// ---- the whole Bible ----
	const whole = $derived.by((): Fact[] => {
		const f = atlas.facts;
		const avg = totalVerses / TOTAL_CHAPTERS;
		const middleIndex = Math.floor(TOTAL_CHAPTERS / 2);
		const middle = chapterAt(middleIndex);
		const middleBook = bible.find((b) => b.name === middle.book.name)!.index;
		const alsoShortest =
			middleBook === f.shortestChapter.book && middle.chapter === f.shortestChapter.chapter;
		const longest = byLength[0];
		const shortest = byLength[N - 1];
		const old = bible.map((_, i) => i).filter(isOld);
		const heard = old.reduce((best, i) => (across[i] > across[best] ? i : best), old[0]);
		const top = set.at(-1);
		const out: Fact[] = [
			{
				what: 'The longest chapter',
				ref: place(f.longestChapter.book, f.longestChapter.chapter),
				figure: {
					kind: 'bars',
					rows: [
						{ share: 1, lit: true },
						{ share: avg / f.longestChapter.verses, lit: false }
					]
				},
				say: `${f.longestChapter.verses} verses, against an average of ${Math.round(avg)} a chapter.`
			},
			{
				what: 'The middle chapter',
				ref: place(middleBook, middle.chapter),
				figure: { kind: 'track', at: middleIndex, of: TOTAL_CHAPTERS },
				say: `${fmt(middleIndex)} chapters come before it and ${fmt(TOTAL_CHAPTERS - 1 - middleIndex)} after.${alsoShortest ? ` With ${f.shortestChapter.verses} verses, it is also the shortest.` : ''}`
			}
		];
		if (!alsoShortest)
			out.push({
				what: 'The shortest chapter',
				ref: place(f.shortestChapter.book, f.shortestChapter.chapter),
				figure: {
					kind: 'bars',
					rows: [
						{ share: f.shortestChapter.verses / avg, lit: true },
						{ share: 1, lit: false }
					]
				},
				say: `${f.shortestChapter.verses} verses.`
			});
		out.push(
			{
				what: 'The longest and shortest books',
				names: [{ book: longest }, { book: shortest }],
				figure: {
					kind: 'rank',
					...rankOf(
						atlas.books.map((b) => b.words),
						[longest, shortest]
					)
				},
				say: `${fmt(atlas.books[longest].words)} words, about ${formatMinutes(minutesFor(atlas.books[longest].words))} of reading. ${bible[shortest].name} has ${fmt(atlas.books[shortest].words)}, about ${formatMinutes(minutesFor(atlas.books[shortest].words))}.`
			},
			{
				what: 'Most heard in the New Testament',
				names: [{ book: heard }],
				figure: {
					kind: 'rank',
					...rankOf(
						old.map((i) => across[i]),
						[old.indexOf(heard)]
					)
				},
				say: `${fmt(across[heard])} ${many} into the New Testament, more than any other Old Testament book.`
			}
		);
		if (top)
			out.push({
				what: `The two books with the most ${many}`,
				names: [{ book: top[0] }, { book: top[1] }],
				figure: { kind: 'arc', a: top[0], b: top[1] },
				say: `${fmt(top[2])} ${top[2] === 1 ? many.replace(/s$/, '') : many} join them, more than any other two books.`
			});
		const ot = old.reduce((n, i) => n + atlas.books[i].poetry, 0);
		const otVerses = old.reduce((n, i) => n + atlas.books[i].verses, 0);
		const nt = atlas.totals.poetry - ot;
		const ntVerses = totalVerses - otVerses;
		out.push(
			{
				what: 'Set as poetry',
				big: `${pct(ot, otVerses)}`,
				figure: {
					kind: 'bars',
					rows: [
						{ share: ot / otVerses, lit: true },
						{ share: nt / ntVerses, lit: false }
					]
				},
				say: `of the Old Testament’s verses are set as lines of poetry, against ${pct(nt, ntVerses)}% of the New’s.`
			},
			{
				what: 'The most linked verse',
				say: `Linked to ${fmt(f.mostLinkedVerse.links)} other verses, more than any other.`,
				quote: {
					text: f.mostLinkedVerse.text,
					ref: place(f.mostLinkedVerse.book, f.mostLinkedVerse.chapter, f.mostLinkedVerse.verse)
				}
			}
		);
		return out;
	});

	// ---- one book ----
	$effect(() => fetchBookVerse(chosen));
	const ownVerse = $derived(verseFor(chosen, bookVerse));
	const one = $derived.by((): Fact[] | null => {
		if (chosen === null) return null;
		const b = chosen;
		const book = bible[b];
		const fig = atlas.books[b];
		const verses = atlas.chapterVerses[b];
		const n = verses.length;
		const avg = fig.verses / n;
		const out: Fact[] = [];
		if (n > 1) {
			const longest = verses.indexOf(Math.max(...verses));
			const shortest = verses.indexOf(Math.min(...verses));
			const odd = n % 2 === 1;
			const mid = Math.floor(n / 2);
			const most = verses[longest];
			out.push(
				{
					what: `The longest and shortest chapters`,
					refs: [place(b, longest + 1), place(b, shortest + 1)],
					figure: {
						kind: 'bars',
						rows: [
							{ share: 1, lit: true },
							{ share: verses[shortest] / most, lit: true },
							{ share: avg / most, lit: false }
						]
					},
					say: `${most} verses and ${verses[shortest]}, against an average of ${Math.round(avg)} in ${book.name}.`
				},
				{
					what: `The middle of ${book.name}`,
					ref: odd
						? place(b, mid + 1)
						: { label: `${book.name} ${mid}–${mid + 1}`, href: placeHref({ book, chapter: mid }) },
					figure: { kind: 'track', at: odd ? mid : mid - 0.5, of: n },
					say: odd
						? `${mid} chapter${mid === 1 ? '' : 's'} come before it and ${mid} after.`
						: `The book turns between chapters ${mid} and ${mid + 1}, with ${mid} on each side.`
				}
			);
		} else {
			const all = verses[0];
			const avgAll = totalVerses / TOTAL_CHAPTERS;
			const top = Math.max(all, avgAll);
			const midVerse = Math.ceil(all / 2);
			out.push(
				{
					what: `${book.name} has one chapter`,
					ref: place(b, 1),
					figure: {
						kind: 'bars',
						rows: [
							{ share: all / top, lit: true },
							{ share: avgAll / top, lit: false }
						]
					},
					say: `${all} verses, against an average of ${Math.round(avgAll)} a chapter across the Bible.`
				},
				{
					what: `The middle of ${book.name}`,
					ref: place(b, 1, midVerse),
					figure: { kind: 'track', at: midVerse - 1, of: all },
					say:
						all % 2
							? `${midVerse - 1} verses come before it and ${midVerse - 1} after.`
							: `The middle falls between verses ${midVerse} and ${midVerse + 1}.`
				}
			);
		}
		const rank = byLength.indexOf(b) + 1;
		out.push({
			what: 'Its length',
			big:
				rank === 1 ? 'The longest book' : rank === N ? 'The shortest book' : `${ordinal(rank)} longest of 66`,
			figure: {
				kind: 'rank',
				...rankOf(
					atlas.books.map((x) => x.words),
					[b]
				)
			},
			say: `${fmt(fig.words)} words, about ${formatMinutes(minutesFor(fig.words))} of reading.`
		});
		const side = bible.map((_, i) => i).filter((i) => isOld(i) === isOld(b));
		const place2 = [...side].sort((x, y) => across[y] - across[x]).indexOf(b) + 1;
		out.push({
			what: isOld(b) ? 'Heard in the New Testament' : 'Drawing on the Old Testament',
			big: `${fmt(across[b])} ${across[b] === 1 ? many.replace(/s$/, '') : many}`,
			figure: {
				kind: 'rank',
				...rankOf(
					side.map((i) => across[i]),
					[side.indexOf(b)]
				)
			},
			say:
				across[b] === 0
					? `None of its ${many} cross between the Testaments.`
					: `${isOld(b) ? 'Into the New Testament' : 'From the Old Testament'}, the ${ordinal(place2)} most of the ${side.length} ${isOld(b) ? 'Old' : 'New'} Testament books.`
		});
		// The partner farthest along the canon from this book, among those it is linked with at all.
		const partners = set
			.filter(([x, y]) => x === b || y === b)
			.map(([x, y, k]) => ({ other: x === b ? y : x, links: k }));
		const far = partners.reduce<{ other: number; links: number } | null>(
			(best, p) => (!best || Math.abs(p.other - b) > Math.abs(best.other - b) ? p : best),
			null
		);
		out.push(
			far
				? {
						what: 'Its farthest reach',
						names: [{ book: far.other }],
						figure: { kind: 'arc', a: Math.min(b, far.other), b: Math.max(b, far.other) },
						say: `${fmt(far.links)} ${far.links === 1 ? many.replace(/s$/, '') : many} reach across the ${Math.abs(far.other - b) - 1} books between them.`
					}
				: { what: 'Its farthest reach', big: 'Nowhere', say: `None of its ${many} reach another book.` }
		);
		out.push({
			what: 'Set as poetry',
			big: `${pct(fig.poetry, fig.verses)}`,
			figure: {
				kind: 'bars',
				rows: [
					{ share: fig.poetry / fig.verses, lit: true },
					{ share: biblePoetry / 100, lit: false }
				]
			},
			say: `of its verses are set as lines of poetry, against ${biblePoetry}% across the Bible.`
		});
		const top = atlas.bookVerses[b];
		out.push({
			what: `The most linked verse in ${book.name}`,
			say: `Linked to ${fmt(top.links)} other verses, more than any other in ${book.name}.`,
			quote: { text: ownVerse?.text.bsb ?? null, ref: place(b, top.chapter, top.verse) }
		});
		return out;
	});
	const facts = $derived(one ?? whole);
</script>

{#snippet figure(f: Figure)}
	{#if f.kind === 'bars'}
		<svg
			class="fig bars rows-{f.rows.length}"
			viewBox="0 0 100 {f.rows.length * 7 - 3}"
			preserveAspectRatio="none"
			aria-hidden="true"
		>
			{#each f.rows as r, i (i)}
				<rect class="track" y={i * 7} width="100" height="4" rx="1" />
				<rect
					class={r.lit ? 'lit' : 'plain'}
					y={i * 7}
					width={Math.max(0.6, Math.min(1, r.share) * 100)}
					height="4"
					rx="1"
				/>
			{/each}
		</svg>
	{:else if f.kind === 'track'}
		<svg class="fig track-fig" viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden="true">
			<rect class="track" y="5" width="100" height="2" />
			<rect class="plain" y="5" width={(100 * (f.at + 0.5)) / f.of} height="2" />
			<line
				class="lit-line"
				x1={(100 * (f.at + 0.5)) / f.of}
				x2={(100 * (f.at + 0.5)) / f.of}
				y1="0"
				y2="12"
				vector-effect="non-scaling-stroke"
			/>
		</svg>
	{:else if f.kind === 'rank'}
		<svg class="fig rank" viewBox="0 0 {f.values.length} 24" preserveAspectRatio="none" aria-hidden="true">
			{#each f.values as v, i (i)}
				<rect
					class={f.lit.has(i) ? 'lit' : 'plain'}
					x={i + 0.15}
					y={24 - Math.max(0.8, (24 * v) / Math.max(1, f.values[0]))}
					width="0.7"
					height={Math.max(0.8, (24 * v) / Math.max(1, f.values[0]))}
				/>
			{/each}
		</svg>
	{:else if f.kind === 'arc'}
		{@const x1 = (100 * (f.a + 0.5)) / N}
		{@const x2 = (100 * (f.b + 0.5)) / N}
		<svg class="fig arc" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true">
			{#each { length: N } as _, i (i)}
				<rect class="tick" x={(100 * (i + 0.5)) / N - 0.15} y="0" width="0.3" height="2" />
			{/each}
			<path
				class="lit-line"
				d="M{x1} 1A{(x2 - x1) / 2} {2 + (17 * (f.b - f.a)) / (N - 1)} 0 0 0 {x2} 1"
				vector-effect="non-scaling-stroke"
			/>
			<rect class="lit" x={x1 - 0.6} y="0" width="1.2" height="2" />
			<rect class="lit" x={x2 - 0.6} y="0" width="1.2" height="2" />
		</svg>
	{/if}
{/snippet}

{#snippet book(n: Name)}
	<button
		type="button"
		class="ref name"
		aria-pressed={chosen === n.book}
		onclick={() => setView({ book: chosen === n.book ? null : n.book })}
	>
		{bible[n.book].name}
	</button>
{/snippet}

<div class="ease" use:ease>
	<div>
		{#key chosen ?? 'all'}
			<ul class="facts" class:one={one !== null}>
				{#each facts as f (f.what)}
					<li class:wide-fact={f.quote}>
						<p class="what">{f.what}</p>
						{#if f.quote}
							<a class="ref" href={f.quote.ref.href} data-sveltekit-reload>{f.quote.ref.label}</a>
							<blockquote class:waiting={f.quote.text === null}>{f.quote.text ?? ' '}</blockquote>
							<p class="say">{f.say}</p>
						{:else}
							{#if f.ref}
								<a class="ref" href={f.ref.href} data-sveltekit-reload>{f.ref.label}</a>
							{:else if f.refs}
								<p class="pair">
									{#each f.refs as r, i (r.href)}{#if i > 0}<span class="and">and</span>{/if}<a
											class="ref"
											href={r.href}
											data-sveltekit-reload
										>
											{r.label}
										</a>{/each}
								</p>
							{:else if f.names}
								<p class="pair">
									{#each f.names as n, i (n.book)}{#if i > 0}<span class="and">and</span>{/if}{@render book(
											n
										)}{/each}
								</p>
							{:else if f.big}
								<p class="big">
									{#if f.what === 'Set as poetry'}{f.big}<span>%</span>{:else}{f.big}{/if}
								</p>
							{/if}
							{#if f.figure}{@render figure(f.figure)}{/if}
							<p class="say">{f.say}</p>
						{/if}
					</li>
				{/each}
			</ul>
		{/key}
	</div>
</div>

<style>
	.ease {
		overflow: clip;
		overflow-clip-margin: 1rem;
	}
	.ease:global(.easing) {
		transition: height 0.36s var(--ease-out);
	}
	.facts {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0 2.5rem;
		margin: 0;
		padding: 0;
		list-style: none;
		animation: settle 0.3s var(--ease-out);
	}
	@keyframes settle {
		from {
			opacity: 0;
		}
	}
	.facts li {
		display: flex;
		flex-direction: column;
		padding: 1.25rem 0 1.75rem;
		border-top: 1px solid var(--border-strong);
	}
	.facts .wide-fact {
		grid-column: 1 / -1;
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
		gap: 0.25rem 2.5rem;
		align-items: start;
	}
	.wide-fact blockquote,
	.wide-fact .say {
		grid-column: 2;
	}
	.wide-fact blockquote {
		grid-row: 1 / span 2;
	}
	.what {
		margin: 0 0 0.375rem;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	.ref {
		all: unset;
		align-self: flex-start;
		font-family: var(--serif);
		font-size: 1.75rem;
		line-height: 1.15;
		letter-spacing: -0.015em;
		color: var(--text-primary);
		text-decoration: none;
		cursor: pointer;
		transition: color 0.15s var(--ease-out);
	}
	.ref:hover {
		color: var(--gold-pale);
	}
	.ref:focus-visible {
		outline: 2px solid var(--accent-gold);
		outline-offset: 3px;
		border-radius: 3px;
	}
	/* A book's name chooses it: the chosen one keeps the gold it has everywhere on the page. */
	.name[aria-pressed='true'] {
		color: var(--accent-gold);
	}
	.pair {
		margin: 0;
	}
	.pair .ref {
		display: inline;
	}
	.and {
		margin: 0 0.375rem;
		font-family: var(--serif);
		font-size: 1.125rem;
		font-style: italic;
		color: var(--text-secondary);
	}
	.big {
		margin: 0;
		font-family: var(--serif);
		font-size: 1.75rem;
		line-height: 1.15;
		color: var(--text-primary);
		font-variant-numeric: lining-nums;
	}
	.big span {
		color: var(--accent-gold);
	}
	.say {
		margin: 0.5rem 0 0;
		max-width: 24rem;
		font-family: var(--serif);
		font-size: 1rem;
		line-height: 1.55;
		color: var(--text-body);
		text-wrap: pretty;
	}
	blockquote {
		margin: 0;
		font-family: var(--serif);
		font-size: clamp(1.1875rem, 2.2vw, 1.4375rem);
		font-style: italic;
		line-height: 1.45;
		color: var(--gold-pale);
		text-wrap: pretty;
		transition: opacity 0.2s var(--ease-out);
	}
	blockquote.waiting {
		opacity: 0;
	}
	.wide-fact .say {
		max-width: none;
	}

	/* ---------- the figures ---------- */
	.fig {
		display: block;
		width: 100%;
		max-width: 16rem;
		margin: 0.875rem 0 0.125rem;
		overflow: visible;
	}
	.bars.rows-2,
	.track-fig {
		height: 11px;
	}
	.bars.rows-3 {
		height: 18px;
	}
	.rank {
		height: 24px;
	}
	.arc {
		height: 20px;
	}
	.fig .track {
		fill: var(--bg-hover);
	}
	.fig .plain {
		fill: rgba(255, 255, 255, 0.16);
	}
	.fig .lit {
		fill: var(--accent-gold);
	}
	.fig .tick {
		fill: rgba(255, 255, 255, 0.18);
	}
	.fig .lit-line {
		fill: none;
		stroke: var(--accent-gold);
		stroke-width: 1.5;
	}

	@media (max-width: 64rem) {
		.facts {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	@media (max-width: 52rem) {
		.facts .wide-fact {
			grid-template-columns: minmax(0, 1fr);
		}
		.wide-fact blockquote,
		.wide-fact .say {
			grid-column: 1;
			grid-row: auto;
		}
		.wide-fact blockquote {
			margin-top: 0.75rem;
		}
	}
	@media (max-width: 36rem) {
		.facts {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.ease:global(.easing),
		.ref,
		blockquote {
			transition: none;
		}
		.facts {
			animation: none;
		}
	}
</style>
