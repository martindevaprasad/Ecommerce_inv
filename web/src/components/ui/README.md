# UI components: phone, tablet, desktop

The app adapts to three device classes:

| Device  | Width       | Tailwind            | Shell                                              |
|---------|-------------|---------------------|----------------------------------------------------|
| Phone   | < 768px     | no prefix / `max-md:` | Top bar, bottom tab bar + More sheet, floating create button |
| Tablet  | 768–1279px  | `md:` / `lg:`       | Navigation rail (expands in landscape), top bar with back + title |
| Desktop | ≥ 1280px    | `xl:`               | Floating sidebar + breadcrumbs (unchanged)         |

**Use Tailwind classes first.** Mobile-only tweaks go under `max-md:` so desktop
markup is untouched. Use `useDevice()` from `@/lib/device` only when the
component tree has to differ (sheet instead of popover, cards instead of a table).

Extra Tailwind variants: `portrait:`, `landscape:`, `touch:` (no hover, coarse
pointer). Utilities: `pt-safe`, `pb-safe`, `pl-safe`, `pr-safe`, `px-safe`
(notch and home indicator), `h-dvh`, `z-header | z-fab | z-nav | z-sheet | z-modal | z-toast`.
CSS helpers: `.tap-target` (44×44 hit area on touch, same look),
`.pressable` (pressed state), `.chrome` (no text selection, for bars only),
`.no-scrollbar`.

## Page metadata

```tsx
usePageMeta({
  title: "Edit package",                    // compact top-bar title
  back: "/catalog",                         // or null to hide the back button
  hideTabBar: true,                         // e.g. a form with a sticky submit bar
  fab: { label: "New task", onClick: open },// or null to hide the default FAB
});
```

Defaults come from the route: section label as title, `/section` as back target
on detail pages, and a create FAB on Leads, Customers, Bookings, Dashboard and
Calendar.

## Overlays (`overlay.tsx`)

All of them trap focus, close with Esc (top-most layer only), give focus back to
the trigger and lock page scroll.

- **`Modal`**: centered on tablet/desktop. On phones it becomes a bottom sheet
  (drag the handle down to close), or a full-screen page for `size="lg" | "xl"`.
  Footer buttons become equal-width and thumb-sized.
- **`Drawer`**: side panel on tablet/desktop, full-screen page on phones.
- **`BottomSheet`**: `<BottomSheet open onClose title expandable>`; `expandable`
  starts at about 55% height and drags up to about 92%.
- **`ActionSheet`**: `<ActionSheet open onClose title actions={[{ label, icon, onClick, danger }]} />`.
- **`Menu`**: popover on tablet/desktop, bottom sheet on phones (no API change;
  pass `title` for the sheet header).
- **`Toaster`**: bottom-right on tablet/desktop, full width above the tab bar on phones.
- **`Tabs` / `Segmented`**: become full-width segmented controls on phones.

## Content (`responsive.tsx`, `list.tsx`)

```tsx
<ResponsiveTable
  rows={rows}
  rowKey={(r) => r.id}
  onRowClick={(r) => navigate(`/x/${r.id}`)}
  minWidth="xl:min-w-[900px]"          // literal xl: class, desktop only
  columns={[
    { key: "name", header: "Name", cell: (r) => r.name },              // priority 2 (default): tablet + desktop
    { key: "team", header: "Team", priority: 3, cell: (r) => r.team }, // desktop only
    { key: "amt", header: "Amount", className: "text-right", cell: (r) => money(r.amount) },
  ]}
  card={(r) => <MobileCard title={r.name} subtitle={r.customer} aside={<StatusBadge status={r.status} />} />}
/>
```

- **`MobileCard`**: leading, title, subtitle, aside and children; `to` / `onClick` make it pressable.
- **`ListGroup` / `ListItem` / `ListIcon`**: settings-style grouped rows, each at least 52px tall.
- **`ResponsiveTable` layout:** phones always get the card list. Tablets get the table when
  it fits the screen and the card list when it would need sideways scrolling (it measures
  itself, so a portrait tablet and a landscape one can differ). Desktop always gets the table.
- **Pagination:** `ResponsiveTable` splits rows into pages (25 by default; the reader's
  rows-per-page choice is remembered). Props: `pageSize` (`false` shows everything), `noun`
  for the footer ("1–25 of 134 bookings"), `resetKey` (change it with the filters to jump
  back to page 1), and `server={{ total, hasNext, loading, onLoadMore }}` for cursor-paged
  API lists: moving past the loaded rows fetches the next chunk.
  For lists that aren't tables use the hook and footer directly:
  `const paging = usePagination(rows, { pageSize: 12, remember: false, resetKey })`, render
  `paging.pageRows`, then `<Pagination state={paging} noun="galleries" />`. Tablet and desktop
  show numbered pages; phones show a compact thumb-sized ‹ 2 / 6 › pager.
