<script lang="ts">
	import { pageTitle } from '#lib/brand.ts';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import { formatCardRoomTime } from '#lib/time.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{pageTitle('Admin · Tournaments')}</title>
</svelte:head>

<div class="heading">
	<h1>Tournaments</h1>
	<a class="button" href="/admin/tournaments/new">New tournament</a>
</div>

{#if data.tournaments.length === 0}
	<p>No tournaments yet.</p>
{:else}
	<table>
		<thead>
			<tr><th>Name</th><th>Starts</th><th>Status</th></tr>
		</thead>
		<tbody>
			{#each data.tournaments as tournament (tournament.id)}
				<tr>
					<td><a href="/admin/tournaments/{tournament.id}">{tournament.name}</a></td>
					<td>{formatCardRoomTime(tournament.startsAt)}</td>
					<td><StatusBadge status={tournament.status} /></td>
				</tr>
			{/each}
		</tbody>
	</table>
{/if}

<style>
	.heading {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 1rem;
	}
	.heading h1 {
		margin: 0;
	}
	.button {
		padding: 0.5rem 1rem;
		border-radius: 0.375rem;
		background: #14532d;
		color: white;
		text-decoration: none;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		background: var(--color-surface);
	}
	th,
	td {
		text-align: left;
		padding: 0.5rem 0.75rem;
		border-bottom: 1px solid #e4e4e7;
	}
</style>
