import type { WeeklyTournament, WeeklyTournamentFields } from './cardroom/index.ts';

/** Reads the admin Weekly Tournament form. */
export function readWeeklyTournamentForm(form: FormData): WeeklyTournamentFields {
	const text = (name: string) => {
		const value = form.get(name);
		return typeof value === 'string' ? value : '';
	};
	return {
		name: text('name'),
		dayOfWeek: text('dayOfWeek'),
		startTime: text('startTime'),
		note: text('note')
	};
}

/** A blank form for a new Weekly Tournament. */
export function blankWeeklyTournamentFields(): WeeklyTournamentFields {
	return { name: '', dayOfWeek: '', startTime: '', note: '' };
}

/** The form for editing an existing Weekly Tournament, filled in with what it has now. */
export function weeklyTournamentFields(weekly: WeeklyTournament): WeeklyTournamentFields {
	return {
		name: weekly.name,
		dayOfWeek: String(weekly.dayOfWeek),
		startTime: weekly.startTime,
		note: weekly.note
	};
}
