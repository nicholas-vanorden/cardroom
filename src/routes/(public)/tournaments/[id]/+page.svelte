<script lang="ts">
	import { pageTitle } from '#lib/brand.ts';
	import RegistrationForm from '#lib/components/RegistrationForm.svelte';
	import TournamentDetails from '#lib/components/TournamentDetails.svelte';
	import { formatDollars } from '#lib/money.ts';
	import { CARD_ROOM_TIME_ZONE } from '#lib/time.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let registered = $derived(form?.registered);
	let tournament = $derived(data.tournament);
	let seats = $derived(data.seats);

	const dateFormat = new Intl.DateTimeFormat('en-US', {
		timeZone: CARD_ROOM_TIME_ZONE,
		weekday: 'short',
		month: 'short',
		day: 'numeric',
		year: 'numeric'
	});
	const timeFormat = new Intl.DateTimeFormat('en-US', {
		timeZone: CARD_ROOM_TIME_ZONE,
		hour: 'numeric',
		minute: '2-digit',
		timeZoneName: 'short'
	});

	/** e.g. "Sat, Jan 30, 2027 · 12:00 PM MST" */
	let when = $derived.by(() => {
		const startsAt = new Date(tournament.startsAt);
		return `${dateFormat.format(startsAt)} · ${timeFormat.format(startsAt)}`;
	});

	let taken = $derived(Math.min(seats.registered, tournament.seatLimit));
	let takenPercent = $derived(tournament.seatLimit > 0 ? (taken / tournament.seatLimit) * 100 : 0);
</script>

<svelte:head>
	<title>{pageTitle(tournament.name)}</title>
</svelte:head>

