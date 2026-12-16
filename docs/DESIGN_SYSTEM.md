# Design system

## Source and limitation

The master spec referenced a Dribbble design for visual direction. **That reference could not be accessed or inspected during this build**, so none of its details were copied or invented. The palette below comes from the spec's written token list (dark theme, Lavender accent). Anything the Dribbble design specifies beyond those tokens is not implemented and should be checked against it by a designer.

## Tokens

Defined as CSS custom properties in `src/styles/globals.css` and exposed to Tailwind through `@theme inline`.

- **Style: liquid glass.** The window background is a deep base (`--background`) with three soft light pools (`--backdrop-a/b/c`); the first follows the accent color. Panels are translucent: `--surface`, `--surface-elevated`, `--surface-hover` and `--border` are white at low opacity in dark mode (dark at low opacity for borders in light mode).
- **Dark (default):** base `#0A0910`, translucent surfaces, text primary/secondary/muted.
- **Radii:** cards and panels 22px, inputs 12px, buttons and segmented controls are capsules.
- **Primary (Lavender):** `--primary` with hover/muted variants. Other accents (violet, rose, mint, sky) are set through `applyTheme()` in `src/lib/theme.ts`, which writes the `--primary*` variables inline.
- **Light theme:** overrides on `[data-theme="light"]`.
- **Density:** `[data-density="compact"]` tightens spacing and control heights.

## Components

`src/components/ui/primitives.tsx`: Button (primary, secondary, ghost, danger; sm, md, icon), IconButton, Input, Select, Textarea, Field, Card, Checkbox, Switch, SegmentedControl, Tooltip, Dialog, ConfirmDialog, Badge, ProgressBar, Skeleton, EmptyState, PageHeader. Built on Radix primitives and `lucide-react` icons. `src/features/tasks/StatusBadge.tsx` draws task status pills.

Glass classes in `globals.css`:

- `.glass`: translucent gradient fill, `backdrop-filter: blur(26px) saturate(170%)`, a light rim (`--glass-edge`), a bright top edge (`--glass-highlight`) and a soft shadow. Used by cards, the floating sidebar, side panels, calendar grids and project cards.
- `.glass-strong`: denser glass for things that float over content: dialogs, dropdown menus, tooltips, the welcome card and notices.
- `.glass-bar`: the title bar. `.glass-pill`: the raised capsule in segmented controls.
- No scrollbars are drawn anywhere in the app (global rule in `globals.css`); every area still scrolls with the wheel, touchpad and keyboard. `.scrollbar-none` remains for explicit use.
- `.glass-chip` / `.glass-chip-active`: small glass for badges, checkboxes, segmented-control tracks, the category picker and the selected task row. Status badges, inputs, ghost and danger buttons and sidebar items also carry the glass highlight.
- `SegmentedControl stretch` fills the available width (options grow with their labels and never wrap); used for the time mode in the task form.

The primary button is the accent with a glossy top half and a light rim; secondary buttons are glass.

Shared component classes live in `globals.css` under `@layer components` so Tailwind utilities can still override them: `.btn*`, `.control` (inputs and select trigger), `.select-content` / `.select-item`, `.switch`, `.status-badge` / `.status-*`, `.nav-item`, and dialog/tooltip animation classes.

- **Select** draws its own dropdown (Radix Select) instead of the Windows native popup, but keeps the `<select>` API, so `<option>` children, `value`/`onChange` and react-hook-form `register()` work unchanged. A hidden native select holds the value. After a react-hook-form `setValue()` on a Select, watch that field so the form re-renders.
- **Sidebar**: the current page has a tinted background (`--nav-active-bg`) and a primary-colored icon; there is no left border. Calendar view links match on the `view` query parameter, so only the view on screen is highlighted.
- **Status colors** are per-theme tokens `--status-<status>-fg/bg/border`.

## Motion and accessibility

- Motion uses one easing curve (`--ease-out`). Page changes fade and slide in; dialogs zoom in and out; dropdowns and tooltips pop in; segmented controls slide their highlight; switches, checkboxes, buttons and nav items transition color and scale.
- All animation and transition durations collapse under `prefers-reduced-motion`.
- Icon-only buttons have labels or tooltips; toggles use `role="switch"`; the task list uses table roles and labelled checkboxes.
- Focus shows a 2px ring in `--focus-ring` only while the keyboard is in use: `main.tsx` sets `data-input="keyboard"` on Tab or arrow keys and clears it on pointer input, because WebView2 otherwise shows the ring after mouse clicks too; options inside a segmented control or picker (`role=group` / `role=radiogroup`) draw it inside themselves so it cannot spill past the rounded edge.
- Glass relies on `backdrop-filter`, which WebView2 supports. Text sits on fills dense enough to read in both themes, but contrast over the most colorful parts of the backdrop has not been measured. A full WCAG contrast audit has **not** been performed.
