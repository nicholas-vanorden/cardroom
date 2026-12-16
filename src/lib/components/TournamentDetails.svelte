<script lang="ts">
	import type { PublicTournament } from '#lib/server/cardroom/index.ts';
	import { formatDollars } from '#lib/money.ts';
	import { formatCardRoomTime } from '#lib/time.ts';

	let { tournament }: { tournament: PublicTournament } = $props();

	const formatChips = (n: number) => n.toLocaleString('en-US');
</script>

<dl class="details">
	<dt>Starts</dt>
	<dd>{formatCardRoomTime(tournament.startsAt)}</dd>

	<dt>Online registration closes</dt>
	<dd>{formatCardRoomTime(tournament.registrationDeadline)}</dd>

	<dt>Buy-in</dt>
	<dd>{formatDollars(tournament.buyInCents)}</dd>

	<dt>Starting chips</dt>
	<dd>{formatChips(tournament.startingChips)}</dd>

	<dt>Rebuys</dt>
	<dd>
		{#if tournament.rebuyPriceCents === null}
			None
		{:else}
			{formatDollars(tournament.rebuyPriceCents)}{#if tournament.rebuyChips !== null}{' '}for {formatChips(tournament.rebuyChips)} chips{/if}{#if tournament.rebuyPeriod}. {tournament.rebuyPeriod}{/if}
		{/if}
	</dd>

	<dt>Add-on</dt>
	<dd>
		{#if tournament.addOnPriceCents === null || tournament.addOnChips === null}
			None
		{:else}
			{formatDollars(tournament.addOnPriceCents)} for {formatChips(tournament.addOnChips)} chips
		{/if}
	</dd>

	{#if tournament.dealerAppreciationPriceCents !== null && tournament.dealerAppreciationChips !== null}
		<dt>Dealer Appreciation</dt>
		<dd>
			{formatDollars(tournament.dealerAppreciationPriceCents)} for {formatChips(tournament.dealerAppreciationChips)} chips,
			with the Buy-in{#if tournament.dealerAppreciationWithRebuys}{' '}and with each Rebuy{/if}. Optional; it goes to the dealers.
		</dd>
	{/if}

	<dt>Seats</dt>
	<dd>{tournament.seatLimit}</dd>
</dl>

{#if tournament.notes}
	<p class="notes">{tournament.notes}</p>
{/if}

<style>
	.details {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: 0.4rem 1.5rem;
		margin: 0 0 1rem;
	}
	dt {
		font-weight: 600;
	}
	dd {
		margin: 0;
	}
	.notes {
		white-space: pre-line;
	}
</style>
