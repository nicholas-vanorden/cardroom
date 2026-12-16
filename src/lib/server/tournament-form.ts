import { dollarsInput } from '#lib/money.ts';
import { cardRoomDateTime } from '#lib/time.ts';
import type { Tournament, TournamentFields } from './cardroom/index.ts';

const TEXT_FIELDS = [
	'name',
	'startsAt',
	'registrationDeadline',
	'buyIn',
	'rebuyPrice',
	'rebuyChips',
	'rebuyPeriod',
	'addOnPrice',
	'addOnChips',
	'dealerAppreciationPrice',
	'dealerAppreciationChips',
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
		dealerAppreciationWithRebuys: form.has('dealerAppreciationWithRebuys'),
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
		rebuyChips: '',
		rebuyPeriod: '',
		addOnPrice: '',
		addOnChips: '',
		dealerAppreciationPrice: '',
		dealerAppreciationChips: '',
		dealerAppreciationWithRebuys: false,
		startingChips: '',
		notes: '',
		seatLimit: '',
		showRegistrantNames: false,
		countsTowardLeaderboard: true
	};
}

/** The admin form filled in with a Tournament's current fields, for editing it. */
export function tournamentFormValues(tournament: Tournament): TournamentFields {
	const countInput = (n: number | null) => (n === null ? '' : String(n));
	return {
		name: tournament.name,
		startsAt: cardRoomDateTime(tournament.startsAt),
		registrationDeadline: cardRoomDateTime(tournament.registrationDeadline),
		buyIn: dollarsInput(tournament.buyInCents),
		rebuyPrice: dollarsInput(tournament.rebuyPriceCents),
		rebuyChips: countInput(tournament.rebuyChips),
		rebuyPeriod: tournament.rebuyPeriod ?? '',
		addOnPrice: dollarsInput(tournament.addOnPriceCents),
		addOnChips: countInput(tournament.addOnChips),
		dealerAppreciationPrice: dollarsInput(tournament.dealerAppreciationPriceCents),
		dealerAppreciationChips: countInput(tournament.dealerAppreciationChips),
		dealerAppreciationWithRebuys: tournament.dealerAppreciationWithRebuys,
		startingChips: countInput(tournament.startingChips),
		notes: tournament.notes,
		seatLimit: countInput(tournament.seatLimit),
		showRegistrantNames: tournament.showRegistrantNames,
		countsTowardLeaderboard: tournament.countsTowardLeaderboard
	};
}
