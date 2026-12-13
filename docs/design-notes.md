# Design notes

The rules come from SRS Section 6. This file says how we obey them in code.

## Tokens live in `src/app/globals.css`

Tailwind 4 reads tokens from the CSS `@theme` block, not from a JavaScript config file.
A token named `--color-brand` creates the classes `bg-brand`, `text-brand` and `border-brand`.

| SRS rule | Token | Used as |
| --- | --- | --- |
| One muted brand colour | `--color-brand: #0f5c54` | Primary buttons, links, active page in pagination |
| Darker brand for hover | `--color-brand-dark: #0b4640` | Button hover |
| Pale brand for backgrounds | `--color-brand-soft: #e8f0ee` | Verified badge, success notice |
| Warm neutral greys | `--color-ink`, `--color-ink-soft`, `--color-ink-faint` | Text, secondary text, hints |
| Border colour | `--color-line: #ddd8cf` | Every 1 px border |
| Page and card | `--color-page: #faf9f7`, `--color-surface: #ffffff` | Body and cards |
| One red, one amber | `--color-danger`, `--color-warn` | Errors, warnings |
| 4 px radius on inputs and buttons, 6 px on cards | `--radius-sm`, `--radius-md` | `rounded-sm`, `rounded-md` |
| One sans family, two weights | Noto Sans 400 and 600, Latin + Devanagari | `--font-sans` |
| 8 px spacing scale | Tailwind default scale (2, 4, 6, 8 ...) | `p-4`, `gap-2` |
| Max width 1200 px | Layout container class | `max-w-[1200px]` |
| Left-aligned text | Default | No `text-center` except inside a dialog close row |

## What we never do

- No gradients, glass effects, glow or drop shadows, except one shadow on dialogs and toasts.
- No emoji as icons.
- No centred hero banner, no three-up feature cards, no carousel.
- No marketing words: "seamless", "unlock", "elevate", "dream home".

## Components

The kit is in `src/components/ui`: Button, Input, Select, Checkbox, Card, Badge, Modal, Toast,
Pagination, EmptyState, Skeleton, PhotoSkeleton. Reuse them; do not restyle one page on its own.

Every screen must have four states: loading (Skeleton), empty (EmptyState), error (red text next to
the field or an alert box) and success (a notice or a toast).

## Check the kit

Open `/design`. It shows every component in every state. Test it at 360 px and 1280 px.
