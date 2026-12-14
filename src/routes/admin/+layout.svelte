<script lang="ts">
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
</script>

<div class="admin-bar">
	<a href="/admin">Admin: Tournaments</a>
	<span>Signed in as {data.adminEmail}</span>
</div>

{@render children()}

<style>
	.admin-bar {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 1.5rem;
		padding: 0.5rem 0.75rem;
		border-radius: 0.375rem;
		background: #fef3c7;
		font-size: 0.9rem;
	}
</style>
