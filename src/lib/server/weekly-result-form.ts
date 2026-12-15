import type { WeeklyResultFields } from './cardroom/index.ts';

/**
 * Reads the admin Weekly Result form. Each Player on the list is a `player` field (their Player
 * ID), and their place is `place.<playerId>`, blank for "None".
 */
export function readWeeklyResultForm(form: FormData): WeeklyResultFields {
	const text = (name: string) => {
		const value = form.get(name);
		return typeof value === 'string' ? value : '';
	};
	return {
		weeklyTournamentId: text('weeklyTournamentId'),
		date: text('date'),
		players: form
			.getAll('player')
			.map(Number)
			.filter(Number.isInteger)
			.map((playerId) => ({ playerId, place: text(`place.${playerId}`) }))
	};
}
