<script lang="ts">
	import Mark from '#lib/components/Mark.svelte';
</script>

<svelte:head>
	<title>Sign in — scripture.works</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main class="door">
	<a class="lockup" href="/"><Mark size={26} /><span>scripture<b>.works</b></span></a>

	<div class="card">
		<h1>Sign in</h1>
		<p>Reading needs no account. Signing in will be for keeping your notes, highlights and reading plans.</p>

		<!-- Accounts are not built yet. This says so rather than showing a button that does nothing. -->
		<p class="status" role="status"><span class="dot" aria-hidden="true"></span>Sign-in is not open yet</p>

		<a class="button" href="/app" data-sveltekit-reload>Read without an account</a>
	</div>

	<figure class="lamp">
		<blockquote>Your word is a lamp to my feet and a light to my path.</blockquote>
		<figcaption>Psalm 119:105</figcaption>
	</figure>

	<a class="back" href="/"><span aria-hidden="true">←</span> Back to scripture.works</a>
</main>

<style>
	.door {
		position: relative;
		display: grid;
		align-content: center;
		justify-items: center;
		gap: 2rem;
		min-height: 100dvh;
		padding: 3rem 1rem;
		text-align: center;
		box-sizing: border-box;
	}
	.door::before {
		content: '';
		position: absolute;
		inset: 0;
		background: radial-gradient(40rem 22rem at 50% 42%, rgba(212, 163, 89, 0.1), transparent 70%);
		pointer-events: none;
	}
	.door > * {
		position: relative;
	}

	.card {
		display: grid;
		justify-items: center;
		gap: 1rem;
		width: 100%;
		max-width: 24rem;
		padding: 2rem 1.75rem 1.75rem;
		border: 1px solid var(--border-strong);
		border-radius: 14px;
		background: linear-gradient(180deg, #191c22 0, var(--bg-surface) 10rem);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.11),
			0 0 0 1px rgba(0, 0, 0, 0.7),
			0 2px 4px rgba(0, 0, 0, 0.5),
			0 28px 56px -16px rgba(0, 0, 0, 0.85);
		box-sizing: border-box;
	}
	h1 {
		margin: 0;
		font-family: var(--serif);
		font-size: 2rem;
		font-weight: 400;
		line-height: 1.1;
		letter-spacing: -0.02em;
		color: var(--text-primary);
	}
	.card > p {
		margin: 0;
		font-family: var(--serif);
		font-size: 1.0625rem;
		line-height: 1.5;
		color: var(--text-body);
		text-wrap: balance;
	}
	.status {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		margin: 0.25rem 0 0.5rem;
		padding: 0.375rem 0.75rem;
		border: 1px solid var(--border-subtle);
		border-radius: 999px;
		background: var(--bg-input);
		font-family: var(--sans);
		font-size: 0.8125rem;
		color: var(--text-secondary);
	}
	.dot {
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: var(--status-revisit);
	}
	.card .button {
		width: 100%;
	}

	.lamp {
		margin: 0;
		max-width: 24rem;
	}
	.lamp blockquote {
		margin: 0;
		font-family: var(--serif);
		font-size: 1.125rem;
		font-style: italic;
		line-height: 1.4;
		color: var(--gold-pale);
		text-wrap: balance;
	}
	.lamp figcaption {
		margin-top: 0.5rem;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}

	.back {
		font-size: 0.8125rem;
		color: var(--text-secondary);
		text-decoration: none;
	}
	.back:hover {
		color: var(--text-primary);
	}
</style>
