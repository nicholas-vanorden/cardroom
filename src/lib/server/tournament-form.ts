import type { TournamentFields } from './cardroom/index.ts';

const TEXT_FIELDS = [
	'name',
	'startsAt',
	'registrationDeadline',
	'buyIn',
	'rebuyPrice',
	'rebuyPeriod',
	'addOnPrice',
	'addOnChips',
	'startingChips',
	'notes',
	'seatLimit'
] as const;

/** Reads the admin Tournament form. Checkboxes are present only when ticked. */
export function readTournamentForm(form: FormData): TournamentFields {
	const text = (name: string) => {
		const value = form.get(name);
		return typeof value === 'string' ? value : '';
	};
	const fields = Object.fromEntries(TEXT_FIELDS.map((name) => [name, text(name)])) as Record<
		(typeof TEXT_FIELDS)[number],
		string
	>;
	return {
		...fields,
		showRegistrantNames: form.has('showRegistrantNames'),
		countsTowardLeaderboard: form.has('countsTowardLeaderboard')
	};
}

/** A blank form for a new Tournament. */
export function blankTournamentFields(): TournamentFields {
	return {
		name: '',
		startsAt: '',
		registrationDeadline: '',
		buyIn: '',
		rebuyPrice: '',
		rebuyPeriod: '',
		addOnPrice: '',
		addOnChips: '',
		startingChips: '',
		notes: '',
		seatLimit: '',
		showRegistrantNames: false,
		countsTowardLeaderboard: true
	};
}
