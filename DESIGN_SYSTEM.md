# Radio Radicale — Visual Design System

Source of truth: [`src/ui/styles.css`](src/ui/styles.css) and [`src/ui/theme.js`](src/ui/theme.js). This document covers the website’s styling and theme behavior.

## Visual direction

An editorial archive aesthetic: paper backgrounds, ink text, blue links, purple accents, and thin gray separators. Flat surfaces, compact metadata, underlined titles, and serif headings establish hierarchy. Controls have nearly square corners; rows and rules organize content without decorative shadows.

## Color tokens

CSS custom properties live on `:root`; `:root[data-theme=dark]` overrides the palette.

| Token | Light | Dark | Purpose |
| --- | --- | --- | --- |
| `--paper` | `#fff` | `#17191f` | Page and control background |
| `--surface` | `#f3f3f3` | `#22262e` | Section bars and buttons |
| `--ink` | `#242424` | `#e6e8ed` | Main text |
| `--muted` | `#626262` | `#b0b5bf` | Metadata and supporting text |
| `--link` | `#163cb5` | `#98b8ff` | Links and player controls |
| `--purple` | `#551a8b` | `#d4afff` | Branding, selection, focus |
| `--line` | `#d6d6d6` | `#3d4350` | Separators and borders |
| `--selected` | `#f4f0fa` | `#30283e` | Active row and chapter fill |
| `--error` | `#9d241e` | `#ffaaa2` | Errors and invalid inputs |
| `--live` | `#b12e23` | `#ff8c82` | Live indicator |

Additional tokens cover hover fills, input/button borders, placeholders, subtle text, tap highlights, and the current-speaker surface. Reuse these semantic tokens when extending the interface.

## Typography and spacing

- Body and controls: Arial, Helvetica, sans-serif; base `16px`, line height `1.5`.
- Brand and editorial headings: Georgia, Times New Roman, serif, generally normal weight.
- Desktop scale: brand `32px`, page heading `31px`, recording heading `24px`, result title `20px`; metadata and labels mostly `12–14px`.
- Timings and playback numbers use tabular numerals for alignment.
- Spacing uses component-specific pixel values rather than a formal token scale: small gaps commonly `6–12px`, inner padding `10–16px`, panel padding approximately `25–30px` on desktop.
- Standard borders are `1px`; form controls use a `2px` radius. Link underlines generally sit `3px` below the text.

## Layout and responsiveness

| Viewport | Layout |
| --- | --- |
| Above `950px` | Centered `1260px` maximum width; flexible search column plus `350–420px` player column |
| `701–950px` | Two columns; player narrows to `320–360px`, with reduced padding |
| Up to `700px` | Single panel selected through sticky search/player tabs; fixed bottom mini-player on the search view |
| Up to `370px` | Smaller brand, tighter horizontal padding and control gaps |

The body supports a minimum width of `320px`. The header is sticky and `76px` tall on desktop, `68px` on mobile. Mobile tabs sit directly below it. The mini-player and footer account for the device’s bottom safe area. Documentation content has an `800px` maximum width.

## Component conventions

- **Search results:** full-width rows with bottom rules; serif, underlined titles and muted metadata. Selection adds a tinted background and a `3px` inset purple left marker.
- **Forms and buttons:** flat backgrounds, thin borders, explicit labels, and generally `44px` minimum control height. Link-like actions use underlines and lighter framing.
- **Player:** bordered panel with a gray section header. Video uses a `16:9` shell. Audio uses a flat grid with full-width progress, playback/time controls, and a separate volume row.
- **Plyr integration:** CSS variables map player colors and typography to site tokens. Audio controls and slider thumbs use square edges and restrained borders.
- **Speaker navigation:** horizontally scrollable chapter buttons, ruled speaker rows, purple timeline markers, and tinted active states. The current-speaker block has a purple left border.

## Interaction, accessibility, and themes

Keyboard focus uses a `2px` purple outline with `3px` offset. A skip link appears on focus. Disabled buttons fade to `45%` opacity. Most primary controls have `44px` touch targets; mobile tabs use `48px`. Long titles wrap, while compact chapter and mini-player labels truncate. Reduced-motion preferences disable animations, transitions, and smooth scrolling.

The theme follows the operating system until the user chooses light or dark. The header switch persists that choice under `rr-theme` in local storage, synchronizes changes between tabs, and remains functional when storage is unavailable. Theme application runs before styles load and updates the root attribute, native control color scheme, browser theme color, and switch state.
