// Where the reader is inside Plans, and their plans as last loaded. Shared by the sidebar
// (BookRail) and the Plans screens so both show the same section and the same active count.
// The section is the address (see #lib/plans/nav), so refresh, Back and links keep it.
// Plan titles are decrypted here in the browser only, with the vault key (PS-24).

import { goto } from '$app/navigation';
import { page } from '$app/state';
import { decryptField, encryptField } from '#lib/crypto/envelope.js';
import { plansHref, plansSectionFromUrl, plansStart, type PlansSection } from '#lib/plans/nav.js';
import { templateById } from '#lib/plans/catalog.js';
import { describeBooks, localToday } from '#lib/plans/schedule.js';
import type { PlanSummary } from '#lib/plans/types.js';

export type { PlansSection };

class PlansStore {
	plans = $state<PlanSummary[]>([]);
	loaded = $state(false);
	loading = $state(false);
	failed = $state(false);
	/** Decrypted titles by plan id. */
	titles = $state<Record<string, string>>({});
	// undefined until the first sync, so a signed-out first visit still picks its starting section.
	private userId: string | null | undefined = undefined;

	/** Chapters read per book (any plan or none), for saying how much of a new plan is already read. */
	readCounts = $state<Record<string, number> | null>(null);

	get active(): PlanSummary[] {
		return this.plans.filter((p) => p.status === 'active' && p.completedCount < p.totalCount);
	}

	/** The Plans screen the address names, or where Plans starts when the address is elsewhere. */
	get section(): PlansSection {
		return plansSectionFromUrl(page.url) ?? plansStart(Boolean(page.data.user));
	}

	/** The last Plans screen shown, so returning to Plans from the reader lands where it was. */
	last = $state<PlansSection | null>(null);

	/** Where the Plans link in the sidebar goes. */
	get href(): string {
		return plansHref(this.last ?? plansStart(Boolean(page.data.user)));
	}

	/** Opens a Plans screen as a new history entry (`replace` swaps the current one instead). */
	open(section: PlansSection, options: { replace?: boolean } = {}): Promise<void> {
		return goto(plansHref(section), { replace: options.replace ?? false });
	}

	/** Loads the visitor's plans; signed-out visitors start in the library instead. */
	async sync(userId: string | null): Promise<void> {
		if (userId !== this.userId) {
			this.userId = userId;
			// Answers still on their way belong to the visitor before; they must not land here.
			this.refreshing?.abort();
			this.refreshing = null;
			this.plans = [];
			this.titles = {};
			this.loaded = false;
			this.loading = false;
			this.failed = false;
			this.last = null;
			this.invalidateReadCounts();
		}
		if (!userId) return;
		await this.refresh();
	}

	// The list request in flight. A newer one (or a change of visitor) cancels it, so an older answer
	// never overwrites a newer one.
	private refreshing: AbortController | null = null;

	async refresh(): Promise<void> {
		const userId = this.userId;
		if (!userId) return;
		this.refreshing?.abort();
		const controller = new AbortController();
		this.refreshing = controller;
		this.loading = true;
		try {
			const res = await fetch(`/api/plans?today=${localToday()}`, { signal: controller.signal });
			if (!res.ok) throw new Error(String(res.status));
			const plans = ((await res.json()) as { plans: PlanSummary[] }).plans;
			if (controller.signal.aborted || this.userId !== userId) return;
			this.plans = plans;
			this.failed = false;
		} catch {
			if (controller.signal.aborted || this.userId !== userId) return;
			this.failed = true;
		} finally {
			if (this.refreshing === controller) {
				this.refreshing = null;
				this.loading = false;
				this.loaded = true;
			}
		}
	}