<div class="page">
	<div class="heading">
		<a class="back" href="/schedule">
			<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"></path></svg>
			Schedule
		</a>
		<h1>{tournament.name}</h1>
		<p class="when">{when}</p>
	</div>

	{#if tournament.status === 'cancelled'}
		<p class="message error cancelled">This tournament has been cancelled.</p>
	{/if}

	<div class="layout">
		<div class="left">
			<div class="stats">
				<div class="stat">
					<span class="stat-label">Buy-in</span>
					<span class="stat-value">{formatDollars(tournament.buyInCents)}</span>
				</div>
				<div class="stat">
					<span class="stat-label">Starting chips</span>
					<span class="stat-value">{tournament.startingChips.toLocaleString('en-US')}</span>
				</div>
				<div class="stat">
					<span class="stat-label">Seats</span>
					<span class="stat-value">{tournament.seatLimit}</span>
				</div>
			</div>

			<div class="details">
				<TournamentDetails {tournament} figures={false} notes={false} />
			</div>

			{#if tournament.notes}
				<p class="description">{tournament.notes}</p>
			{/if}

			{#if data.registrants}
				<div class="registrants" class:with-waitlist={data.registrants.waitlist.length > 0}>
					<section class="list" aria-labelledby="registered-heading">
						<h2 id="registered-heading">Registered</h2>
						{#if data.registrants.confirmed.length > 0}
							<ol>
								{#each data.registrants.confirmed as name, i (i)}
									<li><span class="position">{i + 1}</span>{name}</li>
								{/each}
							</ol>
						{:else}
							<p>Nobody yet.</p>
						{/if}
					</section>
					{#if data.registrants.waitlist.length > 0}
						<section class="list" aria-labelledby="waitlist-heading">
							<h2 id="waitlist-heading">Waitlist</h2>
							<ol>
								{#each data.registrants.waitlist as name, i (i)}
									<li><span class="position">{i + 1}</span>{name}</li>
								{/each}
							</ol>
						</section>
					{/if}
				</div>
			{/if}
		</div>

		<section class="felt form-card" aria-labelledby="register-heading">
			<h2 id="register-heading">Register</h2>

			<div class="seats">
				<p class="counts">
					<span><b>{seats.registered}</b> registered</span>
					<span><b class="left-count">{seats.seatsLeft}</b> {seats.seatsLeft === 1 ? 'seat' : 'seats'} left</span>
					<span><b>{seats.waitlisted}</b> on the Waitlist</span>
				</p>
				<div class="bar" role="img" aria-label="{seats.registered} of {tournament.seatLimit} seats taken">
					<div class="fill" class:some={taken > 0} style:width="{takenPercent}%"></div>
				</div>
			</div>

			{#if registered}
				<div class="message success outcome" role="status">
					{#if registered.outcome === 'confirmed'}
						<p><strong>You're registered.</strong> Your seat is confirmed.</p>
						<p>We've emailed you a confirmation with a link to cancel if your plans change.</p>
					{:else if registered.outcome === 'waitlisted'}
						<p>
							<strong>The tournament is full, so you're on the Waitlist</strong> at position
							{registered.waitlistPosition}.
						</p>
						<p>
							If a seat opens up before registration closes, you'll move up automatically and we'll email you.
							We've emailed you a confirmation with a link to cancel.
						</p>
					{:else if registered.outcome === 'already registered'}
						<p>
							<strong>You're already registered</strong>
							{#if registered.status === 'confirmed'}
								with a confirmed seat.
							{:else}
								and on the Waitlist at position {registered.waitlistPosition}.
							{/if}
						</p>
						<p>We've sent your confirmation email again, unless we already sent it in the last 10 minutes.</p>
					{/if}
				</div>
			{:else if form?.closed || !data.registrationOpen}
				<p class="message notice outcome" role={form?.closed ? 'alert' : undefined}>
					Online registration is closed for this tournament.
					{#if tournament.status !== 'cancelled'}You can still ask about a seat at the door.{/if}
				</p>
			{:else}
				{#if form?.botCheckFailed}
					<p class="message error outcome" role="alert">
						We couldn't confirm you're not a bot. Please complete the check and try again.
					</p>
				{/if}
				<RegistrationForm values={form?.values} errors={form?.errors} turnstileSiteKey={data.turnstileSiteKey} />
			{/if}
		</section>
	</div>
</div>

<style>
	.page {
		display: flex;
		flex-direction: column;
		gap: 28px;
	}

	/* Heading: back link, name and date */

	.heading {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.back {
		display: flex;
		align-self: flex-start;
		align-items: center;
		gap: 6px;
		min-height: var(--touch-link);
		color: var(--color-gold);
		font-size: 17px;
		font-weight: 600;
		text-decoration: none;
	}

	.back:hover {
		color: var(--color-heading);
	}

	h1 {
		margin: 0;
		overflow-wrap: anywhere;
	}

	.when {
		margin: 0;
		color: var(--color-gold);
		font-size: 19px;
		font-weight: 600;
		line-height: 1.4;
	}

	.cancelled {
		margin: 0;
		font-weight: 600;
	}

	/* Two columns: details on the left, the Register card on the right */

	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
		gap: 32px;
		align-items: start;
	}

	.left {
		display: flex;
		flex-direction: column;
		gap: 24px;
		min-width: 0;
	}

	.stats {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 12px;
	}

	.stat {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 16px 18px;
		background: var(--color-surface);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-lg);
	}

	.stat-label {
		color: var(--color-text-label);
		font-size: 15px;
		font-weight: 600;
	}

	.stat-value {
		color: var(--color-text);
		font-family: var(--font-display);
		font-size: 30px;
		font-weight: 800;
		line-height: 1;
	}

	.details :global(dl) {
		margin: 0;
	}

	.description {
		margin: 0;
		color: var(--color-text-muted);
		font-size: 17px;
		line-height: 1.6;
		white-space: pre-line;
	}

	/* Registered and Waitlist */

	.registrants {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 24px;
		align-items: start;
	}

	.registrants.with-waitlist {
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}

	.list {
		display: flex;
		flex-direction: column;
		gap: 12px;
		min-width: 0;
	}

	.list h2 {
		margin: 0;
	}

	.list p {
		margin: 0;
	}

	ol {
		display: flex;
		flex-direction: column;
		margin: 0;
		padding: 0;
		list-style: none;
		background: var(--color-surface);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-lg);
	}

	li {
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 14px 20px;
		font-size: 17px;
		font-weight: 600;
		overflow-wrap: anywhere;
	}

	li + li {
		border-top: 1px solid var(--color-divider);
	}

	.position {
		flex: none;
		min-width: 20px;
		color: var(--color-gold);
		font-family: var(--font-display);
		font-size: 20px;
		font-weight: 800;
	}

	/* The Register card */

	.form-card {
		display: flex;
		flex-direction: column;
		gap: 22px;
		padding: var(--card-pad);
		box-shadow: 0 18px 40px rgba(0, 0, 0, 0.5);
	}

	.form-card h2 {
		margin: 0;
		color: var(--color-heading);
		font-size: 34px;
	}

	.seats {
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 16px;
		background: var(--color-felt-inset);
		border-radius: var(--radius-md);
	}

	.counts {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 6px 16px;
		margin: 0;
		color: var(--color-text-on-felt);
		font-size: 16px;
	}

	.counts b {
		color: var(--color-heading);
		font-size: 18px;
	}

	.counts b.left-count {
		color: var(--color-gold);
	}

	.bar {
		height: 8px;
		overflow: hidden;
		background: var(--color-border);
		border-radius: var(--radius-xs);
	}

	.fill {
		height: 100%;
		background: var(--color-gold);
		border-radius: var(--radius-xs);
	}

	.fill.some {
		min-width: 8px;
	}

	.outcome {
		margin: 0;
	}

	.outcome p {
		margin: 0.25rem 0;
	}

	/* Narrow screens: one column, with the Register card before the long details */

	@media (max-width: 900px) {
		.layout {
			grid-template-columns: minmax(0, 1fr);
			gap: 24px;
		}

		.left {
			display: contents;
		}

		.stats {
			order: 1;
		}

		.form-card {
			order: 2;
		}

		.details {
			order: 3;
		}

		.description {
			order: 4;
		}

		.registrants {
			order: 5;
		}
	}

	@media (max-width: 640px) {
		.stats {
			gap: 8px;
		}

		.stat {
			padding: 12px 10px;
		}

		.stat-label {
			font-size: 13.5px;
			white-space: nowrap;
		}

		.stat-value {
			font-size: 24px;
		}

		.registrants.with-waitlist {
			grid-template-columns: minmax(0, 1fr);
		}

		.form-card {
			padding: 22px 18px;
		}
	}
</style>
