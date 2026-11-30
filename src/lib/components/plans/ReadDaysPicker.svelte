<script lang="ts">
	import { DAY_NAMES, EVERY_DAY, WEEKDAYS } from '#lib/plans/schedule.js';

	// Seven weekday toggles over a bitmask (Sunday = 1 … Saturday = 64). One day always stays on.
	let { value = $bindable(EVERY_DAY) }: { value?: number } = $props();

	function flip(i: number) {
		const next = value ^ (1 << i);
		if (next !== 0) value = next;
	}
</script>

<div class="picker">
	<div class="days" role="group" aria-label="Reading days">
		{#each DAY_NAMES as day, i (day)}
			<button
				type="button"
				aria-pressed={(value & (1 << i)) !== 0}
				aria-label={day}
				title={day}
				onclick={() => flip(i)}
			>
				{day.slice(0, 1)}
			</button>
		{/each}
	</div>
	<div class="presets">
		<button type="button" aria-pressed={value === EVERY_DAY} onclick={() => (value = EVERY_DAY)}>
			Every day
		</button>
		<button type="button" aria-pressed={value === WEEKDAYS} onclick={() => (value = WEEKDAYS)}>
			Weekdays
		</button>
	</div>
</div>

<style>
	.picker {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 0.875rem;
	}
	.days {
		display: flex;
		gap: 0.25rem;
	}
	.days button {
		display: grid;
		place-items: center;
		width: 2.125rem;
		height: 2.125rem;
		border: 1px solid var(--border-strong);
		border-radius: 50%;
		background: none;
		color: var(--text-secondary);
		font-size: 0.8125rem;
		font-weight: 500;
		cursor: pointer;
		transition:
			background-color 0.15s var(--ease-out),
			border-color 0.15s var(--ease-out),
			color 0.15s var(--ease-out);
	}
	.days button[aria-pressed='false'] {
		border-color: var(--border-subtle);
		color: var(--text-secondary);
	}
	.days button[aria-pressed='true'] {
		border-color: var(--accent-gold);
		background: color-mix(in srgb, var(--accent-gold) 30%, transparent);
		color: var(--gold-pale);
	}
	.presets {
		display: flex;
		gap: 0.75rem;
	}
	.presets button {
		padding: 0;
		border: 0;
		background: none;
		color: var(--text-secondary);
		font-size: 0.8125rem;
		cursor: pointer;
	}
	.presets button:hover,
	.presets button[aria-pressed='true'] {
		color: var(--gold-pale);
	}
	@media (pointer: coarse) {
		.days button {
			width: 2.75rem;
			height: 2.75rem;
		}
	}
</style>
