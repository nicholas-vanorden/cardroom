<script lang="ts">
	import { enhance } from '$app/forms';
	import PlayerPicker from '#lib/components/PlayerPicker.svelte';
	import type { EntryErrors, Player, ResultSheetRow } from '#lib/server/cardroom/index.ts';
	import { dollarsInput, formatDollars } from '#lib/money.ts';
	import { formatCardRoomTime } from '#lib/time.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let tournament = $derived(data.tournament);

	/** One editable row of the results screen. */
	class Row {
		played = $state(false);
		rebuys = $state('0');
		tookAddOn = $state(false);
		place = $state('');
		payout = $state('');

		readonly player: Player;
		readonly registered: boolean;

		constructor(player: Player, registered: boolean, entry: ResultSheetRow['entry']) {
			this.player = player;
			this.registered = registered;
			if (!entry) return;
			this.played = true;
			this.rebuys = String(entry.rebuys);
			this.tookAddOn = entry.tookAddOn;
			this.place = entry.place === null ? '' : String(entry.place);
			this.payout = dollarsInput(entry.payoutCents);
		}
	}

	// Rebuilt from the saved sheet whenever it reloads; walk-ins are added on top until saved.
	let rows = $derived(data.sheet.map((r) => new Row(r.player, r.registered, r.entry)));

	// Columns for what the Tournament offered, or for what saved Entries already recorded.
	let showRebuys = $derived(tournament.rebuyPriceCents !== null || data.sheet.some((r) => r.entry?.rebuys));
	let showAddOn = $derived(tournament.addOnPriceCents !== null || data.sheet.some((r) => r.entry?.tookAddOn));

	function addWalkIn(player: Player) {
		const row = new Row(player, false, null);
		row.played = true;
		rows = [...rows, row];
	}

	const entryError = (playerId: number, field: keyof EntryErrors) =>
		form?.entryErrors?.[playerId]?.[field];
</script>

<svelte:head>
	<title>Admin · Results · {tournament.name}</title>
</svelte:head>

<p><a href="/admin/tournaments/{tournament.id}">← {tournament.name}</a></p>
<h1>Results: {tournament.name}</h1>
<p>{formatCardRoomTime(tournament.startsAt)}</p>

