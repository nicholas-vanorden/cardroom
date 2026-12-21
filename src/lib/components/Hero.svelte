<!--
	The emblem banner under the public header, full width, with a red bottom border.
	The (public) layout renders it for pages whose load function returns `hero: true`.
-->
<script lang="ts">
	import { BRAND_NAME, CITY_STATE, STREET_ADDRESS } from '#lib/brand.ts';
</script>

<div class="hero">
	<div class="banner">
		<picture>
			<source srcset="/images/93-emblem-banner.webp" type="image/webp" />
			<img
				src="/images/93-emblem-banner.jpg"
				alt="{BRAND_NAME}, {STREET_ADDRESS}, {CITY_STATE}"
				width="2126"
				height="560"
				fetchpriority="high"
			/>
		</picture>
		<div class="fade" aria-hidden="true"></div>
	</div>
</div>

<style>
	.hero {
		overflow: hidden;
		background: var(--color-bg);
		border-bottom: 3px solid var(--color-red);
	}

	.banner {
		position: relative;
		max-width: 1063px;
		height: 280px;
		margin: 0 auto;
	}

	img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	/*
	 * The edge fade. It reaches 1px past the banner on each side: the banner is
	 * centered, so its edges can land on half pixels, and the image's
	 * anti-aliased edge columns would otherwise show as faint vertical lines.
	 */
	.fade {
		position: absolute;
		inset: 0 -1px;
		background:
			radial-gradient(ellipse 22% 40% at 10% 100%, var(--color-bg) 35%, rgba(11, 9, 9, 0) 100%),
			radial-gradient(ellipse 22% 40% at 90% 100%, var(--color-bg) 35%, rgba(11, 9, 9, 0) 100%),
			linear-gradient(90deg, var(--color-bg) 0%, rgba(11, 9, 9, 0) 24%, rgba(11, 9, 9, 0) 76%, var(--color-bg) 100%);
	}

	@media (max-width: 640px) {
		.banner {
			height: 170px;
		}

		.fade {
			display: none;
		}
	}
</style>
