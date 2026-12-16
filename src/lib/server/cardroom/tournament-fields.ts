import { fromCardRoomLocal } from '#lib/time.ts';
import type { TournamentFields } from './index.ts';

export type FieldErrors = Partial<Record<keyof TournamentFields, string>>;

/** A Tournament's settings, validated and converted for storage. */
export interface TournamentSettings {
	name: string;
	startsAt: Date;
	registrationDeadline: Date;
	buyInCents: number;
	rebuyPriceCents: number | null;
	rebuyChips: number | null;
	rebuyPeriod: string | null;
	addOnPriceCents: number | null;
	addOnChips: number | null;
	dealerAppreciationPriceCents: number | null;
	dealerAppreciationChips: number | null;
	dealerAppreciationWithRebuys: boolean;
	startingChips: number;
	notes: string;
	seatLimit: number;
	showRegistrantNames: boolean;
	countsTowardLeaderboard: boolean;
}

const ONE_HOUR_MS = 60 * 60 * 1000;

const MONEY = /^\d+(\.\d{1,2})?$/;
const WHOLE_NUMBER = /^\d+$/;
const MONEY_ERROR = 'Enter a dollar amount, like 60 or 60.50.';
const COUNT_ERROR = 'Enter a whole number greater than zero.';

export type Parsed<T> = { value: T | null; error?: string };

/** Dollars ("60", "$60.50", "1,000") to cents. Blank is null. */
export function parseDollars(text: string): Parsed<number> {
	const cleaned = text.trim().replace(/^\$/, '').replaceAll(',', '');
	if (cleaned === '') return { value: null };
	if (!MONEY.test(cleaned)) return { value: null, error: MONEY_ERROR };
	const [whole, fraction = ''] = cleaned.split('.');
	return { value: Number(whole) * 100 + Number(fraction.padEnd(2, '0')) };
}

/** A positive whole number ("20000" or "20,000"). Blank is null. */
export function parseCount(text: string): Parsed<number> {
	const cleaned = text.trim().replaceAll(',', '');
	if (cleaned === '') return { value: null };
	if (!WHOLE_NUMBER.test(cleaned) || Number(cleaned) === 0) return { value: null, error: COUNT_ERROR };
	return { value: Number(cleaned) };
}

