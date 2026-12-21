<!--
	The error page for unmatched URLs and for errors in public pages. It renders inside
	the root layout only, so it brings the public header, background and footer itself.
-->
<script lang="ts">
	import { page } from '$app/state';
	import ErrorMessage from '#lib/components/ErrorMessage.svelte';
	import PublicFooter from '#lib/components/PublicFooter.svelte';
	import PublicHeader from '#lib/components/PublicHeader.svelte';
</script>

<!-- The same shell as the (public) layout. -->
<div class="shell">
	<PublicHeader />

	<main class="suits">
		<div class="content">
			<ErrorMessage>
				<a class="button" href="/schedule">Go to the Schedule</a>
				{#if page.status === 404}
					<a class="button cream-outline" href="/weekly-tournaments">Weekly Tournaments</a>
				{/if}
			</ErrorMessage>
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
