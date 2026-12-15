import type { EmailSender } from './cardroom/index.ts';

const RESEND_EMAILS_URL = 'https://api.resend.com/emails';

/**
 * Resend allows a few API requests a second, so sends are spaced at least this far apart.
 * https://resend.com/docs/api-reference/introduction#rate-limit
 */
const MIN_INTERVAL_MS = 600;

/**
 * An email sender that delivers through Resend's HTTP API (ADR 0004). A thin adapter: it
 * holds no business rules, and throws with Resend's explanation when an email isn't accepted.
 */
export function resendSender({ apiKey, from }: { apiKey: string; from: string }): EmailSender {
	let lastRequestAt = 0;

	return async (email) => {
		const wait = lastRequestAt + MIN_INTERVAL_MS - Date.now();
		if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
		lastRequestAt = Date.now();

		const response = await fetch(RESEND_EMAILS_URL, {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${apiKey}`,
				'Content-Type': 'application/json',
				// Resend drops a repeat of the same key within 24 hours, so a retry after a lost
				// response can't send the email twice.
				'Idempotency-Key': email.idempotencyKey
			},
			body: JSON.stringify({ from, to: [email.to], subject: email.subject, text: email.text })
		});
		if (response.ok) return;

		const body = await response.text();
		let message = body;
		try {
			message = (JSON.parse(body) as { message?: string }).message ?? body;
		} catch {
			// not JSON; keep the raw text
		}
		throw new Error(`Resend responded ${response.status}: ${message}`.slice(0, 1000));
	};
}
