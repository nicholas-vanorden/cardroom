<script lang="ts">
	import { pageTitle } from '#lib/brand.ts';
	import TournamentForm from '#lib/components/TournamentForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>{pageTitle('Admin · New tournament')}</title>
</svelte:head>

<h1>New tournament</h1>
<p>It's saved as a Draft. Nobody else sees it until you publish it.</p>

<TournamentForm
	values={form?.values ?? data.values}
	errors={form?.errors}
	submitLabel="Save Draft"
/>
