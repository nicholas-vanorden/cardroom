# The theme is global CSS custom properties, with separate public and admin layouts

The 93 Poker Room theme lives in one global stylesheet, `src/app.css`, imported once by the root layout. It defines CSS custom properties for the colors, the two font stacks, radii, sizes and the focus ring, plus the styles every page shares: the body, headings, links, buttons, form fields, tables, cards, felt panels and message boxes. Each page's scoped `<style>` keeps only its own layout and uses the custom properties instead of hard-coded values. Svelte components are extracted only where markup repeats, such as the hero, the status badge and the site header and footer. The public pages and the admin pages get separate layouts: the public layout has the logo header, nav, suit-texture background and footer, and the admin layout is a flat version of the same theme with a gold strip and an "ADMIN" label, so it's never mistaken for the public site.

## Considered Options

- **A CSS framework or utility classes (such as Tailwind).** It adds a build dependency and a second vocabulary for a site with a dozen pages and one designer's values.
- **A Svelte component library (Button, Table, Card and so on).** It wraps native elements for no gain. Styling the elements themselves gives the same consistency, with plain markup.
- **Keeping per-page scoped styles.** This is what the site had: each page copied the table, button and message styles with their own hard-coded colors, and they drifted.
- **One layout for both areas, with an admin bar.** The pale admin bar it replaces was easy to miss, so admin pages could be mistaken for public ones.

## Consequences

- Global element styles apply everywhere, so a page that needs something different overrides them in its scoped `<style>`. Scoped selectors win over the global element selectors because they're more specific.
- The fonts and images are self-hosted from `static/`, and nothing is loaded from Google Fonts.
- There's no light mode. Adding one later would mean a second set of values for the custom properties.
