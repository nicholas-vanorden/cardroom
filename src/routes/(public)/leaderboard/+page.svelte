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

<div class="top">
	<div class="heading">
		<h1>Leaderboard</h1>
		<p class="intro">Players ranked by total Payouts. Only Tournaments marked to count toward the Leaderboard are included.</p>
	</div>

	{#if data.leaderboard.years.length > 0}
		<form method="get" class="period">
			<label for="year">Show</label>
			<select id="year" name="year" onchange={(e) => e.currentTarget.form?.requestSubmit()}>
				<option value="" selected={data.leaderboard.year === null}>All time</option>
				{#each data.leaderboard.years as year (year)}
					<option value={String(year)} selected={data.leaderboard.year === year}>{year}</option>
				{/each}
			</select>
			<noscript><button type="submit" class="cream-outline">Show</button></noscript>
		</form>
	{/if}
</div>

{#if data.leaderboard.rows.length === 0}
	<p class="message notice">No Results count toward the Leaderboard for {period} yet.</p>
{:else}
	<div class="scroll">
		<table>
			<thead>
				<tr>
					<th scope="col" class="rank">Rank</th>
					<th scope="col" class="player">Player</th>
					<th scope="col" class="number total">Total Payouts</th>
					<th scope="col" class="number cashes">Cashes</th>
					<th scope="col" class="best">Best finish</th>
				</tr>
			</thead>
			<tbody>
				{#each data.leaderboard.rows as row (row.player.id)}
					<tr>
						<td class="rank" class:top-rank={row.rank === 1}>{row.rank}</td>
						<th scope="row">{row.player.firstName} {row.player.lastName}</th>
						<td class="number total">{formatDollars(row.totalPayoutCents)}</td>
						<td class="number secondary">{row.cashes}</td>
						<td class="secondary">{row.bestFinish}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/if}

<style>
	.top {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 16px 32px;
		margin-bottom: 28px;
	}

	.heading {
		flex: 1 1 420px;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	h1 {
		margin: 0;
	}

	.intro {
		margin: 0;
		color: var(--color-text-muted);
		font-size: 18px;
	}

	.period {
		display: flex;
		align-items: center;
		gap: 12px;
		max-width: 100%;
	}

	.period label {
		color: var(--color-text-muted);
		font-size: 17px;
		font-weight: 600;
	}

	.scroll {
		overflow-x: auto;
	}

	/* Line the display-font rank up with the rest of its row. */
	tbody > tr > * {
		vertical-align: baseline;
	}

	th.rank {
		width: 13%;
	}

	td.rank {
		color: var(--color-text-label);
		font-family: var(--font-display);
		font-size: 21px;
		font-weight: 700;
	}

	td.rank.top-rank {
		color: var(--color-gold);
	}

	tbody th {
		font-weight: 600;
	}

	td.total {
		font-weight: 700;
		white-space: nowrap;
	}

	.secondary {
		color: var(--color-text-label);
	}

	@media (max-width: 640px) {
		.heading {
			flex-basis: 100%;
		}

		.period {
			flex-direction: column;
			align-items: stretch;
			gap: 6px;
			width: 100%;
		}

		td.rank {
			font-size: 19px;
		}
	}
</style>
