<script lang="ts">
	import type { RegistrationErrors, RegistrationFields } from '#lib/server/cardroom/index.ts';

	let {
		values,
		errors = {},
		turnstileSiteKey
	}: {
		values?: RegistrationFields;
		errors?: RegistrationErrors;
		turnstileSiteKey: string;
	} = $props();

	const describedBy = (field: keyof RegistrationFields) => (errors[field] ? `${field}-error` : undefined);
</script>

<svelte:head>
	<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>
</svelte:head>

{#snippet error(field: keyof RegistrationFields)}
	{#if errors[field]}<span class="field-error" id="{field}-error">{errors[field]}</span>{/if}
{/snippet}

<form method="POST" action="?/register" class="registration-form" novalidate>
	{#if Object.keys(errors).length > 0}
		<p class="message error summary" role="alert">Please fix the highlighted fields.</p>
	{/if}

	<div class="names">
		<label>
			<span>First name</span>
			<input
				name="firstName"
				autocomplete="given-name"
				value={values?.firstName ?? ''}
				required
				aria-invalid={!!errors.firstName}
				aria-describedby={describedBy('firstName')}
			/>
			{@render error('firstName')}
		</label>
		<label>
			<span>Last name/initial</span>
			<input
				name="lastName"
				autocomplete="family-name"
				value={values?.lastName ?? ''}
				required
				aria-invalid={!!errors.lastName}
				aria-describedby={describedBy('lastName')}
			/>
			{@render error('lastName')}
		</label>
	</div>

	<label>
		<span>Email</span>
		<input
			type="email"
			name="email"
			autocomplete="email"
			value={values?.email ?? ''}
			required
			aria-invalid={!!errors.email}
			aria-describedby={describedBy('email')}
		/>
		{@render error('email')}
	</label>

	<label>
		<span>Phone <span class="hint">(optional)</span></span>
		<input type="tel" name="phone" autocomplete="tel" value={values?.phone ?? ''} />
	</label>

	<p class="privacy">
		Your name may appear on this tournament's public registration list and in its results.
	</p>

	<div class="cf-turnstile" data-sitekey={turnstileSiteKey} data-theme="dark"></div>

	<button type="submit">Register</button>
</form>

<style>
	.registration-form {
		display: flex;
		flex-direction: column;
		gap: 16px;
		margin: 0;
	}

	.names {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 16px;
	}

	label {
		display: flex;
		flex-direction: column;
		gap: 6px;
		min-width: 0;
		color: var(--color-text);
		font-size: 16px;
		font-weight: 600;
	}

	input {
		width: 100%;
		font-weight: 400;
	}

	input[aria-invalid='true'] {
		border: 2px solid var(--color-red-hover);
	}

	/* A dark chip, so the error colour stays readable on the red felt. */
	.field-error {
		align-self: flex-start;
		padding: 3px 10px;
		border-radius: var(--radius-xs);
		background: var(--color-felt-inset);
		color: var(--color-red-hover);
		font-size: 15px;
		font-weight: 600;
	}

	.summary {
		margin: 0;
	}

	.privacy {
		margin: 0;
		color: var(--color-text-on-felt);
		font-size: 15px;
		line-height: 1.5;
	}

	.cf-turnstile {
		min-height: 65px;
	}

	button {
		width: 100%;
		min-height: 52px;
		font-size: 19px;
	}

	@media (max-width: 640px) {
		.names {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
