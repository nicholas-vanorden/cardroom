/** Integer cents as dollars to type into a form, e.g. 50050 → "500.50", 30000 → "300". */
export function dollarsInput(cents: number | null): string {
	if (cents === null) return '';
	return (cents / 100).toFixed(cents % 100 === 0 ? 0 : 2);
}

/** Formats integer cents as dollars, e.g. 6050 → "$60.50", 6000 → "$60". */
export function formatDollars(cents: number): string {
	const dollars = cents / 100;
	const digits = Number.isInteger(dollars) ? 0 : 2;
	return `$${dollars.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}
