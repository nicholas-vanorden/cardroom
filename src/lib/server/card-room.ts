import { env } from 'cloudflare:workers';
import { createCardRoom } from './cardroom/index.ts';

/** The card room's domain operations, over the app's D1 database. */
export function cardRoom() {
	return createCardRoom(env.DB);
}
