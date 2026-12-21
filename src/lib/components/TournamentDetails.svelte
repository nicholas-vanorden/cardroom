<script lang="ts">
	import type { PublicTournament } from '#lib/server/cardroom/index.ts';
	import { formatDollars } from '#lib/money.ts';
	import { formatCardRoomTime } from '#lib/time.ts';

	let {
		tournament,
		figures = true,
		seats = true,
		notes = true
	}: {
		tournament: PublicTournament;
		/** Whether to list the Buy-in, starting chips and seats. Off where a page shows them separately. */
		figures?: boolean;
		/** Whether to list the seats, when `figures` is on. Off where the page outlives the count, such as a printed Flyer. */
		seats?: boolean;
		/** Whether to show the notes under the list. Off where a page shows them separately. */
		notes?: boolean;
	} = $props();

	const formatChips = (n: number) => n.toLocaleString('en-US');
</script>

<dl class="details">
	<dt>Starts</dt>
	<dd>{formatCardRoomTime(tournament.startsAt)}</dd>

	<dt>Online registration closes</dt>
	<dd>{formatCardRoomTime(tournament.registrationDeadline)}</dd>

	{#if figures}
		<dt>Buy-in</dt>
		<dd>{formatDollars(tournament.buyInCents)}</dd>

		<dt>Starting chips</dt>
		<dd>{formatChips(tournament.startingChips)}</dd>
	{/if}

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

	{#if figures && seats}
		<dt>Seats</dt>
		<dd>{tournament.seatLimit}</dd>
	{/if}
</dl>

{#if notes && tournament.notes}
	<p class="notes">{tournament.notes}</p>
{/if}

<style>
	.details {
		display: grid;
		grid-template-columns: 200px minmax(0, 1fr);
		margin: 0 0 1rem;
		padding: 4px 22px;
		background: var(--color-surface);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-lg);
		font-size: 17px;
		line-height: 1.45;
	}

	dt,
	dd {
		margin: 0;
		padding: 13px 0;
		border-bottom: 1px solid var(--color-divider);
	}

	dt {
		font-weight: 600;
		color: var(--color-text-label);
	}

	dd {
		color: var(--color-text);
	}

	dt:last-of-type,
	dd:last-of-type {
		border-bottom: 0;
	}

	.notes {
		margin: 0 0 1rem;
		color: var(--color-text-muted);
		font-size: 17px;
		line-height: 1.6;
		white-space: pre-line;
	}

	@media (max-width: 640px) {
		.details {
			grid-template-columns: minmax(0, 1fr);
		}

		dt {
			padding: 12px 0 2px;
			border-bottom: 0;
		}

		dd {
			padding: 0 0 12px;
		}
	}
</style>
