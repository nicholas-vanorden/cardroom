-- Dealer Appreciation (#17): an optional extra amount paid with the Buy-in, and with Rebuys when
-- the Tournament allows it, for extra chips. It goes to the dealers, never to the Prize Pool.
-- Money is integer cents.

-- The offer. Price and chips are NULL when it isn't offered and set together when it is. It can
-- be offered with Rebuys only when it's offered at all and Rebuys are too.
ALTER TABLE tournaments ADD COLUMN dealer_appreciation_price_cents INTEGER
	CHECK (dealer_appreciation_price_cents >= 0);
ALTER TABLE tournaments ADD COLUMN dealer_appreciation_chips INTEGER
	CHECK ((dealer_appreciation_chips IS NULL OR dealer_appreciation_chips > 0)
		AND (dealer_appreciation_chips IS NULL) = (dealer_appreciation_price_cents IS NULL));
ALTER TABLE tournaments ADD COLUMN dealer_appreciation_with_rebuys INTEGER NOT NULL DEFAULT 0
	CHECK (dealer_appreciation_with_rebuys = 0
		OR (dealer_appreciation_price_cents IS NOT NULL AND rebuy_price_cents IS NOT NULL));

-- Who paid it: with the Buy-in, and with how many of the Entry's Rebuys (never more than them).
ALTER TABLE entries ADD COLUMN paid_dealer_appreciation INTEGER NOT NULL DEFAULT 0
	CHECK (paid_dealer_appreciation IN (0, 1));
ALTER TABLE entries ADD COLUMN dealer_appreciation_rebuys INTEGER NOT NULL DEFAULT 0
	CHECK (dealer_appreciation_rebuys >= 0 AND dealer_appreciation_rebuys <= rebuys);
