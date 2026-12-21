<!--
	The public site's footer: the badge and the Card Room's address. Used by the
	(public) layout and the root error page.
-->
<script lang="ts">
	import { BRAND_NAME, CITY_STATE, STREET_ADDRESS } from '#lib/brand.ts';
</script>

<footer>
	<img src="/images/93-badge.png" alt={BRAND_NAME} width="174" height="184" />
	<address>{STREET_ADDRESS}<br />{CITY_STATE}</address>
</footer>

<style>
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

	img {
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
</style>
