<script lang="ts">
	import { pageTitle } from '#lib/brand.ts';
	import { formatDollars } from '#lib/money.ts';
	import { formatCardRoomTime } from '#lib/time.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{pageTitle('Tournament schedule')}</title>
</svelte:head>

<h1>Tournament schedule</h1>

{#if data.schedule.length === 0}
	<p>No upcoming tournaments are scheduled. Check back soon.</p>
{:else}
	<ul class="schedule">
		{#each data.schedule as tournament (tournament.id)}
			<li>
				<a href="/tournaments/{tournament.id}" class:cancelled={tournament.status === 'cancelled'}>
					<span class="name">
						{tournament.name}
						{#if tournament.status === 'cancelled'}<span class="cancelled-label">Cancelled</span>{/if}
					</span>
					<span class="when">{formatCardRoomTime(tournament.startsAt)}</span>
					<span class="buy-in">{formatDollars(tournament.buyInCents)} Buy-in</span>
				</a>
			</li>
		{/each}
	</ul>
{/if}

<style>
	.schedule {
		list-style: none;
		padding: 0;
		display: grid;
		gap: 0.75rem;
	}
	.schedule a {
		display: grid;
		gap: 0.15rem;
		padding: 1rem;
		border: 1px solid #d4d4d8;
		border-radius: 0.5rem;
		background: var(--color-surface);
		color: inherit;
		text-decoration: none;
	}
	.schedule a:hover {
		border-color: #14532d;
	}
	.name {
		font-weight: 600;
		font-size: 1.1rem;
	}
	.cancelled .name {
		text-decoration: line-through;
	}
	.cancelled-label {
		display: inline-block;
		margin-left: 0.5rem;
		padding: 0.1rem 0.5rem;
		border-radius: 999px;
		background: #fee2e2;
		color: #991b1b;
		font-size: 0.8rem;
		text-decoration: none;
	}
	.when,
	.buy-in {
		color: #52525b;
	}
</style>
