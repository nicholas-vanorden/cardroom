-- The chips a Rebuy buys (#12). Set separately from the starting chips, which may include
-- Dealer Appreciation chips. NULL when Rebuys aren't offered, and set only with a Rebuy price.
-- (Rows from before this migration may have a Rebuy price without chips; the admin form asks
-- for them the next time the Tournament is edited.)
ALTER TABLE tournaments ADD COLUMN rebuy_chips INTEGER
	CHECK (rebuy_chips IS NULL OR (rebuy_chips > 0 AND rebuy_price_cents IS NOT NULL));
