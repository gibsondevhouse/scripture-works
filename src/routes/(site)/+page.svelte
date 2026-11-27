<script lang="ts">
	// The home page: the Bible seen as a whole, measured from its own text. Every figure on it is
	// counted from the corpus on this site (src/lib/server/atlas.ts), and every book, verse and
	// chapter it names opens the reader at that place.
	import Mark from '#lib/components/Mark.svelte';
	import Atlas from '#lib/components/home/Atlas.svelte';
	import ReadingTime from '#lib/components/home/ReadingTime.svelte';
	import Wordings from '#lib/components/home/Wordings.svelte';
	import Facts from '#lib/components/home/Facts.svelte';
	import { minutesFor } from '#lib/atlas.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const atlas = $derived(data.atlas);
	const year = 2026;

	const sitting = $derived(atlas ? atlas.books.filter((b) => minutesFor(b.words) < 15).length : 0);
</script>

<svelte:head>
	<title>scripture.works — The whole Bible, measured</title>
	<meta
		name="description"
		content="The 66 books of the Bible drawn to scale from their own text: how long each one is, how long it takes to read, how its verses link across Scripture, and how translations word the same verse."
	/>
	<link rel="canonical" href="https://scripture.works/" />
	<meta property="og:title" content="scripture.works — The whole Bible, measured" />
	<meta
		property="og:description"
		content="Sixty-six books drawn to scale from their own text, and every link between them."
	/>
	<meta property="og:type" content="website" />
	<meta property="og:url" content="https://scripture.works" />
	<meta property="og:image" content="https://scripture.works/brand/og-image.png" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content="scripture.works — A quiet workspace for deep Bible study." />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content="scripture.works — The whole Bible, measured" />
	<meta
		name="twitter:description"
		content="Sixty-six books drawn to scale from their own text, and every link between them."
	/>
	<meta name="twitter:image" content="https://scripture.works/brand/og-image.png" />
</svelte:head>

<a class="skip" href="#main">Skip to content</a>

<header class="top">
	<div class="wide bar">
		<a class="lockup" href="/"><Mark size={26} /><span>scripture<b>.works</b></span></a>
		<nav aria-label="Sections">
			<a href="#shape">The shape</a>
			<a href="#time">Reading time</a>
			<a href="#wording">Translations</a>
			<a href="#facts">Facts</a>
		</nav>
		<div class="doors">
			<a class="signin" href="/login">Sign in</a>
			<a class="button small" href="/app" data-sveltekit-reload>Open the reader</a>
		</div>
	</div>
</header>

