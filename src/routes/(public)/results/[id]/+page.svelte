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

<p><a href="/results">← Results</a></p>

<h1>{result.name}</h1>
<p class="when">{formatCardRoomTime(result.startsAt)}</p>

<p class="prize-pool">Prize Pool: <strong>{formatDollars(result.prizePoolCents)}</strong></p>

{#if result.cashes.length === 0}
	<p>No Payouts were recorded for this tournament.</p>
{:else}
	<table>
		<thead>
			<tr>
				<th scope="col">Place</th>
				<th scope="col">Player</th>
				<th scope="col" class="payout">Payout</th>
			</tr>
		</thead>
		<tbody>
			{#each result.cashes as cash}
				<tr>
					<td>{cash.placeLabel}</td>
					<td>{cash.playerName}</td>
					<td class="payout">{formatDollars(cash.payoutCents)}</td>
				</tr>
			{/each}
		</tbody>
	</table>
{/if}

<style>
	.when {
		color: #52525b;
		margin-top: -0.5rem;
	}
	.prize-pool {
		padding: 0.75rem 1rem;
		border: 1px solid #d4d4d8;
		border-radius: 0.5rem;
		background: var(--color-surface);
	}
	table {
		width: 100%;
		border-collapse: collapse;
		background: var(--color-surface);
	}
	th,
	td {
		padding: 0.5rem 0.75rem;
		border-bottom: 1px solid #e4e4e7;
		text-align: left;
	}
	.payout {
		text-align: right;
	}
</style>
