---
name: motion-and-states
description: Motion and component states of a web UI: whether it moves, duration and easing tokens, demo sequences on sales pages, sticky bars, native CSS primitives and their support, when a script library earns its place, the state matrix every control owes, mobile patterns (safe areas, dynamic viewport, keyboard, coarse pointers, sheets, haptics). Use before animating anything, styling a button, nav, sheet or toast, building a landing page, or shipping for phones.
---

# Motion and states: a control that answers

**As of:** 2026-11-27

**Paths:** `components/`, `*.css`, `animations/`, `motion/`, `*Button.*`, `*Sheet.*`, `*Drawer.*`, `*Nav*`, `*Toast*`

**Stack:** `motion`, `framer-motion`, `@capacitor/haptics`, `@formkit/auto-animate`

**If today is more than 180 days past `**As of:**`, say so in one line before relying on a browser-support fact, and keep going.** Support below is read from [web-features](https://web-platform-dx.github.io/web-features-explorer/) 3.47.0 and [MDN browser-compat-data](https://github.com/mdn/browser-compat-data) 8.1.10, checked 2026-11-22.

**A project skill on the same topic wins** where the two disagree. The look of each state (which accent, which surface) is `esq:visual-craft`'s; reduced motion, the focus indicator, contrast and target size are `esq:accessibility`'s and are cited from there, never restated. This module says what moves, how fast, and what every control must show.

Motion is feedback and orientation: it says what happened and where something went. A control with no visible answer to a press feels broken however it looks. Each rule names the move, why it pays, and how to see it.

## Whether it moves at all

How often a person triggers a motion decides whether it earns one ([emilkowalski/skills](https://github.com/emilkowalski/skills) `review-animations/STANDARDS.md`, checked 2026-11-27):

| Triggered | Motion |
|---|---|
| Hundreds of times a day, or from the keyboard (a shortcut, a command palette, list navigation by arrow keys) | none |
| Tens of times a day (hover, switching tabs) | a colour or opacity change at most |
| Occasionally (a dialog, a sheet, a toast) | the standard enter and exit below |
| Rarely (first use, a success worth marking) | the one moment that may delight |

*Why:* an animation seen a hundred times a day makes the tool feel slow, whatever its curve. *Check:* every animated element on the screen maps to one row, and none sits in the first.

## Duration and easing

- **Duration by element, as tokens.** A press 100–160 ms; a tooltip or small popover 125–200 ms; a dropdown or select 150–250 ms; a dialog, drawer or sheet 200–500 ms ([emilkowalski/skills](https://github.com/emilkowalski/skills), checked 2026-11-27). Everything else stays under 300 ms, and nothing the user waits on beyond 500 ms. Material 3's tokens are a usable ladder: short 50–200, medium 250–400, long 450–600 ms ([@material/web](https://github.com/material-components/material-web) 2.5.0 tokens v0.192, checked 2026-11-22). *Check:* grep the stylesheet for literal `ms` values outside the token file.
- **Ease out on enter and exit, never ease in.** A curve that starts slow delays the very moment the eye is watching, so an `ease-out` at 200 ms feels faster than an `ease-in` at the same length. Use a strong ease-out (`cubic-bezier(0.23, 1, 0.32, 1)`) for anything appearing or leaving, an ease-in-out (`cubic-bezier(0.77, 0, 0.175, 1)`) for something moving across the screen, and make the exit about two thirds of the enter ([emilkowalski/skills](https://github.com/emilkowalski/skills), checked 2026-11-27). *Why:* symmetric ease-in-out on everything is the default nobody chose. *Check:* grep for `ease-in` and `ease-in-out` on an enter or exit.
- **Nothing appears from nothing.** Enter from `scale(0.95–0.97)` with `opacity: 0`, never `scale(0)`. A popover grows from its trigger (`transform-origin` at the anchor); a dialog stays centred. A press is `scale(0.97)` on `:active`.
- **Transitions for anything triggered quickly, keyframes for what plays once.** A transition retargets mid-flight when the state flips back; a keyframe animation restarts from zero, so a toggle pressed twice or toasts stacking jump.
- **Springs in CSS through `linear()`.** A spring or bounce sampled into `linear()` stops points runs without a library; `linear()` easing is Baseline widely available (newly since 2023-12-11). Generate the points with a tool, keep the overshoot small on UI chrome.
- **Animate `transform` and `opacity`; never `width`, `height`, `top` or `margin`.** *Why:* those trigger layout each frame and shift the content around them. *Check:* the performance panel shows no layout during the transition.

## Native primitives, before a library

| Primitive | Use it for | Support (2026-11-22) |
|---|---|---|
| `@starting-style` + `transition-behavior: allow-discrete` | enter/exit transitions on elements that appear (`display: none` ↔ shown, popovers, dialogs) | Baseline newly available since 2024-08-06 |
| Same-document view transitions (`document.startViewTransition`) | a state change inside one page: list to detail, filter, reorder | Baseline newly available since 2025-10-14 (Firefox 144) |
| Cross-document view transitions (`@view-transition { navigation: auto }`) | an MPA page change that morphs | Chromium 126, Safari 18.2; not Firefox: progressive enhancement |
| Scroll-driven animations (`animation-timeline: scroll()` / `view()`) | reading progress, reveal on scroll, a header that condenses | Baseline newly available since 2026-10-27 (Firefox 159): keep a static fallback for a while |
| Popover API (`popover`, `popovertarget`) | menus, toasts, tooltips without focus-trap code | Baseline newly available since 2025-01-27; `popover="hint"` not yet in Safari |
| Anchor positioning (`anchor-name`, `position-anchor`) | a popover pinned to its trigger | Chromium 157 and Safari 27, not Firefox: fall back to a positioning script |
| Container size queries | a component that adapts to its slot, not the viewport | Baseline widely available since 2025-08-14 |
| `:has()` | a parent styled by its state (a field group with an invalid input, a card with a checked box) | Baseline widely available since 2026-06-19 |

- **A script library earns its place** for gesture-driven motion (drag to dismiss a sheet, swipe between items), physics that must respond to velocity, shared-layout animation across a React tree (`motion`), or list reordering with zero code (`@formkit/auto-animate`). A hover, a fade, an enter/exit or a page morph is CSS now. *Check:* every import of a motion library maps to one of those four jobs.

## Motion that sells: Persuade surfaces

The table above is for screens a person operates. A landing, feature, pricing or campaign page is seen once and has to show, in seconds, what the product does: there, motion is the demonstration, and a page whose product screens sit still reads as dated beside one where they work. Reference: [crateguard.com](https://crateguard.com/), checked 2026-12-16 — three file rows play their waveforms, align, and a `Same track.` verdict lands; the product window below it is a playable demo; the hero carries one slow ambient layer.

- **Each signature feature the page claims gets a demonstration sequence: the real screen doing the job, input → work → result, in 3–6 s.** A document dropped and its fields filling one by one; figures computing as inputs land; an alert sliding into a list. Steps 300–700 ms each, staggered 60–120 ms, ease-out; it holds the result at least 2 s before any loop. *Why:* a still screenshot shows the form, the sequence shows the promise. *Check:* every feature section names its sequence's three beats, and its frames use the product's real labels and data shape.
- **A sequence plays when it enters the view and stops when it leaves.** Start at ≥ 50 % visible (`IntersectionObserver`, or `animation-timeline: view()` with the static fallback above), play once or loop with a pause, and pause offscreen and in a hidden tab. Never autoplay sound. *Why:* motion nobody sees still costs battery and main-thread time.
- **Every sales page carries them, never the home page alone.** The hero shows the headline promise working, its own sequence beside the headline or the first feature's in its place. A feature page gives its feature the full sequence at first screen, with the playable demo where trying beats watching. A pricing page shows, beside each tier, what that tier adds working, as a short sequence or its final frame. *Why:* a visitor who lands from search or an ad on a feature or pricing page never sees the home page. *Check:* every page of the site that names a feature shows it working.
- **One sequence in the viewport at a time, and the hero holds at most one ambient layer** (a slow drift, a drawn line, particles under 0.3 opacity) behind the headline, never across the copy. *Why:* two things moving split the eye the direction is aiming.
- **Reduced motion shows the final frame, complete.** Under `prefers-reduced-motion: reduce`, render the sequence's result statically, verdict and all: the claim survives, only the travel goes. *Check:* `/esq:ui`'s gate item 6 on the page with `reduce` emulated.
- **Where trying beats watching, make the demo playable:** a scoped, sandboxed copy of the real screen with demo data, labelled as such ("shown with a demo library"). It never calls the production API or asks for an account.
- **Built with the native primitives first.** Keyframes, transitions and view-driven timelines carry these sequences; a library earns its place only on the four jobs below. *Check:* the sequence runs with JavaScript limited to starting and pausing it.

## The component state matrix

Every interactive element shows each state it can be in, by a change in a painted property (colour, background, border, outline, shadow, opacity, transform, an SVG fill or stroke), never by a change in its box.

| State | Must change | Must not |
|---|---|---|
| rest | the baseline every other state is compared against | — |
| hover (only under `@media (hover: hover)`) | background or border one step; cursor | shift layout; be the only cue for anything |
| press (`:active`) | differ from hover too: a darker step or `scale(0.97)`, 100 ms | move neighbours |
| focus-visible | the global outline `esq:accessibility` owns | be replaced by hover's look |
| disabled | lower contrast and `cursor: not-allowed`; `aria-disabled` when it must stay focusable to explain why | disappear, or look identical to rest |
| selected / current | a persistent mark (filled icon, accent bar, `aria-current` or `aria-selected`) | rely on colour alone |
| loading | a spinner or progress inside the control, the label kept or announced, the width locked | change the control's width or let it be pressed twice |
| error | the field's border plus a message beside it (`esq:forms-and-failures` owns the message) | rely on red alone |

- **Exempt:** a link inline in running text needs only hover/focus underline; a purely decorative element is not interactive and owes nothing. Nothing else is exempt. *Check:* force `:hover`, `:active` and `:focus-visible` in devtools on each control and compare computed styles against rest; press must differ from hover.

## The screen belongs to the content

- **Fixed and sticky bars stay under 12% of the viewport height**, in one row, never stacked (announcement, header and sub-navigation together); extra items go in a menu or a drawer. A legally required notice (cookie consent) is a small non-modal bar under 15% of the viewport with a labelled dismiss ([Modern Web Guidance](https://github.com/GoogleChrome/modern-web-guidance) `guides/user-experience/content-first-noise-reduction.md`, checked 2026-11-27).
- **No modal, interstitial or promotion on load.** A blocking dialog is for a consequential action (deleting, paying, leaving unsaved work); everything else is inline, a sheet or a popover.

*Check:* at 390 px, add up the fixed bars' heights in the capture; above 12% of the viewport is the finding.

## Mobile patterns

- **Safe areas:** `viewport-fit=cover` plus `env(safe-area-inset-*)` on fixed headers, tab bars and sheets (Baseline widely available); the Capacitor shells' edge-to-edge rules are `esq:capacitor-ios`'s and `esq:capacitor-android`'s.
- **Viewport height:** `100dvh` for a full-height layout that follows the collapsing URL bar, `100svh` for a hero that must never jump; `100vh` is the old bug. Baseline widely available since 2025-06-05.
- **The virtual keyboard:** `<meta name="viewport" content="…, interactive-widget=resizes-content">` makes the layout viewport shrink with the keyboard, so a bottom bar stays above it (Chrome Android 108, Firefox Android 133, Safari iOS 27.3 per MDN BCD). Elsewhere, listen to `visualViewport` `resize` (Baseline widely available) and pad by the difference. *Check:* focus the last field on a phone; the submit stays visible.
- **Coarse pointers:** gate hover effects in `@media (hover: hover) and (pointer: fine)`, enlarge hit areas under `(pointer: coarse)` (Baseline widely available). A hover-only reveal is invisible on touch.
- **The right keyboard:** `inputmode` (`numeric`, `decimal`, `email`, `tel`, `search`) and `enterkeyhint` (`next`, `send`, `search`, `done`) on every text field; both Baseline widely available.
- **Navigation within reach:** 3–5 primary destinations in a bottom bar on phones, the current one marked; secondary actions in a bottom sheet with a visible grab handle, dismissible by swipe, scrim tap and Back. Target sizes are `esq:accessibility`'s; what each tab and Back restore (its history, scroll and focus) is `esq:navigation-and-history`'s.
- **Haptics on the main action, once:** in a Capacitor app, `Haptics.impact({ style: ImpactStyle.Light })` from `@capacitor/haptics` on the primary confirm or a successful toggle, never on every tap or scroll. A web build has no haptics to rely on.
