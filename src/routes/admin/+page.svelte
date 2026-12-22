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

{#if data.deleted}
	<p class="message success" role="status">Deleted {data.deleted}.</p>
{/if}

<div class="heading">
	<h1>Tournaments</h1>
	<a class="button" href="/admin/tournaments/new">New tournament</a>
</div>

{#if data.tournaments.length === 0}
	<p>No tournaments yet.</p>
{:else}
	<div class="scroll-x">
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
	</div>
{/if}

<style>
	td a {
		font-weight: 600;
	}
</style>
