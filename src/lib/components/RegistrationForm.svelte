<script lang="ts">
	import type { RegistrationErrors, RegistrationFields } from '#lib/server/cardroom/registrations.ts';

	let {
		values,
		errors = {},
		turnstileSiteKey
	}: {
		values?: RegistrationFields;
		errors?: RegistrationErrors;
		turnstileSiteKey: string;
	} = $props();
</script>

<svelte:head>
	<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>
</svelte:head>

{#snippet error(field: keyof RegistrationFields)}
	{#if errors[field]}<span class="error" id="{field}-error">{errors[field]}</span>{/if}
{/snippet}

<form method="POST" action="?/register" class="registration-form" novalidate>
	{#if Object.keys(errors).length > 0}
		<p class="summary" role="alert">Please fix the highlighted fields.</p>
	{/if}

	<div class="names">
		<label>
			First name
			<input
				name="firstName"
				autocomplete="given-name"
				value={values?.firstName ?? ''}
				required
				aria-invalid={!!errors.firstName}
			/>
			{@render error('firstName')}
		</label>
		<label>
			Last name
			<input
				name="lastName"
				autocomplete="family-name"
				value={values?.lastName ?? ''}
				required
				aria-invalid={!!errors.lastName}
			/>
			{@render error('lastName')}
		</label>
	</div>

	<label>
		Email
		<input
			type="email"
			name="email"
			autocomplete="email"
			value={values?.email ?? ''}
			required
			aria-invalid={!!errors.email}
		/>
		{@render error('email')}
	</label>

	<label>
		Phone <span class="hint">(optional)</span>
		<input type="tel" name="phone" autocomplete="tel" value={values?.phone ?? ''} />
	</label>

	<p class="notice">
		Your name may appear on this tournament's public registration list and in its results.
	</p>

	<div class="cf-turnstile" data-sitekey={turnstileSiteKey}></div>

	<button type="submit">Register</button>
</form>

<style>
	.registration-form {
		display: grid;
		gap: 0.9rem;
		max-width: 32rem;
	}
	.names {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.9rem;
	}
	label {
		display: grid;
		gap: 0.25rem;
		font-weight: 600;
	}
	input {
		font: inherit;
		font-weight: normal;
		padding: 0.45rem 0.6rem;
		border: 1px solid #a1a1aa;
		border-radius: 0.375rem;
	}
	input[aria-invalid='true'] {
		border-color: #b91c1c;
	}
	.hint {
		font-weight: normal;
		color: #52525b;
	}
	.error {
		font-weight: normal;
		color: #b91c1c;
	}
	.summary {
		margin: 0;
		padding: 0.75rem 1rem;
		border-radius: 0.5rem;
		background: #fee2e2;
		color: #991b1b;
	}
	.notice {
		margin: 0;
		color: #3f3f46;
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
