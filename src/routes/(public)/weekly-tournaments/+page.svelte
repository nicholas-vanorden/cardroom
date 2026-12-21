<script lang="ts">
	import { pageTitle } from '#lib/brand.ts';
	import { DAYS_OF_WEEK, formatWallClockTime } from '#lib/weekly.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	/** Whether no Series is current and the one shown is the latest, so the next Weekly Tournament starts a new one. */
	let awaitingNewSeries = $derived(
		data.leaderboard !== null && !data.leaderboard.series.current && data.series[0]?.id === data.leaderboard.series.id
	);

	/** The card icons, a heart and a diamond, alternating down the list. */
	const SUIT_PATHS = [
		'M12 21.5C6 16.5 2.5 13 2.5 8.6A5.1 5.1 0 0 1 12 6a5.1 5.1 0 0 1 9.5 2.6c0 4.4-3.5 7.9-9.5 12.9z',
		'M12 1.5C13.9 5.6 16.8 9.2 20.5 12c-3.7 2.8-6.6 6.4-8.5 10.5C10.1 18.4 7.2 14.8 3.5 12c3.7-2.8 6.6-6.4 8.5-10.5z'
	];

	function showSeries(event: Event) {
		(event.currentTarget as HTMLSelectElement).form!.requestSubmit();
	}
</script>

<svelte:head>
	<title>{pageTitle('Weekly Tournaments')}</title>
</svelte:head>

<div class="page">
	<div class="title">
		<h1>Weekly Tournaments</h1>
		{#if data.weeklyTournaments.length > 0}
			<p class="intro">Held every week at the same time. All times are Mountain time.</p>
		{/if}
	</div>

	{#if data.weeklyTournaments.length === 0}
		<p class="message notice">No Weekly Tournaments are running right now. Check back soon.</p>
	{:else}
		<ul class="games">
			{#each data.weeklyTournaments as weekly, i (weekly.id)}
				<li class="card game">
					<svg class="suit" viewBox="0 0 24 24" aria-hidden="true">
						<path d={SUIT_PATHS[i % SUIT_PATHS.length]} />
					</svg>
					<div class="game-text">
						<h2>{weekly.name}</h2>
						<p class="when">
							{DAYS_OF_WEEK[weekly.dayOfWeek]}s at {formatWallClockTime(weekly.startTime)}
						</p>
						{#if weekly.note}<p class="note">{weekly.note}</p>{/if}
					</div>
				</li>
			{/each}
		</ul>
	{/if}

	{#if data.contact}
		<section class="felt seat" aria-label="Reserve a seat">
			<p>
				Call or text {data.contact.name} at <span class="nowrap">{data.contact.number}</span> to reserve a seat.
			</p>
			<div class="seat-buttons">
				<a class="button cream" href="tel:{data.contact.dial}">Call</a>
				<a class="button cream-outline" href="sms:{data.contact.dial}">Text</a>
			</div>
		</section>
	{/if}

	<section class="leaderboard" aria-labelledby="leaderboard-heading">
		<div class="leaderboard-head">
			<h2 id="leaderboard-heading">Series Leaderboard</h2>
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
			{/if}
		</div>

		{#if data.leaderboard}
			{#if !data.leaderboard.series.current}
				<p class="message notice">
					{data.leaderboard.series.label} is <strong>Final</strong>.
					{#if awaitingNewSeries}A new Series starts with the next Weekly Tournament.{/if}
				</p>
			{/if}
			<table>
				<colgroup>
					<col class="col-rank" />
					<col class="col-player" />
					<col class="col-stat" />
					<col class="col-stat" />
					<col class="col-stat" />
					<col class="col-wins" />
				</colgroup>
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
							<td class="rank" class:top={row.rank === 1}>{row.rankLabel}</td>
							<th scope="row">{row.firstName} {row.lastName}</th>
							<td class="number points">{row.points}</td>
							<td class="number stat">{row.played}</td>
							<td class="number stat">{row.cashes}</td>
							<td class="number stat">{row.wins}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		{:else}
			<p class="message notice">No Series results yet.</p>
		{/if}
	</section>
</div>

<style>
	.page {
		display: flex;
		flex-direction: column;
		gap: 28px;
	}

	.title {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	h1,
	h2,
	p,
	.message {
		margin: 0;
	}

	.intro {
		color: var(--color-text-muted);
		font-size: 18px;
	}

	/* Weekly Tournament cards */

	.games {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 24px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.game {
		display: flex;
		align-items: center;
		gap: 28px;
	}

	.suit {
		flex: none;
		display: block;
		width: 88px;
		height: 88px;
		fill: var(--color-red);
	}

	.game-text {
		display: flex;
		flex-direction: column;
		gap: 6px;
		min-width: 0;
	}

	.game h2 {
		color: var(--color-text);
		font-size: 29px;
		font-weight: 700;
		line-height: 1.1;
	}

	.when {
		color: var(--color-gold);
		font-size: 18px;
		font-weight: 600;
		line-height: 1.35;
	}

	.note {
		color: var(--color-text-label);
	}

	/* Call/Text band */

	.seat {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 20px 32px;
		padding: 26px 32px;
	}

	.seat p {
		flex: 1 1 300px;
		color: var(--color-heading);
		font-family: var(--font-display);
		font-size: 27px;
		font-weight: 700;
		line-height: 1.2;
	}

	.nowrap {
		white-space: nowrap;
	}

	.seat-buttons {
		display: flex;
		flex: 0 1 auto;
		gap: 12px;
		min-width: 260px;
	}

	.seat-buttons .button {
		min-width: 124px;
	}

	/* Series Leaderboard */

	.leaderboard {
		display: flex;
		flex-direction: column;
		gap: 20px;
		margin-top: 28px;
	}

	.leaderboard-head {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 16px 32px;
	}

	.leaderboard-head h2 {
		font-size: 42px;
		line-height: 1;
	}

	.series-picker {
		display: flex;
		align-items: center;
		gap: 12px;
		max-width: 100%;
	}

	.series-picker label {
		color: var(--color-text-muted);
		font-weight: 600;
	}

	.series-picker select {
		flex: 1 0 auto;
	}

	.series-picker button {
		min-height: var(--touch-select);
		padding: 0 16px;
		font-size: 17px;
	}

	table {
		table-layout: fixed;
	}

	.col-rank,
	.col-wins {
		width: 13%;
	}

	.col-player {
		width: 29%;
	}

	.col-stat {
		width: 15%;
	}

	.rank {
		color: var(--color-text-label);
		font-family: var(--font-display);
		font-size: 21px;
		font-weight: 700;
	}

	.rank.top {
		color: var(--color-gold);
	}

	.points {
		font-weight: 700;
	}

	.stat {
		color: var(--color-text-label);
	}

	@media (max-width: 900px) {
		.games {
			grid-template-columns: minmax(0, 1fr);
		}
	}

	@media (max-width: 640px) {
		.game {
			align-items: flex-start;
			gap: 20px;
		}

		.suit {
			width: 56px;
			height: 56px;
		}

		.seat {
			padding: 22px 18px;
		}

		.seat-buttons {
			flex: 1 1 100%;
			min-width: 0;
		}

		.seat-buttons .button {
			flex: 1;
			min-width: 0;
		}

		.series-picker {
			flex-direction: column;
			align-items: stretch;
			gap: 6px;
			width: 100%;
		}
	}
</style>