<main id="main">
	<section class="hero" id="shape" aria-labelledby="hero-title">
		<div class="wide">
			<div class="intro">
				<h1 id="hero-title">The whole Bible, <em>measured</em>.</h1>
				<p class="lede">
					Sixty-six books, drawn to scale from their own text. Each spine is as tall as its book is long. Each
					arc beneath joins two books whose verses are linked, quoted or echoed.
				</p>
			</div>
			{#if atlas}
				<Atlas {atlas} />
			{:else}
				<p class="away" role="status">
					The library can’t be reached just now, so the figures can’t be counted. Try again in a minute.
				</p>
			{/if}
		</div>
	</section>

	{#if atlas}
		<section id="time" aria-labelledby="time-title">
			<div class="wide">
				<div class="head">
					<h2 id="time-title">How long it<br />takes to read.</h2>
					<p>
						About {Math.round(minutesFor(atlas.totals.words) / 60)} hours for all of it, at an unhurried pace. {sitting}
						of the 66 books can be read in less than a quarter of an hour.
					</p>
				</div>
				<ReadingTime {atlas} />
			</div>
		</section>

		<section id="wording" aria-labelledby="wording-title">
			<div class="wide">
				<div class="head">
					<h2 id="wording-title">One verse,<br />many wordings.</h2>
					<p>
						The same verse in six English translations, each measured against the Berean Standard Bible. Words
						that differ are marked, and the Hebrew or Greek sits beneath.
					</p>
				</div>
				<Wordings {atlas} bookVerse={data.bookVerse} />
			</div>
		</section>

		<section id="facts" aria-labelledby="facts-title">
			<div class="wide">
				<div class="head">
					<h2 id="facts-title">Counted,<br />not repeated.</h2>
					<p>
						A few things the counting turns up, each from the text on this site. Choose a book, here or above,
						and the counting turns to it.
					</p>
				</div>
				<Facts {atlas} bookVerse={data.bookVerse} />
			</div>
		</section>
	{/if}

	<section class="closing" aria-labelledby="closing-title">
		<div class="wrap">
			<h2 id="closing-title">Start anywhere.</h2>
			<p>
				The reader opens any chapter in eight texts, with the Hebrew or Greek beside it and the links for
				every verse. It asks for nothing to read.
			</p>
			<a class="button" href="/app" data-sveltekit-reload>Open the reader</a>
		</div>
	</section>
</main>

<footer>
	<div class="wide">
		<p>
			<span>© {year} scripture.works</span>
			<span>This site loads no trackers and nothing from other companies.</span>
			<span><a href="/privacy">Privacy</a></span>
		</p>
		<p>
			<span>Figures are counted from the Berean Standard Bible.</span>
			<span>
				Cross-references from <a href="https://www.openbible.info/labs/cross-references/" rel="noreferrer">
					OpenBible.info
				</a>, CC BY.
			</span>
		</p>
	</div>
</footer>

<style>
	.wrap {
		max-width: 68rem;
		margin-inline: auto;
		padding-inline: 1.5rem;
	}
	.wide {
		max-width: 80rem;
		margin-inline: auto;
		padding-inline: 1.5rem;
	}
	.skip {
		position: absolute;
		left: 1rem;
		top: -4rem;
		z-index: 20;
		padding: 0.625rem 1rem;
		border-radius: 6px;
		background: var(--accent-gold);
		color: var(--bg-canvas);
		font-weight: 600;
	}
	.skip:focus {
		top: 1rem;
	}

	/* ---------- header ---------- */
	.top {
		position: sticky;
		top: 0;
		z-index: 10;
		background: color-mix(in srgb, var(--bg-canvas) 82%, transparent);
		backdrop-filter: blur(14px) saturate(1.4);
		border-bottom: 1px solid var(--border-subtle);
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 1rem 2rem;
		min-height: 3.5rem;
	}
	nav {
		display: flex;
		gap: 1.5rem;
		margin-inline-start: auto;
	}
	nav a,
	.signin {
		display: inline-flex;
		align-items: center;
		min-height: 2.25rem;
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--text-secondary);
		text-decoration: none;
		white-space: nowrap;
		transition: color 0.15s var(--ease-out);
	}
	.signin {
		color: var(--text-body);
	}
	nav a:hover,
	.signin:hover {
		color: var(--text-primary);
	}
	.doors {
		display: flex;
		align-items: center;
		gap: 1.25rem;
	}
	@media (pointer: coarse) {
		nav a,
		.signin {
			min-height: 2.75rem;
		}
	}

	/* ---------- the shape ---------- */
	section {
		padding: 6rem 0;
		border-top: 1px solid var(--border-subtle);
		scroll-margin-top: 3.5rem;
	}
	.hero {
		position: relative;
		padding: 4rem 0 5rem;
		border-top: 0;
		overflow-x: clip;
	}
	/* The lamp: one soft warm light over the shelf. */
	.hero::before {
		content: '';
		position: absolute;
		inset: 0 0 auto;
		height: 40rem;
		background: radial-gradient(56rem 22rem at 50% 42%, rgba(212, 163, 89, 0.1), transparent 70%);
		pointer-events: none;
	}
	.hero > * {
		position: relative;
	}
	.intro {
		display: grid;
		grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
		gap: 1.25rem 4rem;
		align-items: end;
		margin-bottom: 3.5rem;
	}
	h1 {
		max-width: 12ch;
		margin: 0;
		font-family: var(--serif);
		font-size: clamp(2.625rem, 6.4vw, 4.75rem);
		font-weight: 400;
		line-height: 1.02;
		letter-spacing: -0.025em;
		color: var(--text-primary);
		text-wrap: balance;
	}
	/* The one gold word stays upright: the colour alone carries the emphasis. */
	h1 em {
		font-style: normal;
		color: var(--accent-gold);
	}
	.lede {
		max-width: 32rem;
		margin: 0;
		font-family: var(--serif);
		font-size: 1.25rem;
		line-height: 1.5;
		color: var(--text-body);
		text-wrap: pretty;
	}
	.away {
		margin: 0;
		padding: 1rem 1.25rem;
		border-block: 1px solid var(--border-subtle);
		font-family: var(--serif);
		font-size: 1.0625rem;
		color: var(--text-body);
	}

	/* ---------- section heads ---------- */
	.head {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 1.25rem 4rem;
		align-items: end;
		margin-bottom: 2.75rem;
	}
	h2 {
		margin: 0;
		font-family: var(--serif);
		font-size: clamp(2rem, 4.4vw, 3.25rem);
		font-weight: 400;
		line-height: 1.06;
		letter-spacing: -0.022em;
		color: var(--text-primary);
	}
	.head p {
		max-width: 30rem;
		margin: 0;
		font-family: var(--serif);
		font-size: 1.1875rem;
		line-height: 1.55;
		color: var(--text-body);
		text-wrap: pretty;
	}

	/* ---------- closing ---------- */
	.closing {
		text-align: center;
	}
	.closing p {
		max-width: 32rem;
		margin: 1rem auto 1.75rem;
		font-family: var(--serif);
		font-size: 1.1875rem;
		line-height: 1.5;
		color: var(--text-body);
		text-wrap: balance;
	}

	footer {
		padding: 1.75rem 0 2.75rem;
		border-top: 1px solid var(--border-subtle);
		font-size: 0.75rem;
		color: var(--text-secondary);
		text-align: center;
	}
	footer p {
		margin: 0.25rem 0;
	}
	footer a {
		color: inherit;
		text-underline-offset: 3px;
		text-decoration-color: var(--metadata);
	}
	footer a:hover {
		color: var(--text-primary);
	}
	footer span + span::before {
		content: '·';
		margin: 0 0.625em;
		color: var(--metadata);
	}

	@media (max-width: 52rem) {
		nav {
			display: none;
		}
		.bar {
			justify-content: space-between;
		}
		section {
			padding: 4rem 0;
		}
		.hero {
			padding: 2.75rem 0 3.5rem;
		}
		.intro,
		.head {
			grid-template-columns: minmax(0, 1fr);
		}
		.intro {
			margin-bottom: 2.5rem;
		}
		.head {
			margin-bottom: 2rem;
		}
	}
	@media (max-width: 36rem) {
		.wrap,
		.wide {
			padding-inline: 1rem;
		}
		.lede {
			font-size: 1.1875rem;
		}
		.signin {
			display: none;
		}
		footer span {
			display: block;
		}
		footer span + span::before {
			content: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		nav a,
		.signin {
			transition: none;
		}
	}
</style>
