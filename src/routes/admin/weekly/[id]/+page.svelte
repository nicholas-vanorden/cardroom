<script lang="ts">
	import WeeklyTournamentForm from '#lib/components/WeeklyTournamentForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	function confirmDelete(event: SubmitEvent) {
		if (!confirm(`Delete ${data.weekly.name}? This can't be undone.`)) event.preventDefault();
	}
</script>

<svelte:head>
	<title>Admin · {data.weekly.name}</title>
</svelte:head>

<h1>{data.weekly.name}</h1>

<WeeklyTournamentForm
	values={form?.values ?? data.values}
	errors={form?.errors}
	submitLabel="Save changes"
/>

<form method="POST" action="?/delete" class="delete" onsubmit={confirmDelete}>
	{#if form?.deleteError}
		<p class="error" role="alert">{form.deleteError}</p>
	{:else}
		<p>Deleting removes this Weekly Tournament from the public page.</p>
	{/if}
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
		background: white;
	}
	.delete p {
		margin: 0;
	}
	.delete .error {
		color: #991b1b;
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
