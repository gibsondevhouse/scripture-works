<script lang="ts">
	import Mark from '#lib/components/Mark.svelte';
	import Workspace from '#lib/components/workspace/Workspace.svelte';
	import CompareStack from '#lib/components/reader/CompareStack.svelte';
	import PlanDashboard from '#lib/components/plans/PlanDashboard.svelte';
	import EchoesTimeline from '#lib/components/echoes/EchoesTimeline.svelte';
	import { passages } from '#lib/data/passages.js';

	const genesis = passages.find((p) => p.id === 'gen-1') ?? passages[0];
	const john = passages.find((p) => p.id === 'john-1') ?? passages[0];
	const year = 2026;
</script>

<svelte:head>
	<title>scripture.works — A quiet workspace for deep Bible study</title>
	<meta
		name="description"
		content="A Bible study workspace for close reading: translations side by side with the Hebrew and Greek, a cover-to-cover reading plan without streaks, and Scripture’s echoes traced across the canon."
	/>
	<link rel="canonical" href="https://scripture.works/" />
	<meta property="og:title" content="scripture.works — A quiet workspace for deep Bible study" />
	<meta property="og:description" content="Read cover to cover. Compare every line. Trace every echo." />
	<meta property="og:type" content="website" />
	<meta property="og:url" content="https://scripture.works" />
	<meta property="og:image" content="https://scripture.works/brand/og-image.png" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content="scripture.works — A quiet workspace for deep Bible study." />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content="scripture.works — A quiet workspace for deep Bible study" />
	<meta name="twitter:description" content="Read cover to cover. Compare every line. Trace every echo." />
	<meta name="twitter:image" content="https://scripture.works/brand/og-image.png" />
</svelte:head>

<a class="skip" href="#main">Skip to content</a>

<header class="top">
	<div class="wrap bar">
		<div class="lockup"><Mark size={26} /><span>scripture<b>.works</b></span></div>
		<nav aria-label="Sections">
			<a href="#compare">Compare</a>
			<a href="#plan">Reading plan</a>
			<a href="#echoes">Echoes</a>
			<a href="#questions">Questions</a>
		</nav>
		<div class="doors">
			<a class="signin" href="/login">Sign in</a>
			<a class="button small" href="/app" data-sveltekit-reload>Open the reader</a>
		</div>
	</div>
</header>

