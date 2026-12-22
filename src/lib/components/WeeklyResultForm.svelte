<!--
	The admin form for posting or editing a Weekly Result: a Weekly Tournament, a date, and the
	Players who played, each with a place or "None". Players are added with the PlayerPicker.
	Saving replaces the whole Player list.
-->
<script lang="ts">
	import { enhance } from '$app/forms';
	import PlayerPicker from '#lib/components/PlayerPicker.svelte';
	import type { Player, WeeklyResultErrors, WeeklyTournament } from '#lib/server/cardroom/index.ts';
	import { DAYS_OF_WEEK } from '#lib/weekly.ts';

	interface Row {
		player: Player;
		place: string;
	}

	let {
		weeklyTournaments,
		initial,
		defaultDates = {},
		today,
		errors = {},
		placeErrors = {},
		submitLabel
	}: {
		weeklyTournaments: WeeklyTournament[];
		initial: { weeklyTournamentId: string; date: string; players: Row[] };
		/** For a new Weekly Result: the date to start with for each Weekly Tournament, by ID. */
		defaultDates?: Record<number, string>;
		/** Today in Mountain time, "YYYY-MM-DD"; later dates can't be posted. */
		today: string;
		errors?: WeeklyResultErrors;
		placeErrors?: Record<number, string>;
		submitLabel: string;
	} = $props();

	// The form's own copy, kept across a refused save so nothing the Admin entered is lost.
	// svelte-ignore state_referenced_locally
	let weeklyTournamentId = $state(initial.weeklyTournamentId);
	// svelte-ignore state_referenced_locally
	let date = $state(initial.date);
	// svelte-ignore state_referenced_locally
	let rows = $state<Row[]>(initial.players.map((r) => ({ ...r })));

	function chooseWeeklyTournament() {
		const suggested = defaultDates[Number(weeklyTournamentId)];
		if (suggested) date = suggested;
	}

	function addPlayer(player: Player) {
		rows.push({ player, place: '' });
	}

	function removePlayer(playerId: number) {
		rows = rows.filter((r) => r.player.id !== playerId);
	}
</script>

{#snippet error(field: keyof WeeklyResultErrors)}
	{#if errors[field]}<span class="field-error">{errors[field]}</span>{/if}
{/snippet}

<form
	method="POST"
	action="?/save"
	class="weekly-result-form"
	novalidate
	use:enhance={() =>
		({ update }) =>
			update({ reset: false })}
>
	{#if Object.keys(errors).length > 0}
		<p class="message error" role="alert">Please fix the highlighted fields.</p>
	{/if}

	<div class="when">
		<label>
			Weekly Tournament
			<select
				name="weeklyTournamentId"
				bind:value={weeklyTournamentId}
				onchange={chooseWeeklyTournament}
				aria-invalid={!!errors.weeklyTournamentId}
			>
				<option value="" disabled>Choose a Weekly Tournament</option>
				{#each weeklyTournaments as weekly (weekly.id)}
					<option value={String(weekly.id)}>{weekly.name} ({DAYS_OF_WEEK[weekly.dayOfWeek]})</option>
				{/each}
			</select>
			{@render error('weeklyTournamentId')}
		</label>

		<label>
			Date played
			<input type="date" name="date" bind:value={date} max={today} aria-invalid={!!errors.date} />
			{@render error('date')}
		</label>
	</div>

	<h2>Players</h2>
	{@render error('players')}
	<div class="scroll-x">
		<table>
			<thead>
				<tr><th scope="col">Player</th><th scope="col">Place</th><th></th></tr>
			</thead>
			<tbody>
				{#each rows as row (row.player.id)}
					{@const id = row.player.id}
					{@const name = `${row.player.firstName} ${row.player.lastName}`}
					<tr>
						<td>
							{name}
							<input type="hidden" name="player" value={id} />
						</td>
						<td>
							<input
								name="place.{id}"
								inputmode="numeric"
								size="3"
								placeholder="None"
								bind:value={row.place}
								aria-label="{name} place"
								aria-invalid={!!placeErrors[id]}
							/>
							{#if placeErrors[id]}<span class="field-error">{placeErrors[id]}</span>{/if}
						</td>
						<td>
							<button type="button" class="compact danger" onclick={() => removePlayer(id)} aria-label="Remove {name}">
								Remove
							</button>
						</td>
					</tr>
				{:else}
					<tr><td colspan="3">No Players yet. Add everyone who played below.</td></tr>
				{/each}
			</tbody>
		</table>
	</div>
	<p class="hint">
		Give a place only to Players who cashed; leave it blank for None. For a Chop, give the Players
		the same place and skip the places they cover: 1, 1, 3.
	</p>

	<button type="submit">{submitLabel}</button>
</form>

<section class="add-players">
	<h2>Add a Player</h2>
	<PlayerPicker onpick={addPlayer} exclude={rows.map((r) => r.player.id)} />
</section>

<style>
	.weekly-result-form {
		max-width: 40rem;
	}

	.when {
		display: flex;
		flex-wrap: wrap;
		gap: 16px 20px;
	}

	.when label {
		flex: 1 1 14rem;
	}

	label {
		display: grid;
		gap: 6px;
		font-size: 16px;
		font-weight: 600;
	}

	select,
	input {
		font-weight: 400;
	}

	h2 {
		margin-top: 32px;
	}

	.field-error {
		display: block;
		margin-top: 4px;
	}

	table {
		margin: 8px 0 0;
	}

	td {
		vertical-align: middle;
	}

	td:last-child {
		text-align: right;
	}

	.hint {
		font-size: 15px;
	}

	.add-players {
		max-width: 40rem;
		margin-top: 40px;
	}
</style>
