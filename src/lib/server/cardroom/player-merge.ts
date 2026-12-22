import { formatCalendarDate } from '#lib/weekly.ts';
import { adminEntry, logStatement } from './log.ts';
import { PLAYER_COLUMNS, type PlayerRow } from './players.ts';

export type MergePlayersResult = { ok: true } | { ok: false; error: string };

/** The two Players in a merge, with the full names a refusal shows. */
interface MergePair {
	duplicateId: number;
	survivorId: number;
	duplicateName: string;
	survivorName: string;
}

/**
 * One kind of record held against a Player that a merge must deal with: why it would stop the
 * merge (or null if it wouldn't), and the statements that move it from the duplicate to the
 * survivor. Every kind is checked before anything is written, and every move runs in the same
 * write as deleting the duplicate, so a merge happens completely or not at all.
 */
interface MergedRecords {
	refusal(pair: MergePair): Promise<string | null>;
	moves(pair: MergePair): D1PreparedStatement[];
}

/** The Player-merge operations of the card room domain module. */
export function playerMergeOperations(db: D1Database) {
	/** The name of a Tournament both Players appear in through `table`, if there is one. */
	async function sharedTournament(table: 'entries' | 'registrations', pair: MergePair, ignoreCancelled: boolean) {
		const active = ignoreCancelled ? `AND d.status <> 'cancelled' AND s.status <> 'cancelled'` : '';
		const row = await db
			.prepare(
				`SELECT t.name FROM ${table} d
				JOIN ${table} s ON s.tournament_id = d.tournament_id AND s.player_id = ?
				JOIN tournaments t ON t.id = d.tournament_id
				WHERE d.player_id = ? ${active}
				ORDER BY t.starts_at, t.id
				LIMIT 1`
			)
			.bind(pair.survivorId, pair.duplicateId)
			.first<{ name: string }>();
		return row?.name ?? null;
	}

	const records: MergedRecords[] = [
		// Registrations. Cancelled ones move freely; only one active Registration per Tournament is allowed.
		{
			async refusal(pair) {
				const name = await sharedTournament('registrations', pair, true);
				return name === null
					? null
					: `${pair.duplicateName} and ${pair.survivorName} are both registered for ${name}. Remove one of those Registrations first.`;
			},
			moves: (pair) => [
				db
					.prepare(`UPDATE registrations SET player_id = ? WHERE player_id = ?`)
					.bind(pair.survivorId, pair.duplicateId)
			]
		},

		// Entries. A Player has at most one Entry per Tournament.
		{
			async refusal(pair) {
				const name = await sharedTournament('entries', pair, false);
				return name === null
					? null
					: `${pair.duplicateName} and ${pair.survivorName} both have an Entry in ${name}. Fix that Result first, so only one of them has an Entry.`;
			},
			moves: (pair) => [
				db.prepare(`UPDATE entries SET player_id = ? WHERE player_id = ?`).bind(pair.survivorId, pair.duplicateId)
			]
		},

		// Places on Weekly Results, and with them Points. A Player is on a Weekly Result at most once.
		{
			async refusal(pair) {
				const shared = await db
					.prepare(
						`SELECT w.name, r.date FROM weekly_result_players d
						JOIN weekly_result_players s ON s.weekly_result_id = d.weekly_result_id AND s.player_id = ?
						JOIN weekly_results r ON r.id = d.weekly_result_id
						JOIN weekly_tournaments w ON w.id = r.weekly_tournament_id
						WHERE d.player_id = ?
						ORDER BY r.date, r.id
						LIMIT 1`
					)
					.bind(pair.survivorId, pair.duplicateId)
					.first<{ name: string; date: string }>();
				return shared === null
					? null
					: `${pair.duplicateName} and ${pair.survivorName} are both on the ${shared.name} Weekly Result for ${formatCalendarDate(shared.date)}. Fix that Weekly Result first, so only one of them is on it.`;
			},
			moves: (pair) => [
				db
					.prepare(`UPDATE weekly_result_players SET player_id = ? WHERE player_id = ?`)
					.bind(pair.survivorId, pair.duplicateId)
			]
		}
	];

	return {
		/**
		 * Merges a duplicate Player into a surviving Player: everything recorded against the
		 * duplicate moves to the survivor, and the duplicate is deleted, all in one write. The
		 * survivor keeps their name, email and phone, filling in a missing email or phone from the
		 * duplicate. Refused,
		 * with nothing changed, when the move would give the survivor two of something they can
		 * only have one of.
		 */
		async mergePlayers(
			duplicateId: number,
			survivorId: number,
			now: Date,
			adminEmail: string
		): Promise<MergePlayersResult> {
			if (duplicateId === survivorId) return { ok: false, error: 'Choose a different Player to merge into.' };
			const { results: players } = await db
				.prepare(`SELECT ${PLAYER_COLUMNS} FROM players WHERE id IN (?, ?)`)
				.bind(duplicateId, survivorId)
				.all<PlayerRow>();
			const duplicate = players.find((p) => p.id === duplicateId);
			const survivor = players.find((p) => p.id === survivorId);
			if (!duplicate || !survivor) return { ok: false, error: 'Player not found.' };
			const pair: MergePair = {
				duplicateId,
				survivorId,
				duplicateName: `${duplicate.first_name} ${duplicate.last_name}`,
				survivorName: `${survivor.first_name} ${survivor.last_name}`
			};

			for (const kind of records) {
				const error = await kind.refusal(pair);
				if (error !== null) return { ok: false, error };
			}

			await db.batch([
				...records.flatMap((kind) => kind.moves(pair)),
				db.prepare(`DELETE FROM players WHERE id = ?`).bind(duplicateId),
				// The survivor keeps their own details, but takes the duplicate's email and phone where
				// they have none, so the duplicate's email still finds them when it registers online.
				db
					.prepare(`UPDATE players SET email = coalesce(email, ?), phone = coalesce(phone, ?) WHERE id = ?`)
					.bind(duplicate.email, duplicate.phone, survivorId),
				// Links only the survivor: the duplicate is gone.
				logStatement(
					db,
					adminEntry(now, adminEmail, `Merged Player ${pair.duplicateName} into ${pair.survivorName}`, {
						playerId: survivorId
					})
				)
			]);
			return { ok: true };
		}
	};
}
