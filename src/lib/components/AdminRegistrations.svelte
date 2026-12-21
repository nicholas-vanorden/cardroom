<!--
	The Registrations section of the admin Tournament page: the confirmed Registrations and the
	Waitlist in order, with forms to add a Registration (a picked Player or one entered by hand,
	such as a phone-in) and to remove one. Its forms post to the page's `addRegistration` and
	`removeRegistration` actions.
-->
<script lang="ts">
	import PlayerFieldError from '#lib/components/PlayerFieldError.svelte';
	import PlayerPicker from '#lib/components/PlayerPicker.svelte';
	import type { RegistrationMessage } from '#lib/server/admin-registration-form.ts';
	import type {
		Player,
		PlayerClashes,
		PlayerErrors,
		Registration,
		RegistrationFields,
		Tournament
	} from '#lib/server/cardroom/index.ts';

	let {
		tournament,
		registrations,
		message,
		newRegistrant
	}: {
		tournament: Tournament;
		registrations: Registration[];
		/** What the last add or remove did. */
		message?: RegistrationMessage;
		/** What the Admin entered by hand, when it was refused. */
		newRegistrant?: { values: RegistrationFields; errors: PlayerErrors; clashes?: PlayerClashes };
	} = $props();

	let confirmed = $derived(registrations.filter((r) => r.status === 'confirmed'));
	let waitlist = $derived(registrations.filter((r) => r.status === 'waitlisted'));
	let open = $derived(tournament.status === 'published');
	let picked = $state<Player | null>(null);

	const fullName = (p: Player) => `${p.firstName} ${p.lastName}`;

	/** "confirmed" or "number 2 on the Waitlist". */
	const standing = (m: { status: string; waitlistPosition: number | null }) =>
		m.status === 'confirmed' ? 'confirmed' : `number ${m.waitlistPosition} on the Waitlist`;

	function confirmRemove(registration: Registration) {
		return (event: SubmitEvent) => {
			const which = registration.status === 'confirmed' ? 'confirmed seat' : 'Waitlist spot';
			if (!confirm(`Remove ${fullName(registration.player)}'s ${which}?`)) event.preventDefault();
		};
	}
</script>

