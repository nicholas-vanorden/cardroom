<script lang="ts">
	import PlayerFieldError from '#lib/components/PlayerFieldError.svelte';
	import { pageTitle } from '#lib/brand.ts';
	import type { Player, PlayerFields } from '#lib/server/cardroom/index.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const fullName = (p: Player) => `${p.firstName} ${p.lastName}`;

	let values: PlayerFields = $derived(form?.values ?? data.values);
	let errors = $derived(form?.errors ?? {});
	let clashes = $derived(form?.clashes ?? {});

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

	function confirmDelete(event: SubmitEvent) {
		if (!confirm(`Delete ${fullName(data.player)}? This can't be undone.`)) event.preventDefault();
	}
</script>

<svelte:head>
	<title>{pageTitle(`Admin · ${fullName(data.player)}`)}</title>
</svelte:head>

<p><a href="/admin/players">All Players</a></p>
<h1>{fullName(data.player)}</h1>

{#snippet error(field: keyof PlayerFields)}
	{#if errors[field]}<span class="field-error">{errors[field]}</span>{/if}
{/snippet}

<form method="POST" action="?/save" class="player-form card" novalidate>
	{#if form?.saved}
		<p class="message success" role="status">Saved.</p>
	{:else if Object.keys(errors).length > 0}
		<p class="message error" role="alert">Please fix the highlighted fields.</p>
	{/if}
	<label>
		First name
		<input name="firstName" value={values.firstName} required aria-invalid={!!errors.firstName} />
		{@render error('firstName')}
	</label>
	<label>
		Last name/initial
		<input name="lastName" value={values.lastName} required aria-invalid={!!errors.lastName} />
		<PlayerFieldError message={errors.lastName} player={clashes.lastName} />
	</label>
	<label>
		Email <small>(optional)</small>
		<input type="email" name="email" value={values.email} aria-invalid={!!errors.email} />
		<PlayerFieldError message={errors.email} player={clashes.email} />
	</label>
	<label>
		Phone <small>(optional)</small>
		<input type="tel" name="phone" value={values.phone} />
	</label>
	<button type="submit">Save changes</button>
</form>

<section class="merge card">
	<h2>Merge into another Player</h2>
	<p>
		If {fullName(data.player)} is a duplicate, find the Player to keep. This Player's Registrations, Entries and
		places on Weekly Results move to them, and this Player is deleted. The Player you keep keeps their own name,
		email and phone, taking this Player's email or phone only if they have none.
	</p>
	{#if form?.mergeError}
		<p class="message error" role="alert">{form.mergeError}</p>
	{/if}
	<form method="GET" class="find">
		<label>
			Find the Player to keep
			<input type="search" name="find" value={data.find} placeholder="Name or email" autocomplete="off" />
		</label>
		<button type="submit" class="cream-outline">Search</button>
	</form>
	{#if data.find.trim() !== ''}
		{#if data.candidates.length === 0}
			<p>No other Players found.</p>
		{:else}
			<ul class="candidates">
				{#each data.candidates as survivor (survivor.id)}
					<li>
						<span>
							<a href="/admin/players/{survivor.id}">{fullName(survivor)}</a>
							{#if survivor.email}<small>{survivor.email}</small>{/if}
						</span>
						<form method="POST" action="?/merge" onsubmit={confirmMerge(survivor)}>
							<input type="hidden" name="survivorId" value={survivor.id} />
							<button type="submit" class="compact danger">Merge into {fullName(survivor)}</button>
						</form>
					</li>
				{/each}
			</ul>
		{/if}
	{/if}
</section>

<form method="POST" action="?/delete" class="delete card" onsubmit={confirmDelete}>
	<h2>Delete Player</h2>
	<p>
		Delete {fullName(data.player)}, such as a test Player, with their other Registrations and any emails still
		waiting to be sent to them. A Player who is in Results, on a Weekly Result, or registered for an upcoming
		Tournament can't be deleted until those are removed.
	</p>
	{#if form?.deleteError}
		<p class="message error" role="alert">{form.deleteError}</p>
	{/if}
	<button type="submit" class="danger">Delete Player</button>
</form>

<style>
	.player-form {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 18px;
		max-width: 40rem;
	}

	.player-form .message {
		margin: 0;
		background: var(--color-bg);
	}

	label {
		display: block;
		font-size: 16px;
		font-weight: 600;
	}

	input {
		display: block;
		width: 100%;
		margin-top: 6px;
		font-weight: 400;
	}

	label .field-error {
		display: block;
		margin-top: 4px;
	}

	label small {
		margin-left: 0.3em;
		color: var(--color-text-label);
		font-size: 15px;
		font-weight: 400;
	}

	button {
		justify-self: start;
	}

	.merge {
		max-width: 40rem;
		margin-top: 32px;
		border-color: var(--color-felt-border);
	}

	.delete {
		max-width: 40rem;
		margin-top: 32px;
		border-color: var(--color-felt-border);
	}

	.merge .message,
	.delete .message {
		background: var(--color-bg);
	}

	.find {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		gap: 12px;
		margin-bottom: 16px;
	}

	.find label {
		flex: 1 1 16rem;
	}

	.candidates {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.candidates li {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: 8px 16px;
		padding: 12px 0;
		border-bottom: 1px solid var(--color-divider);
	}

	.candidates li:last-child {
		border-bottom: 0;
	}

	.candidates span {
		min-width: 0;
		overflow-wrap: anywhere;
	}

	.candidates a {
		font-weight: 600;
	}

	.candidates small {
		display: block;
		color: var(--color-text-label);
		font-size: 15px;
	}
</style>
