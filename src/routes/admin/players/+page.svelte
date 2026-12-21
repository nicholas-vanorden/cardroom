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
	<button type="submit" class="cream-outline">Search</button>
</form>

{#if data.players.length === 0}
	<p>{data.query.trim() === '' ? 'No Players yet.' : 'No Players found.'}</p>
{:else}
	<div class="scroll-x">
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
	</div>
{/if}

<style>
	.search {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		gap: 12px;
		margin-bottom: 24px;
	}

	.search label {
		display: grid;
		flex: 0 1 22rem;
		gap: 6px;
		font-size: 16px;
		font-weight: 600;
	}

	.search input {
		font-weight: 400;
	}

	td a {
		font-weight: 600;
	}

	td {
		white-space: nowrap;
	}
</style>
