# Kinetik UI components (copied source)

Source: https://kinetik-ui.dev (registry https://kinetik-ui.dev/r), Kinetik UI
by Nurullah Turgut, MIT licensed. Copied 2026-12-17 for Mesob Phase 1 core set
via the registry JSON (CLI-equivalent route; `npx kinetik-ui add <name>` does
the same copy plus `expo install`). Shared lib in `../../lib/kinetik`.

Local adaptation: `liquid-tabs.tsx` extended with an optional per-tab `icon`
render callback and taller bar so tabs show icon + text (Mesob ruling).
Everything else is upstream source; update with `npx kinetik-ui add <name>
--overwrite` from an app folder, then re-apply the liquid-tabs adaptation.
Also adapted for SDK 54 Skia 2.2.12: `Skia.PathBuilder` -> `Skia.Path.Make()`
(no `.detach()`), and `StyleSheet.absoluteFillObject` spreads.

Phase 2/3 additions (2026-12-17, same registry route): question-deck,
seat-picker, month-calendar, password-meter, letter-morph, word-cascade,
choice-cards, glide-radio, ink-check, pulse-toggle,
morph-select, search-morph, swipe-row, slide-confirm, hold-to-confirm,
credit-score, gauge-meter, bar-chart, line-chart, pop-dialog, action-sheet,
dot-loader, ring-spinner, grow-area, reveal-field, roll-stepper,
elastic-slider, two-step-button, bloom-menu, copy-chip, page-dots,
onboarding.

Areas A/B/C/D (2026-12-18): steps-bar, tip-bubble and odometer added
from the registry and adapted for Mesob. StepsBar is one unified
component: money-goal shape (total/paid/remaining + paid/remaining
labels, own card), loan shape (valueLabel/sideLines/knobGlyph/card),
and group shape (distance/climb + formatValue k-format, Hugeicons coin
knob with gold glow, no card chrome inside a host card); theme colours,
Geist headline. TipBubble carries a translated hintLabel (also the KYC
FAN help). Odometer is the rolling balance amount; the Flip Ledger
front look is Mesob-layer composition over Ripple Field and the card
does not flip. No national-ID/ID-card component exists in the registry
(checked llms.txt 2026-12-18); the KYC ID card is Mesob-layer
composition. parallax-header removed everywhere (Mesob ruling) — pages
use the standard PageHeader in `../mesob` instead. morph-sheet: themed
host ground + no sheet shadow (white edge glow fix); do not re-add
either on upstream overwrite.