/** Validates what an Admin entered for a Tournament. */
export function parseTournamentFields(
	fields: TournamentFields
): { ok: true; settings: TournamentSettings } | { ok: false; errors: FieldErrors } {
	const errors: FieldErrors = {};

	/** Records a field's error, or a "required" error when it's blank. */
	function check<T>(field: keyof TournamentFields, parsed: Parsed<T>, required?: string): T | null {
		if (parsed.error) errors[field] = parsed.error;
		else if (parsed.value === null && required) errors[field] = required;
		return parsed.value;
	}

	const name = fields.name.trim();
	if (name === '') errors.name = 'Enter a name.';

	const startsAt = check('startsAt', { value: fromCardRoomLocal(fields.startsAt) }, 'Enter the date and start time.');
	const buyInCents = check('buyIn', parseDollars(fields.buyIn), 'Enter the Buy-in.');
	const rebuyPriceCents = check('rebuyPrice', parseDollars(fields.rebuyPrice));
	const rebuyChips = check('rebuyChips', parseCount(fields.rebuyChips));
	const addOnPriceCents = check('addOnPrice', parseDollars(fields.addOnPrice));
	const addOnChips = check('addOnChips', parseCount(fields.addOnChips));
	const dealerAppreciationPriceCents = check('dealerAppreciationPrice', parseDollars(fields.dealerAppreciationPrice));
	const dealerAppreciationChips = check('dealerAppreciationChips', parseCount(fields.dealerAppreciationChips));
	const startingChips = check('startingChips', parseCount(fields.startingChips), 'Enter the starting chips.');
	const seatLimit = check('seatLimit', parseCount(fields.seatLimit), 'Enter the Seat Limit.');

	if (!errors.rebuyPrice && !errors.rebuyChips) {
		if (rebuyPriceCents !== null && rebuyChips === null) errors.rebuyChips = 'Enter the Rebuy chips too.';
		if (rebuyPriceCents === null && rebuyChips !== null) errors.rebuyPrice = 'Enter the Rebuy price too.';
	}
	if (!errors.addOnPrice && !errors.addOnChips) {
		if (addOnPriceCents !== null && addOnChips === null) errors.addOnChips = 'Enter the Add-on chips too.';
		if (addOnPriceCents === null && addOnChips !== null) errors.addOnPrice = 'Enter the Add-on price too.';
	}
	if (!errors.dealerAppreciationPrice && !errors.dealerAppreciationChips) {
		if (dealerAppreciationPriceCents !== null && dealerAppreciationChips === null) {
			errors.dealerAppreciationChips = 'Enter the Dealer Appreciation chips too.';
		}
		if (dealerAppreciationPriceCents === null && dealerAppreciationChips !== null) {
			errors.dealerAppreciationPrice = 'Enter the Dealer Appreciation price too.';
		}
	}
	// Offered with Rebuys only on top of the Buy-in offer, and only when there are Rebuys.
	// A field with an error of its own isn't blank, so it doesn't count as not offered here.
	const blank = (...offer: Array<[keyof TournamentFields, unknown]>) =>
		offer.every(([field, value]) => value === null && !errors[field]);
	if (fields.dealerAppreciationWithRebuys) {
		const dealerAppreciationBlank = blank(
			['dealerAppreciationPrice', dealerAppreciationPriceCents],
			['dealerAppreciationChips', dealerAppreciationChips]
		);
		if (dealerAppreciationBlank) {
			errors.dealerAppreciationWithRebuys = 'Enter the Dealer Appreciation price and chips to offer it with Rebuys.';
		} else if (blank(['rebuyPrice', rebuyPriceCents], ['rebuyChips', rebuyChips])) {
			errors.dealerAppreciationWithRebuys =
				"Rebuys aren't offered, so Dealer Appreciation can't be offered with them.";
		}
	}

	let registrationDeadline: Date | null = null;
	if (startsAt) {
		if (fields.registrationDeadline.trim() === '') {
			registrationDeadline = new Date(startsAt.getTime() - ONE_HOUR_MS);
		} else {
			registrationDeadline = fromCardRoomLocal(fields.registrationDeadline);
			if (!registrationDeadline) {
				errors.registrationDeadline =
					'Enter a date and time, or leave blank for one hour before the start.';
			} else if (registrationDeadline > startsAt) {
				errors.registrationDeadline = 'Registration must close at or before the start time.';
			}
		}
	}

	if (Object.keys(errors).length > 0) return { ok: false, errors };

	return {
		ok: true,
		settings: {
			name,
			startsAt: startsAt!,
			registrationDeadline: registrationDeadline!,
			buyInCents: buyInCents!,
			rebuyPriceCents,
			rebuyChips,
			rebuyPeriod: fields.rebuyPeriod.trim() || null,
			addOnPriceCents,
			addOnChips,
			dealerAppreciationPriceCents,
			dealerAppreciationChips,
			dealerAppreciationWithRebuys: fields.dealerAppreciationWithRebuys,
			startingChips: startingChips!,
			notes: fields.notes.trim(),
			seatLimit: seatLimit!,
			showRegistrantNames: fields.showRegistrantNames,
			countsTowardLeaderboard: fields.countsTowardLeaderboard
		}
	};
}

/**
 * The `tournaments` columns an Admin sets. Creating and editing a Tournament write them all, and
 * copying one takes all but the start time and Registration Deadline. A new Tournament field an
 * Admin sets needs its column here and its value in `tournamentColumnValues`.
 */
export const TOURNAMENT_SETTING_COLUMNS = [
	'name',
	'starts_at',
	'registration_deadline',
	'buy_in_cents',
	'rebuy_price_cents',
	'rebuy_chips',
	'rebuy_period',
	'add_on_price_cents',
	'add_on_chips',
	'dealer_appreciation_price_cents',
	'dealer_appreciation_chips',
	'dealer_appreciation_with_rebuys',
	'starting_chips',
	'notes',
	'seat_limit',
	'show_registrant_names',
	'counts_toward_leaderboard'
] as const;

/** The value of each column an Admin sets, from `settings`, as creating and editing write them. */
export function tournamentColumnValues(
	settings: TournamentSettings
): Record<(typeof TOURNAMENT_SETTING_COLUMNS)[number], string | number | null> {
	return {
		name: settings.name,
		starts_at: settings.startsAt.toISOString(),
		registration_deadline: settings.registrationDeadline.toISOString(),
		buy_in_cents: settings.buyInCents,
		rebuy_price_cents: settings.rebuyPriceCents,
		rebuy_chips: settings.rebuyChips,
		rebuy_period: settings.rebuyPeriod,
		add_on_price_cents: settings.addOnPriceCents,
		add_on_chips: settings.addOnChips,
		dealer_appreciation_price_cents: settings.dealerAppreciationPriceCents,
		dealer_appreciation_chips: settings.dealerAppreciationChips,
		dealer_appreciation_with_rebuys: settings.dealerAppreciationWithRebuys ? 1 : 0,
		starting_chips: settings.startingChips,
		notes: settings.notes,
		seat_limit: settings.seatLimit,
		show_registrant_names: settings.showRegistrantNames ? 1 : 0,
		counts_toward_leaderboard: settings.countsTowardLeaderboard ? 1 : 0
	};
}
