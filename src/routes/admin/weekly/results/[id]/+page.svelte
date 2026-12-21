<script lang="ts">
	import { pageTitle } from '#lib/brand.ts';
	import WeeklyResultForm from '#lib/components/WeeklyResultForm.svelte';
	import { formatCalendarDate } from '#lib/weekly.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	function confirmDelete(event: SubmitEvent) {
		if (!confirm('Delete this Weekly Result? Its Points come off the Series Leaderboard.')) event.preventDefault();
	}
</script>

<svelte:head>
	<title>{pageTitle(`Admin · ${data.weeklyResult.weeklyTournament.name} · ${formatCalendarDate(data.weeklyResult.date)}`)}</title>
</svelte:head>

<p><a href="/admin/weekly">← Weekly</a></p>
<h1>{data.weeklyResult.weeklyTournament.name}, {formatCalendarDate(data.weeklyResult.date)}</h1>
<p>In Series {data.weeklyResult.seriesNumber}. Editing never moves it to another Series.</p>

<WeeklyResultForm
	weeklyTournaments={data.weeklyTournaments}
	initial={data.initial}
	today={data.today}
	errors={form?.errors}
	placeErrors={form?.placeErrors}
	submitLabel="Save changes"
/>

<form method="POST" action="?/delete" class="delete" onsubmit={confirmDelete}>
	<p>Deleting removes this Weekly Result and its Points.</p>
	<button type="submit">Delete</button>
</form>

<style>
	.delete {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		max-width: 36rem;
		margin-top: 2rem;
		padding: 0.75rem 1rem;
		border: 1px solid #fecaca;
		border-radius: 0.5rem;
		background: var(--color-surface);
	}
	.delete p {
		margin: 0;
	}
	.delete button {
		font: inherit;
		padding: 0.5rem 1.25rem;
		border: 0;
		border-radius: 0.375rem;
		background: #b91c1c;
		color: white;
		cursor: pointer;
	}
</style>
