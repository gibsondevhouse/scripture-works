<script lang="ts">
	import Mark from '#lib/components/Mark.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<svelte:head>
	<title>Privacy — scripture.works</title>
</svelte:head>

<main class="privacy">
	<header class="top">
		<a class="lockup" href="/"><Mark size={24} /><span>scripture<b>.works</b></span></a>
		<a class="back" href="/"><span aria-hidden="true">←</span> Home</a>
	</header>

	<article class="doc">
		<h1>Privacy</h1>
		<p class="lead">
			Anyone can read, compare translations, search, and explore Scripture Echoes without an account.
			This page explains in plain words what is stored when you choose to sign in, what is not, and the
			limits of those protections.
		</p>

		<section>
			<h2>What is stored</h2>
			<ul>
				<li>
					<strong>Your account:</strong> your email address, and your display name if you sign in with
					Google.
				</li>
				<li>
					<strong>Your reading progress and plan:</strong> which chapters you have marked as read, your
					active reading plan type, start and target dates, and scheduled chapters.
				</li>
				<li>
					<strong>Your notes (coming in the next update):</strong> note text, tags, and custom plan
					titles will be encrypted in your browser with a passphrase only you know before they are sent
					to our server.
				</li>
			</ul>
			<p>
				Fields that stay readable to the server so the app can run your schedule: passage references,
				status, priority, dates, plan schedule and progress, and (once notes ship) encrypted text sizes.
			</p>
		</section>

		<section>
			<h2>What is not stored</h2>
			<ul>
				<li><strong>No passwords:</strong> you sign in with Google or a one-time 6-digit email code.</li>
				<li>
					<strong>No Gemini API key:</strong> if you later add your own Gemini key, it stays in your
					browser only and is never sent to our servers.
				</li>
				<li>
					<strong>No ads, trackers, or third-party analytics:</strong> all fonts and scripts are served
					from <code>scripture.works</code>.
				</li>
				<li>
					<strong>No session IP addresses, user agents, or Google tokens:</strong> we strip them before
					saving your session or account link.
				</li>
			</ul>
		</section>

		<section>
			<h2>Who else handles your data</h2>
			<ul>
				<li>
					<strong>Google:</strong> only when you choose "Continue with Google" to sign in, or when you
					choose to send a passage to Gemini using your own API key.
				</li>
				<li>
					<strong>Resend:</strong> delivers our one-time sign-in code emails, with open tracking and link
					tracking turned off.
				</li>
			</ul>
			<p>Nobody else receives your data.</p>
		</section>

		<section>
			<h2>Taking your data out or deleting your account</h2>
			<p>
				You can delete your account at any time from your <a href="/account" data-sveltekit-reload>Account</a>
				page. Deleting your account immediately removes your user record, active sessions, reading plans,
				and reading progress from the live database.
			</p>
			<p>
				For privacy or deletion questions, write to
				<a href={`mailto:${data.contactEmail}`}>{data.contactEmail}</a>.
			</p>
		</section>

		<section>
			<h2>Six honest limits</h2>
			<ol>
				<li>
					<strong>Sign-in emails pass through an email company.</strong> Resend sees your email address
					and the sign-in code when delivering it, and anyone who can read your mailbox can sign in as
					you (though they will not be able to read encrypted notes without your passphrase).
				</li>
				<li>
					<strong>A lost passphrase cannot be reset.</strong> Once encrypted notes are enabled, losing
					both your passphrase and recovery code means nobody—including us—can recover that writing.
				</li>
				<li>
					<strong>We can see that you saved, not what you wrote.</strong> The server can see which
					passage you marked read, your reading plan dates, and (for notes) when an entry changed and
					roughly how long it is.
				</li>
				<li>
					<strong>Encryption protects stored data.</strong> It protects the database, backups, and
					hosting storage, not against the site's own code being changed on a future visit.
				</li>
				<li>
					<strong>Text sent to Gemini goes to Google.</strong> When you use your own Gemini key, the
					passage and question you send go directly to Google under Google's terms.
				</li>
				<li>
					<strong>Deleted data lingers in backups</strong> until those backups expire (up to 30 days).
				</li>
			</ol>
		</section>
	</article>
</main>

<style>
	.privacy {
		max-width: 44rem;
		margin: 0 auto;
		padding: 2.5rem 1.25rem 5rem;
		color: var(--text-body);
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 3rem;
	}
	.back {
		font-size: 0.875rem;
		color: var(--text-secondary);
		text-decoration: none;
	}
	.back:hover {
		color: var(--text-primary);
	}
	.doc {
		display: grid;
		gap: 2rem;
	}
	h1 {
		margin: 0;
		font-family: var(--serif);
		font-size: 2.5rem;
		font-weight: 400;
		color: var(--text-primary);
	}
	.lead {
		margin: 0;
		font-family: var(--serif);
		font-size: 1.1875rem;
		line-height: 1.55;
		color: var(--text-primary);
	}
	section {
		display: grid;
		gap: 0.75rem;
	}
	h2 {
		margin: 0;
		font-family: var(--serif);
		font-size: 1.375rem;
		font-weight: 400;
		color: var(--text-primary);
	}
	p,
	li {
		margin: 0;
		font-size: 0.9375rem;
		line-height: 1.65;
	}
	ul,
	ol {
		margin: 0;
		padding-left: 1.25rem;
		display: grid;
		gap: 0.5rem;
	}
	strong {
		color: var(--text-primary);
		font-weight: 500;
	}
	a {
		color: var(--gold);
	}
	code {
		font-family: var(--mono);
		font-size: 0.85em;
	}
</style>
