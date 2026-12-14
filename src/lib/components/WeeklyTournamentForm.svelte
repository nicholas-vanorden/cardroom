<script lang="ts">
	import type { WeeklyTournamentFields } from '#lib/server/cardroom/index.ts';
	import { DAYS_OF_WEEK } from '#lib/weekly.ts';

	let {
		values,
		errors = {},
		submitLabel
	}: {
		values: WeeklyTournamentFields;
		errors?: Partial<Record<keyof WeeklyTournamentFields, string>>;
		submitLabel: string;
	} = $props();
</script>

{#snippet error(field: keyof WeeklyTournamentFields)}
	{#if errors[field]}<span class="error" id="{field}-error">{errors[field]}</span>{/if}
{/snippet}

<form method="POST" action="?/save" class="weekly-form" novalidate>
	{#if Object.keys(errors).length > 0}
		<p class="summary" role="alert">Please fix the highlighted fields.</p>
	{/if}

	<label>
		Name
		<input name="name" value={values.name} required aria-invalid={!!errors.name} />
		{@render error('name')}
	</label>

	<label>
		Day of the week
		<select name="dayOfWeek" value={values.dayOfWeek} aria-invalid={!!errors.dayOfWeek}>
			<option value="" disabled>Choose a day</option>
			{#each DAYS_OF_WEEK as day, index (day)}
				<option value={String(index)}>{day}</option>
			{/each}
		</select>
		{@render error('dayOfWeek')}
	</label>

	<label>
		Start time (Mountain time)
		<input
			type="time"
			name="startTime"
			value={values.startTime}
			required
			aria-invalid={!!errors.startTime}
		/>
		{@render error('startTime')}
	</label>

	<label>
		Note
		<textarea name="note" rows="3">{values.note}</textarea>
		<span class="hint">Optional. Shown on the public Weekly Tournaments page.</span>
	</label>

	<button type="submit">{submitLabel}</button>
</form>

<style>
	.weekly-form {
		display: grid;
		gap: 1rem;
		max-width: 36rem;
	}
	label {
		display: grid;
		gap: 0.25rem;
	}
	input,
	select,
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
