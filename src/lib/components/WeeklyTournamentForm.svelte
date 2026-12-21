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
	{#if errors[field]}<span class="field-error" id="{field}-error">{errors[field]}</span>{/if}
{/snippet}

<form method="POST" action="?/save" class="weekly-form" novalidate>
	{#if Object.keys(errors).length > 0}
		<p class="message error summary" role="alert">Please fix the highlighted fields.</p>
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
		grid-template-columns: minmax(0, 1fr);
		gap: 20px;
		max-width: 40rem;
		padding: 22px;
		border: 1px solid var(--color-border);
		border-radius: var(--radius-lg);
		background: var(--color-surface);
	}

	label {
		display: grid;
		gap: 6px;
		font-size: 16px;
		font-weight: 600;
	}

	input,
	select,
	textarea {
		font-weight: 400;
	}

	.hint {
		font-size: 15px;
	}

	.summary {
		margin: 0;
		background: var(--color-bg); /* stands out on the form's surface */
	}

	button {
		justify-self: start;
	}

	@media (max-width: 640px) {
		.weekly-form {
			padding: 18px 16px;
		}
	}
</style>
