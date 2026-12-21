<script lang="ts">
	import { enhance } from '$app/forms';
	import { pageTitle } from '#lib/brand.ts';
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
		paidDealerAppreciation = $state(false);
		dealerAppreciationRebuys = $state('0');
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
			this.paidDealerAppreciation = entry.paidDealerAppreciation;
			this.dealerAppreciationRebuys = String(entry.dealerAppreciationRebuys);
			this.place = entry.place === null ? '' : String(entry.place);
			this.payout = dollarsInput(entry.payoutCents);
		}
	}

	// Rebuilt from the saved sheet whenever it reloads; walk-ins are added on top until saved.
	let rows = $derived(data.sheet.map((r) => new Row(r.player, r.registered, r.entry)));

	// Columns for what the Tournament offered, or for what saved Entries already recorded.
	let showRebuys = $derived(tournament.rebuyPriceCents !== null || data.sheet.some((r) => r.entry?.rebuys));
	let showAddOn = $derived(tournament.addOnPriceCents !== null || data.sheet.some((r) => r.entry?.tookAddOn));
	let showDealerAppreciation = $derived(
		tournament.dealerAppreciationPriceCents !== null || data.sheet.some((r) => r.entry?.paidDealerAppreciation)
	);
	let showDealerAppreciationRebuys = $derived(
		tournament.dealerAppreciationWithRebuys || data.sheet.some((r) => r.entry?.dealerAppreciationRebuys)
	);
	let columnCount = $derived(
		4 + [showRebuys, showAddOn, showDealerAppreciation, showDealerAppreciationRebuys].filter(Boolean).length
	);

	function addWalkIn(player: Player) {
		const row = new Row(player, false, null);
		row.played = true;
		rows = [...rows, row];
	}

	const entryError = (playerId: number, field: keyof EntryErrors) =>
		form?.entryErrors?.[playerId]?.[field];
</script>

<svelte:head>
	<title>{pageTitle(`Admin · Results · ${tournament.name}`)}</title>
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
		<div class="scroll-x">
			<table class="sheet">
				<thead>
					<tr>
						<th scope="col">Played</th>
						<th scope="col">Player</th>
						{#if showRebuys}<th scope="col">Rebuys</th>{/if}
						{#if showAddOn}<th scope="col">Add-on</th>{/if}
						{#if showDealerAppreciation}<th scope="col">Dealer Appreciation</th>{/if}
						{#if showDealerAppreciationRebuys}<th scope="col">Rebuys with Dealer Appreciation</th>{/if}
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
									{#if entryError(id, 'rebuys')}<span class="field-error">{entryError(id, 'rebuys')}</span>{/if}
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
									{#if entryError(id, 'tookAddOn')}<span class="field-error">{entryError(id, 'tookAddOn')}</span>{/if}
								</td>
							{/if}
							{#if showDealerAppreciation}
								<td>
									<input
										type="checkbox"
										name="dealerAppreciation.{id}"
										bind:checked={row.paidDealerAppreciation}
										disabled={!row.played}
										aria-label="{name} paid Dealer Appreciation with the Buy-in"
									/>
								</td>
							{/if}
							{#if showDealerAppreciationRebuys}
								<td>
									<input
										name="dealerAppreciationRebuys.{id}"
										inputmode="numeric"
										size="3"
										bind:value={row.dealerAppreciationRebuys}
										disabled={!row.played}
										aria-label="{name} Rebuys with Dealer Appreciation"
										aria-invalid={!!entryError(id, 'dealerAppreciationRebuys')}
									/>
									{#if entryError(id, 'dealerAppreciationRebuys')}<span class="field-error"
											>{entryError(id, 'dealerAppreciationRebuys')}</span
										>{/if}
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
								{#if entryError(id, 'place')}<span class="field-error">{entryError(id, 'place')}</span>{/if}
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
								{#if entryError(id, 'payout')}<span class="field-error">{entryError(id, 'payout')}</span>{/if}
							</td>
						</tr>
					{:else}
						<tr><td colspan={columnCount}>No confirmed Registrations. Add the Players who played below.</td></tr>
					{/each}
				</tbody>
			</table>
		</div>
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
		<div class="scroll-x">
			<table class="totals">
				<tbody>
					<tr><th scope="row">Entries</th><td class="number">{t.entries}</td><td class="number">{formatDollars(t.entriesCents)}</td></tr>
					{#if showRebuys}
						<tr><th scope="row">Rebuys</th><td class="number">{t.rebuys}</td><td class="number">{formatDollars(t.rebuysCents)}</td></tr>
					{/if}
					<tr><th scope="row">Buy-ins (Entries + Rebuys)</th><td class="number">{t.buyIns}</td><td class="number">{formatDollars(t.buyInsCents)}</td></tr>
					{#if showAddOn}
						<tr><th scope="row">Add-ons</th><td class="number">{t.addOns}</td><td class="number">{formatDollars(t.addOnsCents)}</td></tr>
					{/if}
					<tr><th scope="row">Prize Pool</th><td class="number"></td><td class="number">{formatDollars(t.prizePoolCents)}</td></tr>
					{#if showDealerAppreciation}
						<tr class="dealers">
							<th scope="row">Dealer Appreciation (to the dealers)</th>
							<td class="number">{t.dealerAppreciations}</td>
							<td class="number">{formatDollars(t.dealerAppreciationsCents)}</td>
						</tr>
					{/if}
				</tbody>
			</table>
		</div>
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
		class="remove"
		use:enhance={({ cancel }) => {
			if (!confirm('Remove these Results? Every Entry will be deleted.')) cancel();
		}}
	>
		<button type="submit" class="danger">Remove Results</button>
	</form>
{/if}

<style>
	/* The results sheet is a working grid: tighter than the global tables. */
	.sheet {
		width: auto;
		min-width: 100%;
		font-size: 17px;
	}

	.sheet th,
	.sheet td {
		padding: 10px 12px;
		vertical-align: top;
	}

	.sheet thead th {
		font-size: 15px;
		vertical-align: bottom;
	}

	.sheet td:nth-child(2) {
		min-width: 9rem;
	}

	/* Line text up with the 48px-tall inputs in the same row. */
	.sheet td {
		line-height: 48px;
	}

	.sheet td :is(.field-error, small) {
		line-height: 1.3;
	}

	.sheet input[type='checkbox'] {
		vertical-align: middle;
	}

	.sheet input:not([type='checkbox']) {
		width: 5.5em;
		line-height: normal;
	}

	.sheet input[name^='payout'] {
		width: 7.5em;
	}

	tr.unplayed td:not(:first-child) {
		color: var(--color-text-label);
	}

	td small {
		display: block;
		color: var(--color-text-label);
		font-size: 14px;
	}

	.field-error {
		display: block;
		max-width: 12rem;
		margin-top: 4px;
	}

	.hint {
		margin: 12px 0 16px;
		font-size: 15px;
	}

	.walk-ins,
	section {
		max-width: 48rem;
		margin-top: 40px;
	}

	h2 small {
		color: var(--color-text-label);
		font-family: var(--font-body);
		font-size: 16px;
		font-weight: 500;
	}

	.totals tr.dealers > * {
		border-top: 2px solid var(--color-border);
	}

	.cashed {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.cashed li {
		padding: 8px 0;
		border-bottom: 1px solid var(--color-divider);
	}

	.remove {
		margin-top: 32px;
	}

	@media (max-width: 640px) {
		.sheet th,
		.sheet td {
			padding: 8px 6px;
		}
	}
</style>
