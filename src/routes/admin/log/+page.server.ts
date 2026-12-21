import { cardRoom } from '#lib/server/card-room.ts';
import type { LogCursor, LogKind } from '#lib/server/cardroom/index.ts';
import type { PageServerLoad } from './$types';

/** Entries on one page of the Log. */
const PAGE_SIZE = 50;

const KINDS: readonly LogKind[] = ['admin', 'player', 'system'];

/** A page cursor as it appears in the URL: the entry's time, then its id, e.g. "2026-12-01T18:00:00.000Z_42". */
function parseCursor(text: string | null): LogCursor | undefined {
	if (!text) return undefined;
	const split = text.lastIndexOf('_');
	const at = text.slice(0, split);
	const id = Number(text.slice(split + 1));
	if (split < 0 || !Number.isInteger(id) || Number.isNaN(Date.parse(at))) return undefined;
	return { at, id };
}

function formatCursor(cursor: LogCursor): string {
	return `${cursor.at}_${cursor.id}`;
}

/** The Log, newest first, filtered by `?kind=`, `?problems` (warnings and errors only) and `?q=`. */
export const load: PageServerLoad = async ({ url }) => {
	const params = url.searchParams;
	const kindParam = params.get('kind');
	const kind = KINDS.find((k) => k === kindParam);
	const problemsOnly = params.has('problems');
	const query = params.get('q') ?? '';

	const page = await cardRoom().listLog({
		kind,
		minLevel: problemsOnly ? 'warning' : undefined,
		query,
		before: parseCursor(params.get('before')),
		after: parseCursor(params.get('after')),
		limit: PAGE_SIZE
	});

	/** This listing's address with the given cursor, keeping its filters. */
	function pageHref(name: 'before' | 'after', cursor: LogCursor | null): string | null {
		if (!cursor) return null;
		const next = new URLSearchParams();
		if (kind) next.set('kind', kind);
		if (problemsOnly) next.set('problems', '1');
		if (query.trim()) next.set('q', query);
		next.set(name, formatCursor(cursor));
		return `?${next}`;
	}

	return {
		filters: { kind: kind ?? '', problemsOnly, query },
		entries: page.entries,
		olderHref: pageHref('before', page.older),
		newerHref: pageHref('after', page.newer)
	};
};
