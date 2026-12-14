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
<p>No Series results yet.</p>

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
</style>
