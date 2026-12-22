# Players who chop a Weekly Tournament split the Points of the places they cover, rounded up, and Weekly Results must number ties the usual way

When `n` Players share place `p` on a Weekly Result, they cover places `p` to `p+n-1`, and each gets the average of the Points for those places, rounded up. Two Players who share 1st each get (10 + 7) / 2 = 8.5, so 9. Giving each of them the full Points for the shared place, as before, handed out more Points than the places were worth and cost the Players below them ground on the Series Leaderboard. Rounding up keeps Points whole and gives the Players in a Chop the benefit of the fraction, as the Card Room asked. So that the places a Chop covers are clear, saving or editing a Weekly Result enforces standard competition ranking: after `n` Players share place `p`, the next place used is at least `p+n` (1, 1, 3). Gaps are allowed. Points are still worked out on read (ADR 0006), now per Weekly Result, since a Chop depends on who else shares the place.

## Considered Options

- **Full Points for a shared place.** The old rule. Simple, but a Chop for 1st gave out two 1sts' worth of Points.
- **Rounding down, or to the nearest Point.** Either keeps Points whole too, but takes the fraction away from the Players who chopped, and rounding to nearest needs a tie-break rule for halves.
- **Storing fractional Points.** Exact, but the Series Leaderboard would show halves and thirds.
- **Inferring the covered places from whatever numbering was entered.** With 1, 1, 2 it's unclear whether the third Player is 2nd or 3rd, so their Points would be a guess. Refusing it, with a message that names the tie, makes the Admin say what they mean.

## Consequences

- Every past Weekly Result, Final Series included, is scored under the new rule as soon as it ships. This was accepted because the site hadn't launched.
- A Weekly Result posted before the rule that numbers a tie the old way (1, 1, 2) still shows, and its Chop is scored over the places it covers. It must be renumbered before it can be saved again.
- A shared 1st still counts as a win for each Player on the Series Leaderboard.
- The numbering rule applies to Weekly Results only. Tournament Results keep their own rules, since a Chop there is about Payouts, not Points.
