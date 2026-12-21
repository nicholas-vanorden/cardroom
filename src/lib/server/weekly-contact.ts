import { env } from 'cloudflare:workers';

/** Who to call or text to reserve a seat. `dial` is the number as `tel:` and `sms:` links want it. */
export interface WeeklyContact {
	name: string;
	number: string;
	dial: string;
}

/**
 * The Weekly contact, from deployment configuration. Null if either part is missing.
 * `dial` keeps only the digits, and a leading `+`.
 */
export function weeklyContact(): WeeklyContact | null {
	const name = env.WEEKLY_CONTACT_NAME?.trim();
	const number = env.WEEKLY_CONTACT_NUMBER?.trim();
	if (!name || !number) return null;
	const dial = (number.startsWith('+') ? '+' : '') + number.replace(/\D/g, '');
	return { name, number, dial };
}
