<script lang="ts">
	import { pageTitle } from '#lib/brand.ts';
	import AdminRegistrations from '#lib/components/AdminRegistrations.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import TournamentDetails from '#lib/components/TournamentDetails.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let tournament = $derived(data.tournament);
	let registered = $derived(data.seats.registered + data.seats.waitlisted);

	/** Asks the Admin to confirm before a form that can't be undone is submitted. */
	function confirmFirst(message: string) {
		return (event: SubmitEvent) => {
			if (!confirm(message)) event.preventDefault();
		};
	}
</script>

<svelte:head>
	<title>{pageTitle(`Admin · ${tournament.name}`)}</title>
</svelte:head>

<h1>{tournament.name} <StatusBadge status={tournament.status} /></h1>

{#if form?.error}
	<p class="message error" role="alert">{form.error}</p>
{:else if form?.published}
	<p class="message success" role="status">
		Published. It's now on the <a href="/tournaments/{tournament.id}">public schedule</a>.
	</p>
{:else if form?.cancelled}
	<p class="message success" role="status">
		Cancelled. Online registration is closed, and every confirmed and waitlisted Player with an email
		address will be emailed. It stays on the public schedule, marked as cancelled, until its start time.
	</p>
{/if}

{#if tournament.status === 'draft'}
	<form method="POST" action="?/publish" class="publish">
		<p>This is a Draft, so the public can't see it yet.</p>
		<button type="submit">Publish</button>
	</form>
{:else if tournament.status === 'cancelled'}
	<p class="message cancelled">
		This Tournament is cancelled. It won't be played, so it can't have Results, and public Results and
		the Leaderboard leave it out.
	</p>
{/if}

{#if tournament.status === 'published' || data.hasResults}
	<p><a href="/admin/tournaments/{tournament.id}/results">Post or edit Results</a></p>
{/if}

{#if tournament.status !== 'cancelled'}
	<p><a href="/admin/tournaments/{tournament.id}/edit">Edit this Tournament</a></p>
{/if}

<TournamentDetails {tournament} />

<h2>Settings</h2>
<ul>
	<li>Registrant names are {tournament.showRegistrantNames ? 'shown' : 'not shown'} publicly.</li>
	<li>
		{tournament.countsTowardLeaderboard ? 'Counts' : 'Does not count'} toward the Leaderboard.
	</li>
</ul>

<AdminRegistrations
	{tournament}
	registrations={data.registrations}
	message={form?.registrations}
	newRegistrant={form?.newRegistrant}
/>

<h2>Actions</h2>

<form method="POST" action="?/copy" class="action">
	<p>Copy this Tournament into a new Draft. Every detail is copied, and online registration closes as long before the new start as it does here.</p>
	<label>
		New start (Mountain time)
		<input
			type="datetime-local"
			name="startsAt"
			value={form?.copyStartsAt ?? data.copyStartsAt}
			required
			aria-invalid={!!form?.copyError}
		/>
		{#if form?.copyError}<span class="field-error">{form.copyError}</span>{/if}
	</label>
	<button type="submit">Copy</button>
</form>

{#if tournament.status === 'published'}
	<form
		method="POST"
		action="?/cancel"
		class="action"
		onsubmit={confirmFirst(
			`Cancel ${tournament.name}? This can't be undone. Online registration closes, and its ${registered} confirmed and waitlisted ${registered === 1 ? 'Registration is' : 'Registrations are'} void.`
		)}
	>
		<p>
			Cancel this Tournament. Online registration closes, and every confirmed and waitlisted Player
			({registered}) with an email address is emailed that it's cancelled.
			{#if data.hasResults}Its Results will no longer be shown publicly or count toward the Leaderboard.{/if}
		</p>
		<button type="submit" class="danger">Cancel Tournament</button>
	</form>
{:else if tournament.status === 'draft'}
	<form
		method="POST"
		action="?/delete"
		class="action"
		onsubmit={confirmFirst(`Delete the Draft ${tournament.name}? This can't be undone.`)}
	>
		<p>Delete this Draft. Nobody has seen it, so nobody is told.</p>
		<button type="submit" class="danger">Delete Draft</button>
	</form>
{/if}

<style>
	h1 {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		flex-wrap: wrap;
	}
	.message {
		padding: 0.75rem 1rem;
		border-radius: 0.5rem;
	}
	.success {
		background: #dcfce7;
	}
	.error {
		background: #fee2e2;
		color: #991b1b;
	}
	.cancelled {
		background: #fee2e2;
		color: #991b1b;
	}
	.action {
		display: grid;
		gap: 0.5rem;
		justify-items: start;
		margin-bottom: 1rem;
		padding: 0.75rem 1rem;
		border: 1px solid #d4d4d8;
		border-radius: 0.5rem;
		background: var(--color-surface);
	}
	.action p {
		margin: 0;
	}
	.action label {
		display: grid;
		gap: 0.25rem;
	}
	.action input {
		font: inherit;
		padding: 0.4rem 0.5rem;
		border: 1px solid #a1a1aa;
		border-radius: 0.375rem;
	}
	.action [aria-invalid='true'] {
		border-color: #b91c1c;
	}
	.field-error {
		font-size: 0.875rem;
		color: #b91c1c;
	}
	.action button {
		font: inherit;
		padding: 0.5rem 1.25rem;
		border: 0;
		border-radius: 0.375rem;
		background: #14532d;
		color: white;
		cursor: pointer;
	}
	.action button.danger {
		background: #b91c1c;
	}
	.publish {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 1.5rem;
		padding: 0.75rem 1rem;
		border: 1px solid #d4d4d8;
		border-radius: 0.5rem;
		background: var(--color-surface);
	}
	.publish p {
		margin: 0;
	}
	.publish button {
		font: inherit;
		padding: 0.5rem 1.25rem;
		border: 0;
		border-radius: 0.375rem;
		background: #14532d;
		color: white;
		cursor: pointer;
	}
</style>
