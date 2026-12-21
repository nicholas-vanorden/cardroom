# QR codes are drawn on the server as SVG by a small library, and the PNG is made in the browser

A Tournament's Flyer carries a QR code to its register page. The server draws it as an inline SVG with `uqr`, a small QR encoder with no dependencies (MIT, about 27 KB of JavaScript) that uses no Node built-ins and no canvas, so it runs in the Workers runtime. `src/lib/server/qr.ts` turns the library's module grid into one SVG path of black modules on a white square, with a 4-module quiet zone. It is the app's first runtime dependency. The "Download QR code" button makes the PNG in the browser: it draws that same SVG onto a canvas at a whole number of pixels per module, about 1024px across, and saves it.

## Considered Options

- **Writing our own QR encoder.** Reed-Solomon error correction, masking and version selection are a lot of easy-to-get-wrong code to own for one feature.
- **`qrcode` (node-qrcode).** Popular, but larger, and it pulls in several dependencies of its own for PNG output and its command line.
- **A QR image service, such as a chart API.** It sends our URLs to a third party and makes the Flyer depend on someone else's uptime.
- **Drawing the QR code in the browser.** The Flyer would show nothing until the script ran, and printing before then would leave the code out.
- **Making the PNG on the server.** It would need a PNG encoder in the Worker, and a second route, for a download the browser can make from the SVG it already has.

## Consequences

- The SVG prints sharp at any size, and the Flyer works without JavaScript; only the download needs it.
- The PNG download needs a browser with canvas, which every current one has.
- Custom colours or a logo inside the QR code would mean changing `qrCodeSvg`, and a logo would need a higher error-correction level.
