<script lang="ts">
	import { DAYS_OF_WEEK, formatWallClockTime } from '#lib/weekly.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Weekly Tournaments · Eureka Card Room</title>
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
	<p class="intro">
		Series {data.leaderboard.series.number}. 1 Point for playing, plus 10, 7, 5, 3 or 2 for
		finishing 1st to 5th.
	</p>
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
		background: white;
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
	.leaderboard {
		width: 100%;
		border-collapse: collapse;
		background: white;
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
