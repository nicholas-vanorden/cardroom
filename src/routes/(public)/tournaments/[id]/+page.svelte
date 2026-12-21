<script lang="ts">
	import { pageTitle } from '#lib/brand.ts';
	import RegistrationForm from '#lib/components/RegistrationForm.svelte';
	import TournamentDetails from '#lib/components/TournamentDetails.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let registered = $derived(form?.registered);
</script>

<svelte:head>
	<title>{pageTitle(data.tournament.name)}</title>
</svelte:head>

<p><a href="/">← Schedule</a></p>

<h1>{data.tournament.name}</h1>

{#if data.tournament.status === 'cancelled'}
	<p class="cancelled">This tournament has been cancelled.</p>
{/if}

<TournamentDetails tournament={data.tournament} />

<p class="seats">
	<span><strong>{data.seats.registered}</strong> registered</span>
	<span><strong>{data.seats.seatsLeft}</strong> {data.seats.seatsLeft === 1 ? 'seat' : 'seats'} left</span>
	<span><strong>{data.seats.waitlisted}</strong> on the Waitlist</span>
</p>

{#if data.registrants}
	<section class="registrants">
		<h2>Registered</h2>
		{#if data.registrants.confirmed.length > 0}
			<ol>
				{#each data.registrants.confirmed as name, i (i)}<li>{name}</li>{/each}
			</ol>
		{:else}
			<p>Nobody yet.</p>
		{/if}
		{#if data.registrants.waitlist.length > 0}
			<h3>Waitlist</h3>
			<ol>
				{#each data.registrants.waitlist as name, i (i)}<li>{name}</li>{/each}
			</ol>
		{/if}
	</section>
{/if}

<h2>Register</h2>

{#if registered}
	<div class="message success" role="status">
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
	<p class="message closed" role={form?.closed ? 'alert' : undefined}>
		Online registration is closed for this tournament.
		{#if data.tournament.status !== 'cancelled'}You can still ask about a seat at the door.{/if}
	</p>
{:else}
	{#if form?.botCheckFailed}
		<p class="message error" role="alert">
			We couldn't confirm you're not a bot. Please complete the check and try again.
		</p>
	{/if}
	<RegistrationForm values={form?.values} errors={form?.errors} turnstileSiteKey={data.turnstileSiteKey} />
{/if}

<style>
	.cancelled {
		padding: 0.75rem 1rem;
		border-radius: 0.5rem;
		background: #fee2e2;
		color: #991b1b;
		font-weight: 600;
	}
	.seats {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1.5rem;
		padding: 0.75rem 1rem;
		border: 1px solid #d4d4d8;
		border-radius: 0.5rem;
		background: var(--color-surface);
	}
	.message {
		padding: 0.75rem 1rem;
		border-radius: 0.5rem;
	}
	.message p {
		margin: 0.25rem 0;
	}
	.success {
		background: #dcfce7;
	}
	.error {
		background: #fee2e2;
		color: #991b1b;
	}
	.closed {
		background: #f4f4f5;
	}
</style>
