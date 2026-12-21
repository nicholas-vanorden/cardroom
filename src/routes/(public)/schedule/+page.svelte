<script lang="ts">
	import { pageTitle } from '#lib/brand.ts';
	import { formatDollars } from '#lib/money.ts';
	import { formatCardRoomTime } from '#lib/time.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	/** The card icons, as on the Weekly Tournaments page: a heart and a diamond, alternating down the list. */
	const SUIT_PATHS = [
		'M12 21.5C6 16.5 2.5 13 2.5 8.6A5.1 5.1 0 0 1 12 6a5.1 5.1 0 0 1 9.5 2.6c0 4.4-3.5 7.9-9.5 12.9z',
		'M12 1.5C13.9 5.6 16.8 9.2 20.5 12c-3.7 2.8-6.6 6.4-8.5 10.5C10.1 18.4 7.2 14.8 3.5 12c3.7-2.8 6.6-6.4 8.5-10.5z'
	];

	function seatsLabel(seatsLeft: number): string {
		if (seatsLeft === 0) return 'Waitlist';
		return seatsLeft === 1 ? '1 seat left' : `${seatsLeft} seats left`;
	}
</script>

<svelte:head>
	<title>{pageTitle('Tournament Schedule')}</title>
</svelte:head>

<div class="page">
	<div class="title">
		<h1>Tournament Schedule</h1>
		{#if data.schedule.length > 0}
			<p class="intro">Upcoming tournaments, soonest first. Pick one for the details and to register.</p>
		{/if}
	</div>

	{#if data.schedule.length === 0}
		<p class="message notice">No upcoming tournaments are scheduled. Check back soon.</p>
	{:else}
		<ul class="tournaments">
			{#each data.schedule as tournament, i (tournament.id)}
				{@const cancelled = tournament.status === 'cancelled'}
				<li>
					<a class="card tournament" class:cancelled href="/tournaments/{tournament.id}">
						<svg class="suit" viewBox="0 0 24 24" aria-hidden="true">
							<path d={SUIT_PATHS[i % SUIT_PATHS.length]} />
						</svg>
						<span class="text">
							{#if cancelled}<span class="cancelled-label">Cancelled</span>{/if}
							<span class="name">{tournament.name}</span>
							<span class="when">{formatCardRoomTime(tournament.startsAt)}</span>
							<span class="detail">
								{formatDollars(tournament.buyInCents)} Buy-in
								{#if !cancelled}
									·
									<span class="seats" class:full={tournament.seats.seatsLeft === 0}>
										{seatsLabel(tournament.seats.seatsLeft)}
									</span>
								{/if}
							</span>
						</span>
					</a>
				</li>
			{/each}
		</ul>
	{/if}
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
	p,
	.message {
		margin: 0;
	}

	.intro {
		color: var(--color-text-muted);
		font-size: 18px;
	}

	/* Tournament cards, in the Weekly Tournament card style */

	.tournaments {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 24px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.tournament {
		display: flex;
		align-items: center;
		gap: 28px;
		height: 100%;
		text-decoration: none;
	}

	.tournament:hover {
		border-color: var(--color-gold);
		color: var(--color-text);
	}

	.suit {
		flex: none;
		display: block;
		width: 88px;
		height: 88px;
		fill: var(--color-red);
	}

	.text {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 6px;
		min-width: 0;
	}

	.name {
		color: var(--color-text);
		font-family: var(--font-display);
		font-size: 29px;
		font-weight: 700;
		line-height: 1.1;
		overflow-wrap: anywhere;
	}

	.when {
		color: var(--color-gold);
		font-size: 18px;
		font-weight: 600;
		line-height: 1.35;
	}

	.detail {
		color: var(--color-text-label);
	}

	.seats {
		color: var(--color-text);
		font-weight: 600;
	}

	.seats.full {
		color: var(--color-gold);
	}

	/* Cancelled: grey suit, struck-through time, and a red label */

	.cancelled .suit {
		fill: var(--color-border);
	}

	.cancelled .when {
		color: var(--color-text-label);
		text-decoration: line-through;
	}

	.cancelled-label {
		padding: 2px 10px;
		border: 1px solid var(--color-red);
		border-radius: 999px;
		color: var(--color-red-hover);
		font-size: 14px;
		font-weight: 700;
		letter-spacing: 0.06em;
		line-height: 1.4;
		text-transform: uppercase;
	}

	@media (max-width: 900px) {
		.tournaments {
			grid-template-columns: minmax(0, 1fr);
			gap: 16px;
		}
	}

	@media (max-width: 640px) {
		.tournament {
			align-items: flex-start;
			gap: 20px;
		}

		.suit {
			width: 56px;
			height: 56px;
		}

		.name {
			font-size: 25px;
		}
	}
</style>
