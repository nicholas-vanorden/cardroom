<script lang="ts">
	import type { TournamentStatus } from '#lib/server/cardroom/index.ts';

	let { status }: { status: TournamentStatus } = $props();

	const labels: Record<TournamentStatus, string> = {
		draft: 'Draft',
		published: 'Published',
		cancelled: 'Cancelled'
	};
</script>

<span class="badge {status}">{labels[status]}</span>

<style>
	.badge {
		display: inline-block;
		padding: 2px 12px;
		border: 1px solid;
		border-radius: 999px;
		color: var(--color-text);
		font-family: var(--font-body);
		font-size: 15px;
		font-weight: 600;
		letter-spacing: 0;
		line-height: 1.4;
		white-space: nowrap;
	}

	.draft {
		border-color: var(--color-text-label);
		color: var(--color-text-label);
	}

	.published {
		border-color: var(--color-success);
		background: color-mix(in srgb, var(--color-success) 22%, transparent);
	}

	.cancelled {
		border-color: var(--color-red-hover);
		background: color-mix(in srgb, var(--color-red) 25%, transparent);
	}
</style>
