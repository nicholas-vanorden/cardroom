# 93 Poker Room theme: design reference

Reference material for the 93 Poker Room restyle. These files are not loaded by the app.

- `mockups/`: how the design looks. There are two pages, each shown at desktop (1280px) and phone (390px) width.
  - Weekly Tournaments: `Desktop-weekly-mock.png`, `Phone-weekly-mock.png`
  - Tournament detail and Register: `Register-desktop-mock.png`, `Register-phone-mock.png`
- `reference/`: the markup the mockups were exported from: `weekly.dc.html` and `register.dc.html`.
  - The exact values (colors, font sizes, spacing, radii, shadows, breakpoints) are in their inline `style="..."` attributes and the `<helmet><style>` block.
  - The design tool's runtime (`support.js`, `vendor/`) was left out, so the files don't render in a browser. Use them only to read the values.
  - Each page is one responsive design. The phone mockup is the same file at 390px, with breakpoints at 900px and 640px.
- `images/`: the source images used in the design.
  - Optimize them before copying them into `static/`.
  - `93-badge-transparent.png`: the logo, in the header and footer.
  - `93-emblem-banner.jpg`: the hero banner.
  - `black-suits-tile.png`: the page background texture.
  - `red-suits-tile.png`: the red "felt" texture behind the Weekly call/text band and the Register form card.

The fonts are Barlow (400, 500, 600 and 700) for body text and Rokkitt (700 and 800) for headings and numbers, both from Google Fonts. The app hosts them itself.

The mockups use placeholder content: the band-related description, the contact "Mike 406-555-1234", and the player names.
