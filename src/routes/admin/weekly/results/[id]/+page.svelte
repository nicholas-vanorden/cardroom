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

<form method="POST" action="?/delete" class="delete card" onsubmit={confirmDelete}>
	<p>Deleting removes this Weekly Result and its Points.</p>
	<button type="submit" class="danger">Delete</button>
</form>

<style>
	.delete {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 12px 20px;
		max-width: 40rem;
		margin-top: 32px;
		padding: 18px 22px;
	}

	.delete p {
		flex: 1 1 18rem;
		margin: 0;
	}
</style>
