<!--
	The public site's header: the badge and brand, and the main nav with the current
	section marked. Used by the (public) layout and the root error page.
-->
<script lang="ts">
	import { page } from '$app/state';
	import { BRAND_NAME } from '#lib/brand.ts';

	/** The nav's sections, each with the paths that count as being in it. */
	const sections = [
		{ href: '/schedule', label: 'Schedule', alsoUnder: '/tournaments/' },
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

<style>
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
	}
</style>
