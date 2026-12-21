<!--
	Picks a Player for an Admin: an existing one from a search, so regulars don't become
	duplicates, or a new one (first and last name required, email and phone optional). A new
	Player whose name or email another Player has is refused, and the error offers to pick them. It talks to
	/admin/players and calls `onpick` with the chosen Player. It renders no <form>, so it can sit
	inside one.
-->
<script lang="ts">
	import PlayerFieldError from '#lib/components/PlayerFieldError.svelte';
	import type { AddPlayerResult, NewPlayerErrors, Player, PlayerClashes } from '#lib/server/cardroom/index.ts';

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

	const blank = () => ({ firstName: '', lastName: '', email: '', phone: '' });
	let newPlayer = $state(blank());
	let errors = $state<NewPlayerErrors>({});
	let clashes = $state<PlayerClashes>({});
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

	/** Picks the other Player a refused new Player clashed with, and clears the new Player. */
	function pickClash(player: Player) {
		errors = {};
		clashes = {};
		newPlayer = blank();
		pick(player);
	}

	/** The clashing Player, when they can be picked; one already chosen is only named. */
	const pickable = (player: Player | undefined) => (player && !exclude.includes(player.id) ? player : undefined);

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
				clashes = {};
				newPlayer = blank();
				pick(result.player);
			} else {
				errors = result.errors;
				clashes = result.clashes ?? {};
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
			<p class="field-error" role="alert">The search didn't work. Try again.</p>
		{:else if query.trim() !== '' && found.length === 0}
			<p class="hint">No Players found.{#if allowNew} Add them below as a new Player.{/if}</p>
		{/if}
		{#if found.length > 0}
			<ul class="found" aria-label="Players found">
				{#each found as player (player.id)}
					<li>
						<span>
							{fullName(player)}
							{#if player.email}<small>{player.email}</small>{/if}
						</span>
						{#if exclude.includes(player.id)}
							<small class="already">Already on the list</small>
						{:else}
							<button type="button" class="compact" onclick={() => pick(player)}>Add</button>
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
				{#if errors.firstName}<span class="field-error">{errors.firstName}</span>{/if}
			</label>
			<label>
				Last name/initial
				<input
					bind:value={newPlayer.lastName}
					onkeydown={onEnter(addNew)}
					aria-invalid={!!errors.lastName}
				/>
				<PlayerFieldError message={errors.lastName} player={pickable(clashes.lastName)} onpick={pickClash} />
			</label>
			<label>
				Email <small>(optional)</small>
				<input
					type="email"
					bind:value={newPlayer.email}
					onkeydown={onEnter(addNew)}
					aria-invalid={!!errors.email}
				/>
				<PlayerFieldError message={errors.email} player={pickable(clashes.email)} onpick={pickClash} />
			</label>
			<label>
				Phone <small>(optional)</small>
				<input type="tel" bind:value={newPlayer.phone} onkeydown={onEnter(addNew)} />
			</label>
			<button type="button" class="cream-outline" onclick={addNew} disabled={adding}>Add new Player</button>
			{#if addFailed}<p class="field-error" role="alert">The Player couldn't be added. Try again.</p>{/if}
		</fieldset>
	{/if}
</div>

<style>
	.player-picker {
		display: grid;
		gap: 20px;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
		align-items: start;
	}

	.existing {
		display: grid;
		gap: 10px;
		min-width: 0;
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

	.existing p {
		margin: 0;
	}

	/* The search results: a dark list under the search field. */
	.found {
		margin: 0;
		padding: 4px 0;
		list-style: none;
		border: 1px solid var(--color-input-border);
		border-radius: var(--radius-sm);
		background: var(--color-surface);
	}

	.found li {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px;
		padding: 8px 12px;
		border-bottom: 1px solid var(--color-divider);
	}

	.found li:last-child {
		border-bottom: 0;
	}

	/* Show which row the keyboard is on. */
	.found li:hover,
	.found li:focus-within {
		background: var(--color-bg);
	}

	.found li span {
		min-width: 0;
		overflow-wrap: anywhere;
	}

	small {
		display: block;
		color: var(--color-text-label);
		font-size: 15px;
		font-weight: 400;
	}

	.already {
		flex: none;
	}

	fieldset {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 14px;
		min-width: 0;
		margin: 0;
		padding: 12px 18px 18px;
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
	}

	legend {
		padding: 0 6px;
		color: var(--color-heading);
		font-weight: 600;
	}

	label small {
		display: inline;
		margin-left: 0.3em;
	}

	fieldset button {
		justify-self: start;
	}

	fieldset p {
		margin: 0;
	}
</style>
