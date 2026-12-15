<script lang="ts">
	import { DAYS_OF_WEEK, formatCalendarDate, formatWallClockTime } from '#lib/weekly.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Admin · Weekly Tournaments</title>
</svelte:head>

<div class="heading">
	<h1>Weekly Tournaments</h1>
	<a class="button" href="/admin/weekly/new">New Weekly Tournament</a>
</div>

{#if data.weeklyTournaments.length === 0}
	<p>No Weekly Tournaments yet.</p>
{:else}
	<table>
		<thead>
			<tr><th>Name</th><th>Day</th><th>Start (Mountain time)</th><th>Note</th></tr>
		</thead>
		<tbody>
			{#each data.weeklyTournaments as weekly (weekly.id)}
				<tr>
					<td><a href="/admin/weekly/{weekly.id}">{weekly.name}</a></td>
					<td>{DAYS_OF_WEEK[weekly.dayOfWeek]}</td>
					<td>{formatWallClockTime(weekly.startTime)}</td>
					<td>{weekly.note}</td>
				</tr>
			{/each}
		</tbody>
	</table>
{/if}

<div class="heading results-heading">
	<h2>Weekly Results</h2>
	{#if data.weeklyTournaments.length > 0}
		<a class="button" href="/admin/weekly/results/new">Post a Weekly Result</a>
	{/if}
</div>

{#each data.weeklyResults as group (group.series.id)}
	<section>
		<h3>Series {group.series.number}{#if group.series.current} <small>(current)</small>{/if}</h3>
		<table>
			<thead>
				<tr><th>Date</th><th>Weekly Tournament</th><th>Players</th></tr>
			</thead>
			<tbody>
				{#each group.weeklyResults as result (result.id)}
					<tr>
						<td><a href="/admin/weekly/results/{result.id}">{formatCalendarDate(result.date)}</a></td>
						<td>{result.weeklyTournament.name}</td>
						<td>{result.players}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</section>
{:else}
	<p>No Weekly Results yet.</p>
{/each}

<p><a href="/weekly-tournaments">See the public Weekly Tournaments page</a></p>

<style>
	.heading {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 1rem;
	}
	.heading h1,
	.heading h2 {
		margin: 0;
	}
	.results-heading {
		margin-top: 2rem;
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
		background: white;
	}
	th,
	td {
		text-align: left;
		padding: 0.5rem 0.75rem;
		border-bottom: 1px solid #e4e4e7;
	}
</style>
