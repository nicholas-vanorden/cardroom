<script lang="ts">
	import PlayerFieldError from '#lib/components/PlayerFieldError.svelte';
	import { pageTitle } from '#lib/brand.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let values = $derived(form?.values ?? { firstName: '', lastName: '', email: '', phone: '' });
	let errors = $derived(form?.errors ?? {});
	let clashes = $derived(form?.clashes ?? {});
</script>

<svelte:head>
	<title>{pageTitle('Admin · Players')}</title>
</svelte:head>

{#if data.deleted}
	<p class="message success" role="status">Deleted {data.deleted}.</p>
{/if}

<h1>Players</h1>

<form method="POST" action="?/add" class="add card" novalidate>
	<h2>Add a Player</h2>
	{#if Object.keys(errors).length > 0}
		<p class="message error" role="alert">Please fix the highlighted fields.</p>
	{/if}
	<div class="fields">
		<label>
			First name
			<input name="firstName" value={values.firstName} required aria-invalid={!!errors.firstName} />
			<PlayerFieldError message={errors.firstName} />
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
	</div>
	<button type="submit">Add player</button>
</form>

<form method="GET" class="search">
	<label>
		Find a Player
		<input type="search" name="q" value={data.query} placeholder="Name or email" autocomplete="off" />
	</label>
	<button type="submit" class="cream-outline">Search</button>
</form>

{#if data.players.length === 0}
	<p>{data.query.trim() === '' ? 'No Players yet.' : 'No Players found.'}</p>
{:else}
	<div class="scroll-x">
		<table>
			<thead>
				<tr><th>Name</th><th>Email</th><th>Phone</th></tr>
			</thead>
			<tbody>
				{#each data.players as player (player.id)}
					<tr>
						<td><a href="/admin/players/{player.id}">{player.firstName} {player.lastName}</a></td>
						<td>{player.email ?? ''}</td>
						<td>{player.phone ?? ''}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/if}

<style>
	.add {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 18px;
		max-width: 48rem;
		margin-bottom: 32px;
	}

	.add h2,
	.add .message {
		margin: 0;
	}

	.add .message {
		background: var(--color-bg);
	}

	.fields {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
		gap: 18px 20px;
		align-items: start;
	}

	.fields label {
		display: block;
		font-size: 16px;
		font-weight: 600;
	}

	.fields input {
		display: block;
		width: 100%;
		margin-top: 6px;
		font-weight: 400;
	}

	.fields small {
		margin-left: 0.3em;
		color: var(--color-text-label);
		font-size: 15px;
		font-weight: 400;
	}

	.add button {
		justify-self: start;
	}

	.search {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		gap: 12px;
		margin-bottom: 24px;
	}

	.search label {
		display: grid;
		flex: 0 1 22rem;
		gap: 6px;
		font-size: 16px;
		font-weight: 600;
	}

	.search input {
		font-weight: 400;
	}

	td a {
		font-weight: 600;
	}

	td {
		white-space: nowrap;
	}
</style>
