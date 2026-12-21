<script lang="ts">
	import { pageTitle } from '#lib/brand.ts';
	import WeeklyTournamentForm from '#lib/components/WeeklyTournamentForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	function confirmRemove(event: SubmitEvent) {
		const question =
			`Remove ${data.weekly.name}? If it has Weekly Results it's retired, so its Points still count ` +
			`and it can be restored. Otherwise it's deleted, which can't be undone.`;
		if (!confirm(question)) event.preventDefault();
	}
</script>

<svelte:head>
	<title>{pageTitle(`Admin · ${data.weekly.name}`)}</title>
</svelte:head>

<h1>{data.weekly.name}{#if data.weekly.retired} <small class="retired">Retired</small>{/if}</h1>

<WeeklyTournamentForm
	values={form?.values ?? data.values}
	errors={form?.errors}
	submitLabel="Save changes"
/>

{#if data.weekly.retired}
	<form method="POST" action="?/restore" class="restore">
		{#if form?.restoreError}
			<p class="error" role="alert">{form.restoreError}</p>
		{:else}
			<p>Retired: it's off the public page and takes no new Weekly Results. Its past Points still count.</p>
		{/if}
		<button type="submit">Restore</button>
	</form>
{:else}
	<form method="POST" action="?/remove" class="remove" onsubmit={confirmRemove}>
		<p>
			Removing takes it off the public page. If it has Weekly Results it's retired, so its Points
			still count; otherwise it's deleted.
		</p>
		<button type="submit">Remove</button>
	</form>
{/if}

<style>
	.retired {
		font-size: 0.875rem;
		font-weight: normal;
		color: #71717a;
	}
	.remove,
	.restore {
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
	.restore {
		border-color: #bbf7d0;
	}
	.remove p,
	.restore p {
		margin: 0;
	}
	.restore .error {
		color: #991b1b;
	}
	.remove button,
	.restore button {
		font: inherit;
		padding: 0.5rem 1.25rem;
		border: 0;
		border-radius: 0.375rem;
		background: #b91c1c;
		color: white;
		cursor: pointer;
	}
	.restore button {
		background: #14532d;
	}
</style>