<section class="registrations">
	<h2>Registrations</h2>

	{#if message?.kind === 'error'}
		<p class="message error" role="alert">{message.text}</p>
	{:else if message?.kind === 'added'}
		<p class="message success" role="status">{message.name} is {standing(message)}.</p>
	{:else if message?.kind === 'already registered'}
		<p class="message error" role="alert">{message.name} is already {standing(message)}.</p>
	{:else if message?.kind === 'removed'}
		<div class="message success" role="status">
			<p>Removed {message.name}.</p>
			{#each message.promoted as player (player.id)}
				<p>
					<strong>{fullName(player)}</strong> moved up from the Waitlist to a confirmed seat.
					{#if player.email}
						They'll be emailed.
					{:else}
						They have no email address, so let them know{#if player.phone}: {player.phone}{/if}.
					{/if}
				</p>
			{/each}
		</div>
	{/if}

	{#if tournament.status === 'cancelled'}
		<p>This Tournament is cancelled, so these Registrations are void.</p>
	{:else if tournament.status === 'draft'}
		<p>A Draft takes no Registrations. Publish it first.</p>
	{/if}

	<h3>Confirmed ({confirmed.length} of {tournament.seatLimit} seats)</h3>
	{@render list(confirmed)}

	<h3>Waitlist ({waitlist.length})</h3>
	{@render list(waitlist)}

	{#if open}
		<h3>Add a Registration</h3>
		<p class="hint">
			Admins can add Registrations at any time, even after online registration closes. A Player with
			an email address is sent the usual confirmation, with a link to cancel.
		</p>

		<div class="add">
			<form method="POST" action="?/addRegistration" class="card">
				<h4>An existing Player</h4>
				{#if picked}
					<input type="hidden" name="playerId" value={picked.id} />
					<input type="hidden" name="name" value={fullName(picked)} />
					<p class="picked">
						<strong>{fullName(picked)}</strong>
						{#if picked.email}<small>{picked.email}</small>{/if}
						<button type="button" class="link" onclick={() => (picked = null)}>Change</button>
					</p>
					{@render overSeatLimit()}
					<button type="submit">Register {fullName(picked)}</button>
				{:else}
					<PlayerPicker
						allowNew={false}
						exclude={registrations.map((r) => r.player.id)}
						onpick={(player) => (picked = player)}
					/>
				{/if}
			</form>

			<form method="POST" action="?/addRegistration" class="card">
				<h4>A new Player, or one entered by email</h4>
				<p class="hint">If the email matches a Player, it's them, with their name updated, and their phone too if you enter one.</p>
				{@render field('firstName', 'First name')}
				{@render field('lastName', 'Last name/initial')}
				{@render field('email', 'Email', 'email', true)}
				{@render field('phone', 'Phone', 'tel', true)}
				{@render overSeatLimit()}
				<button type="submit">Add Registration</button>
			</form>
		</div>
	{/if}
</section>

{#snippet list(items: Registration[])}
	{#if items.length === 0}
		<p class="hint">None.</p>
	{:else}
		<div class="scroll-x">
			<table>
				<thead>
					<tr>
						<th scope="col" class="number">#</th>
						<th scope="col">Name</th>
						<th scope="col">Email</th>
						<th scope="col">Phone</th>
						{#if open}<th scope="col"><span class="visually-hidden">Remove</span></th>{/if}
					</tr>
				</thead>
				<tbody>
					{#each items as registration, i (registration.id)}
						<tr>
							<td class="number">{i + 1}</td>
							<td><a href="/admin/players/{registration.player.id}">{fullName(registration.player)}</a></td>
							<td>{registration.player.email ?? '—'}</td>
							<td>{registration.player.phone ?? '—'}</td>
							{#if open}
								<td>
									<form method="POST" action="?/removeRegistration" onsubmit={confirmRemove(registration)}>
										<input type="hidden" name="registrationId" value={registration.id} />
										<input type="hidden" name="name" value={fullName(registration.player)} />
										<button type="submit" class="compact danger">Remove</button>
									</form>
								</td>
							{/if}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
{/snippet}

{#snippet overSeatLimit()}
	<label class="check">
		<input type="checkbox" name="overSeatLimit" />
		Confirm even if the Seat Limit is reached
	</label>
{/snippet}

{#snippet field(name: keyof RegistrationFields, label: string, type = 'text', optional = false)}
	<label>
		<span>{label}{#if optional} <small>(optional)</small>{/if}</span>
		<input
			{type}
			{name}
			value={newRegistrant?.values[name] ?? ''}
			required={!optional}
			aria-invalid={!!newRegistrant?.errors[name]}
		/>
		<PlayerFieldError
			message={newRegistrant?.errors[name]}
			player={name === 'lastName' || name === 'email' ? newRegistrant?.clashes?.[name] : undefined}
		/>
	</label>
{/snippet}

<style>
	.registrations {
		margin: 40px 0;
	}

	.message p {
		margin: 4px 0;
	}

	h3 {
		margin-top: 28px;
	}

	td {
		vertical-align: middle;
	}

	/* Email and phone: keep each on one line; a wide table scrolls instead. */
	td:nth-child(3),
	td:nth-child(4) {
		white-space: nowrap;
	}

	td:last-child form {
		display: flex;
		justify-content: flex-end;
	}

	.add {
		display: grid;
		gap: 20px;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));
		align-items: start;
	}

	.card {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 14px;
		min-width: 0;
	}

	.card h4,
	.card p {
		margin: 0;
	}

	.picked {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 4px 12px;
	}

	label {
		display: grid;
		gap: 6px;
		font-size: 16px;
		font-weight: 600;
	}

	label.check {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: var(--touch-link);
		font-weight: 500;
	}

	input {
		font-weight: 400;
	}

	button[type='submit']:not(.compact) {
		justify-self: start;
	}

	small {
		margin-left: 0.3em;
		color: var(--color-text-label);
		font-size: 15px;
		font-weight: 400;
	}

	.hint {
		font-size: 15px;
	}
</style>