<main id="main">
	<section class="hero">
		<div class="wrap">
			<h1>A quiet workspace for <em>deep</em> Bible study.</h1>
			<p class="lede">Read cover to cover. Compare every line. Trace every echo. No adverts, no pop-ups, no streaks to break.</p>
			<div class="cta">
				<a class="button" href="/app" data-sveltekit-reload>Open the reader</a>
				<p>All 66 books in eight texts. Nothing to sign up for.</p>
			</div>
		</div>
		<!-- A product shot, the way Linear shows its app: the real reader, drawn but not driven.
		     Using it happens in /app; the landing page only shows what is through the door. -->
		<figure class="wide shot">
			<div class="stage lit" inert>
				<Workspace embedded />
			</div>
			<figcaption class="sr-only">The reader: Isaiah 40 in the Berean Standard Bible beside the Hebrew, with verse 3 compared across translations.</figcaption>
		</figure>
	</section>

	<section id="compare">
		<div class="wrap">
			<div class="head">
				<h2>Every translation,<br />line by line.</h2>
				<p>Set a modern translation beside the King James and a word-for-word rendering, with the Hebrew or Greek underneath. Choose any verse and the wording that differs is marked for you.</p>
			</div>
			<div class="pair">
				<div class="stage pad" inert><CompareStack passage={genesis} verse={1} /></div>
				<div class="stage pad" inert><CompareStack passage={john} verse={5} /></div>
			</div>
			<a class="more" href="/app/john/1" data-sveltekit-reload>Compare John 1 in the reader <span aria-hidden="true">→</span></a>
		</div>
	</section>

	<section id="plan">
		<div class="wrap">
			<div class="head">
				<h2>Cover to cover,<br />without the guilt.</h2>
				<p>A reading plan that bends when life does. Fall a few chapters behind and rebalance in one click: no broken streaks, no red badges, and nothing you have read is lost.</p>
			</div>
			<div class="stage" inert><PlanDashboard /></div>
			<a class="more" href="/login">Saved reading plans come with sign-in <span aria-hidden="true">→</span></a>
		</div>
	</section>

	<section id="echoes">
		<div class="wrap">
			<div class="head">
				<h2>One verse,<br />heard across Scripture.</h2>
				<p>See where a passage is quoted, alluded to and fulfilled in later books, and read the two side by side. Here, “Prepare the way for the LORD” from Isaiah to the four Gospels.</p>
			</div>
			<div class="stage" inert><EchoesTimeline /></div>
			<a class="more" href="/app/isaiah/40?v=3" data-sveltekit-reload>Read Isaiah 40 in the reader <span aria-hidden="true">→</span></a>
		</div>
	</section>

	<section id="questions">
		<div class="wrap">
			<div class="head">
				<h2>Plain answers.</h2>
			</div>
			<div class="answers">
				<div>
					<h3>Why these translations, and not the NIV or ESV?</h3>
					<p>Every text here is public-domain or openly licensed, including the modern Berean Standard Bible. That is what allows them to be set side by side and compared word for word, with no licensing limits. Copyrighted translations such as the NIV, ESV and NLT are not included.</p>
				</div>
				<div>
					<h3>Which Hebrew and Greek texts are these?</h3>
					<p>The Westminster Leningrad Codex for the Old Testament, with vowel points and cantillation marks you can show or hide, and the Textus Receptus for the New Testament. Each sits beside every chapter in the reader.</p>
				</div>
				<div>
					<h3>Do I need an account?</h3>
					<p>Not to read. The reader asks for nothing. It remembers your columns and the last chapter you opened in your own browser, and never sends them to us. Accounts, saved notes and saved reading plans are not built yet.</p>
				</div>
				<div>
					<h3>What does this site know about me?</h3>
					<p>Very little. It loads no trackers, no adverts and nothing from other companies, and nothing you do in the reader is saved on our server.</p>
				</div>
			</div>
		</div>
	</section>

	<section class="closing" id="soon">
		<div class="wrap">
			<figure class="lamp">
				<blockquote>Your word is a lamp to my feet and a light to my path.</blockquote>
				<figcaption>Psalm 119:105</figcaption>
			</figure>
			<h2>Open the reader.</h2>
			<p>The whole Bible in eight texts, with cross-references for every verse. A sample reading plan and a worked Echoes timeline come with it. Accounts and saved notes are not built yet.</p>
			<a class="button" href="/app" data-sveltekit-reload>Open the reader</a>
		</div>
	</section>
</main>

