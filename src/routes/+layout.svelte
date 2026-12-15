<script lang="ts">
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<header>
	<a class="brand" href="/">Eureka Card Room</a>
	<nav>
		<a href="/">Schedule</a>
		<a href="/weekly-tournaments">Weekly Tournaments</a>
		<a href="/results">Results</a>
		<a href="/leaderboard">Leaderboard</a>
	</nav>
</header>

<main>
	{@render children()}
</main>

<style>
	:global(body) {
		margin: 0;
		font-family: system-ui, sans-serif;
		line-height: 1.5;
		color: #1d1d1f;
		background: #fafafa;
	}
	:global(h1) {
		margin-top: 0;
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.75rem 1.25rem;
		background: #14532d;
		color: white;
	}
	header a {
		color: inherit;
		text-decoration: none;
	}
	.brand {
		font-weight: 700;
		font-size: 1.1rem;
	}
	nav {
		display: flex;
		gap: 1rem;
	}
	main {
		max-width: 52rem;
		margin: 0 auto;
		padding: 1.5rem 1.25rem 3rem;
	}
</style>
