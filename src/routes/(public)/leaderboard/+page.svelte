<script lang="ts">
	import { pageTitle } from '#lib/brand.ts';
	import { formatDollars } from '#lib/money.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let period = $derived(data.leaderboard.year === null ? 'all time' : String(data.leaderboard.year));
</script>

<svelte:head>
	<title>{pageTitle('Leaderboard')}</title>
</svelte:head>

<h1>Leaderboard</h1>

<p class="intro">Players ranked by total Payouts. Only Tournaments marked to count toward the Leaderboard are included.</p>

{#if data.leaderboard.years.length > 0}
	<form method="get" class="period">
		<label>
			Show
			<select name="year" onchange={(e) => e.currentTarget.form?.requestSubmit()}>
				<option value="" selected={data.leaderboard.year === null}>All time</option>
				{#each data.leaderboard.years as year (year)}
					<option value={String(year)} selected={data.leaderboard.year === year}>{year}</option>
				{/each}
			</select>
		</label>
		<noscript><button type="submit">Show</button></noscript>
	</form>
{/if}

{#if data.leaderboard.rows.length === 0}
	<p>No Results count toward the Leaderboard for {period} yet.</p>
{:else}
	<table>
		<thead>
			<tr>
				<th scope="col">Rank</th>
				<th scope="col">Player</th>
				<th scope="col" class="number">Total Payouts</th>
				<th scope="col" class="number">Cashes</th>
				<th scope="col">Best finish</th>
			</tr>
		</thead>
		<tbody>
			{#each data.leaderboard.rows as row (row.player.id)}
				<tr>
					<td>{row.rank}</td>
					<td>{row.player.firstName} {row.player.lastName}</td>
					<td class="number">{formatDollars(row.totalPayoutCents)}</td>
					<td class="number">{row.cashes}</td>
					<td>{row.bestFinish}</td>
				</tr>
			{/each}
		</tbody>
	</table>
{/if}

<style>
	.intro {
		color: #52525b;
	}
	.period {
		margin-bottom: 1rem;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		background: var(--color-surface);
	}
	th,
	td {
		padding: 0.5rem 0.75rem;
		border-bottom: 1px solid #d4d4d8;
		text-align: left;
	}
	.number {
		text-align: right;
	}
</style>
