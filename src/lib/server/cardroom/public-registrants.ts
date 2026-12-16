import type { RegistrationStatus } from './registrations.ts';

/** The names on a Tournament's public page, each "Firstname Lastname", in order. */
export interface PublicRegistrants {
	confirmed: string[];
	waitlist: string[];
}

/** The public registrant-names operation of the card room domain module. */
export function publicRegistrantOperations(db: D1Database) {
	return {
		/**
		 * The confirmed Players and then the Waitlist of a Published Tournament, each in order,
		 * when its Admin has chosen to show registrant names. Null otherwise (the public page then
		 * shows counts only), and for a Draft or a Cancelled Tournament, whose Registrations are void.
		 */
		async getPublicRegistrants(tournamentId: number): Promise<PublicRegistrants | null> {
			const shown = await db
				.prepare(`SELECT 1 FROM tournaments WHERE id = ? AND status = 'published' AND show_registrant_names = 1`)
				.bind(tournamentId)
				.first();
			if (!shown) return null;

			const { results } = await db
				.prepare(
					`SELECT r.status, p.first_name || ' ' || p.last_name AS name
					FROM registrations r JOIN players p ON p.id = r.player_id
					WHERE r.tournament_id = ? AND r.status IN ('confirmed', 'waitlisted')
					ORDER BY r.created_at, r.id`
				)
				.bind(tournamentId)
				.all<{ status: RegistrationStatus; name: string }>();
			const names = (status: RegistrationStatus) =>
				results.filter((row) => row.status === status).map((row) => row.name);
			return { confirmed: names('confirmed'), waitlist: names('waitlisted') };
		}
	};
}
