<script lang="ts">
	import { pageTitle } from '#lib/brand.ts';
	import AdminRegistrations from '#lib/components/AdminRegistrations.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import TournamentDetails from '#lib/components/TournamentDetails.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let tournament = $derived(data.tournament);
	let registered = $derived(data.seats.registered + data.seats.waitlisted);
	/** What the delete confirmation says goes with the Tournament, as a sentence, or nothing. */
	let deletedWithIt = $derived.by(() => {
		const count = data.registrations.length;
		const parts = [
			...(count > 0 ? [`its ${count} ${count === 1 ? 'Registration' : 'Registrations'}`] : []),
			...(data.hasResults ? ['its Results'] : [])
		];
		if (parts.length === 0) return '';
		const singular = parts.length === 1 && count === 1;
		const sentence = `${parts.join(' and ')} ${singular ? 'is' : 'are'} deleted too. `;
		return sentence[0].toUpperCase() + sentence.slice(1);
	});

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
	<form method="POST" action="?/publish" class="publish card">
		<p>This is a Draft, so the public can't see it yet.</p>
		<button type="submit">Publish</button>
	</form>
{:else if tournament.status === 'cancelled'}
	<p class="message error">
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

{#if tournament.status === 'published'}
	<p>
		<a class="button cream-outline" href="/admin/tournaments/{tournament.id}/flyer" target="_blank">
			Flyer<span class="visually-hidden"> (opens in a new tab)</span>
		</a>
	</p>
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

<form method="POST" action="?/copy" class="action card">
	<p>Copy this Tournament into a new Draft.</p>
	<label class="field">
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
	<button type="submit" class="cream-outline">Copy</button>
</form>

{#if tournament.status === 'published'}
	<form
		method="POST"
		action="?/cancel"
		class="action card"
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
{/if}

<form
	method="POST"
	action="?/delete"
	class="action card"
	onsubmit={confirmFirst(`Delete ${tournament.name}? ${deletedWithIt}This can't be undone.`)}
>
	<p>
		Delete this Tournament, with its Registrations and Results. Nobody is emailed.
		{#if tournament.status === 'published'}To tell its Players, cancel it instead.{/if}
	</p>
	<button type="submit" class="danger">Delete Tournament</button>
</form>

<style>
	h1 {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 14px;
	}

	.publish {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 12px 20px;
		margin-bottom: 24px;
		padding: 18px 22px;
	}

	.publish p,
	.action p {
		margin: 0;
	}

	.action {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 14px;
		justify-items: start;
		margin-bottom: 16px;
		padding: 20px 22px;
	}

	.field {
		display: grid;
		gap: 6px;
		font-size: 16px;
		font-weight: 600;
	}

	.field input {
		font-weight: 400;
	}
</style>
