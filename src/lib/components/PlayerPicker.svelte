<!--
	Picks a Player for an Admin: an existing one from a search, so regulars don't become
	duplicates, or a new one (first and last name required, email optional). It talks to
	/admin/players and calls `onpick` with the chosen Player. It renders no <form>, so it can sit
	inside one.
-->
<script lang="ts">
	import type { AddPlayerResult, NewPlayerErrors, Player } from '#lib/server/cardroom/index.ts';

	let {
		onpick,
		exclude = [],
		allowNew = true
	}: {
		onpick: (player: Player) => void;
		/** IDs of Players already chosen; they're shown but can't be picked again. */
		exclude?: number[];
		/** Whether to offer adding a new Player; without it, the picker only searches. */
		allowNew?: boolean;
	} = $props();

	let query = $state('');
	let found = $state<Player[]>([]);
	let searchFailed = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;

	let newPlayer = $state({ firstName: '', lastName: '', email: '' });
	let errors = $state<NewPlayerErrors>({});
	let adding = $state(false);
	let addFailed = $state(false);

	function search() {
		clearTimeout(timer);
		const q = query;
		if (q.trim() === '') {
			found = [];
			return;
		}
		timer = setTimeout(async () => {
			try {
				const response = await fetch(`/admin/players?q=${encodeURIComponent(q)}`);
				if (!response.ok) throw new Error(response.statusText);
				const players: Player[] = await response.json();
				if (q === query) found = players; // ignore answers to an older search
				searchFailed = false;
			} catch {
				searchFailed = true;
			}
		}, 200);
	}

	function pick(player: Player) {
		onpick(player);
		query = '';
		found = [];
	}

	async function addNew() {
		adding = true;
		addFailed = false;
		try {
			const response = await fetch('/admin/players', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(newPlayer)
			});
			const result: AddPlayerResult = await response.json();
			if (result.ok) {
				errors = {};
				newPlayer = { firstName: '', lastName: '', email: '' };
				pick(result.player);
			} else {
				errors = result.errors;
			}
		} catch {
			addFailed = true;
		} finally {
			adding = false;
		}
	}

	/** Enter in a picker field adds or searches rather than submitting a surrounding form. */
	function onEnter(action: () => void) {
		return (event: KeyboardEvent) => {
			if (event.key === 'Enter') {
				event.preventDefault();
				action();
			}
		};
	}

	const fullName = (p: Player) => `${p.firstName} ${p.lastName}`;
</script>

<div class="player-picker">
	<div class="existing">
		<label>
			Find a Player
			<input
				type="search"
				bind:value={query}
				oninput={search}
				onkeydown={onEnter(search)}
				placeholder="Name or email"
				autocomplete="off"
			/>
		</label>
		{#if searchFailed}
			<p class="error" role="alert">The search didn't work. Try again.</p>
		{:else if query.trim() !== '' && found.length === 0}
			<p class="hint">No Players found.{#if allowNew} Add them below as a new Player.{/if}</p>
		{/if}
		{#if found.length > 0}
			<ul>
				{#each found as player (player.id)}
					<li>
						<span>
							{fullName(player)}
							{#if player.email}<small>{player.email}</small>{/if}
						</span>
						{#if exclude.includes(player.id)}
							<small>Already on the list</small>
						{:else}
							<button type="button" onclick={() => pick(player)}>Add</button>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</div>

	{#if allowNew}
		<fieldset class="new">
			<legend>Or add a new Player</legend>
			<label>
				First name
				<input
					bind:value={newPlayer.firstName}
					onkeydown={onEnter(addNew)}
					aria-invalid={!!errors.firstName}
				/>
				{#if errors.firstName}<span class="error">{errors.firstName}</span>{/if}
			</label>
			<label>
				Last name
				<input
					bind:value={newPlayer.lastName}
					onkeydown={onEnter(addNew)}
					aria-invalid={!!errors.lastName}
				/>
				{#if errors.lastName}<span class="error">{errors.lastName}</span>{/if}
			</label>
			<label>
				Email <small>(optional)</small>
				<input
					type="email"
					bind:value={newPlayer.email}
					onkeydown={onEnter(addNew)}
					aria-invalid={!!errors.email}
				/>
				{#if errors.email}<span class="error">{errors.email}</span>{/if}
			</label>
			<button type="button" onclick={addNew} disabled={adding}>Add new Player</button>
			{#if addFailed}<p class="error" role="alert">The Player couldn't be added. Try again.</p>{/if}
		</fieldset>
	{/if}
</div>

<style>
	.player-picker {
		display: grid;
		gap: 1rem;
		grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
		align-items: start;
	}
	label {
		display: grid;
		gap: 0.25rem;
		margin-bottom: 0.5rem;
	}
	input {
		font: inherit;
		padding: 0.375rem 0.5rem;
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
		padding: 0.25rem 0;
		border-bottom: 1px solid #e4e4e7;
	}
	li small {
		display: block;
		color: #52525b;
	}
	fieldset {
		border: 1px solid #d4d4d8;
		border-radius: 0.5rem;
	}
	button {
		font: inherit;
		cursor: pointer;
	}
	.hint {
		color: #52525b;
	}
	.error {
		color: #991b1b;
	}
</style>
