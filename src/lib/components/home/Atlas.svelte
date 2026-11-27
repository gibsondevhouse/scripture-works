<script lang="ts">
	// The whole Bible drawn to scale: one spine per book, as tall as the book is long, with the
	// part set as poetry in a lighter tone. Beneath the same 66 columns, an arc joins every two
	// books whose verses are cross-referenced. Choosing a book lights its arcs and opens its figures.
	//
	// Every size is an SVG attribute, not an inline style, so the strict style policy (PS-8) holds.
	import { bible, placeHref } from '#lib/bible.js';
	import { homeView, setView, type Show } from '#lib/home-view.svelte.js';
	import { TOTAL_CHAPTERS } from '#lib/data/canon.js';
	import {
		arcBetween,
		arcEnds,
		formatMinutes,
		minutesFor,
		refLabel,
		type Atlas,
		type Meet
	} from '#lib/atlas.js';

	let { atlas }: { atlas: Atlas } = $props();

	const N = bible.length;
	const W = N * 10;
	/** Words at the top of the shelf: the next ten thousand above the longest book, labelled at its rule. */
	const top = $derived(Math.ceil(Math.max(...atlas.books.map((b) => b.words)) / 10000) * 10000);
	const grid = $derived(Array.from({ length: top / 10000 }, (_, i) => (i + 1) * 10000));

	// Which links the arcs show: all of them, or one kind alone, in the colour that kind has in Echoes.
	const SHOWS: { id: Show; label: string; one: string; many: string; article: string }[] = [
		{ id: 'all', label: 'All links', one: 'link', many: 'links', article: 'a' },
		{ id: 'direct_quote', label: 'Quoted', one: 'quotation', many: 'quotations', article: 'a' },
		{ id: 'fulfillment', label: 'Fulfilled', one: 'fulfillment', many: 'fulfillments', article: 'a' },
		{ id: 'allusion', label: 'Alluded to', one: 'allusion', many: 'allusions', article: 'an' }
	];
	// The chosen book and the kind of link live in the page's address (src/lib/home-view.svelte.ts),
	// shared with the reading-time section below.
	const show = $derived(homeView.show);
	const chosen = $derived(homeView.chosen);

	const mode = $derived(SHOWS.find((s) => s.id === show)!);
	const set = $derived(show === 'all' ? atlas.pairs : atlas.kinds[show].pairs);
	// Where each pair meets most, keyed "a:b", for the doors into the reader in the card.
	const meetOf = $derived.by(() => {
		const meets = show === 'all' ? atlas.meets : atlas.kinds[show].meets;
		return new Map<string, Meet>(set.map(([a, b], j) => [`${a}:${b}`, meets[j]]));
	});
	const tally = (id: Show) => (id === 'all' ? atlas.totals.links : atlas.kinds[id].links);
	const maxPair = $derived(Math.max(1, ...set.map((p) => p[2])));
	const ends = $derived(arcEnds(set, N));
	const noun = (n: number) => `${fmt(n)} ${n === 1 ? mode.one : mode.many}`;

	let preview = $state<number | null>(null);
	let focusAt = $state(0);
	/** The bar under a finger, the mouse button or the Enter key: it sets down a pixel, like a key. */
	let pressing = $state<number | null>(null);
	/** Two books being pointed at together: a row in the card, or a bar while another book is chosen. */
	let focus = $state<[number, number] | null>(null);
	const shown = $derived(preview ?? chosen);
	const pairKey = (x: number, y: number) => (x < y ? `${x}:${y}` : `${y}:${x}`);
	const focusKey = $derived(focus ? pairKey(focus[0], focus[1]) : null);
	const focusBooks = $derived(new Set(focus ?? []));

	const lit = $derived(shown === null ? [] : set.filter(([a, b]) => a === shown || b === shown));
	const litMax = $derived(Math.max(1, ...lit.map((p) => p[2])));
	const partners = $derived(
		shown === null
			? []
			: [...lit]
					.sort((x, y) => y[2] - x[2])
					.slice(0, 5)
					.map(([a, b, n]) => ({ book: a === shown ? b : a, links: n }))
	);
	const near = $derived(new Set(partners.map((p) => p.book)));

	const fmt = (n: number) => n.toLocaleString('en-US');
	const pct = (part: number, whole: number) => `${Math.round((100 * part) / whole)}%`;
	const heights = $derived(
		atlas.books.map((b) => {
			const h = (b.words / top) * 100;
			return { h, poem: b.verses ? (h * b.poetry) / b.verses : 0 };
		})
	);
	// Links between books are steeply uneven: the strongest pair has hundreds of times the links of
	// the median one. Brightness and width follow the share of the strongest pair on a gentle curve,
	// so the strong ties read as lines and the thin ones as a faint wash. Pairs too faint to see at
	// rest are left out of the rest drawing; they still light when their book is chosen.
	// A single kind has a few hundred pairs at most, so all of them are drawn; most share only one or
	// two links, so brightness follows the count straight, letting the main streams carry the picture.
	// The arcs are drawn at the size they are shown, one unit to a pixel, once the browser has
	// measured their box. A stretched drawing would bend every stroke unevenly, and the browser
	// would measure each arc's length wrongly, so a stroke drawn along it would stop short.
	// Until the box is measured (the first paint from the server), the drawing is stretched to fit
	// and the strokes are held at their pixel width instead.
	let aw = $state(0);
	let ah = $state(0);
	const fitted = $derived(aw > 0 && ah > 0);
	const AW = $derived(fitted ? aw : W);
	const AH = $derived(fitted ? ah : 100);
	const hold = $derived(fitted ? undefined : 'non-scaling-stroke');

	// The five books a shown book is most linked with are named on the shelf itself, in a tag just
	// above each one's bar. A tag sits clear of every bar beneath it, and tags that would touch one
	// another rise until they are clear, keeping a hairline down to their own bar; a tag with no
	// room left is not drawn. The layer is drawn one unit to a pixel, like the arcs, so the text is never stretched.
	let sw = $state(0);
	let sh = $state(0);
	type Tag = {
		book: number;
		name: string;
		x: number;
		y: number;
		w: number;
		cx: number;
		foot: number;
		lx: number;
	};
	const TAG_H = 18;
	const GAP = 3;
	const HEADROOM = 12;
	let ink: CanvasRenderingContext2D | null = null;
	function textWidth(text: string): number {
		ink ??= document.createElement('canvas').getContext('2d');
		if (!ink) return text.length * 6.5;
		ink.font = `500 11px ${getComputedStyle(document.body).fontFamily}`;
		return ink.measureText(text).width;
	}
	const tags = $derived.by((): Tag[] => {
		if (shown === null || !sw || !sh) return [];
		const col = sw / N;
		const topOf = (i: number) => sh * (1 - Math.max(heights[i].h, 0.6) / 100);
		const clash = (
			a: { x: number; y: number; w: number; h: number },
			b: { x: number; y: number; w: number; h: number }
		) => a.x < b.x + b.w + GAP && b.x < a.x + a.w + GAP && a.y < b.y + b.h + GAP && b.y < a.y + a.h + GAP;
		// The shown book's own bar is kept clear, so its lit top is never covered.
		const taken = [{ x: shown * col, y: topOf(shown) - GAP, w: col, h: sh }];
		const out: Tag[] = [];
		/** The lowest clear place for a tag `w` wide starting at `x`, or null if it would reach the key. */
		const place = (x: number, w: number, foot: number) => {
			// Above every bar the tag spans, not only its own, so a tag never covers a neighbour's bar.
			let clear = foot;
			for (
				let i = Math.max(0, Math.floor(x / col));
				i <= Math.min(N - 1, Math.floor((x + w - 0.01) / col));
				i++
			)
				clear = Math.min(clear, topOf(i));
			const box = { x, y: clear - 5 - TAG_H, w, h: TAG_H };
			for (let moved = true; moved;) {
				moved = false;
				for (const t of taken) {
					if (clash(box, t)) {
						box.y = t.y - TAG_H - GAP;
						moved = true;
					}
				}
			}
			// Tags may rise into the gap above the shelf (0.875rem), but never as far as the key's text.
			return box.y < -HEADROOM ? null : box;
		};
		for (const p of partners) {
			const name = bible[p.book].name;
			const w = Math.ceil(textWidth(name)) + 12;
			const cx = (p.book + 0.5) * col;
			const foot = topOf(p.book);
			const home = cx - w / 2;
			// Over its own bar if there is room; failing that, the nearest clear place a few columns
			// to either side, its hairline leaning back to the bar.
			let box = null;
			for (let step = 0; !box && step <= 6; step++) {
				for (const dx of step ? [step * col, -step * col] : [0]) {
					const x = Math.max(0, Math.min(sw - w, home + dx));
					box = place(x, w, foot);
					if (box) break;
				}
			}
			if (!box) continue;
			taken.push(box);
			// The hairline leaves the tag over its bar, or from the corner nearest it when the tag has moved aside.
			const lx = Math.max(box.x + 6, Math.min(box.x + w - 6, cx));
			out.push({ book: p.book, name, x: box.x, y: box.y, w, cx, foot, lx });
		}
		return out;
	});

	// `from` is the book an arc grows out of when it is drawn in; `wave` sends the strongest out first.
	type Arc = { key: string; d: string; alpha: string; width: number; wave: string };
	const arc = (
		a: number,
		b: number,
		share: number,
		floor: number,
		reach: number,
		curve = 0.7,
		from = a
	): Arc => {
		const key = `${a}:${b}`;
		const [x1, x2] = ends.get(key)!;
		return {
			key,
			d: arcBetween(x1, x2, N, AW, AH, from === b),
			alpha: (floor + reach * share ** curve).toFixed(3),
			width: 0.75 + 1.25 * Math.sqrt(share),
			wave: share > 0.5 ? 'w0' : share > 0.15 ? 'w1' : 'w2'
		};
	};
	const REST_FLOOR = 0.03;
	const rest = $derived(
		show === 'all'
			? set
					.filter(([, , n]) => n / maxPair >= REST_FLOOR)
					.map(([a, b, n]) => arc(a, b, n / maxPair, 0.03, 0.82))
			: set.map(([a, b, n]) => arc(a, b, n / maxPair, 0.05, 0.85, 1))
	);
	// Weakest first, so the strongest arcs are drawn last and sit on top.
	const litArcs = $derived(
		[...lit]
			.sort((x, y) => x[2] - y[2])
			.map(([a, b, n]) => arc(a, b, n / litMax, 0.07, 0.88, 0.7, shown ?? a))
	);
	// A book chosen on purpose (a click, a key, the menu or a row) draws its arcs out from its own
	// foot. Previewing while moving along the shelf only fades them in, so scrubbing stays calm.
	const grow = $derived(chosen !== null && preview === null);
	/** The arc for the pair being pointed at, drawn once more over the rest. */
	const focusArc = $derived(
		focusKey === null ? null : ((shown === null ? rest : litArcs).find((a) => a.key === focusKey) ?? null)
	);

	// One tab stop for the whole shelf; the arrow keys move along it.
	let hits: HTMLButtonElement[] = $state([]);
	function move(to: number) {
		focusAt = Math.max(0, Math.min(N - 1, to));
		hits[focusAt]?.focus();
	}
	function onkey(event: KeyboardEvent, i: number) {
		const step: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
		if (event.key in step) move(i + step[event.key]);
		else if (event.key === 'Home') move(0);
		else if (event.key === 'End') move(N - 1);
		else if (event.key === 'Escape') {
			focus = null;
			setView({ book: null });
		} else return;
		event.preventDefault();
	}
	function choose(i: number) {
		preview = null;
		focus = null;
		focusAt = i;
		setView({ book: chosen === i ? null : i });
	}
	// With nothing chosen, moving along the shelf previews each book. Once a book is chosen, the
	// shelf instead points out its tie to whichever book is under the pointer or the keyboard.
	function enter(i: number) {
		if (chosen === null) preview = i;
		else focus = i === chosen ? null : [chosen, i];
	}
	function focusBar(i: number) {
		focusAt = i;
		if (chosen !== null) focus = i === chosen ? null : [chosen, i];
	}

	// The card beneath has one shape whether it shows the whole Bible or a single book: a name, six
	// figures, the five strongest links and the way in. Only the words change as a reader moves
	// along the shelf, so the card never jumps.
	// Each row is a door into the reader where its two books meet most: in the shown book, or for a
	// pair of books, in the first of them. Pointing at a row names that place in the list's corner.
	type Row = {
		key: string;
		a: string;
		b: string | null;
		links: number;
		pair: [number, number];
		href: string;
		at: string;
	};
	const door = (from: number, to: number): { href: string; at: string } => {
		const m = meetOf.get(pairKey(from, to));
		const [chapter, verse] = !m ? [1, 0] : from < to ? [m[0], m[1]] : [m[2], m[3]];
		const place = { book: bible[from], chapter, verse: verse || undefined };
		return { href: placeHref(place), at: refLabel(place) };
	};
	/** The row being pointed at, so the list's corner can name where it opens. */
	let rowAt = $state<string | null>(null);
	const view = $derived.by(() => {
		if (shown === null) {
			const t = atlas.totals;
			return {
				name: 'The whole Bible',
				sub:
					show === 'all'
						? `The arcs show the ${fmt(rest.length)} pairs of books linked most often. Choose a book to see all of its own.`
						: `The arcs show the ${fmt(set.length)} pairs of books joined by ${mode.article} ${mode.one}. Choose a book to see its own.`,
				figures: [
					['Chapters', fmt(TOTAL_CHAPTERS)],
					['Verses', fmt(t.verses)],
					['Words', fmt(t.words)],
					['To read', formatMinutes(minutesFor(t.words))],
					['As poetry', pct(t.poetry, t.verses)],
					['Cross-references', fmt(t.links)]
				],
				heading: show === 'all' ? 'Most often linked together' : `Most ${mode.many}`,
				count: `of ${fmt(set.length)} pairs`,
				rows: set
					.slice(-5)
					.reverse()
					.map(([a, b, n]): Row => ({
						key: `${a}:${b}`,
						a: bible[a].name,
						b: bible[b].name,
						links: n,
						pair: [a, b],
						...door(a, b)
					})),
				href: '/app',
				read: 'Open the reader'
			};
		}
		const b = bible[shown];
		const f = atlas.books[shown];
		const here = shown;
		// While a tie is pointed at, the corner of the list names it, whether or not it is in the top five.
		const other = focus === null ? null : focus[0] === here ? focus[1] : focus[0];
		const otherLinks = other === null ? 0 : (lit.find(([x, y]) => x === other || y === other)?.[2] ?? 0);
		return {
			name: b.name,
			sub: `${b.testament === 'OT' ? 'Old Testament' : 'New Testament'} · ${b.division}`,
			figures: [
				['Chapters', fmt(b.chapters)],
				['Verses', fmt(f.verses)],
				['Words', fmt(f.words)],
				['To read', formatMinutes(minutesFor(f.words))],
				['As poetry', pct(f.poetry, f.verses)],
				['Links to other books', fmt(f.links)]
			],
			heading: show === 'all' ? 'Most often linked with' : `Most ${mode.many} with`,
			count:
				other === null
					? `of ${lit.length} book${lit.length === 1 ? '' : 's'}`
					: `${bible[other].name} · ${otherLinks ? fmt(otherLinks) : 'none'}`,
			rows: partners.map((p): Row => ({
				key: String(p.book),
				a: bible[p.book].name,
				b: null,
				links: p.links,
				pair: [here, p.book],
				...door(here, p.book)
			})),
			href: placeHref({ book: b, chapter: 1 }),
			read: `Read ${b.name}`
		};
	});
	const rowMax = $derived(Math.max(1, view.rows[0]?.links ?? 1));
	const pointedRow = $derived(rowAt === null ? null : (view.rows.find((r) => r.key === rowAt) ?? null));
	const corner = $derived(pointedRow ? `${pointedRow.at} →` : view.count);
	const label = (i: number) => {
		const b = bible[i];
		const f = atlas.books[i];
		return `${b.name}: ${fmt(f.words)} words in ${b.chapters} chapter${b.chapters === 1 ? '' : 's'}`;
	};
