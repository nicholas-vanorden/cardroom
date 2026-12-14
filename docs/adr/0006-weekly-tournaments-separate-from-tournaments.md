# Weekly Tournaments are their own model, and a Weekly Result joins the Series current when it is posted

Weekly Tournaments are not stored as Tournaments with registration, buy-ins and payouts switched off. They share only Player records with Tournaments. A Weekly Tournament is a recurring slot (day and time), not a dated event. It has no online Registration and tracks no money, and its standings are Points within a Series rather than Payouts. Folding it into Tournaments would have meant nullable money fields, a flag on every Tournament query, and a dated row per week that nobody publishes. Separately, a Weekly Result belongs to whichever Series is current when it is first posted, not to the Series whose dates cover it. This matches how the Card Room runs Series, with an Admin ending one whenever they choose, and it avoids storing date boundaries for each Series.

## Consequences

- If an Admin ends a Series and then posts a Weekly Result for a date before the end, that result starts the next Series. They can avoid this by reopening the Series first, which is allowed until a newer Series exists.
- Editing a Weekly Result never moves it to another Series.
- Points are calculated from a table in code each time they're shown, so changing the table changes the Points of past Series too.
