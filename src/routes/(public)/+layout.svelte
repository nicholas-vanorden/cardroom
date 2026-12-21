<script lang="ts">
	import { page } from '$app/state';
	import Hero from '#lib/components/Hero.svelte';
	import PublicFooter from '#lib/components/PublicFooter.svelte';
	import PublicHeader from '#lib/components/PublicHeader.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<!-- The root +error.svelte repeats this shell, so error pages look like the public site. -->
<div class="shell">
	<PublicHeader />

	{#if page.data.hero}
		<Hero />
	{/if}

	<main class="suits">
		<div class="content">
			{@render children()}
		</div>
	</main>

	<PublicFooter />
</div>

<style>
	.shell {
		display: flex;
		flex-direction: column;
		min-height: 100vh;
		min-height: 100dvh;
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

	@media (max-width: 640px) {
		.content {
			padding: 36px var(--page-pad-x-narrow) 48px;
		}
	}
</style>
