<!--
	The error page for errors in admin pages, inside the admin shell. Its way back is to
	the admin area, not the public site.
-->
<script lang="ts">
	import ErrorMessage from '#lib/components/ErrorMessage.svelte';
</script>

<ErrorMessage>
	<a class="button" href="/admin">Back to Tournaments</a>
</ErrorMessage>
