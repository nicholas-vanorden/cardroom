import { fail, type RequestEvent } from '@sveltejs/kit';
import { actingAdmin } from './acting-admin.ts';
import { cardRoom } from './card-room.ts';
import type {
	AdminRegistrant,
	Player,
	PlayerClashes,
	PlayerErrors,
	RegistrationFields,
	RegistrationStatus
} from './cardroom/index.ts';
import { tournamentIdParam } from './tournament-id.ts';

/** Where a Player's Registration stands. `waitlistPosition` is null when confirmed. */
interface Standing {
	name: string;
	status: RegistrationStatus;
	waitlistPosition: number | null;
}

/** What the admin Tournament page says after an Admin adds or removes a Registration. */
export type RegistrationMessage =
	| ({ kind: 'added' | 'already registered' } & Standing)
	| { kind: 'removed'; name: string; promoted: Player[] }
	| { kind: 'error'; text: string };

const text = (form: FormData, name: string) => {
	const value = form.get(name);
	return typeof value === 'string' ? value : '';
};

/** A whole number from a form field, or 0, which is no row's ID. */
function idField(form: FormData, name: string): number {
	const id = Number(text(form, name));
	return Number.isInteger(id) ? id : 0;
}

/** Reads who the Admin is registering: a picked Player's ID, or a Player entered by hand. */
function readRegistrant(form: FormData): AdminRegistrant {
	if (text(form, 'playerId') !== '') return { playerId: idField(form, 'playerId') };
	return {
		firstName: text(form, 'firstName'),
		lastName: text(form, 'lastName'),
		email: text(form, 'email'),
		phone: text(form, 'phone')
	};
}

/** The form action that adds a Registration to the Tournament in the route. */
export async function addRegistrationAction({ params, request, locals }: RequestEvent<{ id: string }>) {
	const form = await request.formData();
	const registrant = readRegistrant(form);
	const name =
		'playerId' in registrant ? text(form, 'name') : `${registrant.firstName.trim()} ${registrant.lastName.trim()}`;
	const result = await cardRoom().addRegistration(
		tournamentIdParam(params.id),
		registrant,
		{ overSeatLimit: form.get('overSeatLimit') === 'on' },
		new Date(),
		actingAdmin(locals)
	);

	switch (result.outcome) {
		case 'confirmed':
		case 'waitlisted': {
			const waitlistPosition = result.outcome === 'waitlisted' ? result.waitlistPosition : null;
			const message: RegistrationMessage = { kind: 'added', name, status: result.outcome, waitlistPosition };
			return { registrations: message };
		}
		case 'already registered': {
			const { status, waitlistPosition } = result;
			const message: RegistrationMessage = { kind: 'already registered', name, status, waitlistPosition };
			return { registrations: message };
		}
		case 'invalid': {
			const values: RegistrationFields = 'playerId' in registrant ? emptyFields : registrant;
			const errors: PlayerErrors = result.errors;
			const clashes: PlayerClashes = result.clashes ?? {};
			return fail(400, { newRegistrant: { values, errors, clashes } });
		}
		case 'closed':
			return fail(400, { registrations: errorMessage('Registrations can only be added to a Published Tournament.') });
		case 'player not found':
			return fail(400, { registrations: errorMessage('That Player no longer exists. Search for them again.') });
	}
}

/** The form action that removes a Registration from the Tournament in the route. */
export async function removeRegistrationAction({ params, request, locals }: RequestEvent<{ id: string }>) {
	const form = await request.formData();
	const result = await cardRoom().removeRegistration(
		tournamentIdParam(params.id),
		idField(form, 'registrationId'),
		new Date(),
		actingAdmin(locals)
	);

	switch (result.outcome) {
		case 'removed': {
			const message: RegistrationMessage = { kind: 'removed', name: text(form, 'name'), promoted: result.promoted };
			return { registrations: message };
		}
		case 'already cancelled':
			return fail(400, { registrations: errorMessage('That Registration was already removed or cancelled.') });
		case 'tournament cancelled':
			return fail(400, { registrations: errorMessage("This Tournament is cancelled, so its Registrations are already void.") });
		case 'not found':
			return fail(404, { registrations: errorMessage('That Registration was not found.') });
	}
}

const emptyFields: RegistrationFields = { firstName: '', lastName: '', email: '', phone: '' };

function errorMessage(text: string): RegistrationMessage {
	return { kind: 'error', text };
}