{#if form?.error}
	<p class="message error" role="alert">{form.error}</p>
{:else if form?.saved}
	<p class="message success" role="status">Results saved.</p>
{:else if form?.removed}
	<p class="message success" role="status">Results removed.</p>
{/if}

{#if tournament.status === 'cancelled'}
	<p class="message error">
		This Tournament is cancelled, so it can't have Results: public Results and the Leaderboard leave
		Cancelled Tournaments out.
		{#if data.result}You can remove the Results posted before it was cancelled.{/if}
	</p>
{:else if data.result}
	<p>Results posted {formatCardRoomTime(data.result.postedAt)}.</p>
{:else}
	<p>Results haven't been posted. Tick everyone who played, then save.</p>
{/if}

{#if tournament.status !== 'cancelled'}
	<form method="POST" action="?/save" use:enhance={() => ({ update }) => update({ reset: false })}>
		<table>
			<thead>
				<tr>
					<th scope="col">Played</th>
					<th scope="col">Player</th>
					{#if showRebuys}<th scope="col">Rebuys</th>{/if}
					{#if showAddOn}<th scope="col">Add-on</th>{/if}
					<th scope="col">Place</th>
					<th scope="col">Payout ($)</th>
				</tr>
			</thead>
			<tbody>
				{#each rows as row (row.player.id)}
					{@const id = row.player.id}
					{@const name = `${row.player.firstName} ${row.player.lastName}`}
					<tr class:unplayed={!row.played}>
						<td>
							<input type="checkbox" name="played" value={id} bind:checked={row.played} aria-label="{name} played" />
						</td>
						<td>
							{name}
							{#if !row.registered}<small>walk-in</small>{/if}
						</td>
						{#if showRebuys}
							<td>
								<input
									name="rebuys.{id}"
									inputmode="numeric"
									size="3"
									bind:value={row.rebuys}
									disabled={!row.played}
									aria-label="{name} Rebuys"
									aria-invalid={!!entryError(id, 'rebuys')}
								/>
								{#if entryError(id, 'rebuys')}<span class="error">{entryError(id, 'rebuys')}</span>{/if}
							</td>
						{/if}
						{#if showAddOn}
							<td>
								<input
									type="checkbox"
									name="addOn.{id}"
									bind:checked={row.tookAddOn}
									disabled={!row.played}
									aria-label="{name} took the Add-on"
								/>
								{#if entryError(id, 'tookAddOn')}<span class="error">{entryError(id, 'tookAddOn')}</span>{/if}
							</td>
						{/if}
						<td>
							<input
								name="place.{id}"
								inputmode="numeric"
								size="3"
								bind:value={row.place}
								disabled={!row.played}
								aria-label="{name} place"
								aria-invalid={!!entryError(id, 'place')}
							/>
							{#if entryError(id, 'place')}<span class="error">{entryError(id, 'place')}</span>{/if}
						</td>
						<td>
							<input
								name="payout.{id}"
								inputmode="decimal"
								size="8"
								bind:value={row.payout}
								disabled={!row.played}
								aria-label="{name} Payout"
								aria-invalid={!!entryError(id, 'payout')}
							/>
							{#if entryError(id, 'payout')}<span class="error">{entryError(id, 'payout')}</span>{/if}
						</td>
					</tr>
				{:else}
					<tr><td colspan="6">No confirmed Registrations. Add the Players who played below.</td></tr>
				{/each}
			</tbody>
		</table>
		<p class="hint">
			Give a place and Payout only to Entries that cashed. Equal places are fine for ties and Chops.
		</p>
		<button type="submit">Save Results</button>
	</form>

	<section class="walk-ins">
		<h2>Add a walk-in</h2>
		<PlayerPicker onpick={addWalkIn} exclude={rows.map((r) => r.player.id)} />
	</section>
{/if}

{#if data.result}
	{@const t = data.result.totals}
	<section>
		<h2>Totals <small>(Admins only)</small></h2>
		<table class="totals">
			<tbody>
				<tr><th scope="row">Entries</th><td>{t.entries}</td><td>{formatDollars(t.entriesCents)}</td></tr>
				{#if showRebuys}
					<tr><th scope="row">Rebuys</th><td>{t.rebuys}</td><td>{formatDollars(t.rebuysCents)}</td></tr>
				{/if}
				<tr><th scope="row">Buy-ins (Entries + Rebuys)</th><td>{t.buyIns}</td><td>{formatDollars(t.buyInsCents)}</td></tr>
				{#if showAddOn}
					<tr><th scope="row">Add-ons</th><td>{t.addOns}</td><td>{formatDollars(t.addOnsCents)}</td></tr>
				{/if}
				<tr><th scope="row">Prize Pool</th><td></td><td>{formatDollars(t.prizePoolCents)}</td></tr>
			</tbody>
		</table>
	</section>

	<section>
		<h2>Cashed</h2>
		<ol class="cashed">
			{#each data.result.entries.filter((e) => e.placeLabel !== null) as entry (entry.player.id)}
				<li>
					{entry.placeLabel}
					{entry.player.firstName}
					{entry.player.lastName}: {formatDollars(entry.payoutCents ?? 0)}
				</li>
			{:else}
				<li>No one cashed.</li>
			{/each}
		</ol>
	</section>

	<form
		method="POST"
		action="?/remove"
		use:enhance={({ cancel }) => {
			if (!confirm('Remove these Results? Every Entry will be deleted.')) cancel();
		}}
	>
		<button type="submit" class="danger">Remove Results</button>
	</form>
{/if}

<style>
	table {
		border-collapse: collapse;
		margin-bottom: 0.5rem;
	}
	th,
	td {
		padding: 0.25rem 0.5rem;
		text-align: left;
		vertical-align: top;
	}
	thead th {
		border-bottom: 1px solid #d4d4d8;
	}
	tr.unplayed td:not(:first-child) {
		color: #71717a;
	}
	td small {
		margin-left: 0.25rem;
		color: #52525b;
	}
	input {
		font: inherit;
	}
	.error {
		display: block;
		color: #991b1b;
		font-size: 0.85rem;
	}
	.message {
		padding: 0.75rem 1rem;
		border-radius: 0.5rem;
	}
	.message.success {
		background: #dcfce7;
	}
	.message.error {
		background: #fee2e2;
	}
	.hint {
		color: #52525b;
	}
	button {
		font: inherit;
		padding: 0.5rem 1.25rem;
		border: 0;
		border-radius: 0.375rem;
		background: #14532d;
		color: white;
		cursor: pointer;
	}
	button.danger {
		background: #991b1b;
	}
	.walk-ins,
	section {
		margin-top: 2rem;
	}
	.totals td {
		text-align: right;
	}
	.cashed {
		list-style: none;
		padding: 0;
	}
</style>
