<script lang="ts">
	import { pageTitle } from '#lib/brand.ts';
	import TournamentForm from '#lib/components/TournamentForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let tournament = $derived(data.tournament);
	let registered = $derived(data.seats.registered + data.seats.waitlisted);
</script>

<svelte:head>
	<title>{pageTitle(`Admin · Edit ${tournament.name}`)}</title>
</svelte:head>

<p><a href="/admin/tournaments/{tournament.id}">← {tournament.name}</a></p>

<h1>Edit {tournament.name}</h1>

{#if tournament.status === 'published'}
	<p>
		This Tournament is Published. Changing its date, start time or Buy-in emails every confirmed and
		waitlisted Player ({registered}) with an email address. Other changes email nobody. Raising the Seat
		Limit before registration closes moves the Waitlist up, in order, to fill the new seats; lowering it
		removes no one.
	</p>
{:else}
	<p>This is a Draft, so nobody is told about changes.</p>
{/if}

{#if form?.error}
	<p class="message error" role="alert">{form.error}</p>
{/if}

<TournamentForm values={form?.values ?? data.values} errors={form?.errors} submitLabel="Save changes" />

<style>
	.message {
		padding: 0.75rem 1rem;
		border-radius: 0.5rem;
	}
	.error {
		background: #fee2e2;
		color: #991b1b;
	}
</style>
