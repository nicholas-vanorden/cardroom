/** The Card Room's brand, as Players see it on the site and in email. */
export const BRAND_NAME = '93 Poker Room';
export const STREET_ADDRESS = '66161 Hwy 37';
export const CITY_STATE = 'Eureka, MT';

/** A page's `<title>`, such as "Results · 93 Poker Room". */
export function pageTitle(page: string): string {
	return `${page} · ${BRAND_NAME}`;
}
