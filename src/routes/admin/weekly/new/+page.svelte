<script lang="ts">
	import { pageTitle } from '#lib/brand.ts';
	import WeeklyTournamentForm from '#lib/components/WeeklyTournamentForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>{pageTitle('Admin · New Weekly Tournament')}</title>
</svelte:head>

<h1>New Weekly Tournament</h1>
<p>It shows on the public Weekly Tournaments page as soon as you save it.</p>

<WeeklyTournamentForm
	values={form?.values ?? data.values}
	errors={form?.errors}
	submitLabel="Add Weekly Tournament"
/>
