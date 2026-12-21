<script lang="ts">
	import { pageTitle } from '#lib/brand.ts';
	import { formatCardRoomTime } from '#lib/time.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{pageTitle('Results')}</title>
</svelte:head>

<h1>Results</h1>

{#if data.results.length === 0}
	<p>No Results have been posted yet. Check back after the next tournament.</p>
{:else}
	<ul class="results">
		{#each data.results as result (result.tournamentId)}
			<li>
				<a href="/results/{result.tournamentId}">
					<span class="name">{result.name}</span>
					<span class="when">{formatCardRoomTime(result.startsAt)}</span>
				</a>
			</li>
		{/each}
	</ul>
{/if}

<style>
	.results {
		list-style: none;
		padding: 0;
		display: grid;
		gap: 0.75rem;
	}
	.results a {
		display: grid;
		gap: 0.15rem;
		padding: 1rem;
		border: 1px solid #d4d4d8;
		border-radius: 0.5rem;
		background: var(--color-surface);
		color: inherit;
		text-decoration: none;
	}
	.results a:hover {
		border-color: #14532d;
	}
	.name {
		font-weight: 600;
		font-size: 1.1rem;
	}
	.when {
		color: #52525b;
	}
</style>
