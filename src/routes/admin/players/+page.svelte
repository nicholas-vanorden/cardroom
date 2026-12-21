<script lang="ts">
	import { pageTitle } from '#lib/brand.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{pageTitle('Admin · Players')}</title>
</svelte:head>

<h1>Players</h1>

<form method="GET" class="search">
	<label>
		Find a Player
		<input type="search" name="q" value={data.query} placeholder="Name or email" autocomplete="off" />
	</label>
	<button type="submit">Search</button>
</form>

{#if data.players.length === 0}
	<p>{data.query.trim() === '' ? 'No Players yet.' : 'No Players found.'}</p>
{:else}
	<table>
		<thead>
			<tr><th>Name</th><th>Email</th><th>Phone</th></tr>
		</thead>
		<tbody>
			{#each data.players as player (player.id)}
				<tr>
					<td><a href="/admin/players/{player.id}">{player.firstName} {player.lastName}</a></td>
					<td>{player.email ?? ''}</td>
					<td>{player.phone ?? ''}</td>
				</tr>
			{/each}
		</tbody>
	</table>
{/if}

<style>
	.search {
		display: flex;
		align-items: end;
		gap: 0.5rem;
		margin-bottom: 1rem;
	}
	.search label {
		display: grid;
		gap: 0.25rem;
	}
	input {
		font: inherit;
		padding: 0.4rem 0.5rem;
		border: 1px solid #a1a1aa;
		border-radius: 0.375rem;
	}
	button {
		font: inherit;
		padding: 0.4rem 1rem;
		border: 0;
		border-radius: 0.375rem;
		background: #14532d;
		color: white;
		cursor: pointer;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		background: var(--color-surface);
	}
	th,
	td {
		padding: 0.5rem 0.75rem;
		border-bottom: 1px solid #e4e4e7;
		text-align: left;
	}
</style>
