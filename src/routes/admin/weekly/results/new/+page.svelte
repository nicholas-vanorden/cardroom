<script lang="ts">
	import { pageTitle } from '#lib/brand.ts';
	import WeeklyResultForm from '#lib/components/WeeklyResultForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>{pageTitle('Admin · Post a Weekly Result')}</title>
</svelte:head>

<p><a href="/admin/weekly">← Weekly</a></p>
<h1>Post a Weekly Result</h1>

{#if data.weeklyTournaments.length === 0}
	<p>Add a Weekly Tournament first, or restore a Retired one.</p>
{:else}
	<p>It goes into the current Series, or starts Series 1 if there's none yet.</p>
	<WeeklyResultForm
		weeklyTournaments={data.weeklyTournaments}
		initial={data.initial}
		defaultDates={data.defaultDates}
		today={data.today}
		errors={form?.errors}
		placeErrors={form?.placeErrors}
		submitLabel="Post Weekly Result"
	/>
{/if}
