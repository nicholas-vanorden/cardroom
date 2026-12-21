<script lang="ts">
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
</script>

<!-- A plain page wrapper until the admin layout ticket (#45) gives admin its own header. -->
<main>
	<div class="admin-bar">
		<nav>
			<a href="/admin">Admin: Tournaments</a>
			<a href="/admin/weekly">Weekly</a>
			<a href="/admin/players">Players</a>
		</nav>
		<span>Signed in as {data.adminEmail}</span>
	</div>

	{@render children()}
</main>

<style>
	main {
		max-width: var(--content-max);
		margin: 0 auto;
		padding: 24px var(--page-pad-x) 48px;
	}
	@media (max-width: 640px) {
		main {
			padding: 16px var(--page-pad-x-narrow) 36px;
		}
	}
	.admin-bar nav {
		display: flex;
		gap: 1rem;
	}
	.admin-bar {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 1.5rem;
		padding: 0.5rem 0.75rem;
		border-radius: 0.375rem;
		background: #fef3c7;
		color: #1d1d1f;
		font-size: 0.9rem;
	}
	/* Keeps the bar readable on the new dark theme until the admin layout ticket (#45) replaces it. */
	.admin-bar a {
		color: inherit;
	}
</style>
