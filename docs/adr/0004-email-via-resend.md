# Player email goes through Resend

Players get emails confirming their registration, giving them a link to cancel, and telling them when they move up from the waitlist. Cloudflare's free tier can only send email to addresses verified ahead of time, so it can't send to arbitrary players. We send through Resend's free plan instead, which allows about 3,000 emails a month and 100 a day. Its daily cap limits how many players a single event can email at once, such as when a large tournament is cancelled.

## Considered Options

- **Cloudflare Email Workers**: can only send to pre-verified destination addresses.
- **No email (cancel link shown on screen only)**: players would lose the link, and waitlist promotions would go unnoticed.
