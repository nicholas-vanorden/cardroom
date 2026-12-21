/** What an error page says. */
export interface ErrorPageText {
	heading: string;
	detail: string;
}

/** SvelteKit's message for a URL that matches no route. */
const UNMATCHED_ROUTE_MESSAGE = 'Not Found';

/**
 * The heading and text for an error page. Only a 404 passes on the route's own message,
 * such as "Tournament not found". Any other status gets a generic message, so nothing
 * internal (an exception's message, say) reaches the page.
 */
export function errorPageText(status: number, message: string | undefined): ErrorPageText {
	if (status === 404) {
		return {
			heading: 'Page not found',
			detail:
				message && message !== UNMATCHED_ROUTE_MESSAGE
					? message
					: "There's no page at this address."
		};
	}
	return {
		heading: 'Something went wrong',
		detail: "Sorry, we couldn't show this page. Please try again in a moment."
	};
}
