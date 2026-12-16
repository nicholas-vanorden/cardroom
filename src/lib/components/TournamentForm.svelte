<script lang="ts">
	import type { TournamentFields } from '#lib/server/cardroom/index.ts';

	let {
		values,
		errors = {},
		submitLabel
	}: {
		values: TournamentFields;
		errors?: Partial<Record<keyof TournamentFields, string>>;
		submitLabel: string;
	} = $props();
</script>

{#snippet error(field: keyof TournamentFields)}
	{#if errors[field]}<span class="error" id="{field}-error">{errors[field]}</span>{/if}
{/snippet}

<form method="POST" class="tournament-form" novalidate>
	{#if Object.keys(errors).length > 0}
		<p class="summary" role="alert">Please fix the highlighted fields.</p>
	{/if}

	<label>
		Name
		<input name="name" value={values.name} required aria-invalid={!!errors.name} />
		{@render error('name')}
	</label>

	<fieldset>
		<legend>When (Mountain time)</legend>
		<label>
			Start
			<input
				type="datetime-local"
				name="startsAt"
				value={values.startsAt}
				required
				aria-invalid={!!errors.startsAt}
			/>
			{@render error('startsAt')}
		</label>
		<label>
			Online registration closes
			<input
				type="datetime-local"
				name="registrationDeadline"
				value={values.registrationDeadline}
				aria-invalid={!!errors.registrationDeadline}
			/>
			<span class="hint">Leave blank for one hour before the start.</span>
			{@render error('registrationDeadline')}
		</label>
	</fieldset>

	<fieldset>
		<legend>Buy-in and chips</legend>
		<label>
			Buy-in ($)
			<input name="buyIn" inputmode="decimal" value={values.buyIn} aria-invalid={!!errors.buyIn} />
			{@render error('buyIn')}
		</label>
		<label>
			Starting chips
			<input
				name="startingChips"
				inputmode="numeric"
				value={values.startingChips}
				aria-invalid={!!errors.startingChips}
			/>
			{@render error('startingChips')}
		</label>
	</fieldset>

	<fieldset>
		<legend>Rebuys</legend>
		<label>
			Rebuy price ($)
			<input
				name="rebuyPrice"
				inputmode="decimal"
				value={values.rebuyPrice}
				aria-invalid={!!errors.rebuyPrice}
			/>
			{@render error('rebuyPrice')}
		</label>
		<label>
			Rebuy chips
			<input
				name="rebuyChips"
				inputmode="numeric"
				value={values.rebuyChips}
				aria-invalid={!!errors.rebuyChips}
			/>
			<span class="hint">What a Rebuy buys, which may differ from the starting chips.</span>
			{@render error('rebuyChips')}
		</label>
		<label>
			Rebuy Period
			<input
				name="rebuyPeriod"
				value={values.rebuyPeriod}
				placeholder="Rebuys through the first 2 hours"
			/>
		</label>
		<span class="hint">Leave the price and chips blank if Rebuys aren't offered.</span>
	</fieldset>

	<fieldset>
		<legend>Add-on</legend>
		<label>
			Add-on price ($)
			<input
				name="addOnPrice"
				inputmode="decimal"
				value={values.addOnPrice}
				aria-invalid={!!errors.addOnPrice}
			/>
			{@render error('addOnPrice')}
		</label>
		<label>
			Add-on chips
			<input
				name="addOnChips"
				inputmode="numeric"
				value={values.addOnChips}
				aria-invalid={!!errors.addOnChips}
			/>
			{@render error('addOnChips')}
		</label>
		<span class="hint">Leave both blank if there's no Add-on.</span>
	</fieldset>

	<fieldset>
		<legend>Dealer Appreciation</legend>
		<label>
			Dealer Appreciation price ($)
			<input
				name="dealerAppreciationPrice"
				inputmode="decimal"
				value={values.dealerAppreciationPrice}
				aria-invalid={!!errors.dealerAppreciationPrice}
			/>
			{@render error('dealerAppreciationPrice')}
		</label>
		<label>
			Dealer Appreciation chips
			<input
				name="dealerAppreciationChips"
				inputmode="numeric"
				value={values.dealerAppreciationChips}
				aria-invalid={!!errors.dealerAppreciationChips}
			/>
			{@render error('dealerAppreciationChips')}
		</label>
		<label class="checkbox">
			<input
				type="checkbox"
				name="dealerAppreciationWithRebuys"
				checked={values.dealerAppreciationWithRebuys}
				aria-invalid={!!errors.dealerAppreciationWithRebuys}
			/>
			Also offered with Rebuys
		</label>
		{@render error('dealerAppreciationWithRebuys')}
		<span class="hint">
			Paid with the Buy-in for extra chips; it goes to the dealers, not the Prize Pool. Leave both blank
			if it isn't offered.
		</span>
	</fieldset>

	<fieldset>
		<legend>Seats and settings</legend>
		<label>
			Seat Limit
			<input
				name="seatLimit"
				inputmode="numeric"
				value={values.seatLimit}
				aria-invalid={!!errors.seatLimit}
			/>
			{@render error('seatLimit')}
		</label>
		<label class="checkbox">
			<input type="checkbox" name="showRegistrantNames" checked={values.showRegistrantNames} />
			Show registrant names publicly
		</label>
		<label class="checkbox">
			<input
				type="checkbox"
				name="countsTowardLeaderboard"
				checked={values.countsTowardLeaderboard}
			/>
			Counts toward the Leaderboard
		</label>
	</fieldset>

	<label>
		Notes
		<textarea name="notes" rows="3">{values.notes}</textarea>
	</label>

	<button type="submit">{submitLabel}</button>
</form>

<style>
	.tournament-form {
		display: grid;
		gap: 1rem;
		max-width: 36rem;
	}
	fieldset {
		display: grid;
		gap: 0.75rem;
		border: 1px solid #d4d4d8;
		border-radius: 0.5rem;
		padding: 0.75rem 1rem 1rem;
	}
	legend {
		font-weight: 600;
		padding: 0 0.25rem;
	}
	label {
		display: grid;
		gap: 0.25rem;
	}
	label.checkbox {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	input:not([type='checkbox']),
	textarea {
		font: inherit;
		padding: 0.4rem 0.5rem;
		border: 1px solid #a1a1aa;
		border-radius: 0.375rem;
	}
	[aria-invalid='true'] {
		border-color: #b91c1c;
	}
	.hint {
		font-size: 0.875rem;
		color: #52525b;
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
</style>
