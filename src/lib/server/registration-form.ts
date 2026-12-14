import type { RegistrationFields } from './cardroom/registrations.ts';

/** Reads the public registration form. */
export function readRegistrationForm(form: FormData): RegistrationFields {
	const text = (name: keyof RegistrationFields) => {
		const value = form.get(name);
		return typeof value === 'string' ? value : '';
	};
	return {
		firstName: text('firstName'),
		lastName: text('lastName'),
		email: text('email'),
		phone: text('phone')
	};
}
