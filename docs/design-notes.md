# Design notes

The rules come from SRS section 6, as amended for the UI Improvement Plan. This file says how we obey them in code.

## SRS amendments

- **6.2 Colour**: "one brand colour and one accent" replaces "one brand colour". Deep teal stays the brand; marigold and clay are the warm accent tones.
- **6.2 Type**: a display serif for headings and prices paired with a humanist sans for text (Instrument Serif + Figtree), with Noto Sans and Noto Sans Devanagari kept in the fallback stack so Marathi and Hindi render.
- **6.2 Shape and depth**: radii 8 / 14 / 22 px (plus a 2 px chip radius and pills for avatars and the favourite button). Subtle warm card shadows are allowed; menus, dialogs and the hero search use the lifted shadow.
- **6.2 Motion**: under 150 ms. `--duration-fast: 120ms`, and a reduced-motion reset at the base layer.
- **6.2 Images**: real listing photos with a fixed 4:3 crop; photo-less listings get the warm `PhotoPlaceholder`, never a bare grey box.
- **6.3**: the bans on emoji icons, template feature cards, centred paragraphs, fake urgency, fake reviews and invented statistics stay.

## Tokens live in `src/app/globals.css`

Tailwind 4 reads tokens from the CSS `@theme` block, not from a JavaScript config file.
A token named `--color-brand` creates the classes `bg-brand`, `text-brand` and `border-brand`.

| Group | Tokens | Used as |
| --- | --- | --- |
| Brand | `brand`, `brand-dark`, `brand-soft` | Primary buttons, links, active controls |
| Surfaces | `page`, `well`, `surface` | Body, filter panels and table headers, panels |
| Ink | `ink`, `ink-soft`, `ink-faint`, `ink-deep` | Text hierarchy and dark bands |
| On dark | `on-dark`, `on-dark-soft`, `on-dark-faint` | Text on the footer and brand panels |
| Accent | `accent`, `accent-strong`, `accent-dark`, `accent-soft`, `accent-border` | Prices, highlights, "New", one emphasis per screen |
| Clay | `clay`, `clay-soft` | Secondary warm tone, placeholders |
| Lines | `line`, `line-soft` | Borders and dividers |
| Status | `success`, `warn`, `danger`, `info`, each with `-soft` and `-border` | Badges, notices, field errors |
| Shape | `--radius-sm` 8, `--radius-md` 14, `--radius-lg` 22, `--radius-chip` 2 | Cards, panels, inputs, chips |
| Depth | `--shadow-card`, `--shadow-lift` | Raised cards, menus and dialogs only |
| Type | `text-display`, `text-title`, `text-heading`, `text-body`, `text-small`, `text-caption` | Packaged size + line height |
| Spacing | `section-sm` 24, `section-md` 40, `section-lg` 64, `page` 1200, `reading` 680 | Section rhythm, layout widths |
| Motion | `--duration-fast: 120ms` | Transitions |
| Fonts | `font-display` (Instrument Serif), `font-sans` (Figtree + Noto Sans fallback) | Headings and prices, everything else |

`.num` sets tabular lining numerals for prices, areas, dates and counts.

## Icons

Import icons only from `src/components/ui/Icon.tsx` (`<Icon name="bed" size={16} />`). One outline set, 16 or 20 px, stroke 1.75, hidden from screen readers unless a `label` is given. No emoji as icons.

## What we never do

- No purple or blue gradients, glass effects, glow, gradient text or floating 3D shapes.
- No hard-coded hex colours in class names. Add a token instead. The kit and the CI check enforce this.
- No raw `<input>`, `<select>` or `<textarea>` on pages. Use the kit fields.
- No centred hero banner, three-up feature cards, carousel or stock-photo hero.
- No marketing words: "seamless", "unlock", "elevate", "revolutionise", "dream home".

## Components

The kit is in `src/components/ui`: Button, ButtonLink, IconButton, Input, PasswordInput, OtpInput, Textarea, Select, NumberInput, Checkbox, Radio, Switch, SegmentedControl, Card, Badge, Chip / FilterChip / ToggleChip, Notice, Tabs, Breadcrumb, Menu, Modal/Sheet, Toast, Table, Pagination, EmptyState, Skeleton set (card, row, detail, table row), Icon and the layout primitives (PageHeader, Section, Stack). Reuse them; do not restyle one page on its own.

Every screen must have four states: loading (Skeleton), empty (EmptyState), error (a danger Notice or field error) and success (a success Notice or a toast).

## Check the kit

Open `/design`. It shows every component in every state. Test it at 360 px and 1280 px.

Run `npm run check:kit` to confirm the kit has no hard-coded colours and no raw form controls. The
check scans `src/components/ui`, `src/components/auth`, the auth routes and `src/app/account`.
Hidden inputs are allowed because they carry values, not user controls.
