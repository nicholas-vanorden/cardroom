<script lang="ts">
	import { pageTitle } from '#lib/brand.ts';
	import { DAYS_OF_WEEK, formatCalendarDate, formatWallClockTime } from '#lib/weekly.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	/** The newest Series: the only one that can be ended or reopened. */
	let latestSeries = $derived(data.weeklyResults[0]?.series);

	function confirmEndSeries(event: SubmitEvent) {
		const series = latestSeries!;
		const message =
			`End Series ${series.number}? The next Weekly Result posted starts Series ${series.number + 1}, ` +
			`even one for an earlier date. Post any outstanding Weekly Results first.`;
		if (!confirm(message)) event.preventDefault();
	}
</script>

<svelte:head>
	<title>{pageTitle('Admin · Weekly Tournaments')}</title>
</svelte:head>

{#if data.removal?.removed === 'retired'}
	<p class="notice" role="status">
		{data.removal.name} has Weekly Results, so it was retired rather than deleted. Its Points still count,
		and you can restore it.
	</p>
{:else if data.removal?.removed === 'deleted'}
	<p class="notice" role="status">{data.removal.name} was deleted.</p>
{/if}

<div class="heading">
	<h1>Weekly Tournaments</h1>
	<a class="button" href="/admin/weekly/new">New Weekly Tournament</a>
</div>

{#if data.weeklyTournaments.length === 0}
	<p>No Weekly Tournaments yet.</p>
{:else}
	<table>
		<thead>
			<tr><th>Name</th><th>Day</th><th>Start (Mountain time)</th><th>Note</th><th></th></tr>
		</thead>
		<tbody>
			{#each data.weeklyTournaments as weekly (weekly.id)}
				<tr class:retired={weekly.retired}>
					<td><a href="/admin/weekly/{weekly.id}">{weekly.name}</a></td>
					<td>{DAYS_OF_WEEK[weekly.dayOfWeek]}</td>
					<td>{formatWallClockTime(weekly.startTime)}</td>
					<td>{weekly.note}</td>
					<td>
						{#if weekly.retired}
							<form method="POST" action="/admin/weekly/{weekly.id}?/restore">
								Retired <button type="submit">Restore</button>
							</form>
						{/if}
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
{/if}

<div class="heading results-heading">
	<h2>Weekly Results</h2>
	{#if data.weeklyTournaments.some((weekly) => !weekly.retired)}
		<a class="button" href="/admin/weekly/results/new">Post a Weekly Result</a>
	{/if}
</div>

{#if form?.seriesError}
	<p class="error" role="alert">{form.seriesError}</p>
{/if}

{#if latestSeries?.current}
	<form method="POST" action="?/endSeries" class="series-action" onsubmit={confirmEndSeries}>
		<p>
			Ending Series {latestSeries.number} makes its Series Leaderboard final. The next Weekly Result posted, even one
			for an earlier date, starts Series {latestSeries.number + 1}.
		</p>
		<button type="submit">End current Series</button>
	</form>
{:else if latestSeries}
	<form method="POST" action="?/reopenSeries" class="series-action">
		<input type="hidden" name="seriesId" value={latestSeries.id} />
		<p>
			Series {latestSeries.number} has ended. The next Weekly Result posted starts Series {latestSeries.number + 1}.
			Reopen Series {latestSeries.number} to post into it instead.
		</p>
		<button type="submit">Reopen Series {latestSeries.number}</button>
	</form>
{/if}

{#each data.weeklyResults as group (group.series.id)}
	<section>
		<h3>{group.series.label} <small>{group.series.current ? '(current)' : 'Final'}</small></h3>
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
	.notice {
		padding: 0.75rem 1rem;
		border: 1px solid #bbf7d0;
		border-radius: 0.5rem;
		background: #f0fdf4;
	}
	tr.retired td {
		color: #71717a;
	}
	.results-heading {
		margin-top: 2rem;
	}
	.error {
		color: #b91c1c;
	}
	.series-action {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 1rem;
		padding: 0.75rem 1rem;
		border: 1px solid #d4d4d8;
		border-radius: 0.5rem;
		background: var(--color-surface);
	}
	.series-action p {
		margin: 0;
	}
	.series-action button {
		font: inherit;
		padding: 0.5rem 1rem;
		border: 0;
		border-radius: 0.375rem;
		background: #14532d;
		color: white;
		cursor: pointer;
		white-space: nowrap;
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
		background: var(--color-surface);
	}
	th,
	td {
		text-align: left;
		padding: 0.5rem 0.75rem;
		border-bottom: 1px solid #e4e4e7;
	}
</style>
