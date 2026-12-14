import type { WeeklyTournamentFields } from './cardroom/index.ts';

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
