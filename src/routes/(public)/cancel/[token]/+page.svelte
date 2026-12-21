<script lang="ts">
	import { pageTitle } from '#lib/brand.ts';
	import { formatCardRoomTime } from '#lib/time.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let view = $derived(data.view);
	let justCancelled = $derived(form?.outcome === 'cancelled');
</script>

<svelte:head>
	<title>{pageTitle('Cancel registration')}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<h1>Cancel registration</h1>

<dl class="registration">
	<dt>Tournament</dt>
	<dd><a href="/tournaments/{view.tournament.id}">{view.tournament.name}</a></dd>
	<dt>Starts</dt>
	<dd>{formatCardRoomTime(view.tournament.startsAt)}</dd>
	<dt>Player</dt>
	<dd>{view.firstName} {view.lastName}</dd>
	<dt>Status</dt>
	<dd>
		{#if view.status === 'confirmed'}
			Confirmed seat
		{:else if view.status === 'waitlisted'}
			On the Waitlist at position {view.waitlistPosition}
		{:else}
			Cancelled
		{/if}
	</dd>
</dl>

{#if justCancelled}
	<p class="message success" role="status">
		<strong>Your registration is cancelled.</strong> Thanks for letting us know. If you change your mind,
		you can register again while registration is open; you'll go to the end of the line.
	</p>
{:else if view.state === 'already cancelled'}
	<p class="message closed" role={form ? 'alert' : undefined}>
		This registration is already cancelled. There's nothing more to do.
	</p>
{:else if view.state === 'tournament cancelled'}
	<p class="message closed" role={form ? 'alert' : undefined}>
		This tournament has been cancelled, so your registration is void. There's nothing you need to do.
	</p>
{:else if view.state === 'too late'}
	<p class="message closed" role={form ? 'alert' : undefined}>
		It's too late to cancel online: the tournament has already started. Please let the Card Room know
		in person or by phone.
	</p>
{:else}
	<form method="POST">
		<p>
			{#if view.status === 'confirmed'}
				Cancel your seat so someone else can have it?
			{:else}
				Give up your spot on the Waitlist?
			{/if}
		</p>
		<button type="submit">Yes, cancel my registration</button>
	</form>
{/if}

<style>
	.registration {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: 0.25rem 1rem;
		padding: 0.75rem 1rem;
		border: 1px solid #d4d4d8;
		border-radius: 0.5rem;
		background: var(--color-surface);
	}
	.registration dt {
		font-weight: 600;
	}
	.registration dd {
		margin: 0;
	}
	.message {
		padding: 0.75rem 1rem;
		border-radius: 0.5rem;
	}
	.success {
		background: #dcfce7;
	}
	.closed {
		background: #f4f4f5;
	}
	button {
		padding: 0.5rem 1rem;
		border: none;
		border-radius: 0.375rem;
		background: #b91c1c;
		color: white;
		font: inherit;
		font-weight: 600;
		cursor: pointer;
	}
</style>
