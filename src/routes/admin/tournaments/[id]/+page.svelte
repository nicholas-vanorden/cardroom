<script lang="ts">
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import TournamentDetails from '#lib/components/TournamentDetails.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let tournament = $derived(data.tournament);
</script>

<svelte:head>
	<title>Admin · {tournament.name}</title>
</svelte:head>

<h1>{tournament.name} <StatusBadge status={tournament.status} /></h1>

{#if form?.error}
	<p class="message error" role="alert">{form.error}</p>
{:else if form?.published}
	<p class="message success" role="status">
		Published. It's now on the <a href="/tournaments/{tournament.id}">public schedule</a>.
	</p>
{/if}

{#if tournament.status === 'draft'}
	<form method="POST" action="?/publish" class="publish">
		<p>This is a Draft, so the public can't see it yet.</p>
		<button type="submit">Publish</button>
	</form>
{/if}

{#if tournament.status === 'published'}
	<p><a href="/admin/tournaments/{tournament.id}/results">Post or edit Results</a></p>
{/if}

<TournamentDetails {tournament} />

<h2>Settings</h2>
<ul>
	<li>Registrant names are {tournament.showRegistrantNames ? 'shown' : 'not shown'} publicly.</li>
	<li>
		{tournament.countsTowardLeaderboard ? 'Counts' : 'Does not count'} toward the Leaderboard.
	</li>
</ul>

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
	.publish {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 1.5rem;
		padding: 0.75rem 1rem;
		border: 1px solid #d4d4d8;
		border-radius: 0.5rem;
		background: white;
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