	/**
	 * Starts a plan and opens it. A title is encrypted here first, bound to the plan's id, and
	 * only when the vault is unlocked. Returns an error message, or null on success.
	 */
	async start(body: Record<string, unknown>, title: string, key: CryptoKey | null): Promise<string | null> {
		const userId = this.userId;
		if (!userId) return 'Sign in to start a plan.';
		const id = crypto.randomUUID();
		let titleEnc: string | null = null;
		const clean = title.trim().slice(0, 120);
		if (clean && key) {
			try {
				titleEnc = await encryptField(key, clean, {
					userId,
					table: 'reading_plans',
					rowId: id,
					field: 'title_enc'
				});
			} catch {
				return "The plan's name couldn't be encrypted. Try again.";
			}
			if (this.userId !== userId) return 'Sign in to start a plan.';
		}
		const res = await fetch('/api/plans', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ ...body, id, titleEnc, today: localToday() })
		}).catch(() => null);
		if (!res) return "Couldn't reach the server. Try again.";
		if (!res.ok) {
			const data = (await res.json().catch(() => null)) as { message?: string } | null;
			return data?.message ?? "That plan couldn't be started.";
		}
		// Signed out (or in as someone else) while it was saving: nothing here belongs to them.
		if (this.userId !== userId) return null;
		if (titleEnc) this.titles = { ...this.titles, [id]: clean };
		await this.refresh();
		await this.open({ kind: 'plan', id });
		return null;
	}

	/**
	 * Sends a change to the plans API. Returns null on success, or a sentence for the reader saying
	 * what went wrong (the server's own message when it gives one).
	 */
	async send(url: string, init: RequestInit, fallback: string): Promise<string | null> {
		const res = await fetch(url, {
			...init,
			headers: init.body ? { 'content-type': 'application/json', ...init.headers } : init.headers
		}).catch(() => null);
		if (!res) return "Couldn't reach the server. Check your connection and try again.";
		if (res.ok) return null;
		const data = (await res.json().catch(() => null)) as { message?: string } | null;
		return data?.message ?? fallback;
	}

	/** Resumes a paused plan; with `catchUp`, the days missed while paused are spread from today on. */
	async resume(id: string, catchUp: boolean): Promise<string | null> {
		const error = await this.send(
			`/api/plans/${id}`,
			{
				method: 'PATCH',
				body: JSON.stringify({ status: 'active', rebalance: catchUp, today: localToday() })
			},
			"The plan couldn't be resumed. It is still paused."
		);
		if (!error) await this.refresh();
		return error;
	}

	/** Loads how many chapters of each book the reader has marked read, once per visit to a form. */
	async loadReadCounts(): Promise<void> {
		// page.data, not this.userId: a form can mount before the layout has synced the store.
		const userId = page.data.user?.id;
		if (!userId || this.countsPending) return;
		this.countsPending = true;
		try {
			// A chapter marked while the counts were on their way makes them stale: ask once more.
			for (let attempt = 0; attempt < 2; attempt++) {
				const version = this.countsVersion;
				const res = await fetch('/api/progress').catch(() => null);
				if (!res?.ok || page.data.user?.id !== userId) return;
				const data = (await res.json().catch(() => null)) as { counts?: Record<string, number> } | null;
				if (page.data.user?.id !== userId) return;
				if (version !== this.countsVersion) continue;
				if (data?.counts) this.readCounts = data.counts;
				return;
			}
		} finally {
			this.countsPending = false;
		}
	}
	private countsPending = false;
	private countsVersion = 0;

	/** The counts are out of date (a chapter was marked, or the visitor changed). */
	invalidateReadCounts(): void {
		this.countsVersion++;
		this.readCounts = null;
	}

	/** Chapters of these books already marked read, or null while unknown. */
	alreadyRead(books: Iterable<string>): number | null {
		if (!this.readCounts) return null;
		let n = 0;
		for (const b of books) n += this.readCounts[b] ?? 0;
		return n;
	}

	/** How the reader stands with a library plan: reading it, paused, finished, or never started. */
	templateStatus(templateId: string): 'active' | 'paused' | 'finished' | null {
		let best: 'active' | 'paused' | 'finished' | null = null;
		for (const p of this.plans) {
			if (p.templateId !== templateId) continue;
			const s = p.totalCount > 0 && p.completedCount === p.totalCount ? 'finished' : p.status;
			if (s === 'active') return 'active';
			if (s === 'paused' || best === null) best = s;
		}
		return best;
	}

	async decryptTitles(key: CryptoKey | null): Promise<void> {
		if (!key || !this.userId) return;
		const userId = this.userId;
		const found: { id: string; titleEnc: string; title: string }[] = [];
		for (const plan of this.plans) {
			if (!plan.titleEnc || this.titles[plan.id] !== undefined) continue;
			try {
				const title = await decryptField(key, plan.titleEnc, {
					userId,
					table: 'reading_plans',
					rowId: plan.id,
					field: 'title_enc'
				});
				found.push({ id: plan.id, titleEnc: plan.titleEnc, title });
			} catch {
				// Left unnamed; the plan still shows under its books.
			}
			if (this.userId !== userId) return;
		}
		// Only fill names still missing, for plans whose encrypted name hasn't changed meanwhile, so a
		// rename (or a plan just started) made while this ran is kept.
		const next: Record<string, string> = { ...this.titles };
		let changed = false;
		for (const f of found) {
			if (next[f.id] !== undefined) continue;
			if (this.plans.find((p) => p.id === f.id)?.titleEnc !== f.titleEnc) continue;
			next[f.id] = f.title;
			changed = true;
		}
		if (changed) this.titles = next;
	}

	/** The plan's private title, else its library title, else a name for its books. */
	name(plan: Pick<PlanSummary, 'id' | 'templateId' | 'books'>): string {
		return this.titles[plan.id] ?? templateById(plan.templateId)?.title ?? describeBooks(plan.books);
	}
}

export const plansNav = new PlansStore();
