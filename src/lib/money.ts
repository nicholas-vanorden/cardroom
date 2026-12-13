/** Formats integer cents as dollars, e.g. 6050 → "$60.50", 6000 → "$60". */
export function formatDollars(cents: number): string {
	const dollars = cents / 100;
	const digits = Number.isInteger(dollars) ? 0 : 2;
	return `$${dollars.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}
