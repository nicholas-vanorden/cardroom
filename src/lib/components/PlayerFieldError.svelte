<!--
	An admin form field's error. When it is about another Player (one who already has the email or
	name entered), their name in the message links to their page, or, given `onpick`, is a button
	that picks them instead.
-->
<script lang="ts">
	import type { Player } from '#lib/server/cardroom/index.ts';

	let {
		message,
		player,
		onpick,
		id
	}: {
		/** The error; nothing is shown without one. */
		message?: string;
		/** The other Player the error names. */
		player?: Player;
		onpick?: (player: Player) => void;
		id?: string;
	} = $props();

	let name = $derived(player ? `${player.firstName} ${player.lastName}` : '');
	let at = $derived(player && message ? message.indexOf(name) : -1);
</script>

{#if message}
	<span class="field-error" {id}>
		{#if player && at >= 0}{message.slice(0, at)}{#if onpick}<button
					type="button"
					class="link"
					onclick={() => onpick(player)}>{name}</button
				>{:else}<a href="/admin/players/{player.id}">{name}</a>{/if}{message.slice(at + name.length)}{:else}{message}{/if}
	</span>
{/if}

<style>
	.field-error {
		display: block;
		margin-top: 4px;
	}

	a,
	button {
		color: inherit;
		font-weight: 700;
		text-decoration: underline;
	}
</style>
