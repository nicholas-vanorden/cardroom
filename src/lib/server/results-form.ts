import type { EntryFields } from './cardroom/index.ts';

/**
 * Reads the admin results form. Each Player who played is ticked as `played` (their Player ID);
 * their Entry's fields are named `<field>.<playerId>`. Rows that aren't ticked are ignored.
 */
export function readResultsForm(form: FormData): EntryFields[] {
	const text = (name: string) => {
		const value = form.get(name);
		return typeof value === 'string' ? value : '';
	};
	return form
		.getAll('played')
		.map(Number)
		.filter(Number.isInteger)
		.map((playerId) => ({
			playerId,
			rebuys: text(`rebuys.${playerId}`),
			tookAddOn: form.has(`addOn.${playerId}`),
			paidDealerAppreciation: form.has(`dealerAppreciation.${playerId}`),
			dealerAppreciationRebuys: text(`dealerAppreciationRebuys.${playerId}`),
			place: text(`place.${playerId}`),
			payout: text(`payout.${playerId}`)
		}));
}
