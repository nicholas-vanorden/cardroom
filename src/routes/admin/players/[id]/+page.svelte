<script lang="ts">
	import { pageTitle } from '#lib/brand.ts';
	import type { Player, PlayerFields } from '#lib/server/cardroom/index.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const fullName = (p: Player) => `${p.firstName} ${p.lastName}`;

	let values: PlayerFields = $derived(form?.values ?? data.values);
	let errors = $derived(form?.errors ?? {});

	function confirmMerge(survivor: Player) {
		return (event: SubmitEvent) => {
			const message =
				`Merge ${fullName(data.player)} into ${fullName(survivor)}? ` +
				`All of ${fullName(data.player)}'s Registrations, Entries and places on Weekly Results move to ${fullName(survivor)}, ` +
				`and ${fullName(data.player)} is deleted. ${fullName(survivor)} keeps their own name, email and phone. ` +
				`This can't be undone.`;
			if (!confirm(message)) event.preventDefault();
		};
	}
</script>

<svelte:head>
	<title>{pageTitle(`Admin · ${fullName(data.player)}`)}</title>
</svelte:head>

<p><a href="/admin/players">All Players</a></p>
<h1>{fullName(data.player)}</h1>

{#snippet error(field: keyof PlayerFields)}
	{#if errors[field]}<span class="error">{errors[field]}</span>{/if}
{/snippet}

<form method="POST" action="?/save" class="player-form" novalidate>
	{#if form?.saved}
		<p class="saved" role="status">Saved.</p>
	{:else if Object.keys(errors).length > 0}
		<p class="summary" role="alert">Please fix the highlighted fields.</p>
	{/if}
	<label>
		First name
		<input name="firstName" value={values.firstName} required aria-invalid={!!errors.firstName} />
		{@render error('firstName')}
	</label>
	<label>
		Last name
		<input name="lastName" value={values.lastName} required aria-invalid={!!errors.lastName} />
		{@render error('lastName')}
	</label>
	<label>
		Email <small>(optional)</small>
		<input type="email" name="email" value={values.email} aria-invalid={!!errors.email} />
		{@render error('email')}
	</label>
	<label>
		Phone <small>(optional)</small>
		<input type="tel" name="phone" value={values.phone} />
	</label>
	<button type="submit">Save changes</button>
</form>

<section class="merge">
	<h2>Merge into another Player</h2>
	<p>
		If {fullName(data.player)} is a duplicate, find the Player to keep. This Player's Registrations, Entries and
		places on Weekly Results move to them, and this Player is deleted. The Player you keep keeps their own name,
		email and phone, taking this Player's email or phone only if they have none.
	</p>
	{#if form?.mergeError}
		<p class="error" role="alert">{form.mergeError}</p>
	{/if}
	<form method="GET" class="find">
		<label>
			Find the Player to keep
			<input type="search" name="find" value={data.find} placeholder="Name or email" autocomplete="off" />
		</label>
		<button type="submit">Search</button>
	</form>
	{#if data.find.trim() !== ''}
		{#if data.candidates.length === 0}
			<p>No other Players found.</p>
		{:else}
			<ul>
				{#each data.candidates as survivor (survivor.id)}
					<li>
						<span>
							<a href="/admin/players/{survivor.id}">{fullName(survivor)}</a>
							{#if survivor.email}<small>{survivor.email}</small>{/if}
						</span>
						<form method="POST" action="?/merge" onsubmit={confirmMerge(survivor)}>
							<input type="hidden" name="survivorId" value={survivor.id} />
							<button type="submit" class="danger">Merge into {fullName(survivor)}</button>
						</form>
					</li>
				{/each}
			</ul>
		{/if}
	{/if}
</section>

<style>
	.player-form {
		display: grid;
		gap: 1rem;
		max-width: 36rem;
	}
	label {
		display: grid;
		gap: 0.25rem;
	}
	input {
		font: inherit;
		padding: 0.4rem 0.5rem;
		border: 1px solid #a1a1aa;
		border-radius: 0.375rem;
	}
	[aria-invalid='true'] {
		border-color: #b91c1c;
	}
	.error {
		font-size: 0.875rem;
		color: #b91c1c;
	}
	.summary {
		margin: 0;
		color: #b91c1c;
		font-weight: 600;
	}
	.saved {
		margin: 0;
		color: #14532d;
		font-weight: 600;
	}
	button {
		justify-self: start;
		font: inherit;
		padding: 0.5rem 1.25rem;
		border: 0;
		border-radius: 0.375rem;
		background: #14532d;
		color: white;
		cursor: pointer;
	}
	button.danger {
		background: #b91c1c;
	}
	.merge {
		max-width: 36rem;
		margin-top: 2rem;
		padding: 0.75rem 1rem;
		border: 1px solid #fecaca;
		border-radius: 0.5rem;
		background: var(--color-surface);
	}
	.merge h2 {
		margin-top: 0;
	}
	.find {
		display: flex;
		align-items: end;
		gap: 0.5rem;
		margin-bottom: 1rem;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	li {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.5rem;
		padding: 0.5rem 0;
		border-bottom: 1px solid #e4e4e7;
	}
	li small {
		display: block;
		color: #52525b;
	}
</style>
