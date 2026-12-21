<!--
	A Published Tournament's Flyer: the page an Admin prints and posts around town, with a QR code
	to its register page. `@` resets to the root layout, so it has neither the admin shell nor the
	public nav, but it stays under /admin and behind the admin check. Dark on screen, like the
	public site; white with dark text when printed, on one US Letter page.
-->
<script lang="ts">
	import { BRAND_NAME, CITY_STATE, STREET_ADDRESS, pageTitle } from '#lib/brand.ts';
	import TournamentDetails from '#lib/components/TournamentDetails.svelte';
	import { qrPngFilename, qrPngScale } from '#lib/flyer.ts';
	import { CARD_ROOM_TIME_ZONE } from '#lib/time.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let tournament = $derived(data.tournament);

	const dateFormat = new Intl.DateTimeFormat('en-US', {
		timeZone: CARD_ROOM_TIME_ZONE,
		weekday: 'long',
		month: 'long',
		day: 'numeric',
		year: 'numeric'
	});
	const timeFormat = new Intl.DateTimeFormat('en-US', {
		timeZone: CARD_ROOM_TIME_ZONE,
		hour: 'numeric',
		minute: '2-digit',
		timeZoneName: 'short'
	});

	/** e.g. "Saturday, January 30, 2027 · 12:00 PM MST" */
	let when = $derived.by(() => {
		const startsAt = new Date(tournament.startsAt);
		return `${dateFormat.format(startsAt)} · ${timeFormat.format(startsAt)}`;
	});

	let downloadError = $state(false);

	/** Draws the QR code's SVG onto a canvas, about 1024px across, and saves it as a PNG. */
	async function downloadQrCode() {
		downloadError = false;
		try {
			const px = data.qr.modules * qrPngScale(data.qr.modules);
			const image = new Image();
			image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(data.qr.svg)}`;
			await image.decode();

			const canvas = document.createElement('canvas');
			canvas.width = px;
			canvas.height = px;
			const context = canvas.getContext('2d');
			if (!context) throw new Error('No canvas');
			context.imageSmoothingEnabled = false;
			context.drawImage(image, 0, 0, px, px);

			const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
			if (!png) throw new Error('No PNG');
			const link = document.createElement('a');
			link.href = URL.createObjectURL(png);
			link.download = qrPngFilename(tournament.name, tournament.id);
			link.click();
			setTimeout(() => URL.revokeObjectURL(link.href), 0);
		} catch {
			downloadError = true;
		}
	}
</script>

<svelte:head>
	<title>{pageTitle(`Flyer · ${tournament.name}`)}</title>
</svelte:head>

<main class="flyer suits">
	<div class="toolbar">
		<button type="button" onclick={() => window.print()}>Print</button>
		<button type="button" class="cream-outline" onclick={downloadQrCode}>Download QR code</button>
		{#if downloadError}
			<p class="message error" role="alert">The QR code couldn't be saved. Try another browser.</p>
		{/if}
	</div>

	<article class="sheet">
		<header class="venue">
			<img src="/images/93-badge.png" alt="" width="174" height="184" />
			<div>
				<p class="brand">{BRAND_NAME}</p>
				<address>{STREET_ADDRESS}, {CITY_STATE}</address>
			</div>
		</header>

		<h1>{tournament.name}</h1>
		<p class="when">{when}</p>

		<div class="columns">
			<div class="info">
				<TournamentDetails {tournament} seats={false} />
				{#if data.contact}
					<p class="contact">
						Call or text {data.contact.name} at <strong>{data.contact.number}</strong>
					</p>
				{/if}
			</div>

			<figure class="qr">
				<div class="code" role="img" aria-label="QR code to register for {tournament.name}">
					<!-- Drawn on the server by qrCodeSvg; it contains no text from the Tournament. -->
					{@html data.qr.svg}
				</div>
				<figcaption>
					<span class="scan">Scan to register</span>
					<span class="url">{data.registerUrl}</span>
				</figcaption>
			</figure>
		</div>
	</article>
</main>

<style>
	@page {
		size: letter portrait;
		margin: 0.45in;
	}

	.flyer {
		min-height: 100vh;
		min-height: 100dvh;
		padding: 32px var(--page-pad-x) 56px;
	}

	.toolbar,
	.sheet {
		max-width: 900px;
		margin: 0 auto;
	}

	.toolbar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px;
		margin-bottom: 24px;
	}

	.toolbar .message {
		flex-basis: 100%;
		margin: 0;
	}

	.sheet {
		padding: 36px 40px 40px;
		background: var(--color-bg);
		border: 1px solid var(--color-border);
		border-top: 6px solid var(--color-red);
		border-radius: var(--radius-lg);
	}

	.venue {
		display: flex;
		align-items: center;
		gap: 18px;
		padding-bottom: 20px;
		margin-bottom: 24px;
		border-bottom: 2px solid var(--color-gold);
	}

	.venue img {
		display: block;
		flex: none;
		width: auto;
		height: 96px;
	}

	.brand {
		margin: 0;
		font-family: var(--font-display);
		font-size: 34px;
		font-weight: 800;
		line-height: 1.1;
		color: var(--color-heading);
	}

	address {
		color: var(--color-text-label);
		font-size: 18px;
		font-style: normal;
	}

	h1 {
		margin: 0 0 10px;
		color: var(--color-heading);
		overflow-wrap: anywhere;
	}

	.when {
		margin: 0 0 28px;
		color: var(--color-gold);
		font-family: var(--font-display);
		font-size: 28px;
		font-weight: 700;
		line-height: 1.2;
	}

	.columns {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 300px;
		gap: 32px;
		align-items: start;
	}

	.contact {
		margin: 0;
		font-size: 20px;
	}

	.contact strong {
		color: var(--color-gold);
		white-space: nowrap;
	}

	.qr {
		display: grid;
		gap: 12px;
		margin: 0;
		text-align: center;
	}

	/* The SVG brings its own white quiet zone. */
	.code {
		overflow: hidden;
		background: #fff;
		border: 3px solid var(--color-gold);
		border-radius: var(--radius-md);
		line-height: 0;
	}

	.code :global(svg) {
		width: 100%;
		height: auto;
	}

	figcaption {
		display: grid;
		gap: 4px;
	}

	.scan {
		color: var(--color-heading);
		font-family: var(--font-display);
		font-size: 30px;
		font-weight: 800;
		line-height: 1.1;
	}

	.url {
		color: var(--color-text-label);
		font-size: 16px;
		overflow-wrap: anywhere;
	}

	@media (max-width: 760px) {
		.columns {
			grid-template-columns: minmax(0, 1fr);
		}

		.qr {
			max-width: 340px;
			width: 100%;
			margin: 0 auto;
		}
	}

	@media (max-width: 640px) {
		.flyer {
			padding: 16px var(--page-pad-x-narrow) 40px;
		}

		.sheet {
			padding: 22px 18px 26px;
		}

		.venue img {
			height: 68px;
		}

		.brand {
			font-size: 26px;
		}

		address {
			font-size: 16px;
		}

		.when {
			font-size: 22px;
		}
	}

	/*
	 * Print: white paper and dark text, keeping the red and gold accents and the badge, on one
	 * US Letter page. The theme's custom properties are swapped on .flyer, so TournamentDetails
	 * follows along.
	 */
	@media print {
		:global(html:has(.flyer)),
		:global(body:has(.flyer)) {
			background: #fff;
			color-scheme: light;
		}

		.flyer {
			--color-bg: #fff;
			--color-surface: #fff;
			--color-text: #151213;
			--color-heading: #151213;
			--color-text-muted: #2e2624;
			--color-text-label: #4a3f3a;
			--color-border: #bfb2a6;
			--color-divider: #ddd2c7;
			min-height: 0;
			padding: 0;
			background: #fff;
			color: var(--color-text);
			print-color-adjust: exact;
			-webkit-print-color-adjust: exact;
		}

		.toolbar {
			display: none;
		}

		.sheet {
			max-width: none;
			padding: 18px 0 0;
			border: 0;
			border-top: 8px solid var(--color-red);
			border-radius: 0;
		}

		.venue {
			padding-bottom: 14px;
			margin-bottom: 18px;
			border-bottom-width: 3px;
		}

		.venue img {
			height: 84px;
		}

		.brand {
			font-size: 32px;
		}

		h1 {
			font-size: 50px;
		}

		.when {
			margin-bottom: 18px;
			color: var(--color-red);
			font-size: 26px;
		}

		.columns {
			grid-template-columns: minmax(0, 1fr) 3in;
			gap: 0.3in;
		}

		.info :global(dl) {
			grid-template-columns: 150px minmax(0, 1fr);
			padding: 0 14px;
			font-size: 15px;
		}

		.info :global(dt),
		.info :global(dd) {
			padding: 7px 0;
		}

		.info :global(.notes) {
			font-size: 15px;
			line-height: 1.45;
		}

		.contact {
			font-size: 18px;
		}

		.contact strong {
			color: var(--color-red);
		}

		.scan {
			font-size: 28px;
		}

		.url {
			font-size: 13px;
		}

		.sheet,
		.columns,
		.qr {
			break-inside: avoid;
		}
	}
</style>
