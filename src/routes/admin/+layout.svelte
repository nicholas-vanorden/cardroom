<script lang="ts">
	import { page } from '$app/state';
	import { BRAND_NAME } from '#lib/brand.ts';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	/** The admin nav's sections, each with the paths that count as being in it. */
	const sections = [
		{ href: '/admin', label: 'Tournaments', alsoUnder: '/admin/tournaments/' },
		{ href: '/admin/weekly', label: 'Weekly', alsoUnder: '/admin/weekly/' },
		{ href: '/admin/players', label: 'Players', alsoUnder: '/admin/players/' },
		{ href: '/admin/log', label: 'Log', alsoUnder: '/admin/log/' }
	];

	function isCurrent(section: (typeof sections)[number], pathname: string): boolean {
		return pathname === section.href || pathname.startsWith(section.alsoUnder);
	}
</script>

<!--
	The admin area's own shell: a flat version of the theme (no textures, hero or
	felt), with a gold strip and an "ADMIN" label so it's never mistaken for the
	public site.
-->
<div class="shell">
	<header>
		<div class="bar">
			<a class="brand" href="/admin">
				<img src="/images/93-badge.png" alt="" width="174" height="184" />
				<span>{BRAND_NAME}</span>
				<span class="label">Admin</span>
			</a>
			<div class="account">
				<span class="signed-in">Signed in as <strong>{data.adminEmail}</strong></span>
				<a href="/">View public site <span aria-hidden="true">↗</span></a>
			</div>
		</div>
		<nav aria-label="Admin">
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

	<main>
		<div class="content">
			{@render children()}
		</div>
	</main>
</div>

<style>
	.shell {
		min-height: 100vh;
		min-height: 100dvh;
		background: var(--color-bg);
	}

	header {
		padding: 0 var(--page-pad-x);
		border-top: 6px solid var(--color-gold);
		border-bottom: 1px solid var(--color-border);
		background: var(--color-surface);
	}

	.bar,
	nav {
		max-width: var(--content-max);
		margin: 0 auto;
	}

	.bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		column-gap: 24px;
		row-gap: 4px;
		padding-top: 12px;
	}

	.brand {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: var(--touch-link);
		font-family: var(--font-display);
		font-size: 22px;
		font-weight: 800;
		text-decoration: none;
		white-space: nowrap;
	}

	.brand img {
		display: block;
		width: auto;
		height: 40px;
	}

	.label {
		padding: 3px 10px;
		border-radius: var(--radius-xs);
		background: var(--color-gold);
		color: var(--color-on-cream);
		font-family: var(--font-body);
		font-size: 14px;
		font-weight: 700;
		letter-spacing: 0.12em;
		line-height: 1.2;
		text-transform: uppercase;
	}

	.account {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		column-gap: 20px;
		color: var(--color-text-label);
		font-size: 15px;
	}

	.signed-in {
		overflow-wrap: anywhere;
	}

	.signed-in strong {
		color: var(--color-text);
		font-weight: 600;
	}

	.account a {
		display: inline-flex;
		align-items: center;
		gap: 0.3em;
		min-height: var(--touch-link);
		font-weight: 600;
		white-space: nowrap;
	}

	nav {
		display: flex;
		flex-wrap: wrap;
		column-gap: 28px;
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
		border-bottom-color: var(--color-gold);
		font-weight: 600;
	}

	main {
		padding: 32px var(--page-pad-x) 56px;
	}

	.content {
		max-width: var(--content-max);
		margin: 0 auto;
	}

	/* Admin pages are plainer than the public ones: smaller page titles. */
	.content :global(h1) {
		font-size: 40px;
		overflow-wrap: anywhere;
	}

	/* A page title with an action beside it, wrapping under it when there's no room. */
	.content :global(.heading) {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 12px 20px;
		margin-bottom: 20px;
	}

	.content :global(.heading > :is(h1, h2)) {
		margin: 0;
	}

	@media (max-width: 640px) {
		header {
			padding: 0 var(--page-pad-x-narrow);
		}

		.bar {
			padding-top: 6px;
		}

		.account {
			font-size: 14px;
		}

		nav {
			column-gap: 20px;
		}

		main {
			padding: 20px var(--page-pad-x-narrow) 40px;
		}

		.content :global(h1) {
			font-size: 30px;
		}

		.content :global(h2) {
			font-size: 26px;
		}
	}
</style>