<footer>
	<div class="wrap">
		<span>© {year} scripture.works</span>
		<span>This site loads no trackers and nothing from other companies.</span>
		<span>Cross-references from <a href="https://www.openbible.info/labs/cross-references/" rel="noreferrer">OpenBible.info</a>, CC BY.</span>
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
	nav a {
		display: inline-flex;
		align-items: center;
		min-height: 2.25rem;
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--text-secondary);
		white-space: nowrap;
		transition: color 0.15s var(--ease-out);
	}
	nav a:hover {
		color: var(--text-primary);
	}
	.doors {
		display: flex;
		align-items: center;
		gap: 1.25rem;
	}
	.signin {
		display: inline-flex;
		align-items: center;
		min-height: 2.25rem;
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--text-body);
		white-space: nowrap;
		transition: color 0.15s var(--ease-out);
	}
	.signin:hover {
		color: var(--text-primary);
	}
	@media (pointer: coarse) {
		nav a,
		.signin {
			min-height: 2.75rem;
		}
	}

	/* ---------- hero ---------- */
	.hero {
		position: relative;
		z-index: 1;
		padding: 4.5rem 0 0;
		text-align: center;
		border-top: 0;
		overflow-x: clip;
	}
	.hero::before {
		content: '';
		position: absolute;
		inset: 0 0 auto;
		height: 44rem;
		background: radial-gradient(60rem 26rem at 50% 58%, rgba(212, 163, 89, 0.14), transparent 70%);
		pointer-events: none;
	}
	.hero > * {
		position: relative;
	}
	h1 {
		max-width: 15ch;
		margin: 0 auto 1.25rem;
		font-family: var(--serif);
		font-size: clamp(2.625rem, 6.4vw, 4.75rem);
		font-weight: 400;
		line-height: 1.02;
		letter-spacing: -0.025em;
		color: var(--text-primary);
		text-wrap: balance;
	}
	/* The one gold word stays upright: the colour alone carries the emphasis (owner decision, 2026-11-25). */
	h1 em {
		font-style: normal;
		color: var(--accent-gold);
	}
	.lede {
		max-width: 34rem;
		margin: 0 auto;
		font-family: var(--serif);
		font-size: 1.3125rem;
		line-height: 1.45;
		color: var(--text-body);
		text-wrap: balance;
	}
	.cta {
		display: flex;
		align-items: center;
		justify-content: center;
		flex-wrap: wrap;
		gap: 0.75rem 1.25rem;
		margin-top: 1.75rem;
	}
	.cta p {
		margin: 0;
		font-size: 0.8125rem;
		color: var(--text-secondary);
	}
	.hero .wide {
		margin-top: 3.25rem;
		margin-bottom: -7rem;
		text-align: left;
	}
	/* The shot fades into the page instead of ending at a frame edge, so it reads as a picture
	   of the reader, not the reader itself. */
	.shot {
		margin-inline: auto;
		-webkit-mask-image: linear-gradient(180deg, #000 55%, transparent 100%);
		mask-image: linear-gradient(180deg, #000 55%, transparent 100%);
		user-select: none;
	}
	.stage[inert] {
		cursor: default;
	}
	.more {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		margin-top: 1.5rem;
		font-size: 0.875rem;
		font-weight: 500;
		color: var(--text-body);
		text-decoration: none;
		transition: color 0.15s var(--ease-out);
	}
	.more span {
		color: var(--accent-gold);
		transition: transform 0.15s var(--ease-out);
	}
	.more:hover {
		color: var(--text-primary);
	}
	.more:hover span {
		transform: translateX(2px);
	}
	#compare {
		padding-top: 13rem;
	}

	/* A stage is a real surface: lit from above, with an edge you can see. */
	.stage {
		border: 1px solid var(--border-strong);
		border-radius: 14px;
		background: linear-gradient(180deg, #191c22 0, var(--bg-surface) 10rem);
		overflow: hidden;
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.11),
			0 0 0 1px rgba(0, 0, 0, 0.7),
			0 2px 4px rgba(0, 0, 0, 0.5),
			0 28px 56px -16px rgba(0, 0, 0, 0.85);
	}
	.stage.lit {
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.1),
			0 0 0 1px rgba(0, 0, 0, 0.7),
			0 2px 4px rgba(0, 0, 0, 0.5),
			0 40px 80px -20px rgba(0, 0, 0, 0.9),
			0 0 140px -30px rgba(212, 163, 89, 0.28);
	}
	.stage.pad {
		padding: 1.125rem 1.25rem 1rem;
	}

	/* ---------- sections ---------- */
	section {
		padding: 6rem 0;
		border-top: 1px solid var(--border-subtle);
		scroll-margin-top: 3.5rem;
	}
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
	.pair {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1.25rem;
		align-items: start;
	}

	.answers {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 2.5rem 4rem;
	}
	.answers h3 {
		margin: 0 0 0.5rem;
		font-family: var(--serif);
		font-size: 1.3125rem;
		font-weight: 500;
		line-height: 1.3;
		letter-spacing: -0.01em;
		color: var(--text-primary);
	}
	.answers p {
		max-width: 34rem;
		margin: 0;
		font-family: var(--serif);
		font-size: 1.0625rem;
		line-height: 1.6;
		color: var(--text-body);
		text-wrap: pretty;
	}

	.closing {
		text-align: center;
	}
	/* The closing verse: the lamp the gold accent stands for. */
	.lamp {
		margin: 0 auto 3.5rem;
		max-width: 36rem;
	}
	.lamp blockquote {
		margin: 0;
		font-family: var(--serif);
		font-size: clamp(1.375rem, 2.6vw, 1.75rem);
		font-style: italic;
		line-height: 1.35;
		letter-spacing: -0.01em;
		color: var(--gold-pale);
		text-wrap: balance;
	}
	.lamp figcaption {
		margin-top: 0.75rem;
		font-size: 0.8125rem;
		color: var(--text-secondary);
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
		.hero {
			padding: 3rem 0 2.25rem;
		}
		.hero .wide {
			margin-top: 2.25rem;
			margin-bottom: -4rem;
		}
		#compare {
			padding-top: 8rem;
		}
		section {
			padding: 4rem 0;
		}
		.head,
		.pair,
		.answers {
			grid-template-columns: minmax(0, 1fr);
		}
		.head {
			margin-bottom: 2rem;
		}
		.answers {
			gap: 2rem;
		}
	}
	@media (max-width: 36rem) {
		.wrap,
		.wide {
			padding-inline: 1rem;
		}
		.hero {
			text-align: left;
		}
		h1 {
			max-width: none;
			margin-inline: 0;
		}
		.lede {
			margin-inline: 0;
			font-size: 1.1875rem;
		}
		.cta {
			justify-content: flex-start;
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
</style>
