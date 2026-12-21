<script lang="ts">
	import '../app.css';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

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
