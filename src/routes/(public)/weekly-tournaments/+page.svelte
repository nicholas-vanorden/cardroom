<script lang="ts">
	import { pageTitle } from '#lib/brand.ts';
	import { DAYS_OF_WEEK, formatWallClockTime } from '#lib/weekly.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	/** Whether no Series is current and the one shown is the latest, so the next Weekly Tournament starts a new one. */
	let awaitingNewSeries = $derived(
		data.leaderboard !== null && !data.leaderboard.series.current && data.series[0]?.id === data.leaderboard.series.id
	);

	function showSeries(event: Event) {
		(event.currentTarget as HTMLSelectElement).form!.requestSubmit();
	}
</script>

<svelte:head>
	<title>{pageTitle('Weekly Tournaments')}</title>
</svelte:head>

<h1>Weekly Tournaments</h1>

{#if data.weeklyTournaments.length === 0}
	<p>No Weekly Tournaments are running right now. Check back soon.</p>
{:else}
	<p class="intro">Held every week at the same time. All times are Mountain time.</p>
	<ul class="weekly">
		{#each data.weeklyTournaments as weekly (weekly.id)}
			<li>
				<span class="name">{weekly.name}</span>
				<span class="when">
					{DAYS_OF_WEEK[weekly.dayOfWeek]}s at {formatWallClockTime(weekly.startTime)}
				</span>
				{#if weekly.note}<span class="note">{weekly.note}</span>{/if}
			</li>
		{/each}
	</ul>
{/if}

{#if data.contact}
	<p class="contact">Call or text {data.contact.name} at {data.contact.number} to reserve a seat.</p>
{/if}

<h2>Series Leaderboard</h2>
{#if data.leaderboard}
	<form method="GET" class="series-picker">
		<label for="series">Series</label>
		<select id="series" name="series" onchange={showSeries}>
			{#each data.series as series (series.id)}
				<option value={series.number} selected={series.id === data.leaderboard.series.id}>
					{series.label}{series.current ? ' (current)' : ' · Final'}
				</option>
			{/each}
		</select>
		<noscript><button type="submit">Show</button></noscript>
	</form>
	<p class="intro">
		{data.leaderboard.series.label}{#if data.leaderboard.series.current}
			(current){:else}
			· <strong>Final</strong>{/if}
	</p>
	{#if awaitingNewSeries}
		<p>A new Series starts with the next Weekly Tournament.</p>
	{/if}
	<table class="leaderboard">
		<thead>
			<tr>
				<th scope="col">Rank</th>
				<th scope="col">Player</th>
				<th scope="col" class="number">Points</th>
				<th scope="col" class="number">Played</th>
				<th scope="col" class="number">Cashes</th>
				<th scope="col" class="number">Wins</th>
			</tr>
		</thead>
		<tbody>
			{#each data.leaderboard.rows as row (row.playerId)}
				<tr>
					<td>{row.rankLabel}</td>
					<td>{row.firstName} {row.lastName}</td>
					<td class="number">{row.points}</td>
					<td class="number">{row.played}</td>
					<td class="number">{row.cashes}</td>
					<td class="number">{row.wins}</td>
				</tr>
			{/each}
		</tbody>
	</table>
{:else}
	<p>No Series results yet.</p>
{/if}

<style>
	.intro {
		color: #52525b;
	}
	.weekly {
		list-style: none;
		padding: 0;
		display: grid;
		gap: 0.75rem;
	}
	.weekly li {
		display: grid;
		gap: 0.15rem;
		padding: 1rem;
		border: 1px solid #d4d4d8;
		border-radius: 0.5rem;
		background: var(--color-surface);
	}
	.name {
		font-weight: 600;
		font-size: 1.1rem;
	}
	.when,
	.note {
		color: #52525b;
	}
	.contact {
		font-weight: 600;
	}
	.series-picker {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-bottom: 0.5rem;
	}
	.series-picker select,
	.series-picker button {
		font: inherit;
	}
	.leaderboard {
		width: 100%;
		border-collapse: collapse;
		background: var(--color-surface);
	}
	.leaderboard th,
	.leaderboard td {
		text-align: left;
		padding: 0.5rem 0.75rem;
		border-bottom: 1px solid #e4e4e7;
	}
	.leaderboard .number {
		text-align: right;
	}
</style>
