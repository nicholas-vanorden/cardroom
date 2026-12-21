<!--
	The Registrations section of the admin Tournament page: the confirmed Registrations and the
	Waitlist in order, with forms to add a Registration (a picked Player or one entered by hand,
	such as a phone-in) and to remove one. Its forms post to the page's `addRegistration` and
	`removeRegistration` actions.
-->
<script lang="ts">
	import PlayerPicker from '#lib/components/PlayerPicker.svelte';
	import type { RegistrationMessage } from '#lib/server/admin-registration-form.ts';
	import type { Player, PlayerErrors, Registration, RegistrationFields, Tournament } from '#lib/server/cardroom/index.ts';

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
		newRegistrant?: { values: RegistrationFields; errors: PlayerErrors };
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
					<p>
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
				{@render field('lastName', 'Last name')}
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
		<table>
			<thead>
				<tr>
					<th scope="col">#</th>
					<th scope="col">Name</th>
					<th scope="col">Email</th>
					<th scope="col">Phone</th>
					{#if open}<th scope="col"><span class="visually-hidden">Remove</span></th>{/if}
				</tr>
			</thead>
			<tbody>
				{#each items as registration, i (registration.id)}
					<tr>
						<td>{i + 1}</td>
						<td><a href="/admin/players/{registration.player.id}">{fullName(registration.player)}</a></td>
						<td>{registration.player.email ?? '—'}</td>
						<td>{registration.player.phone ?? '—'}</td>
						{#if open}
							<td>
								<form method="POST" action="?/removeRegistration" onsubmit={confirmRemove(registration)}>
									<input type="hidden" name="registrationId" value={registration.id} />
									<input type="hidden" name="name" value={fullName(registration.player)} />
									<button type="submit" class="danger">Remove</button>
								</form>
							</td>
						{/if}
					</tr>
				{/each}
			</tbody>
		</table>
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
		{#if newRegistrant?.errors[name]}<span class="field-error">{newRegistrant.errors[name]}</span>{/if}
	</label>
{/snippet}

<style>
	.registrations {
		margin: 1.5rem 0;
	}
	.message {
		padding: 0.75rem 1rem;
		border-radius: 0.5rem;
	}
	.message p {
		margin: 0.25rem 0;
	}
	.success {
		background: #dcfce7;
	}
	.error {
		background: #fee2e2;
		color: #991b1b;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		background: var(--color-surface);
	}
	th,
	td {
		text-align: left;
		padding: 0.375rem 0.5rem;
		border-bottom: 1px solid #e4e4e7;
	}
	.hint {
		color: #52525b;
	}
	.add {
		display: grid;
		gap: 1rem;
		grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr));
		align-items: start;
	}
	.card {
		display: grid;
		gap: 0.5rem;
		padding: 0.75rem 1rem;
		border: 1px solid #d4d4d8;
		border-radius: 0.5rem;
		background: var(--color-surface);
	}
	.card h4,
	.card p {
		margin: 0;
	}
	label {
		display: grid;
		gap: 0.25rem;
	}
	label.check {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	input:not([type='checkbox']) {
		font: inherit;
		padding: 0.375rem 0.5rem;
		border: 1px solid #a1a1aa;
		border-radius: 0.375rem;
	}
	[aria-invalid='true'] {
		border-color: #b91c1c;
	}
	.field-error {
		font-size: 0.875rem;
		color: #b91c1c;
	}
	button {
		font: inherit;
		cursor: pointer;
	}
	button[type='submit'] {
		justify-self: start;
		padding: 0.4rem 1rem;
		border: 0;
		border-radius: 0.375rem;
		background: #14532d;
		color: white;
	}
	button.danger {
		background: #b91c1c;
		padding: 0.25rem 0.75rem;
	}
	button.link {
		border: 0;
		background: none;
		color: #1d4ed8;
		text-decoration: underline;
		padding: 0;
	}
	small {
		color: #52525b;
	}
	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}
</style>
