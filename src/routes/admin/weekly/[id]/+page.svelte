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
	<form method="POST" action="?/restore" class="side-action card">
		{#if form?.restoreError}
			<p class="field-error" role="alert">{form.restoreError}</p>
		{:else}
			<p>Retired: it's off the public page and takes no new Weekly Results. Its past Points still count.</p>
		{/if}
		<button type="submit" class="cream-outline">Restore</button>
	</form>
{:else}
	<form method="POST" action="?/remove" class="side-action card" onsubmit={confirmRemove}>
		<p>
			Removing takes it off the public page. If it has Weekly Results it's retired, so its Points
			still count; otherwise it's deleted.
		</p>
		<button type="submit" class="danger">Remove</button>
	</form>
{/if}

<style>
	h1 {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 14px;
	}

	.retired {
		padding: 3px 12px;
		border: 1px solid var(--color-text-label);
		border-radius: 999px;
		color: var(--color-text-label);
		font-family: var(--font-body);
		font-size: 15px;
		font-weight: 600;
		line-height: 1.4;
	}

	.side-action {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 12px 20px;
		max-width: 40rem;
		margin-top: 32px;
		padding: 18px 22px;
	}

	.side-action p {
		flex: 1 1 18rem;
		margin: 0;
	}
</style>
