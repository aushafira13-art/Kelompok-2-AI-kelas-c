# Design system

## Tokens

Defined once in `apps/web/src/index.css` under Tailwind v4's `@theme`, so every
utility (`bg-primary-500`, `text-ink-muted`, `shadow-lift`) resolves from a single
source. There is no `tailwind.config.js`.

| Token | Value | Use |
| --- | --- | --- |
| `primary-500` | `#7779e8` | brand, primary buttons, active nav |
| `primary-50…900` | indigo ramp | tints, hovers, focus rings |
| `lavender` / `lavender-soft` | `#b5a4f4` / `#ede8fd` | secondary accents, badges |
| `mint` / `mint-soft` | `#a9ddd0` / `#e6f6f1` | success, "done" states |
| `peach` / `peach-soft` | `#ffe2a8` / `#fff6e3` | warnings, highlights |
| `canvas` | `#f7f7fc` | page background |
| `surface` | `#ffffff` | cards, panels |
| `ink` / `ink-soft` / `ink-muted` | `#252743` / `#4b4d68` / `#6f7189` | text hierarchy |
| `line` | `#e7e7f1` | borders, dividers |
| `shadow-soft` / `shadow-lift` / `shadow-ring` | — | card elevation |
| `radius-4xl` | `2rem` | large feature panels |

## Typography

- Headings: Plus Jakarta Sans (`font-display`), extrabold, tight leading.
- Body: Inter (`font-sans`), `text-ink-soft` for prose, `text-ink-muted` for secondary.
- Scale in use: `text-4xl`/`sm:text-5xl` page titles, `text-2xl` section titles,
  `text-base`/`text-sm` body. No arbitrary pixel sizes.

## Components

| Layer | Files | Notes |
| --- | --- | --- |
| `components/ui` | `button`, `card`, `input` (+`Label`, `FieldError`), `badge` | cva variants, `cn()` merge, pill radii |
| `components/shared` | `Logo`, `LanguageSwitcher`, `SectionHeading`, `PageMeta`, `Accordion`, `ConfigNotice` | cross-page primitives |
| `components/layout` | `SiteHeader`, `SiteFooter`, `PublicLayout`, `AuthLayout` | navigation shells |

Rules followed:

- Interactive elements are real `button`/`a` elements with visible focus rings and
  `aria-*` state (`aria-expanded`, `aria-pressed`, `aria-current`).
- Destructive or irreversible actions get confirmation dialogs (applied in Phase 3).
- Empty states and loading skeletons ship with the feature that needs them, not as
  decorative placeholders.
- No hardcoded UI copy: every string lives in `src/locales/{en,id}.json`.

## Accessibility

- Skip-to-content link in `PublicLayout`.
- Colour pairs checked against WCAG AA for body text on `canvas`/`surface`.
- Icon-only buttons carry `aria-label`; decorative icons carry `aria-hidden`.
- Language toggle is a `role="group"` with `aria-pressed` buttons, and switching it
  updates `<html lang>` and persists to `localStorage`.
