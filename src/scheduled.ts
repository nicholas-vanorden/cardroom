import { createCardRoom } from '#lib/server/cardroom/index.ts';
import { resendSender } from '#lib/server/resend.ts';

/** Resend's free plan sends at most 100 emails a day (ADR 0004). */
const DEFAULT_DAILY_CAP = 100;

/**
 * Sends per run. The Workers free plan allows 50 outbound requests per invocation, and each
 * send is one.
 */
const MAX_SENDS_PER_RUN = 40;

/** The daily cap from configuration, or the default if it's blank or not a whole number. */
function dailyCap(configured: string | undefined): number {
	const cap = Number(configured?.trim() || NaN);
	return Number.isInteger(cap) && cap >= 0 ? cap : DEFAULT_DAILY_CAP;
}

/**
 * The Worker's Cron Trigger handler: prunes the Log (ADR 0009) and delivers the email outbox
 * through Resend (spec #3). Added to the Worker the adapter generates by
 * `vite-plugin-scheduled-handler.ts`.
 */
export async function scheduled(controller: ScheduledController, env: Env): Promise<void> {
	const cardRoom = createCardRoom(env.DB);
	const now = new Date(controller.scheduledTime);
	await cardRoom.pruneLog(now);

	const apiKey = env.RESEND_API_KEY;
	const from = env.EMAIL_FROM.trim();
	const siteUrl = env.SITE_URL.trim();
	const missing = [!apiKey && 'RESEND_API_KEY', !from && 'EMAIL_FROM', !siteUrl && 'SITE_URL'].filter(Boolean);
	if (missing.length > 0) {
		console.warn(`Not sending email: ${missing.join(', ')} not configured.`);
		return;
	}

	const result = await cardRoom.deliverOutbox({
		send: resendSender({ apiKey, from }),
		now,
		dailyCap: dailyCap(env.EMAIL_DAILY_CAP),
		maxSendsPerRun: MAX_SENDS_PER_RUN,
		siteUrl,
		contact: { name: env.WEEKLY_CONTACT_NAME ?? '', number: env.WEEKLY_CONTACT_NUMBER ?? '' }
	});
	if (result.sent > 0 || result.failed > 0) {
		console.log(`Outbox: sent ${result.sent}, failed ${result.failed}.`);
	}
}
