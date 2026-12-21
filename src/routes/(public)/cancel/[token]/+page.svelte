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

<section class="felt" aria-labelledby="cancel-heading">
	<h1 id="cancel-heading">Cancel registration</h1>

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
		<p class="message notice" role={form ? 'alert' : undefined}>
			This registration is already cancelled. There's nothing more to do.
		</p>
	{:else if view.state === 'tournament cancelled'}
		<p class="message notice" role={form ? 'alert' : undefined}>
			This tournament has been cancelled, so your registration is void. There's nothing you need to do.
		</p>
	{:else if view.state === 'too late'}
		<p class="message notice" role={form ? 'alert' : undefined}>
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
</section>

<style>
	section {
		display: flex;
		flex-direction: column;
		gap: 22px;
		max-width: 620px;
		margin: 0 auto;
		padding: var(--card-pad);
		box-shadow: 0 18px 40px rgba(0, 0, 0, 0.5);
	}

	h1 {
		margin: 0;
		color: var(--color-heading);
		font-size: 42px;
	}

	.registration {
		display: grid;
		grid-template-columns: max-content minmax(0, 1fr);
		gap: 10px 20px;
		margin: 0;
		padding: 16px 18px;
		background: var(--color-felt-inset);
		border-radius: var(--radius-md);
	}

	.registration dt {
		color: var(--color-text-on-felt);
		font-weight: 600;
	}

	.registration dd {
		margin: 0;
		color: var(--color-heading);
		overflow-wrap: anywhere;
	}

	.registration a {
		color: var(--color-heading);
		font-weight: 600;
	}

	.registration a:hover {
		color: var(--color-gold);
	}

	.message {
		margin: 0;
	}

	form {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	form p {
		margin: 0;
		color: var(--color-heading);
		font-size: 18px;
		font-weight: 600;
	}

	button {
		align-self: flex-start;
	}

	@media (max-width: 640px) {
		section {
			padding: 22px 18px;
		}

		h1 {
			font-size: 34px;
		}

		.registration {
			grid-template-columns: minmax(0, 1fr);
			gap: 0;
		}

		.registration dt:not(:first-child) {
			margin-top: 10px;
		}

		button {
			align-self: stretch;
		}
	}
</style>
