<script lang="ts">
	import TournamentDetails from '#lib/components/TournamentDetails.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{data.tournament.name} · Eureka Card Room</title>
</svelte:head>

<p><a href="/">← Schedule</a></p>

<h1>{data.tournament.name}</h1>

{#if data.tournament.status === 'cancelled'}
	<p class="cancelled">This tournament has been cancelled.</p>
{/if}

<TournamentDetails tournament={data.tournament} />

<style>
	.cancelled {
		padding: 0.75rem 1rem;
		border-radius: 0.5rem;
		background: #fee2e2;
		color: #991b1b;
		font-weight: 600;
	}
</style>
