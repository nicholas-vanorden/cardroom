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
		padding: 0.1rem 0.5rem;
		border-radius: 999px;
		font-size: 0.8rem;
		font-weight: 600;
	}
	.draft {
		background: #e4e4e7;
		color: #3f3f46;
	}
	.published {
		background: #dcfce7;
		color: #14532d;
	}
	.cancelled {
		background: #fee2e2;
		color: #991b1b;
	}
</style>
