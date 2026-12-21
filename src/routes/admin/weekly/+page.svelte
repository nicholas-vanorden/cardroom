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
	<p class="message success" role="status">
		{data.removal.name} has Weekly Results, so it was retired rather than deleted. Its Points still count,
		and you can restore it.
	</p>
{:else if data.removal?.removed === 'deleted'}
	<p class="message success" role="status">{data.removal.name} was deleted.</p>
{/if}

<div class="heading">
	<h1>Weekly Tournaments</h1>
	<a class="button" href="/admin/weekly/new">New Weekly Tournament</a>
</div>

{#if data.weeklyTournaments.length === 0}
	<p>No Weekly Tournaments yet.</p>
{:else}
	<div class="scroll-x">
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
								<form method="POST" action="/admin/weekly/{weekly.id}?/restore" class="restore">
									Retired <button type="submit" class="compact cream-outline">Restore</button>
								</form>
							{/if}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/if}

<div class="heading results-heading">
	<h2>Weekly Results</h2>
	{#if data.weeklyTournaments.some((weekly) => !weekly.retired)}
		<a class="button" href="/admin/weekly/results/new">Post a Weekly Result</a>
	{/if}
</div>

{#if form?.seriesError}
	<p class="message error" role="alert">{form.seriesError}</p>
{/if}

{#if latestSeries?.current}
	<form method="POST" action="?/endSeries" class="series-action card" onsubmit={confirmEndSeries}>
		<p>
			Ending Series {latestSeries.number} makes its Series Leaderboard final. The next Weekly Result posted, even one
			for an earlier date, starts Series {latestSeries.number + 1}.
		</p>
		<button type="submit" class="cream-outline">End current Series</button>
	</form>
{:else if latestSeries}
	<form method="POST" action="?/reopenSeries" class="series-action card">
		<input type="hidden" name="seriesId" value={latestSeries.id} />
		<p>
			Series {latestSeries.number} has ended. The next Weekly Result posted starts Series {latestSeries.number + 1}.
			Reopen Series {latestSeries.number} to post into it instead.
		</p>
		<button type="submit" class="cream-outline">Reopen Series {latestSeries.number}</button>
	</form>
{/if}

{#each data.weeklyResults as group (group.series.id)}
	<section>
		<h3>{group.series.label} <small>{group.series.current ? '(current)' : 'Final'}</small></h3>
		<div class="scroll-x">
			<table>
				<thead>
					<tr><th>Date</th><th>Weekly Tournament</th><th class="number">Players</th></tr>
				</thead>
				<tbody>
					{#each group.weeklyResults as result (result.id)}
						<tr>
							<td><a href="/admin/weekly/results/{result.id}">{formatCalendarDate(result.date)}</a></td>
							<td>{result.weeklyTournament.name}</td>
							<td class="number">{result.players}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</section>
{:else}
	<p>No Weekly Results yet.</p>
{/each}

<p><a href="/weekly-tournaments">See the public Weekly Tournaments page</a></p>

<style>
	td a {
		font-weight: 600;
	}

	/* Keep short cells on one line; the table scrolls on a phone instead. */
	td:nth-child(2),
	td:nth-child(3) {
		white-space: nowrap;
	}

	tr > td:nth-child(4) {
		min-width: 10rem;
	}

	tr.retired td {
		color: var(--color-text-label);
	}

	.restore {
		display: flex;
		align-items: center;
		gap: 12px;
		white-space: nowrap;
	}

	.results-heading {
		margin-top: 40px;
	}

	.series-action {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 12px 20px;
		margin-bottom: 24px;
		padding: 18px 22px;
	}

	.series-action p {
		flex: 1 1 20rem;
		margin: 0;
	}

	section {
		margin-bottom: 24px;
	}

	h3 small {
		color: var(--color-text-label);
		font-family: var(--font-body);
		font-size: 16px;
		font-weight: 500;
	}
</style>
