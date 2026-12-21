<!--
	The body of an error page: its <title>, the status, a heading, what went wrong and
	the ways back, which the page passes as children. Shared by the public and admin
	error pages.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import { pageTitle } from '#lib/brand.ts';
	import { errorPageText } from '#lib/error-page.ts';

	let { children }: { children: Snippet } = $props();

	let text = $derived(errorPageText(page.status, page.error?.message));
</script>

<svelte:head>
	<title>{pageTitle(text.heading)}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<section aria-labelledby="error-heading">
	<p class="status">Error {page.status}</p>
	<h1 id="error-heading">{text.heading}</h1>
	<p class="detail">{text.detail}</p>
	<div class="actions">
		{@render children()}
	</div>
</section>

<style>
	section {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		max-width: 620px;
	}

	.status {
		margin: 0 0 8px;
		color: var(--color-gold);
		font-family: var(--font-display);
		font-size: 20px;
		font-weight: 700;
		letter-spacing: 0.04em;
	}

	h1 {
		margin: 0;
		color: var(--color-heading);
		overflow-wrap: anywhere;
	}

	.detail {
		margin: 16px 0 0;
		color: var(--color-text-muted);
		font-size: 19px;
		overflow-wrap: anywhere;
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 12px 16px;
		margin-top: 28px;
	}

	@media (max-width: 640px) {
		h1 {
			font-size: 40px;
		}

		.detail {
			font-size: 18px;
		}

		section,
		.actions {
			align-items: stretch;
		}

		.actions {
			flex-direction: column;
		}
	}
</style>
