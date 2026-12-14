<script lang="ts">
	import { DAYS_OF_WEEK, formatWallClockTime } from '#lib/weekly.ts';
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

<p><a href="/weekly-tournaments">See the public Weekly Tournaments page</a></p>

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
		background: white;
	}
	th,
	td {
		text-align: left;
		padding: 0.5rem 0.75rem;
		border-bottom: 1px solid #e4e4e7;
	}
</style>
