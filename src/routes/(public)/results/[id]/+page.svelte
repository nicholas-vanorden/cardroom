<script lang="ts">
	import { pageTitle } from '#lib/brand.ts';
	import { formatDollars } from '#lib/money.ts';
	import { formatCardRoomTime } from '#lib/time.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let result = $derived(data.result);
</script>

<svelte:head>
	<title>{pageTitle(`${result.name} Results`)}</title>
</svelte:head>

<p class="back"><a href="/results">← Results</a></p>

<h1>{result.name}</h1>
<p class="when">{formatCardRoomTime(result.startsAt)}</p>

<p class="prize-pool card">Prize Pool: <strong>{formatDollars(result.prizePoolCents)}</strong></p>

{#if result.cashes.length === 0}
	<p class="message notice">No Payouts were recorded for this tournament.</p>
{:else}
	<div class="scroll">
		<table>
			<thead>
				<tr>
					<th scope="col" class="place">Place</th>
					<th scope="col">Player</th>
					<th scope="col" class="number payout">Payout</th>
				</tr>
			</thead>
			<tbody>
				{#each result.cashes as cash}
					<tr>
						<td class="place" class:gold={cash.placeLabel === '1st' || cash.placeLabel.startsWith('T-')}>{cash.placeLabel}</td>
						<th scope="row">{cash.playerName}</th>
						<td class="number payout">{formatDollars(cash.payoutCents)}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/if}

<style>
	.back {
		margin: 0 0 20px;
	}

	.back a {
		display: inline-flex;
		align-items: center;
		min-height: var(--touch-link);
		font-weight: 600;
	}

	h1 {
		margin-bottom: 8px;
		overflow-wrap: anywhere;
	}

	.when {
		margin: 0 0 28px;
		color: var(--color-gold);
		font-size: 18px;
		font-weight: 600;
	}

	.prize-pool {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 4px 12px;
		margin: 0 0 24px;
		padding: 18px 24px;
		color: var(--color-text-label);
		font-size: 18px;
		font-weight: 600;
	}

	.prize-pool strong {
		color: var(--color-heading);
		font-family: var(--font-display);
		font-size: 32px;
		font-weight: 800;
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}

	.scroll {
		overflow-x: auto;
	}

	/* Line the display-font place up with the rest of its row. */
	tbody > tr > * {
		vertical-align: baseline;
	}

	td.place {
		width: 22%;
		color: var(--color-text-label);
		font-family: var(--font-display);
		font-size: 21px;
		font-weight: 700;
		white-space: nowrap;
	}

	/* The winner and every Chop stand out in gold. */
	td.place.gold {
		color: var(--color-gold);
	}

	tbody th {
		font-weight: 600;
	}

	td.payout {
		font-weight: 700;
		white-space: nowrap;
	}

	@media (max-width: 640px) {
		.prize-pool {
			padding: 16px 18px;
		}

		.prize-pool strong {
			font-size: 28px;
		}

		td.place {
			font-size: 19px;
		}
	}
</style>
