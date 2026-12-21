<script lang="ts">
	import { page } from '$app/state';
	import { BRAND_NAME, CITY_STATE, STREET_ADDRESS } from '#lib/brand.ts';
	import Hero from '#lib/components/Hero.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	/** The nav's sections, each with the paths that count as being in it. */
	const sections = [
		{ href: '/', label: 'Schedule', alsoUnder: '/tournaments/' },
		{ href: '/weekly-tournaments', label: 'Weekly Tournaments' },
		{ href: '/results', label: 'Results', alsoUnder: '/results/' },
		{ href: '/leaderboard', label: 'Leaderboard' }
	];

	function isCurrent(section: (typeof sections)[number], pathname: string): boolean {
		return (
			pathname === section.href ||
			(section.alsoUnder !== undefined && pathname.startsWith(section.alsoUnder))
		);
	}
</script>

<div class="shell">
	<header>
		<a class="brand" href="/">
			<img src="/images/93-badge.png" alt="" width="174" height="184" />
			<span>{BRAND_NAME}</span>
		</a>
		<nav aria-label="Main">
			{#each sections as section (section.href)}
				<a
					href={section.href}
					aria-current={isCurrent(section, page.url.pathname) ? 'page' : undefined}
				>
					{section.label}
				</a>
			{/each}
		</nav>
	</header>

	{#if page.data.hero}
		<Hero />
	{/if}

	<main class="suits">
		<div class="content">
			{@render children()}
		</div>
	</main>

	<footer>
		<img src="/images/93-badge.png" alt={BRAND_NAME} width="174" height="184" />
		<address>{STREET_ADDRESS}<br />{CITY_STATE}</address>
	</footer>
</div>

<style>
	.shell {
		display: flex;
		flex-direction: column;
		min-height: 100vh;
		min-height: 100dvh;
	}

	header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		column-gap: 24px;
		min-height: 76px;
		padding: 0 var(--page-pad-x);
		background: var(--color-bg);
	}

	.brand {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: var(--touch-link);
		font-family: var(--font-display);
		font-size: 25px;
		font-weight: 800;
		text-decoration: none;
	}

	.brand img {
		display: block;
		width: auto;
		height: 52px;
	}

	nav {
		display: flex;
		gap: 28px;
	}

	nav a {
		display: flex;
		align-items: center;
		min-height: var(--touch-link);
		border-top: 3px solid transparent;
		border-bottom: 3px solid transparent;
		font-size: 17px;
		font-weight: 500;
		text-decoration: none;
		white-space: nowrap;
	}

	nav a[aria-current='page'] {
		border-bottom-color: var(--color-red-hover);
		font-weight: 600;
	}

	main {
		flex: 1;
	}

	.content {
		/* The mockup's 1120px is the content width, inside the padding. */
		box-sizing: content-box;
		max-width: var(--content-max);
		margin: 0 auto;
		padding: 56px var(--page-pad-x) 72px;
	}

	footer {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 18px;
		padding: 28px 24px;
		background: var(--color-bg);
		border-top: 1px solid var(--color-border);
	}

	footer img {
		display: block;
		width: auto;
		height: 92px;
	}

	address {
		margin: 0;
		color: var(--color-text-label);
		font-size: 17px;
		font-style: normal;
		line-height: 1.5;
	}

	@media (max-width: 640px) {
		header {
			flex-direction: column;
			align-items: stretch;
			padding: 8px var(--page-pad-x-narrow) 0;
		}

		nav {
			gap: 4px;
			justify-content: space-between;
		}

		nav a {
			font-size: 14.5px;
		}

		.content {
			padding: 36px var(--page-pad-x-narrow) 48px;
		}
	}
</style>
