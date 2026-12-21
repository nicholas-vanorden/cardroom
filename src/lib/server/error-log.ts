import type { NewLogEntry } from './cardroom/index.ts';

/** Route parameters that are secrets, and never written to the Log. */
const SECRET_PARAMS = ['token'];

/** The longest message an error entry gets. */
const MAX_MESSAGE_LENGTH = 500;

/** The request an error happened in, as far as the Log needs it. */
export interface ErroredRequest {
	method: string;
	pathname: string;
	params: Partial<Record<string, string>>;
}

/** The request's path, with any secret parameter (a cancel token) replaced by its name. */
function loggedPath({ pathname, params }: ErroredRequest): string {
	let path = pathname;
	for (const name of SECRET_PARAMS) {
		const value = params[name];
		if (value) path = path.replaceAll(encodeURIComponent(value), `[${name}]`).replaceAll(value, `[${name}]`);
	}
	return path;
}

/**
 * Records an unexpected server error in the Log: the method, path and error message, but never
 * the stack. A failure to record it is only written to the console, so the error page still shows.
 */
export async function logServerError(
	record: (entry: NewLogEntry) => Promise<void>,
	error: unknown,
	request: ErroredRequest,
	now: Date
): Promise<void> {
	const detail = error instanceof Error ? error.message : String(error);
	let message = `Server error on ${request.method} ${loggedPath(request)}: ${detail}`;
	if (message.length > MAX_MESSAGE_LENGTH) message = `${message.slice(0, MAX_MESSAGE_LENGTH - 1)}…`;
	try {
		await record({ at: now, kind: 'system', level: 'error', message });
	} catch (e) {
		console.error("Couldn't record a server error in the Log:", e);
	}
}
