import type { Player, PlayerFields } from './cardroom/index.ts';

/** Reads the admin form for editing a Player. */
export function readPlayerForm(form: FormData): PlayerFields {
	const text = (name: keyof PlayerFields) => {
		const value = form.get(name);
		return typeof value === 'string' ? value : '';
	};
	return { firstName: text('firstName'), lastName: text('lastName'), email: text('email'), phone: text('phone') };
}

/** The form for editing a Player, filled in with what they have now. */
export function playerFields(player: Player): PlayerFields {
	return {
		firstName: player.firstName,
		lastName: player.lastName,
		email: player.email ?? '',
		phone: player.phone ?? ''
	};
}
