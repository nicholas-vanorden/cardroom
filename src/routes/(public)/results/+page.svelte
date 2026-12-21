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
	<p class="message notice">No Results have been posted yet. Check back after the next tournament.</p>
{:else}
	<ul class="results">
		{#each data.results as result (result.tournamentId)}
			<li>
				<a class="card" href="/results/{result.tournamentId}">
					<span class="name">{result.name}</span>
					<span class="when">{formatCardRoomTime(result.startsAt)}</span>
				</a>
			</li>
		{/each}
	</ul>
{/if}

<style>
	.results {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 24px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.results a {
		display: flex;
		flex-direction: column;
		gap: 6px;
		height: 100%;
		text-decoration: none;
	}

	.results a:hover {
		border-color: var(--color-gold);
		color: var(--color-text);
	}

	.name {
		font-family: var(--font-display);
		font-size: 29px;
		font-weight: 700;
		line-height: 1.1;
		overflow-wrap: anywhere;
	}

	.when {
		color: var(--color-gold);
		font-size: 18px;
		font-weight: 600;
		line-height: 1.35;
	}

	@media (max-width: 900px) {
		.results {
			grid-template-columns: minmax(0, 1fr);
			gap: 16px;
		}
	}

	@media (max-width: 640px) {
		.name {
			font-size: 25px;
		}
	}
</style>
