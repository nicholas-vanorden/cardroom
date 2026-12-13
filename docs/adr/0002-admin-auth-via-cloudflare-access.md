# Admin sign-in is handled by Cloudflare Access

The `/admin` pages are protected by Cloudflare Access (Zero Trust, free for up to 50 users). The app has no login code, password storage, or sessions of its own. It trusts the identity Cloudflare Access gives it and refuses admin requests that arrive without one. We chose this so the app holds no admin credentials.

## Consequences

Any route outside `/admin` is public. Never put admin functionality outside the protected path, and check the Access identity on the server as well, in case the Access policy is misconfigured.
