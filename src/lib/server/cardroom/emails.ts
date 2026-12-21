import { BRAND_NAME, CITY_STATE } from '#lib/brand.ts';
import { formatDollars } from '#lib/money.ts';
import { formatCardRoomTime } from '#lib/time.ts';
import type { EmailContent } from './outbox.ts';

/** An email's subject and plain-text body. */
export interface RenderedEmail {
	subject: string;
	text: string;
}

/**
 * Who Players can call or text with questions, since replies to email aren't read: the
 * Weekly Tournament contact. Either part may be blank.
 */
export interface ReplyContact {
	name: string;
	number: string;
}

const SIGN_OFF = `${BRAND_NAME}, ${CITY_STATE}`;

/** The closing paragraphs: the sign-off, then who to contact instead of replying, if anyone. */
function closing(contact: ReplyContact | undefined): string[][] {
	const name = contact?.name.trim();
	const number = contact?.number.trim();
	if (!name || !number) return [[SIGN_OFF]];
	return [[SIGN_OFF], [`Replies to this address aren't read. Questions? Call or text ${name} at ${number}.`]];
}

/**
 * Renders an outbox email as plain text, with times in the Card Room's (Mountain) time.
 * `siteUrl` is the site's public base URL, which links are built on. The email ends with
 * `contact`, unless either part of it is blank.
 */
export function renderEmail(email: EmailContent, siteUrl: string, contact?: ReplyContact): RenderedEmail {
	const base = siteUrl.replace(/\/+$/, '');
	const link = (path: string) => `${base}${path}`;
	const details = (tournamentId: number) => `Tournament details: ${link(`/tournaments/${tournamentId}`)}`;
	const lines = (...paragraphs: string[][]) =>
		[...paragraphs, ...closing(contact)].map((p) => p.join('\n')).join('\n\n');

	switch (email.kind) {
		case 'confirmation': {
			const d = email.data;
			const when = `${d.tournamentName} on ${formatCardRoomTime(d.startsAt)}`;
			if (d.status === 'confirmed') {
				return {
					subject: `You're registered for ${d.tournamentName}`,
					text: lines(
						[`Hi ${d.firstName},`],
						[`You're registered for ${when}. Your seat is confirmed.`],
						[details(d.tournamentId)],
						[
							"Can't make it? Cancel your registration so someone else can have the seat:",
							link(d.cancelPath)
						]
					)
				};
			}
			return {
				subject: `You're on the Waitlist for ${d.tournamentName}`,
				text: lines(
					[`Hi ${d.firstName},`],
					[
						`${when} is full, so you're number ${d.waitlistPosition} on the Waitlist.`,
						"If a seat opens up before registration closes, you'll move up automatically and we'll email you."
					],
					[details(d.tournamentId)],
					['No longer want a spot? Cancel your registration:', link(d.cancelPath)]
				)
			};
		}
		case 'promoted': {
			const d = email.data;
			return {
				subject: `You're in: a seat opened up for ${d.tournamentName}`,
				text: lines(
					[`Hi ${d.firstName},`],
					[
						"A seat opened up and you've moved up from the Waitlist.",
						`Your seat for ${d.tournamentName} on ${formatCardRoomTime(d.startsAt)} is confirmed.`
					],
					[details(d.tournamentId)],
					[
						"Can't make it? Cancel your registration so someone else can have the seat:",
						link(d.cancelPath)
					]
				)
			};
		}
		case 'tournament changed': {
			const d = email.data;
			const was = (now: string, before: string) => (now === before ? now : `${now} (was ${before})`);
			return {
				subject: `${d.tournamentName} has changed`,
				text: lines(
					[`Hi ${d.firstName},`],
					[`${d.tournamentName}, which you're registered for, has changed:`],
					[
						`Starts: ${was(formatCardRoomTime(d.startsAt), formatCardRoomTime(d.previousStartsAt))}`,
						`Buy-in: ${was(formatDollars(d.buyInCents), formatDollars(d.previousBuyInCents))}`
					],
					[details(d.tournamentId)],
					[
						"Can't make it now? Cancel your registration so someone else can have the seat:",
						link(d.cancelPath)
					]
				)
			};
		}
		case 'tournament cancelled': {
			const d = email.data;
			return {
				subject: `Cancelled: ${d.tournamentName}`,
				text: lines(
					[`Hi ${d.firstName},`],
					[
						`${d.tournamentName} on ${formatCardRoomTime(d.startsAt)} has been cancelled and will not be played.`,
						"Your registration is void, and there's nothing you need to do."
					]
				)
			};
		}
	}
}