</script>

<div class="atlas">
	<div class="plot" class:showing={shown !== null} class:focusing={focusArc !== null}>
		<p class="key" aria-hidden="true">
			<span><i class="sw prose"></i>Height: words in the book</span>
			<span><i class="sw poem"></i>Set as poetry</span>
			<span class="scale">Top line: {fmt(top)} words</span>
		</p>

		<div class="shelf" bind:clientWidth={sw} bind:clientHeight={sh}>
			<svg viewBox="0 0 {W} 100" preserveAspectRatio="none" aria-hidden="true">
				<!-- The chosen book is lit from above, like a raised key: brighter at its top, deepening to its foot. -->
				<defs>
					<linearGradient id="atlas-lit-prose" x1="0" y1="0" x2="0" y2="1">
						<stop class="lit-top" offset="0" />
						<stop class="lit-foot" offset="1" />
					</linearGradient>
					<linearGradient id="atlas-lit-poem" x1="0" y1="0" x2="0" y2="1">
						<stop class="lit-cap" offset="0" />
						<stop class="lit-top" offset="1" />
					</linearGradient>
				</defs>
				{#each grid as g (g)}
					<line
						class="rule"
						x1="0"
						x2={W}
						y1={100 - (g / top) * 100}
						y2={100 - (g / top) * 100}
						vector-effect="non-scaling-stroke"
					/>
				{/each}
				{#each heights as { h, poem }, i (i)}
					{@const y = 100 - Math.max(h, 0.6)}
					<g
						class={[
							'spine',
							i === shown && 'on',
							i === chosen && 'chosen',
							i === pressing && 'press',
							near.has(i) && 'near',
							focusBooks.has(i) && 'focus'
						]}
					>
						<rect class="prose" x={i * 10 + 1.5} {y} width="7" height={Math.max(h, 0.6)} />
						{#if poem > 0}<rect class="poem" x={i * 10 + 1.5} {y} width="7" height={poem} />{/if}
						{#if i === chosen}<line
								class="cap"
								x1={i * 10 + 1.5}
								x2={i * 10 + 8.5}
								y1={y}
								y2={y}
								vector-effect="non-scaling-stroke"
							/>{/if}
					</g>
				{/each}
			</svg>

			<div
				class="hits"
				role="group"
				aria-label="The 66 books, in order. Use the arrow keys to move between them."
				onpointerleave={() => {
					preview = null;
					focus = null;
				}}
			>
				{#each bible as b, i (b.slug)}
					<button
						type="button"
						bind:this={hits[i]}
						tabindex={i === focusAt ? 0 : -1}
						aria-label={label(i)}
						aria-pressed={chosen === i}
						onpointerenter={(e) => e.pointerType === 'mouse' && enter(i)}
						onpointerdown={() => (pressing = i)}
						onpointerup={() => (pressing = null)}
						onpointerleave={() => (pressing = null)}
						onpointercancel={() => (pressing = null)}
						onfocus={() => focusBar(i)}
						onblur={() => {
							focus = null;
							pressing = null;
						}}
						onkeydown={(e) => {
							if (e.key === 'Enter' || e.key === ' ') pressing = i;
							onkey(e, i);
						}}
						onkeyup={() => (pressing = null)}
						onclick={() => choose(i)}
					></button>
				{/each}
			</div>

			{#if tags.length}
				{#key `${show}:${shown}`}
					<svg class="tags" class:live={chosen !== null} viewBox="0 0 {sw} {sh}" aria-hidden="true">
						<!-- Hairlines first, so one never crosses another book's tag. -->
						{#each tags as t (t.book)}
							{#if t.foot - (t.y + TAG_H) > 8 || t.lx !== t.cx}<line
									class="lead"
									class:hot={focusBooks.has(t.book)}
									x1={t.lx}
									x2={t.cx}
									y1={t.y + TAG_H}
									y2={t.foot - 3}
								/>{/if}
						{/each}
						{#each tags as t (t.book)}
							<!-- A pointer shortcut to choose a partner; keyboard and screen readers choose it on the shelf. -->
							<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
							<g
								class="tag"
								class:hot={focusBooks.has(t.book)}
								onclick={() => choose(t.book)}
								onpointerenter={(e) => e.pointerType === 'mouse' && enter(t.book)}
								onpointerleave={() => (focus = null)}
							>
								<rect x={t.x + 0.5} y={t.y + 0.5} width={t.w - 1} height={TAG_H - 1} rx="4" />
								<text x={t.x + t.w / 2} y={t.y + TAG_H / 2} dominant-baseline="central" text-anchor="middle">
									{t.name}
								</text>
							</g>
						{/each}
					</svg>
				{/key}
			{/if}
		</div>

		<div class="axis" aria-hidden="true">
			<span class="d law">Law</span>
			<span class="d history">History</span>
			<span class="d wisdom">Wisdom</span>
			<span class="d prophets">Prophets</span>
			<span class="d gospels">Gospels</span>
			<span class="d acts"></span>
			<span class="d letters">Letters</span>
			<span class="d rev"></span>
		</div>

		<div class="arcs-box" bind:clientWidth={aw} bind:clientHeight={ah}>
			<svg class="arcs show-{show}" viewBox="0 0 {AW} {AH}" preserveAspectRatio="none" aria-hidden="true">
				{#key show}
					<g class="all">
						{#each rest as a (a.key)}
							<path d={a.d} stroke-opacity={a.alpha} stroke-width={a.width} vector-effect={hold} />
						{/each}
					</g>
				{/key}
				{#key `${show}:${shown}`}
					<g class="lit" class:grow>
						{#each litArcs as a (a.key)}
							<path
								class={a.wave}
								d={a.d}
								pathLength="1"
								stroke-opacity={a.alpha}
								stroke-width={a.width}
								vector-effect={hold}
							/>
						{/each}
					</g>
				{/key}
				{#if focusArc}
					<path class="focus-arc" d={focusArc.d} stroke-width={focusArc.width + 0.75} vector-effect={hold} />
				{/if}
			</svg>
		</div>
		<p class="testaments" aria-hidden="true">
			<span class="ot">Old Testament <i>· 39 books</i></span><span class="nt">
				New Testament <i>· 27 books</i>
			</span>
		</p>

		<div class="show" role="group" aria-label="Which links the arcs show">
			{#each SHOWS as s (s.id)}
				<button
					type="button"
					class="kind k-{s.id}"
					aria-pressed={show === s.id}
					onclick={() => {
						focus = null;
						setView({ show: s.id });
					}}
				>
					<i></i>{s.label} <span>{fmt(tally(s.id))}</span>
				</button>
			{/each}
		</div>
	</div>

	<div class="detail" aria-live="polite">
		<div class="who">
			<h3>{view.name}</h3>
			<p>{view.sub}</p>
		</div>
		<dl class="figures">
			{#each view.figures as [term, value] (term)}
				<div>
					<dt>{term}</dt>
					<dd>{value}</dd>
				</div>
			{/each}
		</dl>
		<div class="links">
			<p class="sub">{view.heading} <span>{corner}</span></p>
			<ol>
				{#each view.rows as r (r.key)}
					{@const hot = focusKey === pairKey(r.pair[0], r.pair[1])}
					<li>
						<a
							class="row"
							class:hot
							href={r.href}
							data-sveltekit-reload
							onpointerenter={(e) => {
								if (e.pointerType !== 'mouse') return;
								focus = r.pair;
								rowAt = r.key;
							}}
							onpointerleave={() => {
								focus = null;
								rowAt = null;
							}}
							onfocus={() => {
								focus = r.pair;
								rowAt = r.key;
							}}
							onblur={() => {
								focus = null;
								rowAt = null;
							}}
							aria-label="{r.b ? `${r.a} and ${r.b}` : r.a}: {noun(
								r.links
							)}. Read {r.at}, where they meet most."
						>
							<span class="name">
								{r.a}{#if r.b}<span class="amp">{' & '}</span>{r.b}{/if}
							</span>
							<svg viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true">
								<rect class="track" width="100" height="4" /><rect
									class="fill"
									width={(100 * r.links) / rowMax}
									height="4"
								/>
							</svg>
							<span class="n">{fmt(r.links)}</span>
						</a>
					</li>
				{:else}
					<li class="none">No {mode.many} join {view.name} to another book.</li>
				{/each}
			</ol>
		</div>
		<div class="doors">
			<a class="read" href={view.href} data-sveltekit-reload>{view.read} <span aria-hidden="true">→</span></a>
			<!-- Always laid out, so the card keeps its shape; seen and reachable only once a book is chosen. -->
			<button type="button" class="clear" class:off={chosen === null} onclick={() => setView({ book: null })}>
				Show the whole Bible
			</button>
		</div>
		<label class="pick">
			<span class="sr-only">Choose a book</span>
			<select
				value={chosen ?? ''}
				onchange={(e) => {
					const v = e.currentTarget.value;
					setView({ book: v === '' ? null : Number(v) });
				}}
			>
				<option value="">The whole Bible</option>
				{#each bible as b, i (b.slug)}<option value={i}>{b.name}</option>{/each}
			</select>
		</label>
	</div>
</div>

<style>
	.atlas {
		display: grid;
		gap: 1.5rem;
	}

	/* ---------- the shelf ---------- */
	.key {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1.25rem;
		margin: 0 0 0.875rem;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	.key span {
		display: inline-flex;
		align-items: center;
		gap: 0.4375rem;
	}
	.sw {
		width: 0.5rem;
		height: 0.75rem;
		border-radius: 1px;
	}
	.sw.prose {
		background: rgba(255, 255, 255, 0.2);
	}
	.sw.poem {
		background: rgba(255, 255, 255, 0.46);
	}
	.shelf {
		position: relative;
		height: clamp(11rem, 26vw, 17rem);
	}
	.shelf svg,
	.arcs {
		display: block;
		width: 100%;
		overflow: visible;
	}
	.shelf svg {
		height: 100%;
	}
	.rule {
		stroke: var(--border-subtle);
		stroke-width: 1;
	}
	.key .scale {
		margin-inline-start: auto;
	}
	.spine rect {
		transition: fill 0.15s var(--ease-out);
	}
	.prose {
		fill: rgba(255, 255, 255, 0.2);
	}
	.poem {
		fill: rgba(255, 255, 255, 0.46);
	}
	.showing .spine .prose {
		fill: rgba(255, 255, 255, 0.1);
	}
	.showing .spine .poem {
		fill: rgba(255, 255, 255, 0.22);
	}
	.showing .spine.near .prose {
		fill: rgba(255, 255, 255, 0.34);
	}
	.showing .spine.near .poem {
		fill: rgba(255, 255, 255, 0.62);
	}
	/* Two books pointed at together take the pale gold of a hovered reference; a chosen book stays gold. */
	.plot .spine.focus .prose {
		fill: rgba(240, 217, 168, 0.42);
	}
	.plot .spine.focus .poem {
		fill: rgba(240, 217, 168, 0.82);
	}
	.showing .spine.on .prose {
		fill: var(--accent-gold);
	}
	.showing .spine.on .poem {
		fill: var(--gold-pale);
	}
	/* The chosen book is lit from above: gold brightening toward its top, a pale cap of light along
	   its edge. A pressed bar deepens and loses that light, then comes up lit when released. */
	.lit-top {
		stop-color: color-mix(in srgb, var(--accent-gold) 84%, var(--gold-pale));
	}
	.lit-foot {
		stop-color: color-mix(in srgb, var(--accent-gold) 66%, #000);
	}
	.lit-cap {
		stop-color: color-mix(in srgb, var(--gold-pale) 72%, var(--accent-gold));
	}
	.plot .spine.chosen .prose {
		fill: url(#atlas-lit-prose);
	}
	.plot .spine.chosen .poem {
		fill: url(#atlas-lit-poem);
	}
	.cap {
		stroke: color-mix(in srgb, var(--gold-pale) 55%, #fff);
		stroke-width: 1.5;
		stroke-linecap: butt;
	}
	.plot .spine.press .prose {
		fill: color-mix(in srgb, var(--accent-gold) 58%, #000);
	}
	.plot .spine.press .poem {
		fill: color-mix(in srgb, var(--gold-pale) 62%, #000);
	}
	.spine.press .cap {
		stroke-opacity: 0;
	}

	/* Partner names on the shelf: quiet tags on a sunken ground, brightening with their tie. */
	.tags {
		position: absolute;
		inset: 0;
		pointer-events: none;
		animation: settle 0.22s var(--ease-out);
	}
	/* Once a book is chosen, a tag can be clicked to choose that partner instead. */
	.tags.live .tag {
		pointer-events: auto;
		cursor: pointer;
	}
	.tag rect {
		fill: color-mix(in srgb, var(--bg-canvas) 88%, transparent);
		stroke: var(--border-strong);
		stroke-width: 1;
		transition: stroke 0.15s var(--ease-out);
	}
	.tag text {
		fill: var(--text-body);
		font-size: 11px;
		font-weight: 500;
		transition: fill 0.15s var(--ease-out);
	}
	.lead {
		stroke: var(--border-active);
		stroke-width: 1;
	}
	.lead.hot {
		stroke: color-mix(in srgb, var(--gold-pale) 45%, transparent);
	}
	.tag.hot rect {
		stroke: color-mix(in srgb, var(--gold-pale) 45%, transparent);
	}
	.tag.hot text {
		fill: var(--gold-pale);
	}
	.hits {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-columns: repeat(66, minmax(0, 1fr));
	}
	.hits button {
		all: unset;
		position: relative;
		cursor: pointer;
	}
	.hits button:focus-visible {
		outline: 2px solid var(--accent-gold);
		outline-offset: 1px;
		border-radius: 2px;
	}

	/* The canon's divisions, under the spines they name. The spans are the canon's own and never change. */
	.axis {
		display: grid;
		grid-template-columns: repeat(66, minmax(0, 1fr));
		margin-top: 0.5rem;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	.d {
		min-width: 0;
		padding: 0.375rem 0 0 0.25rem;
		border-top: 1px solid var(--border-strong);
		border-left: 1px solid var(--border-strong);
		overflow: hidden;
		white-space: nowrap;
		text-overflow: clip;
	}
	.law {
		grid-column: span 5;
	}
	.history {
		grid-column: span 12;
	}
	.wisdom {
		grid-column: span 5;
	}
	.prophets {
		grid-column: span 17;
	}
	.gospels {
		grid-column: span 4;
	}
	.acts {
		grid-column: span 1;
	}
	.letters {
		grid-column: span 21;
	}
	.rev {
		grid-column: span 1;
		border-right: 1px solid var(--border-strong);
	}

	/* ---------- the arcs ---------- */
	.arcs-box {
		height: clamp(7rem, 20vw, 13rem);
		margin-top: 0.5rem;
	}
	.arcs {
		height: 100%;
		fill: none;
	}
	/* Where the arcs leave their books they crowd into points; fading them in over the first rem
	   lets them hang from the axis instead of bristling along it. */
	.arcs {
		mask-image: linear-gradient(to bottom, rgba(0, 0, 0, 0.3), #000 1.125rem);
	}
	.arcs path {
		stroke-linecap: round;
	}
	.all path {
		stroke: var(--text-body);
	}
	/* One kind alone takes its Echoes colour: the arcs are then a label for that kind. */
	.show-direct_quote .all path {
		stroke: var(--accent-gold);
	}
	.show-fulfillment .all path {
		stroke: var(--status-done);
	}
	.show-allusion .all path {
		stroke: var(--status-study);
	}
	.all,
	.lit {
		transition: opacity 0.2s var(--ease-out);
	}
	.showing .all {
		opacity: 0.14;
	}
	.lit path {
		stroke: var(--accent-gold);
	}
	/* While one tie is pointed at, the others step back and it is drawn once more on top. */
	.focusing .all {
		opacity: 0.3;
	}
	.showing.focusing .all {
		opacity: 0.07;
	}
	.focusing .lit {
		opacity: 0.38;
	}
	.focus-arc {
		stroke: var(--gold-pale);
		stroke-linecap: round;
		animation: settle 0.16s var(--ease-out);
	}
	/* New arcs settle in rather than snapping on: a chosen book's, or another kind's. */
	.all,
	.lit {
		animation: settle 0.22s var(--ease-out);
	}
	/* A chosen book's arcs grow out of its foot, strongest first, each reaching its partner together. */
	.lit.grow {
		animation: none;
	}
	.lit.grow path {
		stroke-dasharray: 1 1;
		stroke-dashoffset: 1;
		animation: grow 0.72s var(--ease-out) forwards;
	}
	.lit.grow .w1 {
		animation-delay: 0.05s;
	}
	.lit.grow .w2 {
		animation-delay: 0.11s;
	}
	@keyframes grow {
		to {
			stroke-dashoffset: 0;
		}
	}
	@keyframes settle {
		from {
			opacity: 0;
		}
	}
	.testaments {
		display: grid;
		grid-template-columns: repeat(66, minmax(0, 1fr));
		margin: 0.5rem 0 0;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}

	.testaments span {
		padding-left: 0.25rem;
		border-left: 1px solid var(--border-strong);
		white-space: nowrap;
	}
	.testaments i {
		font-style: normal;
	}
	.ot {
		grid-column: span 39;
	}
	.nt {
		grid-column: span 27;
	}

	/* Which links to show, in the same chips as the Echoes filters. */
	.show {
		display: flex;
		flex-wrap: wrap;
		gap: 0.375rem;
		margin-top: 1.25rem;
	}
	.kind {
		--c: var(--text-body);
		all: unset;
		box-sizing: border-box;
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		min-height: 1.75rem;
		padding: 0 0.625rem;
		border: 1px solid var(--border-strong);
		border-radius: 999px;
		cursor: pointer;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-secondary);
		transition:
			color 0.15s var(--ease-out),
			border-color 0.15s var(--ease-out),
			background-color 0.15s var(--ease-out),
			transform 0.12s var(--ease-out);
	}
	.k-direct_quote {
		--c: var(--accent-gold);
	}
	.k-fulfillment {
		--c: var(--status-done);
	}
	.k-allusion {
		--c: var(--status-study);
	}
	.kind i {
		width: 6px;
		height: 6px;
		border-radius: 2px;
		box-shadow: inset 0 0 0 1px var(--c);
		transition: background-color 0.15s var(--ease-out);
	}
	.kind span {
		font-weight: 400;
		font-variant-numeric: tabular-nums;
	}
	.kind:hover {
		color: var(--text-primary);
		border-color: var(--border-active);
	}
	.kind:active {
		transform: translateY(1px);
	}
	.kind:focus-visible {
		outline: 2px solid var(--accent-gold);
		outline-offset: 2px;
	}
	.kind[aria-pressed='true'] {
		color: var(--text-primary);
		background: var(--bg-hover);
		border-color: var(--border-active);
		box-shadow: inset 0 1px 0 var(--edge-light);
	}
	.kind[aria-pressed='true'] i {
		background: var(--c);
	}

	/* ---------- figures ---------- */
	.detail {
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 15rem) minmax(0, 1fr) minmax(0, 18.5rem);
		gap: 1.25rem 2.5rem;
		align-items: start;
		padding: 1.25rem 1.5rem 1.375rem;
		border: 1px solid var(--border-strong);
		border-radius: 14px;
		background: linear-gradient(180deg, #16191e 0, var(--bg-surface) 8rem);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.08),
			0 0 0 1px rgba(0, 0, 0, 0.6),
			0 18px 40px -18px rgba(0, 0, 0, 0.8);
	}
	.who h3 {
		margin: 0;
		font-family: var(--serif);
		font-size: 1.5rem;
		font-weight: 500;
		line-height: 1.15;
		letter-spacing: -0.015em;
		color: var(--text-primary);
	}
	.who p {
		margin: 0.375rem 0 0;
		font-size: 0.8125rem;
		color: var(--text-secondary);
		text-wrap: pretty;
	}
	.figures {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.875rem 1.25rem;
		margin: 0;
	}
	.figures dt {
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	.figures dd {
		margin: 0.125rem 0 0;
		font-family: var(--serif);
		font-size: 1.375rem;
		line-height: 1.2;
		color: var(--text-primary);
		font-variant-numeric: lining-nums tabular-nums;
	}
	.links {
		grid-column: 3;
		grid-row: 1 / span 2;
	}
	.sub {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 1rem;
		margin: 0 0 0.375rem;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-primary);
		white-space: nowrap;
	}
	.sub span {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		font-weight: 400;
		color: var(--text-secondary);
		font-variant-numeric: tabular-nums;
	}
	ol {
		--row: 1.875rem;
		min-height: calc(5 * var(--row));
		margin: 0;
		padding: 0;
		list-style: none;
	}
	ol .row {
		all: unset;
		box-sizing: border-box;
		display: grid;
		grid-template-columns: minmax(0, 1fr) 4rem 3rem;
		align-items: center;
		gap: 0.75rem;
		width: 100%;
		min-height: var(--row);
		padding: 0 0.375rem;
		margin-inline: -0.375rem;
		border-radius: 6px;
		cursor: pointer;
		font-size: 0.8125rem;
		color: var(--text-body);
		transition:
			background-color 0.15s var(--ease-out),
			color 0.15s var(--ease-out);
	}
	ol .row:hover,
	ol .row.hot {
		background: var(--bg-hover);
		color: var(--text-primary);
	}
	ol .row.hot .name {
		color: var(--gold-pale);
	}
	ol .none {
		padding-top: 0.375rem;
		font-family: var(--serif);
		font-size: 0.9375rem;
		line-height: 1.5;
		color: var(--text-secondary);
	}
	ol .row:focus-visible {
		outline: 2px solid var(--accent-gold);
		outline-offset: 0;
	}
	ol .name {
		font-family: var(--serif);
		font-size: 0.9375rem;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	ol .amp {
		font-style: italic;
		color: var(--text-secondary);
	}
	ol svg {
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
	ol .n {
		text-align: right;
		font-variant-numeric: tabular-nums;
		color: var(--text-secondary);
	}
	/* On wide screens the name holds the left column, and the way in sits under the figures, where
	   there is always room for it on one line whatever the book is called. */
	.who {
		grid-column: 1;
		grid-row: 1 / span 2;
	}
	.doors {
		grid-column: 2;
		grid-row: 2;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1.5rem;
		align-self: end;
		/* Centres the links on the list's last row rather than sitting a little above it. */
		margin-bottom: -0.1875rem;
	}
	.read {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		min-height: 2.25rem;
		font-size: 0.875rem;
		font-weight: 500;
		color: var(--gold-pale);
		text-decoration: none;
	}
	.read:hover {
		color: #fff;
	}
	.clear {
		all: unset;
		cursor: pointer;
		min-height: 2.25rem;
		display: inline-flex;
		align-items: center;
		font-size: 0.8125rem;
		color: var(--text-secondary);
	}
	.clear:hover {
		color: var(--text-primary);
	}
	.clear.off {
		visibility: hidden;
	}
	.clear:focus-visible {
		outline: 2px solid var(--accent-gold);
		outline-offset: 2px;
		border-radius: 4px;
	}

	/* A plain menu for choosing a book, for touch and for anyone who would rather pick from a list. */
	.pick {
		position: absolute;
		top: 1.125rem;
		right: 1.25rem;
	}
	.pick select {
		appearance: none;
		min-height: 2rem;
		padding: 0 1.75rem 0 0.625rem;
		border: 1px solid var(--border-strong);
		border-radius: 6px;
		background:
			url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='m4.5 6.5 3.5 3.5 3.5-3.5' fill='none' stroke='%238a909e' stroke-width='1.25' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")
				no-repeat right 0.375rem center / 1rem,
			var(--bg-input);
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45);
		font: inherit;
		font-size: 0.8125rem;
		color: var(--text-body);
		cursor: pointer;
	}
	.pick select:hover {
		border-color: var(--border-active);
	}
	/* On wide screens the shelf itself is the chooser; the menu is for narrow ones. */
	@media (min-width: 52.01rem) {
		.pick {
			display: none;
		}
	}

	@media (max-width: 64rem) {
		.detail {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		}
		.who {
			grid-column: 1 / -1;
			grid-row: 1;
		}
		.doors {
			margin-bottom: 0;
		}
		/* Room for two lines in either state, so a one-line book subtitle doesn't pull the card up. */
		.who p {
			min-height: calc(2 * 1.45em);
			line-height: 1.45;
		}
		.figures {
			grid-column: 1;
		}
		.links {
			grid-column: 2;
			grid-row: 2;
		}
		.doors {
			grid-column: 1 / -1;
			grid-row: 3;
		}
	}
	@media (max-width: 52rem) {
		.d {
			font-size: 0;
		}
		.detail {
			grid-template-columns: minmax(0, 1fr);
			padding: 1.125rem 1.125rem 1.25rem;
		}
		.who {
			grid-row: auto;
			padding-right: 9rem;
		}
		.figures,
		.links,
		.doors {
			grid-column: 1;
			grid-row: auto;
		}
	}
	@media (max-width: 30rem) {
		.testaments i {
			display: none;
		}
		.who {
			padding-right: 0;
		}
		.pick {
			position: static;
			grid-row: 1;
		}
		.pick select {
			width: 100%;
			min-height: 2.75rem;
		}
		/* The menu above already leads back to the whole Bible, and a second line here would change the card's height with the book's name. */
		.clear {
			display: none;
		}
		.figures {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	@media (pointer: coarse) {
		ol {
			--row: 2.75rem;
		}
		.kind {
			min-height: 2.75rem;
			padding: 0 0.875rem;
		}
		.read,
		.clear {
			min-height: 2.75rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.spine rect,
		.all,
		.lit,
		.kind,
		.kind i,
		ol .row {
			transition: none;
		}
		.all,
		.lit,
		.focus-arc,
		.tags,
		.lit.grow path {
			animation: none;
		}
		.tag rect,
		.tag text {
			transition: none;
		}
		.lit.grow path {
			stroke-dashoffset: 0;
		}
	}
</style>