- **`StickyActionBar`**: pinned above the tab bar on phones; an ordinary right-aligned row elsewhere.
  Use one pinned bar per page with at most three buttons; put the rest in a ⋮ `Menu`.
  For a save button inside one of several cards (Settings) pass `pin={false}`: on phones it
  becomes a full-width button at the end of its card.
- **`LoadMoreFooter`**: "Showing x of y" with a Load more button. On touch screens
  it also loads the next page automatically (same `fetchNextPage`).
- **`PullToRefresh`**: `<PullToRefresh onRefresh={() => query.refetch()}>…</PullToRefresh>`.
  Touch layouts only; ignores sideways swipes and scrolled inner panes.
- **`MobileOnly`**: renders its children on phones only.

## Forms (`form.tsx`)

- `Input` sets mobile keyboard defaults from `type` (`number` → decimal pad,
  `tel` → phone pad, `email` → no autocorrect). Use `type="tel"` for phone fields.
- `Select` with more than 6 options opens a bottom-sheet picker on phones, which is
  searchable above 15 options. The native `<select>` stays the source of truth,
  so `register()` and `value`/`onChange` work unchanged.
- Inputs are 16px on phones (stops iOS from zooming in), and a focused field
  scrolls into view above the keyboard.

## Interface styles (classic and Teams)

The app has two looks. **Classic** is the default: soft glass cards, pill controls, a floating sidebar. **Teams** is an optional customization: flat Fluent-style surfaces, a title bar with search and a compact app rail. People switch in Settings → Interface style, or from the account menu. The choice is saved per browser (`uiStyle` in the workspace store) and sets `data-ui="teams"` on `<html>`.

- Tokens: `src/index.css`. The top of the file is the classic theme; the block at the end overrides colours, fonts, radii and shadows under `html[data-ui="teams"]`. Fonts, radii and shadows are CSS variables read by `tailwind.config.js`.
- Per-component differences use two Tailwind variants: `classic:` and `teams:`. Example: `classic:rounded-full teams:rounded-md`. A class without a variant applies to both.
- Where the markup itself differs, read the style with `useUiStyle()` from `@/lib/store` (see `Tabs`, `Badge`, `OrgSwitcher`).
- Shells: `layout/AppShell.tsx` (classic) and `layout/TeamsShell.tsx`. Phones share `MobileChrome.tsx`.
- An organization's `brandColor` applies to both styles (`lib/theme.ts`).
- Logo and product strings: `src/components/Logo.tsx` (`BokehMark`, `BokehLogo`, `PRODUCT_NAME`, `TAGLINE`).

## Interactions (Material 3 style)

A light layer of Material 3 feedback on top of either interface style:

- **Navigation**: the selected item gets a tinted pill (the "active indicator") that grows out from the icon, a solid icon and a coloured label. Give a `NavItem` an `activeIcon` (a Tabler `…Filled` icon) to show the solid version; without one the outline icon is drawn with a heavier stroke. Use `navIcon(item, isActive)` from `layout/nav.ts`.
- **`card-interactive`**: add it to a clickable card (with `group`). Hover lifts the card, strengthens its shadow and border and adds a faint brand state layer; pressing settles it. Teams: border and shadow only.
- **`IconShape`**: `<IconShape tone="sky" size="sm"><IconCalendar /></IconShape>` puts an icon on a soft "cookie" shape. Inside a `group`, hovering fills the shape with the tone and turns it a quarter. Pass `live={false}` for a static one. Teams draws a rounded square.
- **`data-ripple`**: any element with this attribute gets a press ripple (`lib/ripple.ts`, one listener for the app). `Button`, `MenuItem`, `ListItem`, clickable `MobileCard`s and the navigation already have it. No ripple in the Teams style or with reduced motion.

Keep it to things people click: don't put `card-interactive` or a live `IconShape` on cards that do nothing on click, apart from the KPI `Stat` tiles.

## Public site

The pages shown before sign-in live in `src/marketing` and load as one lazy chunk together with GSAP and anime.js: `/`, `/features`, `/weddings`, `/shoots`, `/about`. Copy is in `marketing/content.ts`. The photo frames are drawn placeholders; pass `src` to `<Frame>` to show a real photograph.
