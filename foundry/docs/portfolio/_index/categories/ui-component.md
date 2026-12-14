# ui-component  (321 modules in 22 repos)

Each entry: repo / module id, scores, source paths, summary, interface, external deps, what to parameterise.

## evntx / ui-core-controls  [experience]  reuse=5 maturity=5 coupling=low effort=M
- name: Core control primitives (Datum-skinned shadcn)
- paths: packages/ui/src/components/button.tsx, packages/ui/src/components/input.tsx, packages/ui/src/components/textarea.tsx, packages/ui/src/components/select.tsx, packages/ui/src/components/checkbox.tsx, packages/ui/src/components/switch.tsx, packages/ui/src/components/radio-group.tsx, packages/ui/src/components/label.tsx, packages/ui/src/components/toggle.tsx, packages/ui/src/components/toggle-group.tsx, packages/ui/src/components/badge.tsx, packages/ui/src/components/avatar.tsx, packages/ui/src/components/separator.tsx, packages/ui/src/components/progress.tsx, packages/ui/src/components/skeleton.tsx, packages/ui/src/components/tooltip.tsx
- summary: Buttons (8 variants, 8 sizes, loading, asChild), fields with field-edge borders and 16px mobile text, 2px square checkbox, ink-track switch, badges and tone maps, square avatars, static skeletons and inverse tooltips, all on tokens only.
- interface: Button({variant,size,loading,asChild}), inputBaseClass, Badge tones, SimpleTooltip
- external: radix-ui, class-variance-authority
- parameterise: Token file only.
- evidence: Used in every screen and shown in the specimen page (Buttons, Inputs, Badges sections).

## evntx / ui-overlays  [experience]  reuse=5 maturity=5 coupling=low effort=M
- name: Overlay primitives
- paths: packages/ui/src/components/dialog.tsx, packages/ui/src/components/alert-dialog.tsx, packages/ui/src/components/sheet.tsx, packages/ui/src/components/drawer.tsx, packages/ui/src/components/popover.tsx, packages/ui/src/components/hover-card.tsx, packages/ui/src/components/dropdown-menu.tsx, packages/ui/src/components/context-menu.tsx
- summary: Dialog, alert dialog, side sheet with scroll body, vaul drawer for phones, popover, hover card and menus with 4px radius, shadow-overlay, 160-240ms snap motion.
- interface: Dialog*, AlertDialog*, Sheet* (SheetBody), Drawer*, Popover*, DropdownMenu*, ContextMenu*
- external: radix-ui, vaul
- parameterise: Token file only.
- evidence: Used across forms, approvals and quick actions; Overlays section in specimen.

## evntx / sidebar-primitive  [experience]  reuse=5 maturity=5 coupling=low effort=S
- name: Collapsible sidebar primitive
- paths: packages/ui/src/components/sidebar.tsx, packages/ui/src/hooks/use-mobile.ts, packages/ui/src/lib/constants.ts
- summary: shadcn sidebar adapted: provider with cookie state, Ctrl/Cmd+B, 14.5rem expanded, 3.5rem icon rail, 18rem mobile sheet, rail handle, flyouts when collapsed.
- interface: SidebarProvider, Sidebar({collapsible}), SidebarMenu*, SidebarRail, useSidebar()
- external: radix-ui
- parameterise: Widths and cookie name.
- evidence: 609 lines; used by the production app shell.

## evntx / data-table  [experience]  reuse=5 maturity=5 coupling=low effort=M
- name: DataTable with filters, bulk actions, CSV and mobile cards
- paths: packages/ui/src/components/data-table.tsx, packages/ui/src/components/data-table-parts.tsx, packages/ui/src/components/table.tsx, apps/web/src/lib/csv.ts, packages/ui/test/csv.test.ts
- summary: TanStack Table 8 wrapper with sort, global search, faceted filters, column visibility, density switch, selection with floating bulk bar, pagination (25), sticky header, skeleton rows, empty vs no-results states, CSV export (BOM and formula-injection escape), whole-row links with cmd-click, and a mobile card layout.
- interface: DataTable({columns,data,facets,bulkActions,href,exportName,...}), DataTableColumnHeader, csvEscape
- external: @tanstack/react-table
- parameterise: Page size, labels, export columns; consolidate the two CSV helpers.
- evidence: 705 plus 470 lines; used by every list page; csv test; Tables section in specimen (shots/03).

## getfit / button-family  [experience]  reuse=5 maturity=5 coupling=low effort=S
- name: Button, LinkButton, ButtonGroup, SegmentButton
- paths: src/ui/Button.tsx
- summary: Five variants (primary, secondary, ghost, danger, link) and three sizes (32/36/40px, raised to 44px on coarse pointers), loading state with inert guard, link-styled-as-button and segmented control. One-primary-action-per-page is a documented rule.
- interface: <Button variant size loading>, <LinkButton href>, <ButtonGroup>, <SegmentButton active>
- external: 
- parameterise: None; colours come from tokens.
- evidence: Touch-target and focus-ring e2e assertions; used in every route.

## getfit / panel-description-list  [experience]  reuse=5 maturity=5 coupling=low effort=S
- name: Panel, SectionLabel, DescriptionList, StatRow, KeyValue
- paths: src/ui/Panel.tsx, src/ui/KeyValue.tsx, src/ui/SectionHeader.tsx
- summary: The white 12px-radius bordered card with header/body/footer slots, the small uppercase section label, and dt/dd description and stat rows used on every detail page.
- interface: <Panel><PanelHeader/><PanelBody/><PanelFooter/></Panel>, <SectionLabel>, <DescriptionList>, <KeyValue>, <SectionHeader>
- external: 
- parameterise: 
- evidence: 

## getfit / stat-card-bucket-row  [experience]  reuse=5 maturity=5 coupling=low effort=S
- name: StatCard, BucketList/BucketRow and BandBar
- paths: src/ui/StatCard.tsx, src/ui/Bucket.tsx, src/components/dashboard/BandBar.tsx, src/components/dashboard/BucketFigure.tsx
- summary: The dashboard vocabulary: a stat card with a stretched link and pointer-events layering so inner popovers still work, and 56px bucket rows with a chevron (3 columns on desktop); BandBar is the stacked proportion bar.
- interface: <StatCard label value delta href>, <BucketList><BucketRow label value href/>, <BandBar segments>
- external: 
- parameterise: 
- evidence: Visible in the dashboard screenshots; self-explaining-figure e2e case.

## gmblr / live-region-and-focus-management-kit  [experience]  reuse=5 maturity=5 coupling=low effort=S
- name: Live-region announcer and focus-management kit
- paths: src/App.tsx:162-182, src/App.tsx:394-406, src/App.tsx:1744-1751, src/App.tsx:272-282, src/ResearchView.tsx:162-172, src/ResearchView.tsx:328-343, src/ResearchView.tsx:407-410, src/ResearchView.tsx:1000-1031, src/ResearchView.tsx:1429-1443, src/research.css:38-49
- summary: One always-mounted role=status aria-live=polite aria-atomic region; say()/announce() clear then re-set (or append a nbsp) so an identical message is read twice; focusHeading() moves focus to main h1 after navigation; useRescueFocus(ref, rescue) layout-effect hook returns focus to the trigger when the focused node is unmounted (Stop audio, replaced race card); usePhone() useSyncExternalStore media-query hook.
- interface: say(message), announce(message), focusHeading(), useRescueFocus(ref, rescue), usePhone()
- external: 
- parameterise: Package as @foundry/a11y: <LiveRegion/>, useAnnounce(), useFocusOnRouteChange(), useRescueFocus(), useMediaQuery().
- evidence: Backed by browser-suite checks on focus after navigation, Stop audio and race advance; launch audit lessons.

## isw / ui-button-cva  [experience]  reuse=5 maturity=5 coupling=low effort=S
- name: Button + buttonVariants (cva)
- paths: packages/ui/src/components/button-variants.ts, packages/ui/src/components/button.tsx
- summary: Variants primary (orange gradient, ink text), secondary, dark, ghost, destructive, outlineDestructive, link; sizes sm h-7, md h-9, lg h-11, icon h-9, icon-sm h-7; loading spinner; asChild via Radix Slot. buttonVariants lives in a non-client file so server components can style links as buttons.
- interface: <Button variant size loading asChild/>, buttonVariants({variant,size})
- external: class-variance-authority ^0.7.1, @radix-ui/react-slot, lucide-react (Loader2)
- parameterise: Change the primary gradient and text colour; keep sizes and the server-safe split.
- evidence: Used across all console screens; documented rationale for ink-on-orange (white on orange is 2.73:1).

## nitksaa / ui-feedback-alert-empty-skeleton  [experience]  reuse=5 maturity=5 coupling=low effort=S
- name: Alert, EmptyState, Skeleton (Spinner unused)
- paths: src/components/ui/feedback.tsx
- summary: The feedback trio the conventions mandate instead of bare spinners or toasts: Alert tones neutral/info/success/warning/danger (role=alert for danger and warning, role=status otherwise), EmptyState (icon, title, description, action) and Skeleton (animate-pulse on surface-sunken). The result is inline feedback everywhere; sonner is mounted but never called.
- interface: <Alert tone title>, <EmptyState icon title description action/>, <Skeleton className/>
- external: 
- parameterise: Add a toast adapter on top of sonner for transient success messages and delete or wire the unused Spinner.
- evidence: Alert 155 uses, Skeleton 97, EmptyState 35; BUILD-CONVENTIONS forbids bare spinners

## cohost / use-dialog-hook  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: useDialog accessible modal hook
- paths: lib/hooks/useDialog.ts, components/automations/useDialogFocus.ts
- summary: One hook for modal behaviour: Escape closes, focus moves in, Tab is trapped, focus returns to the trigger, body scroll is locked, and dialogProps supplies role=dialog, aria-modal, aria-labelledby and tabIndex -1. A near-duplicate useDialogFocus exists for the automations drawers.
- interface: const { ref, dialogProps } = useDialog(open, onClose, labelledById)
- external: react
- parameterise: None needed; merge the duplicates and add a Modal wrapper component that renders the overlay.
- evidence: Used by Sidebar drawer, DashboardTour, NewAddonButton, ImportFromUrlModal, BookingEditor, NewBookingModal, BlockDatesButton and the expenses and maintenance pages; referenced by four wiring tests. The lightbox in DirectBookingPage hand-rolls a third version; the calendar BookingDrawer is not an acc…

## cohost / status-tone-badges  [experience]  reuse=5 maturity=4 coupling=medium effort=M
- name: Status to tone to badge system
- paths: lib/automations/status.ts, components/automations/LogStatusBadge.tsx, components/dashboard/logStatus.ts, components/bookings/BookingCard.tsx, components/admin/plan-meta.ts, components/notifications/NotificationItem.tsx
- summary: Pattern of a pure status table (label, tone neutral/info/success/warning/danger, plain-language description) feeding badge and dot class strings, with honest wording (Queued, Sending..., Sent, Waiting for you, Failed, Skipped, Cancelled) and describeSendFailure() that never leaks raw exception text.
- interface: describeLogStatus(status) -> LogStatusInfo, LOG_STATUSES, type LogTone, classifySendError(err), describeSendFailure(err, {keptText}), LOG_TONE_DOT, <LogStatusBadge status/>
- external: lucide-react
- parameterise: Collapse all maps into one tone -> class table; keep per-domain status tables as data only.
- evidence: automations-status.test.ts, log-status-consistency.test.ts (keeps two class maps in sync), automations-ui-copy.test.ts. At least five separate colour maps exist for statuses (BookingCard, LogStatusBadge+logStatus, PLAN_META, CleanerPortal STATUS_FLOW, NotificationItem).

## content-machine / cm-component-css  [experience]  reuse=5 maturity=4 coupling=low effort=M
- name: Core component stylesheet
- paths: dashboard/src/styles/components.css
- summary: 776 lines of BEM-ish classes for buttons, forms, switch, slider, segmented, tabs, chips, badges, cards, lists, empty states, skeletons, spinner, progress, overlays, callouts, tables, command palette, stepper, toast overrides and the app shell, with mobile rules. Mixed with domain pieces (post frames, kanban, calendar, studio, carousel) that should be split out.
- interface: Class names .btn, .field, .input, .select, .switch, .segmented, .tabs, .chip, .badge, .card, .list, .empty, .skeleton, .callout, .table, .dialog, .sheet, .popover, .menu, .tooltip, .shell, .sidebar, .toolbar, .page
- external: 
- parameterise: Split core vs domain; replace hardcoded #fff/#7A7A80/#111 with tokens; add breakpoint variables via build-time or documented constants.
- evidence: Used across all pages; 24px tap-target rules, status silhouettes at 480px, scroll-edge fades, focus ring rules.

## content-machine / cm-ui-primitives  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: React UI primitives
- paths: dashboard/src/ui/primitives.jsx
- summary: Button, IconButton, Badge, Chip, Kbd, Spinner, Skeleton, EmptyState, StatTile, Card, Field (auto id and aria wiring), Input, Textarea, native Select, Switch, Slider, Segmented, Tabs, Callout, ProgressBar, Stepper, with consistent loading, error and a11y behaviour.
- interface: Named exports Button, IconButton, Badge, Chip, Kbd, Spinner, Skeleton, SkeletonRows, EmptyState, StatTile, Card, CardHeader, PanelTitle, Field, Input, Textarea, Select, Switch, Slider, Segmented, Tabs, TabPanel, Callout, ProgressBar, Stepper
- external: @radix-ui/react-switch, @radix-ui/react-slider, @radix-ui/react-toggle-group, @radix-ui/react-tabs, lucide-react
- parameterise: Icon library import; add custom Select/combobox, date picker, data table; typed props if moving to TypeScript.
- evidence: 319 lines used throughout; Field wires htmlFor, aria-describedby, role=alert and sr-only required marks; Button loading sets aria-busy and disabled; Segmented selects on focus.

## content-machine / cm-ui-overlays  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Dialog, Sheet, Popover, Menu, Tooltip with focus restore
- paths: dashboard/src/ui/overlays.jsx
- summary: Radix-based Dialog (sizes 560/880/1100), ConfirmDialog (undo-over-confirm principle), right Sheet, Popover, non-modal Menu with separators and headings, TooltipProvider with tap-to-open on touch, Explained, and a focus-restore hook with MutationObserver fallback.
- interface: Dialog, ConfirmDialog, Sheet, Popover, Menu, TooltipProvider, Tooltip, Explained, useDisclosure, useRestoreFocusOnClose
- external: @radix-ui/react-dialog, @radix-ui/react-dropdown-menu, @radix-ui/react-popover, @radix-ui/react-tooltip
- parameterise: Z-index tokens; size set.
- evidence: 221 lines; used by dozens of dialogs and sheets; z-index scale documented so portals outrank sheets.

## content-machine / cm-query-state-and-errors  [experience]  reuse=5 maturity=4 coupling=medium effort=S
- name: Fetch-state and error UX contract
- paths: dashboard/src/ui/query.jsx, dashboard/src/ui/ai.jsx, dashboard/src/api/errors.js, dashboard/src/app/ErrorBoundary.jsx
- summary: QueryState renders failed, then loading skeleton, then empty, then children with a stale-error compact banner; QueryError offers Retry with a 'Tried again at' line; readFailure writes copy per status class; ErrorBoundary/RouteError/PageError separate in-shell and frame-level crashes and detect chunk-load errors; friendlyAiError/friendlyImageError map provider codes to titles, bodies and Settings deep links.
- interface: QueryState({query, empty, skeleton, children}), QueryError, failed(), retryOf(), readFailure(), ErrorBoundary, RouteError, PageError, friendlyAiError, friendlyImageError
- external: @tanstack/react-query, react-router-dom
- parameterise: Error-code catalogue in errors.js is AI-provider specific; keep shape and swap codes; Settings deep-link targets.
- evidence: Used by every data page; copy rules documented in comments; chunk-load detection copy 'This page needs a reload'.

## dd / media-card-kicker  [experience]  reuse=5 maturity=4 coupling=low effort=M
- name: Editorial media card: ratio image, coloured kicker, title, clamped excerpt, byline
- paths: index.html:84,90-99 (DD Talks, Special Exhibitions, DD Focus, Magazine, Newsroom sections; the file is minified into about 140 very long lines)
- summary: Column with gap 6px (md 8px): overflow-hidden image box with fixed aspect ratio (246/145 to 390/230 video; 362/362 to 682/681 magazine; 171/171 to 390/230 news; 300/326 to 353/375 exhibition) and hover scale-105 500ms; kicker Uncut Sans 600 uppercase 10px/12px in a category colour (#E76181 talks and exhibitions, #A6362C focus, #027980 magazine); title Roboto 700 15/17px; excerpt line-clamp-2; byline 13/15px #9F9E9E. Wrapped in one anchor.
- interface: Markup only; ratio and kicker colour set per instance
- external: Tailwind CSS
- parameterise: MediaCard({image, ratio, kicker, kickerTone, title, excerpt, byline, href}); tones from semantic tokens; aspect via CSS var.
- evidence: The most repeated unit in the repo: the card title/body typography classes (text-[0.9375rem] md:text-[1.0625rem] leading-[1.1875rem] md:leading-[1.3125rem]) appear 179 to 186 times with identical values. Images are 143 hotlinked WordPress uploads with loading=lazy and decoding=async. Gallery tiles …

## edubuddy / ui-card  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Card, CardHeader, CardBody, CardFooter
- paths: src/components/ui/index.tsx
- summary: Surface primitives: Card (rounded-card, 1px border-line, bg-surface, shadow-sm), CardHeader (title h2 15px/600, subtitle 13px ink-3, optional right-hand action, border-b, px-5 py-4), CardBody (p-5), CardFooter (border-t on surface-inset, 13px ink-2).
- interface: Card(div props); CardHeader({title?, subtitle?, action?, className?, children?}); CardBody(div props); CardFooter(div props).
- external: react ^19.2.8, tailwindcss ^4.3.3, clsx ^2.1.1, tailwind-merge ^3.6.0
- parameterise: Add `as`/asChild, a `padding` variant (compact/comfortable), elevation variant using --shadow-md/lg, and an interactive (link) variant to replace the hand-rolled linked card on the dashboard.
- evidence: Imported by all three implemented pages; CardFooter unused. Header comment states nothing in the file touches the DB or session.

## edubuddy / ui-badge-status-pill  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Tone system: Badge, StatusPill, TONE_CLASSES
- paths: src/components/ui/index.tsx
- summary: Tone = neutral/brand/good/warning/serious/critical mapped to soft background + ink text pairs. Badge (12px/500 pill, dot on by default) and StatusPill (larger rounded-lg with label + detail) always render a dot plus a word so status never relies on hue alone; the same Tone map feeds Note and Meter.
- interface: type Tone; Badge({tone?, dot?, className?, children}); StatusPill({tone?, label, detail?}).
- external: react ^19.2.8, tailwindcss ^4.3.3, clsx ^2.1.1, tailwind-merge ^3.6.0
- parameterise: Export TONE_CLASSES/DOT_CLASSES as the single tone registry shared by Badge, Note, StatTile and Meter (StatTile currently supports only good/warning/critical); add an icon slot for forced-colors mode.
- evidence: Badge used on all three pages (latency, severity, Fees paused, Resolved/Open); StatusPill unused. Soft/ink pairs measure 5.8-7.6:1 in light and 5.1-10:1 in dark.

## evntx / tailwind-merge-cn  [experience]  reuse=4 maturity=5 coupling=low effort=S
- name: Extended cn() with custom size and label classes
- paths: packages/ui/src/lib/utils.ts
- summary: clsx plus tailwind-merge extended with the custom type sizes (text-dense, text-meta, text-2xs, text-fig-*) and label voices so conflicting classes resolve correctly; also humanize and initials helpers.
- interface: cn(...inputs), humanize(), initials()
- external: clsx, tailwind-merge 3
- parameterise: The list of custom class groups.
- evidence: Imported by every component in the UI package.

## evntx / ui-navigation-primitives  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Navigation primitives
- paths: packages/ui/src/components/tabs.tsx, packages/ui/src/components/breadcrumb.tsx, packages/ui/src/components/pagination.tsx, packages/ui/src/components/accordion.tsx, packages/ui/src/components/collapsible.tsx, packages/ui/src/components/scroll-area.tsx, apps/web/src/components/nav-tabs.tsx
- summary: Tabs with segmented and underline variants (2px signal underline), breadcrumb, pagination, accordion, collapsible, scroll area and a URL-driven NavTabs wrapper.
- interface: Tabs({variant}), NavTabs({items})
- external: radix-ui
- parameterise: Token file; NavTabs routing hook.
- evidence: Navigation section in the specimen page; used on detail pages.

## evntx / link-abstraction-seam  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Framework-agnostic link and navigation seam
- paths: packages/ui/src/components/link.tsx, apps/web/src/components/providers.tsx
- summary: LinkProvider, AppLink and useNavigate let the UI package avoid importing next/*; the host app injects next/link and the router through a RouterBridge.
- interface: LinkProvider({component}), AppLink, useNavigate()
- external: 
- parameterise: Provide the router adapter per host framework.
- evidence: Every navigational component in the UI package uses it.

## evntx / status-glyph-grammar  [experience]  reuse=4 maturity=5 coupling=medium effort=S
- name: Status glyph grammar and lifecycle map
- paths: packages/ui/src/components/glyph.tsx, packages/ui/src/components/status-badge.tsx, packages/ui/src/components/badge.tsx, packages/ui/src/lib/status.ts
- summary: Seven hand-drawn SVG glyph shapes (hollow, square, circle, check, triangle, diamond, half) paired with a word so status never relies on colour, a StatusBadge, tone maps and a LIFECYCLES registry for 12 event-finance kinds with graceful degradation for unknown statuses.
- interface: Glyph({shape}), StatusBadge({kind,status}), statusDef(kind,status), statusOptions(kind), glyphOf(), LIFECYCLES
- external: 
- parameterise: Replace LIFECYCLES with an app-supplied registry; keep glyph set.
- evidence: Used in tables, board, timelines; status-trace.test.ts covers the map (156 lines).

## evntx / empty-error-loading-states  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Empty, error and loading states
- paths: packages/ui/src/components/empty-state.tsx, packages/ui/src/components/inline-alert.tsx, packages/ui/src/components/skeleton.tsx, apps/web/src/components/status-screens.tsx, apps/web/src/components/icon-empty-state.tsx, apps/web/src/components/page-skeletons.tsx, apps/web/src/app/global-error.tsx
- summary: Left-aligned empty states with drawn glyphs and skeleton column heads, inline alerts with a 2px rule and live-region roles, a StatusScreen for 404/500/forbidden, static skeletons, and a global-error page styled with inline Datum hexes so it renders if CSS fails.
- interface: EmptyState({glyph,title,hint,action,columns}), InlineAlert({tone}), StatusScreen({code,title})
- external: 
- parameterise: Copy and glyph choice; make skeletons density-aware.
- evidence: Used across pages; page-skeletons is off-system (fixed h-11, bg-muted, rounded-md) and should be rewritten when lifting.

## evntx / toast-feedback  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Toast system
- paths: packages/ui/src/components/sonner.tsx, apps/web/src/app/globals.css
- summary: Sonner themed as an inverse toast: bottom-left, 380px, 6s, 2px draining bar when an action is offered, offset by the sidebar width and lifted above sticky footers via data-sticky-footer.
- interface: Toaster, toast()
- external: sonner
- parameterise: Position, duration; CSS offsets depend on the sidebar variable names.
- evidence: Used by all server-action flows; Feedback section in specimen.

## getfit / a11y-naming-and-focus-helpers  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Accessible-name helpers and scroll-region wrapper
- paths: src/lib/a11y.ts, src/ui/ScrollRegion.tsx
- summary: nameWithCount() builds 'Label, N' accessible names for filter chips and tabs (so the visible count is part of the name); ScrollRegion turns a horizontally scrolling table or strip into a focusable, named region.
- interface: nameWithCount(label, count), <ScrollRegion label>
- external: 
- parameterise: 
- evidence: Heading and accessible-name assertions in e2e/design-system.spec.ts.

## getfit / overlay-drawer-dialog  [experience]  reuse=5 maturity=4 coupling=low effort=M
- name: Drawer (right/left/bottom) and Dialog with focus trap and scroll lock
- paths: src/ui/Overlay.tsx
- summary: useFocusTrap, SCRIM, CloseButton, Drawer (md/lg/xl widths, three edges, bottom sheet on phones) and Dialog; focus is trapped and restored, Escape closes, onClose is held in a ref so re-renders do not reset focus. URL-driven opening (?new=1, ?record=1) is the usual caller pattern.
- interface: <Drawer open onClose side size title>, <Dialog open onClose title>, useFocusTrap(ref, active)
- external: 
- parameterise: None.
- evidence: Overlay focus e2e case; 25 component files use Dialog. Weakness: comment says the page behind is made inert but the code does not set inert; body overflow lock is set inline per overlay.

## getfit / menu-system  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: useMenu hook and Menu panel/items
- paths: src/ui/Menu.tsx, src/components/shell/useMenu.ts
- summary: Disclosure menu with roving tabindex, arrow/Home/End/Escape handling, click-outside, MenuPanel, MenuItem, MenuRadioItem, MenuLink, MenuSeparator, MenuLabel.
- interface: useMenu() -> {open, triggerProps, panelProps}, <MenuPanel>, <MenuItem>, <MenuRadioItem>
- external: 
- parameterise: 
- evidence: 

## getfit / toast-note-meter  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Toast provider, inline Note and Meter
- paths: src/ui/Feedback.tsx
- summary: ToastProvider/useToast with two live regions (role status and role alert); risk toasts never auto-dismiss, others last 5s and pause on hover or focus. Note is the inline callout; Meter is the labelled progress bar.
- interface: useToast().push({tone,title,body}), <Note tone>, <Meter value max label>
- external: 
- parameterise: 
- evidence: 47 aria-live uses in the repo; toast behaviour is documented in docs/DESIGN.md.

## getfit / badge-state-cell  [experience]  reuse=4 maturity=5 coupling=medium effort=S
- name: Badge pill, StateCell plain-word status and tone maps
- paths: src/ui/Badge.tsx
- summary: Tone enum (neutral, ok, warn, risk, info, accent) rendered as a pill only for exceptions; StateCell prints the ordinary state as a plain grey word. STATE_TONE maps domain states to tones and healthTone maps a health band.
- interface: <Badge tone>, <StateCell state>, STATE_TONE, healthTone()
- external: 
- parameterise: STATE_TONE and healthTone import gym domain enums from @/modules and @/lib/enums; replace with the new domain's state map. Badge itself is generic.
- evidence: Pill-vs-word rule asserted in the pills e2e case.

## getfit / data-table-kit  [experience]  reuse=5 maturity=4 coupling=low effort=M
- name: Table primitives, sticky head, sortable TH, edge-fade scroll rail
- paths: src/ui/Table.tsx, src/ui/ScrollRail.tsx, src/ui/ScrollRegion.tsx
- summary: TableWrap, THead, TH (sortable with aria-sort), TBody, TR, TD, PrimaryCell on a 48px row pitch; sticky head is opt-in via max-height; ScrollRail/useEdgeRail adds literal-class edge fades on horizontal overflow.
- interface: <TableWrap><THead><TH sort>..., useEdgeRail(), <EdgeRail>
- external: 
- parameterise: 
- evidence: Row-pitch e2e assertion. Tailwind needs literal class names, hence the explicit rail-fade-* masks.

## getfit / tabs-link-and-state  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: LinkTabs, Tabs, TabPanel and the section-tab wrappers
- paths: src/ui/Tabs.tsx, src/components/shell/AccessTabs.tsx, src/components/settings/SettingsTabs.tsx, src/components/reports/ReportTabs.tsx
- summary: Route-driven LinkTabs (tabs are links, so the URL is the state) plus a client Tabs/TabPanel pair; count pills in the label feed nameWithCount. Section tab bars in settings, access and reports are thin wrappers.
- interface: <LinkTabs items=[{href,label,count}]>, <Tabs>, <TabPanel>
- external: 
- parameterise: 
- evidence: Section-tab e2e case. Tabs and LinkTabs duplicate the count-pill markup.

## getfit / figure-metric-explainer  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Figure, Stat, Delta and the self-explaining MetricLabel popover
- paths: src/ui/Metric.tsx
- summary: Tabular large-figure typography (36/28/24px) with a unit rule: no figure without its unit or denominator. MetricLabel dotted-underlines the label and opens a non-modal disclosure that defines the metric.
- interface: <Figure>, <Stat label value unit>, <Delta value>, <MetricLabel definition>
- external: 
- parameterise: 
- evidence: Self-explaining-figure e2e case. Popover closes only on Escape and click-outside; some comments still mention a retired serif.

## getfit / empty-skeleton-states  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: EmptyState (server component) and Skeleton family
- paths: src/ui/EmptyState.tsx, src/ui/Skeleton.tsx
- summary: EmptyState says which kind of empty it is and offers the action ('Add the first one' versus 'Clear the filters'); deliberately not a client component so it can render in server pages. SkeletonBar, SkeletonCard, PageSkeleton use a skeleton-sweep keyframe.
- interface: <EmptyState title body action>, <SkeletonBar>, <SkeletonCard>, <PageSkeleton>
- external: 
- parameterise: 
- evidence: Empty-state e2e case. Sections still re-declare local Empty and skeleton components (duplication).

## getfit / avatar-icon-caret  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Avatar, Icon wrapper and Caret
- paths: src/ui/Avatar.tsx, src/ui/Icon.tsx, src/ui/Caret.tsx
- summary: Initial-letter avatar, Phosphor icon wrapper with sm 14 / md 16 / lg 20 / xl 28 sizes and aria-hidden by default, and the disclosure caret.
- interface: <Avatar name>, <Icon as size>, <Caret open>
- external: @phosphor-icons/react ^2.1
- parameterise: Swap the icon import if not Phosphor.
- evidence: 

## gmblr / buttons-primary-secondary-text-icon  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Button set: primary, secondary, text, icon (56px / 44px targets)
- paths: src/styles.css:66-77, src/styles.css:147-160, src/styles.css:685-726, src/styles.css:1025-1031, src/styles.css:2284-2286, src/research.css:176-192, src/research.css:450-458, src/research.css:482-489, src/research.css:725-734
- summary: Four button roles as CSS classes: .primary (cobalt, white text, min-height 56, radius 8), .secondary (white, 1px border), .text-button (44px min, bold small), .icon-button (44x44). Disabled state via opacity .52 plus aria-disabled; pressed state darkens by filter; hover only on hover-capable devices. The desk re-implements the same roles with different classes and radius 10.
- interface: className primary / secondary / text-button / icon-button; modifiers hear-compact, hear-card; .button-trailing divider
- external: lucide-react@^1.45.0 (icons)
- parameterise: Build as <Button variant size icon loading/> with cva; token the 56/48/44 heights; unify radius; replace filter-darken with explicit hover/active tokens (#103bad / #0e3399 already exist).
- evidence: Used on every screen; target size asserted at >=44px (56px primary) by the browser suite on 5 viewports.

## gmblr / status-banner-notice-family  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Status banner and notice family (sticky demo banner, dismissible notice, draft note, info strip)
- paths: src/styles.css:328-387, src/styles.css:1032-1086, src/styles.css:651-678, src/styles.css:1271-1279, src/research.css:127-139, src/research.css:261-303, src/App.tsx:486-501, src/App.tsx:599-654
- summary: Seven banner variants on two colour families: amber (#fff2da) for waiting/incomplete/unreviewed (.demo-banner sticky top, .notice dismissible with 44px X, .draft-note, .race-status.warning, .research-connection offline/error sticky) and blue (#eaf0ff/#e9eefc) for neutral information (.audio-playing, .research-notice, .onboarding). Icon + text, never colour alone; messages are also routed through the live region.
- interface: <Banner tone='warning/info' sticky dismissible icon actions/>
- external: lucide-react (Info, WifiOff, Volume2, X)
- parameterise: Unify onto one <Alert> with tone tokens (warning/info/success/danger) and sticky option; fix the missing role on .notice (announced only through say()).
- evidence: Used across all 8 demo screens and the desk; PRD: 'Reserve amber for waiting or incomplete information'.

## gmblr / connection-state-bar-and-tab-title  [experience]  reuse=5 maturity=4 coupling=medium effort=M
- name: Connection/freshness bar with state-mirroring document title
- paths: src/ResearchView.tsx:89, src/ResearchView.tsx:203-297, src/ResearchView.tsx:328-330, src/ResearchView.tsx:432-461, src/research.ts:1545-1557, src/research.css:261-289
- summary: A single status element that stays mounted and changes its words (loading / connected / offline / error) so each change is announced; it becomes sticky and amber when data is not live so a frozen list is never read as current; 'last updated' time sits outside the live region; document.title mirrors the state ('Offline, may be out of date'); polling pauses when the tab is hidden and restarts on visibilitychange/online.
- interface: type Connection = loading/connected/error/offline; deskTitle(connection, race, observedAt)
- external: 
- parameterise: Extract <FreshnessBar status lastUpdated onRetry/> and a usePolling(url,{etag,interval}) hook; remove race wording.
- evidence: Browser suite offline/reconnect checks; launch audit 'explicit stale/offline states'.

## gmblr / empty-state-and-loading-placeholder  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Empty states, reserved-space skeleton and boot/error fallbacks
- paths: src/styles.css:1414-1459, src/research.css:305-319, src/research.css:1060-1079, src/main.tsx:39-93, index.html:58-77
- summary: Empty state (icon, h2, <=440px paragraph, one action; illustrated variant with 96x100 rounded tile and badge), skeleton that reserves min-height 100svh so content does not jump on arrival, inline boot paragraph in index.html, <noscript> message, Suspense fallback and an error boundary (role=alert, 56px Reload button) that speak plainly on slow links.
- interface: .empty, .record-empty, .empty-illustration, .research-empty, .research-pending, LoadBoundary
- external: 
- parameterise: Make <EmptyState icon title body action/>, <Skeleton variant/>, <ErrorBoundaryScreen/>; token the illustration palette.
- evidence: Every list/empty case in the audit; copy states what is missing and the next step.

## harness / ui-controls-core  [experience]  reuse=5 maturity=4 coupling=low effort=M
- name: Core control primitives (Button, Switch, Segmented, Select, Tabs, Kbd)
- paths: src/components/ui/Button.tsx, src/components/ui/Switch.tsx, src/components/ui/Segmented.tsx, src/components/ui/Select.tsx, src/components/ui/Tabs.tsx, src/components/ui/Kbd.tsx, src/components/ui/styles/controls.css
- summary: Keyboard-operable controls with sizes 26/32/40: Button (primary/secondary/ghost/danger, loading LED loader, kbd, icon), IconButton (label required), LinkButton, Switch (breaker), Checkbox (indeterminate), Segmented (radio group), Select (custom listbox with type-ahead), Tabs (roving tabindex), Kbd (mac/pc glyphs).
- interface: barrel src/components/ui/index.ts; props variant, size, loading, icon, iconRight, kbd, block, pressed, badge
- external: react 19, lucide-react (icons via renderIcon)
- parameterise: Kbd imports formatKeys from src/lib/shortcuts.ts; rename ui- prefix and #harness-layer; chamfer-diag is a skin choice.
- evidence: ui README inventory, living styleguide at #/styleguide, rendered in dark and light; no per-component DOM tests seen

## harness / ui-overlay-system  [experience]  reuse=5 maturity=4 coupling=low effort=M
- name: Overlay system (Modal, ConfirmDialog, Drawer, Popover, Menu, Tooltip, internals)
- paths: src/components/ui/Overlay.tsx, src/components/ui/Popover.tsx, src/components/ui/Menu.tsx, src/components/ui/Tooltip.tsx, src/components/ui/internal.tsx, src/components/ui/styles/surfaces.css
- summary: Portal-based overlays with focus trap and focus return, top-most Esc only, presence exit animations, scrim blur, Modal sizes 420/560/760/1040, ConfirmDialog danger starting on Cancel, right Drawer, anchored Popover that flips and clamps, role=menu with type-ahead, Tooltip. Hooks: useFocusTrap, usePresence, useAnchoredPosition, useOutsidePress, useControllable, mergeRefs.
- interface: Modal, ConfirmDialog, Drawer, Popover, Menu, Tooltip, Portal (#harness-layer), useFocusTrap, usePresence
- external: react 19
- parameterise: Rename portal root id; make scrim blur optional (software-GL caveat).
- evidence: used for all dialogs and menus; z-index ladder in tokens; styleguide

## harness / toast-notice-system  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Toasts, notices and live-region announcer
- paths: src/lib/toast.ts, src/components/ui/Toast.tsx, src/components/ui/Display.tsx, src/components/ui/announce.ts
- summary: Store-backed toasts: coalesce repeats to xN, cap 5, severity durations (4500/4500/7000/9000 ms), 10-segment fuse that pauses on hover/focus, optional action, errors role=alert; Notice banners (info/success/warning/error, compact, dismiss); announce() polite live region.
- interface: toast API in src/lib/toast.ts, <ToastViewport/>, <Notice/>, announce(msg)
- external: 
- parameterise: Position offset assumes bottom ticker (above 26px ticker); expose as var.
- evidence: used by every mutation failure via actions.ts; styleguide

## harness / data-table-keyboard  [experience]  reuse=5 maturity=4 coupling=low effort=M
- name: Keyboard-first DataTable with list navigation and reorder
- paths: src/components/ui/DataTable.tsx, src/components/ui/useListNavigation.ts, src/components/ui/useReorder.ts, src/components/ui/reorder.ts, tests/pages/reorder.test.ts
- summary: Sortable table with J/K/Home/End, Enter open, Space/X select, row tone stripe, dense 28px vs 34px rows, minTableWidth column hiding, data-row-ignore; useListNavigation roving focus; useReorder drag (4px threshold) with keyboard and menu alternatives for WCAG 2.5.7.
- interface: DataTable, Table/THead/TBody/TR/TH/TD, useListNavigation, useReorder, reorder helpers
- external: 
- parameterise: No virtualisation; add for large tables.
- evidence: reorder pure helpers tested in tests/pages/reorder.test.ts; DataTable used in Work, Projects, Artifacts and UsagePanel

## harness / display-readouts  [experience]  reuse=5 maturity=4 coupling=medium effort=S
- name: Display primitives (Panel, Stat, Money, EmptyState, Skeleton, Chip, Swatch, CopyChip, Checker, Ring)
- paths: src/components/ui/Display.tsx, src/components/ui/Panel.tsx, src/components/ui/Ring.tsx, src/components/ui/Swatch.tsx, src/components/ui/CopyChip.tsx, src/components/ui/Checker.tsx, src/components/ui/styles/display.css, src/components/ui/styles/visual.css
- summary: Panel (eyebrow, count, tone strip, scroll, inset/raised), Divider, Stat with delta and LED, Countdown, RelativeTime, Money (INR/USD), EmptyState (neutral/celebrate), scanning Skeleton, removable Chip, Swatch, CopyChip (Shift+click alt), Checker transparency pattern, Ring.
- interface: components listed; Countdown/RelativeTime use useNowMs from src/lib/store.ts
- external: 
- parameterise: Inject a now-tick hook instead of importing the app store; Money locale from config.
- evidence: styleguide; used on every page

## harness / shortcut-registry  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Keyboard shortcut registry and cheat sheet
- paths: src/lib/shortcuts.ts, src/app/ShortcutSheet.tsx, src/app/GlobalShortcuts.tsx, tests/foundation/routes-shortcuts.test.ts
- summary: Registry with chords (mod+k), sequences (g h, 1200ms timeout), typing guard, aria-modal suppression unless allowInModal, repeat control, mac/pc glyph formatting and a listing hook that feeds the '?' sheet.
- interface: useShortcut, formatKeys, useShortcutListing
- external: 
- parameterise: Move app bindings out of GlobalShortcuts.
- evidence: routes-shortcuts and new-job-shortcut tests; used across the shell

## isw / ui-kit-shadcn-package  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: @isw/ui shared component package (shadcn style)
- paths: packages/ui/src/components, packages/ui/src/index.ts, packages/ui/src/lib, apps/web/components/shared
- summary: Radix-based primitives: avatar, button, card, command palette, data table, dialog, dropdown, empty state, form (react-hook-form), kanban, logo, metric tile, page header, pagination, popover, scroll area, select, sheet, skeleton, status pill, tabs, toast, tooltip, plus cn, format and use-return-focus helpers. Visual detail is for the design lens.
- interface: Named exports from @isw/ui.
- external: @radix-ui/*, class-variance-authority, tailwind-merge, lucide-react, sonner, @tanstack/react-table, react-hook-form
- parameterise: Brand tokens only.
- evidence: Used by all apps; a11y project checks key flows.

## isw / ui-overlay-primitives  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Overlay and navigation primitives (Dialog, Sheet, Popover, DropdownMenu, Tooltip, Select, Tabs, ScrollArea)
- paths: packages/ui/src/components/dialog.tsx, packages/ui/src/components/sheet.tsx, packages/ui/src/components/popover.tsx, packages/ui/src/components/dropdown-menu.tsx, packages/ui/src/components/tooltip.tsx, packages/ui/src/components/select.tsx, packages/ui/src/components/tabs.tsx, packages/ui/src/components/scroll-area.tsx, packages/ui/src/lib/use-return-focus.ts
- summary: Radix-based wrappers styled to the tokens. Dialog has sm/md/lg sizes and Header/Title/Description/Body/Footer parts and returns focus on close; Sheet is the right-side panel (sm/md/lg/xl) that the PRD uses instead of stacking modals; Tabs use a 2px orange underline.
- interface: Dialog*, Sheet*, Popover*, DropdownMenu*, Tooltip/SimpleTooltip, Select*, Tabs/TabsList/TabsTrigger/TabsContent, ScrollArea, useReturnFocus
- external: @radix-ui/react-dialog, @radix-ui/react-popover, @radix-ui/react-dropdown-menu, @radix-ui/react-tooltip, @radix-ui/react-select, @radix-ui/react-tabs, @radix-ui/react-scroll-area
- parameterise: Token swap only.
- evidence: Used throughout apps/web; Radix supplies keyboard and ARIA behaviour; web e2e and axe suites run over screens that use them.

## isw / ui-surface-kit  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Surface kit (Card, Skeleton, EmptyState, Avatar)
- paths: packages/ui/src/components/card.tsx, packages/ui/src/components/skeleton.tsx, packages/ui/src/components/empty-state.tsx, packages/ui/src/components/avatar.tsx
- summary: Card with optional interactive hover lift (motion-reduce aware) and Header/Title(as h2-h4)/Description/Content/Footer; shimmer Skeleton; dashed-border EmptyState with icon, title, description, action; Avatar with hash-picked palette and initials fallback, decorative aria-hidden.
- interface: Card*, Skeleton, EmptyState({icon,title,description,action}), Avatar
- external: @radix-ui/react-avatar
- parameterise: Token swap; add a required-action lint for EmptyState (35 of 62 empty states give no action per docs/prd-conformance.md).
- evidence: Used on nearly every console page; PRD rule 'never a blank screen' implemented through EmptyState.

## isw / ui-data-table  [experience]  reuse=5 maturity=4 coupling=medium effort=M
- name: DataTable (TanStack) with progressive disclosure and mobile card list
- paths: packages/ui/src/components/data-table.tsx
- summary: Table with defaultVisibleCount (PRD 'six columns by default, thirty on request') and a Columns menu, sticky header, keyboard row activation, skeleton rows, EmptyState integration, and a card-list rendering below the sm breakpoint.
- interface: <DataTable columns data onRowClick isLoading emptyTitle emptyDescription emptyAction defaultVisibleCount getRowId stickyHeader/>; re-exports ColumnDef
- external: @tanstack/react-table ^8.20.6 (not declared in packages/ui/package.json)
- parameterise: Declare the dependency; expose column-visibility persistence.
- evidence: Implements PRD section 3.1 rule 2; used by list pages.

## isw / ui-command-palette  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Command palette (cmdk)
- paths: packages/ui/src/components/command-palette.tsx, apps/web/components/shell/command-palette-provider.tsx
- summary: Cmd/Ctrl+K palette with 150ms exit animation, focus return, aria-modal, Tab trap, shouldFilter=false (the app filters), empty state 'No results. Try a different search.' The web provider adds Actions (Go to Today, Create deal ...) filtered by role and entity search from two letters.
- interface: <CommandPaletteShell open onOpenChange placeholder value onValueChange/>, CommandGroup, CommandItem, CommandEmpty
- external: cmdk ^1.0.4
- parameterise: Provider: replace role-filtered actions and entity search.
- evidence: PRD keyboard-first rule; guide documents behaviour; the provider is app-specific.

## isw / site-safe-motion-primitives  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Reveal, CountUp, Countdown, Marquee (never hide content)
- paths: apps/site/src/components/ui/reveal.tsx, apps/site/src/components/ui/count-up.tsx, apps/site/src/components/ui/countdown.tsx, apps/site/src/components/ui/marquee.tsx
- summary: Scroll and number effects built so content is visible without JS or with reduced motion: Reveal arms its hidden state only below the fold, CountUp ships the final value in markup plus sr-only text, Countdown is role=timer and renders after mount, Marquee runs 45px/s, pauses off-screen and becomes a swipeable region under reduced motion.
- interface: <Reveal delay/>, <CountUp value/>, <Countdown to label/>, <Marquee reverse label gap decorative/> (MARQUEE_SPEED 45)
- external: IntersectionObserver
- parameterise: None.
- evidence: Axe-clean under reducedMotion 'reduce'; comments explain each rule.

## nitksaa / ui-button-cva  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Button (cva variants, sizes, asChild)
- paths: src/components/ui/button.tsx
- summary: class-variance-authority button: variants primary, secondary, ghost, danger, danger-outline, success, link; sizes sm h-8, md h-9, lg h-10, public min-h-12, icon size-9, icon-sm size-8; asChild via Radix Slot; defaults secondary/md and type=button so it never submits a form by accident. No loading prop (call sites compose Loader2 by hand 33 times).
- interface: <Button variant size asChild /> and exported buttonVariants()
- external: class-variance-authority, @radix-ui/react-slot, tailwind-merge
- parameterise: Add a loading prop that swaps in the (currently unused) Spinner and disables the button.
- evidence: used on nearly every screen; rendered in all six screenshots

## nitksaa / ui-badge-and-status-tone-registries  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Badge plus status-to-tone registries
- paths: src/components/ui/badge.tsx, src/lib/submissions/state-machine.ts, src/lib/outreach/shared.ts, src/components/campaigns/status-badge.tsx, src/components/queue/badges.tsx
- summary: Pill badge with tones neutral, brand, success, warning, danger, info, solid, plus the pattern of one registry mapping each domain state to a tone and a plain-words label (STATE_LABELS_INTERNAL, STATE_TONES, CAMPAIGN_STATUS_TONES). AgeBadge shows a short value ('4d') with a screen-reader phrase and goes amber at warn, red at SLA.
- interface: <Badge tone>; const XXX_TONES: Record<State, Tone>; const XXX_LABELS: Record<State, string>
- external: 
- parameterise: Keep Badge and the registry pattern; replace the domain state lists.
- evidence: 95 Badge uses; colour is never the sole carrier (text always present)

## nitksaa / ui-page-primitives  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: PageHeader, Stat, Section, DescriptionList
- paths: src/components/ui/page.tsx
- summary: The page-composition kit: PageHeader (full-width bar on surface with border-b px-6 py-4; truncating h1 text-lg font-semibold, description, actions, and a children slot that settings uses for its tab bar), Stat (label/value/hint/tone, tabular-nums text-2xl), Section (30 uses) and DescriptionList. Gives every internal screen the same skeleton.
- interface: <PageHeader title description actions/>, <Stat label value hint tone/>, <Section/>, <DescriptionList items/>
- external: 
- parameterise: Add a responsive breadcrumb slot; title size is currently fixed text-lg.
- evidence: PageHeader 41 uses, Stat 69 uses, Section 30 uses

## nitksaa / ui-dialog-family  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Dialog, Header, Body, Footer (Radix)
- paths: src/components/ui/dialog.tsx
- summary: Radix dialog with a blurred 45% ink overlay (hard-coded oklch, not a token), content max-w-lg rounded-xl with the slide-up animation, DialogHeader/Body/Footer and hideClose. Reused as the mobile navigation drawer (w-[17rem]) and for every confirmation. No bottom-sheet variant.
- interface: <Dialog><DialogContent hideClose>...</DialogContent></Dialog>
- external: @radix-ui/react-dialog
- parameterise: Promote the overlay colour to a --color-scrim token; add side="left/bottom" variants.
- evidence: 35 uses; keyboard-only journeys cover dialogs

## picasso / button-and-icon-button  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Button and IconButton
- paths: src/components/ui/button.tsx, src/components/ui/icon-button.tsx, src/components/ui/button-variants.ts
- summary: Six variants (primary, secondary, ghost, outline, danger, subtle), four sizes (xs h-6 to lg h-11), block, asChild, icon and iconRight, loading that keeps the label; IconButton requires aria-label by type.
- interface: <Button variant size block loading asChild icon iconRight>, <IconButton aria-label size>
- external: @radix-ui/react-slot ^1.1.2, class-variance-authority
- parameterise: 
- evidence: Variants covered by tests/unit/ui/variants.test.ts; rendered in system screenshots.

## picasso / layout-primitives  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Layout primitives (Panel, Stack, Grid, Section, SplitPane)
- paths: src/components/ui/panel.tsx, src/components/ui/stack.tsx, src/components/ui/grid.tsx, src/components/ui/section.tsx, src/components/ui/toolbar.tsx, src/components/ui/separator.tsx, src/components/ui/scroll-area.tsx, src/components/ui/split-pane.tsx
- summary: Panel family with default/inset/flush variants, Stack/Row/Spacer with named gap ladder, Grid with columns 1-6 or auto-fit minItemWidth, Section with heading level, Toolbar, labelled Separator, ScrollArea, and a keyboard-operable SplitPane.
- interface: Panel, PanelHeader, PanelTitle, PanelDescription, PanelContent, PanelFooter, Stack, Row, Spacer, Grid, Section, Toolbar, Separator, ScrollArea, SplitPane
- external: @radix-ui/react-scroll-area, @radix-ui/react-separator
- parameterise: 
- evidence: Used across every surface; rendered in system screenshots.

## picasso / overlay-kit  [experience]  reuse=5 maturity=4 coupling=low effort=M
- name: Dialog, AlertDialog, Sheet, Popover, HoverCard, Tooltip, DropdownMenu
- paths: src/components/ui/dialog.tsx, src/components/ui/alert-dialog.tsx, src/components/ui/sheet.tsx, src/components/ui/popover.tsx, src/components/ui/hover-card.tsx, src/components/ui/tooltip.tsx, src/components/ui/dropdown-menu.tsx
- summary: Radix wrappers styled from overlay-styles. Dialog requires a title (hideTitle for visual hide) and has four sizes; AlertDialog takes tone, confirmLabel and a confirming state; Sheet slides from right, left or bottom (mobile drawer); Tooltip is composed with its provider; DropdownMenu has a destructive item.
- interface: Dialog/DialogContent(title, size, hideTitle), AlertDialog(tone, confirmLabel, confirming), Sheet(side, size), Popover, HoverCard, Tooltip, DropdownMenu
- external: @radix-ui/react-dialog, @radix-ui/react-alert-dialog, @radix-ui/react-popover, @radix-ui/react-hover-card, @radix-ui/react-tooltip, @radix-ui/react-dropdown-menu
- parameterise: 
- evidence: Used in review, settings, ops and shell; accessible names type-enforced.

## picasso / feedback-states  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Empty, error, unavailable, callout, skeleton, spinner
- paths: src/components/ui/empty-state.tsx, src/components/ui/error-state.tsx, src/components/ui/unavailable-state.tsx, src/components/ui/callout.tsx, src/components/ui/skeleton.tsx, src/components/ui/spinner.tsx, src/components/ui/visually-hidden.tsx
- summary: The state set that carries the system's character: EmptyState requires a headline, ErrorState is role=alert with an optional support reference, UnavailableState is role=status and lists what still works, Callout picks note or alert, Skeleton replaces page spinners, Spinner is inline only.
- interface: EmptyState(headline, size), ErrorState(reference), UnavailableState(stillAvailable), Callout(tone, urgent), Skeleton(rect/text/circle), Spinner, VisuallyHidden
- external: 
- parameterise: 
- evidence: 27 loading.tsx, 5 error.tsx and 7 not-found.tsx files built on these; shots/system-light.png.

## picasso / status-and-display-atoms  [experience]  reuse=5 maturity=4 coupling=low effort=M
- name: Badge, Chip, Stat, Meter, Progress, Avatar, Timeline, KeyValue, CodeBlock, Kbd
- paths: src/components/ui/badge.tsx, src/components/ui/chip.tsx, src/components/ui/stat.tsx, src/components/ui/meter.tsx, src/components/ui/progress.tsx, src/components/ui/progress-math.ts, src/components/ui/avatar.tsx, src/components/ui/timeline.tsx, src/components/ui/definition-list.tsx, src/components/ui/code-block.tsx, src/components/ui/kbd.tsx, src/components/ui/color-swatch.tsx
- summary: Data-display atoms. Badge and Chip share a tone x variant x size matrix with dot and onMedia; Stat leaves the delta tone to the caller; Meter has a threshold marker and over-state with role=meter; Progress has an indeterminate sweep; Avatar uses seeded hue; CodeBlock has copy and line numbers.
- interface: Badge(tone, variant, size, dot, onMedia), Chip(label, value, onClick, onRemove), Stat(delta, size, chart), Meter(threshold), Progress, Avatar, AvatarStack, Timeline, DefinitionList, CodeBlock, Kbd, ColorSwatch
- external: @radix-ui/react-avatar, @radix-ui/react-progress
- parameterise: 
- evidence: progress-math 5 tests; variants 14 tests; known defect: AvatarStack initials clip at size sm.

## picasso / data-table  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: DataTable (sortable, dense, accessible)
- paths: src/components/ui/data-table.tsx, src/components/ui/data-table-sort.ts, tests/unit/ui/data-table-sort.test.ts
- summary: Dense generic table with tri-state sort and aria-sort, required caption (accessible name), sticky header, loading skeleton rows, required empty content, keyboard-selectable rows (onRowSelect, selectedKey), maxHeight, no zebra striping. Sort logic is pure and tested. Not virtualised.
- interface: <DataTable columns rows rowKey caption empty sort defaultSort onSortChange stickyHeader dense loading loadingRows onRowSelect selectedKey maxHeight>, sortRows, nextSortState, compareValues, ariaSort
- external: 
- parameterise: Add row virtualisation for large sets; add responsive card fallback below md.
- evidence: 13 sort tests; used in ledger, members and audit tables.

## planet-group / neo-content-card  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Content card with media, badges and footer
- paths: apps/site/src/styles/brisk.css, apps/site/src/components/RegistryHub.astro, apps/site/src/pages/guides/index.astro
- summary: Card with 200px media area (object-fit cover, hover zoom 1.04), top-left uppercase badge, bottom-right pill badge, body (title, accent subtitle, muted description) and a ruled footer with chips and a full-width ghost button. Falls back to a gradient initials placeholder when no image.
- interface: .b-card > .b-card-media(.tall) + .b-badge-tl/.b-badge-br + .b-card-body(.b-card-title .b-card-sub .b-card-desc .b-card-foot); .b-placeholder (initials)
- external: 
- parameterise: Make props explicit (image, badgeTL, badgeBR, title, subtitle, description, chips, cta), add width/height or aspect-ratio to stop CLS, make the whole card a single link target, add srcset.
- evidence: Rendered for guides, registries, events and related-items across 6 cities with audit 100/100 on every build.

## planet-group / faq-accordion  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: FAQ accordion on native <details> with FAQPage JSON-LD
- paths: apps/site/src/styles/brisk.css, apps/site/src/components/RegistryDetail.astro, apps/site/src/pages/guides/[slug].astro, apps/site/src/lib/registries.ts
- summary: Bordered details/summary rows with +/minus glyph via ::after, first item open; the same faqs[] array feeds faqSchema() so UI and structured data cannot drift.
- interface: .b-faq > details > summary + p; faqSchema(faqs, pageUrl)
- external: 
- parameterise: Animate open/close with reduced-motion guard, deep-link by id.
- evidence: Keyboard and screen-reader behaviour comes free from <details>; schema validated by audit.mjs.

## planet-group / breadcrumbs-jsonld  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Breadcrumb trail with BreadcrumbList JSON-LD
- paths: apps/site/src/styles/brisk.css, apps/site/src/pages/guides/[slug].astro, apps/site/src/components/RegistryDetail.astro
- summary: Slash-separated crumb row ('Home / Guides / Title') in bold muted small type with a matching BreadcrumbList schema built per page by hand.
- interface: .b-crumbs; BreadcrumbList items
- external: 
- parameterise: Single component that renders both UI and schema from one items array; aria-current on last item.
- evidence: Present on all inner pages; schema hand-duplicated 6+ times.

## stridez / ui-core-primitives  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: UI core primitives: Button, Chip, Badge, Card, SectionHeading, Avatar and utils
- paths: src/components/ui/button.tsx, src/components/ui/chip.tsx, src/components/ui/badge.tsx, src/components/ui/card.tsx, src/components/ui/section-heading.tsx, src/components/ui/avatar.tsx, src/components/ui/go-arrow.tsx, src/components/ui/visually-hidden.tsx, src/components/ui/prose.tsx, src/components/ui/index.ts, src/lib/utils.ts, tests/components/primitives.test.tsx
- summary: Hand-built, token-only primitives using cva. Button has 5 variants, 3 sizes (36/44/52px with a 44px hit area on sm), iconOnly, block and a loading state that keeps the label. Chip has 4 variants by 7 tones by 3 sizes with caps, numeric and swatch. Card has 5 variants and sub-parts. Avatar derives monogram tints from a hash.
- interface: Button({variant,size,iconOnly,block,loading}), buttonVariants(), Chip({variant,tone,size,caps,numeric,swatch}), Card/CardHeader/CardTitle/CardMeta/CardBody/CardFooter, cn(), hashString(), rng().
- external: class-variance-authority ^0.7.1, clsx ^2.1.1, tailwind-merge ^3.0.0
- parameterise: None beyond tokens; drop the racing-flavoured tones in docs; remove transition-[...]! overrides once sz-press is adopted everywhere.
- evidence: tests/components/primitives.test.tsx (429 lines); gallery coverage; axe e2e over pages built from them.

## stridez / ui-overlay-system  [experience]  reuse=5 maturity=4 coupling=low effort=M
- name: Overlay system: Dialog, Sheet, Popover, Tooltip with shared layer hooks
- paths: src/components/ui/dialog.tsx, src/components/ui/sheet.tsx, src/components/ui/popover.tsx, src/components/ui/tooltip.tsx, src/components/ui/use-modal-layer.ts, src/components/ui/use-layer-transition.ts, tests/components/sheet.test.tsx
- summary: useModalLayer gives focus trap, Escape, focus restore and scroll lock; useLayerTransition runs enter 200ms and exit 140ms with no lingering state under reduced motion and applies inert while closing. Sheet is a bottom sheet on mobile and a side drawer from sm, in md/lg/wide sizes; Dialog has neutral and negative tones.
- interface: Dialog, Sheet({size}), Popover, Tooltip, useModalLayer(), useLayerTransition(), LAYER_ENTER_MS, LAYER_EXIT_MS.
- external: 
- parameterise: Replace absolute top/bottom Tooltip and Popover positioning with collision-aware placement; remove hard-coded max-w-108 in Dialog; translate sr-only words.
- evidence: tests/components/sheet.test.tsx; gallery overlays section.

## stridez / ui-navigation-primitives  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Navigation primitives: Tabs, SegmentedControl, Pagination, Breadcrumbs, Disclosure
- paths: src/components/ui/tabs.tsx, src/components/ui/segmented-control.tsx, src/components/ui/pagination.tsx, src/components/ui/breadcrumbs.tsx, src/components/ui/disclosure.tsx, tests/components/tabs.test.tsx
- summary: Tabs with roving tabindex and Arrow/Home/End keys and an underline rail; SegmentedControl as radiogroup; Pagination as real links with an ellipsis window (pageWindow); Breadcrumbs; Disclosure on native <details> with Accordion single-open via the name attribute and height animation through interpolate-size.
- interface: Tabs/TabList/Tab/TabPanel, SegmentedControl, Pagination, pageWindow(), Breadcrumbs, Disclosure, Accordion.
- external: 
- parameterise: None; document the browser baseline for interpolate-size.
- evidence: tests/components/tabs.test.tsx plus primitives tests.

## stridez / ui-feedback-states  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Feedback states: Banner, EmptyState, ErrorState, Skeleton, Spinner, data-honesty banners
- paths: src/components/ui/banner.tsx, src/components/ui/empty-state.tsx, src/components/ui/error-state.tsx, src/components/ui/skeleton.tsx, src/components/ui/spinner.tsx, src/components/shell/staleness-banner.tsx, src/components/shell/synthetic-data-notice.tsx, tests/shell/staleness-banner.test.tsx, tests/shell/synthetic-data-notice.test.tsx, tests/shell/global-states.test.tsx
- summary: Banner (info, warning, negative, positive, live region plus sr-only tone word); EmptyState as a printed band with an optional live specimen; ErrorState with role=alert, last-good time and a code; Skeleton, SkeletonText, SkeletonSilk and Shimmer; StalenessBanner naming the source and an IST last-good time; a server-rendered demo-data notice hidden pre-paint once dismissed.
- interface: Banner({tone}), EmptyState, ErrorState({lastGoodAt,code}), Skeleton*, Spinner, StalenessBanner({source,lastGoodAt}), SyntheticDataNotice.
- external: 
- parameterise: Remove the IST assumption from StalenessBanner via a formatter prop; rename the synthetic notice storage key; route copy through the catalogue.
- evidence: Three shell tests plus primitives tests; copy rules: name the problem, then the recovery, never apologise.

## tcktng / filter-chips-search-pager  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: URL-driven filter chips, search form and pager
- paths: src/app/organizer/ui.tsx, src/app/admin/ui.tsx
- summary: Server-component helpers: FilterChips (links, aria-current), SearchForm (GET form with role=search), Pager and pageOf, hrefWith (merge query params), CsvLink, first(). State lives in the URL so pages stay server-rendered and shareable.
- interface: hrefWith(base, params), <FilterChips>, <SearchForm>, <Pager>, pageOf(sp, size), <CsvLink>.
- external: next/link
- parameterise: Generic already; only the Tailwind classes are brand-specific.
- evidence: Used on every organiser and admin list page.

## tcktng / console-ui-kit  [experience]  reuse=5 maturity=4 coupling=low effort=M
- name: Console UI kit (Panel, PageHeader, Kpi, Delta, Pill, Empty, Fill, table classes, Icon)
- paths: src/app/organizer/ui.tsx, src/app/admin/ui.tsx
- summary: Server-component kit for dashboards: Panel (rounded-2xl border border-white/[0.08] bg-white/[0.025]), PageHeader (h1 with .accent-rule), Kpi (icon tile + tabular-nums value), Delta (emerald up / rose down, 'New' when no prior), TONES + Pill (7 tones), Empty, Fill (bar turns accent at >=85%), TABLE/TH/TD/TR class strings, an ICONS path map (Heroicons-outline 24px, strokeWidth 1.6) and Icon, plus IST-pinned formatters. Admin copy is a near duplicate without BTN classes.
- interface: Panel, PageHeader, Kpi, Delta, Pill, TONES, Empty, Fill, TABLE, TH, TD, TR, Icon, ICONS, fmtINR, fmtNum, fmtPct, fmtDay, relAgo.
- external: 
- parameterise: Merge the two copies into one package, move colours to semantic tokens, move formatters out into the locale module, make currency and timezone parameters.
- evidence: Two consoles (organiser 122 files, admin 27 files) are built from it.

## tcktng / hold-countdown-timer  [experience]  reuse=4 maturity=5 coupling=medium effort=S
- name: Server-clock-corrected hold countdown
- paths: src/components/seating/HoldCountdown.tsx
- summary: Countdown to a server expiry corrected for client clock skew; WARN at 120000 ms and DANGER at 30000 ms; progress bar goes brand gradient, amber-300, red-400; the visual timer is aria-hidden while role=timer summarises per minute and a polite live region announces at 2:00 and 0:30; one +3 minute extend.
- interface: <HoldCountdown expiresAt serverNow onExpire onExtend />
- external: 
- parameterise: Thresholds and copy as props; lift to a generic <Countdown> for OTP resend and offers.
- evidence: Spec and perf budget in docs/reserved-seating/ux-buyer.md; shipped on checkout and seat picker.

## tcktng / cookie-consent-notice  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Cookie consent notice with essential-only option
- paths: src/components/CookieNotice.tsx, src/lib/consent.ts, scripts/test-consent.ts
- summary: Non-blocking bottom notice (fixed bottom-[4.75rem] lg:bottom-4) with 'Accept all' and 'Essential only', consent cookie plus CONSENT_EVENT = 'eb-consent-change' for listeners, hidden on /embed and /checkout.
- interface: <CookieNotice />, readConsent / CONSENT_EVENT in lib/consent.ts.
- external: 
- parameterise: Copy and cookie name.
- evidence: Tested by scripts/test-consent.ts.

## tcktng / motion-primitives  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Motion primitives and provider
- paths: src/components/MotionProvider.tsx, src/components/hero/Motion.tsx, src/app/inside-events-nearby/Reveal.tsx
- summary: MotionConfig reducedMotion='user' at the root; StageScope (useInView + visibilitychange + mouse-only pointer parallax via CSS vars --px/--py), Layer, Rise (spring 120/17/0.9), Float, Glint, Spin, Bars. Ambient loops pause offscreen, hidden tab, or reduced motion; only transform and opacity animate; hero text is never hidden. House easing [0.22, 1, 0.36, 1].
- interface: <MotionProvider>, <StageScope>, <Layer>, <Rise>, <Float>, <Glint>, <Spin>, <Bars>, <Reveal>.
- external: motion@12.40.0
- parameterise: Export easing and spring presets as tokens; keep the pause-offscreen logic.
- evidence: 22 files import motion; reduced-motion handled in both CSS and JS.

## vep / motion-react-primitives  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Reveal, Stagger, CountUp, Skeleton, flash-on-change, Spinner hooks
- paths: apps/web/src/components/motion.tsx
- summary: Client primitives: useReducedMotion (matchMedia), Reveal (IntersectionObserver once, data-shown), Stagger (index-based delay), CountUp (easeOutCubic rAF count on first view, skips under reduced motion), Skeleton/SkeletonRows (role=status aria-label=Loading), useFlashOnChange (900ms row wash), Spinner for in-flight buttons.
- interface: useReducedMotion(); <Reveal delay as className>; <Stagger step>; <CountUp value format duration>; <Skeleton className>; <SkeletonRows rows>; useFlashOnChange(dep); <Spinner>
- external: react
- parameterise: None needed beyond tokenising the 900/750/45ms numbers; add aria-busy to skeleton containers.
- evidence: Used on landing, dashboards and ERP tables; degrades to plain content under reduced motion by design.

## vep / initials-avatar-system  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Initials avatars with name-hashed hue, Person row and AvatarStack
- paths: apps/web/src/components/avatar.tsx
- summary: No photographs: initials on one of eight AA-checked bg/fg/ring pairs chosen by djb2 hash of the name (stable across consoles). initialsOf strips honorifics (Prof., Dr., Mr., Mrs., Ms., Shri, Smt.) and bracketed text; sizes xs 24, sm 32, md 40, lg 56px; Person (avatar + name + meta); AvatarStack with +N.
- interface: <Avatar name size ring>; <Person name meta size>; <AvatarStack names max>; initialsOf(name)
- external: react
- parameterise: Palette from tokens; honorific list by locale; grapheme-aware initials (current \p{L} strip removes Indic vowel signs); optional image prop.
- evidence: Imported in 6 files; product rule documented (no fake faces for minors).

## web-dashboard / button-system  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Button system with distinct busy state
- paths: dashboard/styles.css, dashboard/app.js
- summary: .btn, .btn-primary (gradient), .btn-ghost, .btn-sm, .btn-danger, :active translateY(1px), disabled primary loses its fill, and busy(button, label) sets data-busy with a spinner that is styled separately from :disabled.
- interface: class .btn[.btn-primary/.btn-ghost/.btn-sm/.btn-danger], [data-busy=true], busy(button, label)
- external: 
- parameterise: Replace the white inset highlight (rgba(255,255,255,.5)) with a token, add icon-only and loading-label variants.
- evidence: Used in every view; coarse-pointer 44px targets applied via padding plus negative margin.

## web-dashboard / status-chip-and-quiet-ok  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Status chips with icon + label and a quiet healthy state
- paths: dashboard/styles.css, dashboard/app.js
- summary: .chip with data-tone good/warning/serious/critical/neutral, always an icon plus a word; chip(tone, label, title) helper; .state-ok (5px dot plus word) so healthy rows stay quiet; scoreTone thresholds (>=85 good, >=60 warning, else critical); .tag, .pill-muted, .host-chip, .platform-chip.
- interface: chip(tone, label, title), <span class='chip' data-tone='...'>, .state-ok
- external: 
- parameterise: Add the missing pending tone, make tone names configurable, document the never-colour-alone rule.
- evidence: Design decision recorded in CSS comments (green pills on every row drowned real faults). Known defect: .chip[data-tone='pending'] has no rule although chip('pending', ...) is called at app.js 2100 and 3013.

## web-dashboard / segmented-filter-and-subtabs  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Segmented controls, labelled filter bars and underline sub-tabs
- paths: dashboard/styles.css, dashboard/app.js
- summary: .seg segmented control with aria-pressed, .filter-bar/.filter-group/.filter-legend, .subtabs/.subtab with role=tablist and arrow/Home/End keyboard handling (app.js ~16437), .drawer-nav tab strip.
- interface: [aria-pressed], [role=tablist]/[role=tab], keyboard handler on tablists
- external: 
- parameterise: Add overflow-scroll for long tab lists (the drawer's twelve-plus tabs wrap today).
- evidence: Used in Settings, Analytics, Action Center filtering and the drawer.

## web-dashboard / modal-dialog-focus-trap  [experience]  reuse=5 maturity=4 coupling=low effort=M
- name: Promise-based modal system with stacking focus traps and destructive confirm
- paths: dashboard/app.js, dashboard/styles.css
- summary: trapFocus(container, {initial, returnTo}) keeps a stack so only the top trap handles Tab and restores focus on release; setModalOpen(id, open) wraps static modals; dialog({title, body, confirmLabel, tone, choices, initial}), promptDialog and confirmDestructive({title, lead, items, confirmLabel, note}) return Promises, list affected items (first 12 then '...and N more'), and cooperate with a layer list so Escape closes one layer at a time.
- interface: dialog(opts) -> Promise, promptDialog(opts) -> Promise<string/null>, confirmDestructive(opts) -> Promise<boolean>, setModalOpen(id, open, opts), trapFocus(container, opts) -> release()
- external: 
- parameterise: Isolate focusTraps, modalReleases and openDialogs from app.js globals into one module, add a native <dialog> option, add size variants.
- evidence: app.js lines 700-1050; replaces window.confirm/prompt everywhere; the code comments record bugs fixed (focus returning to a hidden node, dialogs invisible to the global Escape handler).

## web-dashboard / toast-and-undo  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Toast notifications with undo action
- paths: dashboard/app.js, dashboard/styles.css
- summary: toast(message, tone, {ms}) with 4s default and 7s for errors, actionToast(message, label, onAction, {tone, ms=12000}) for undo, bottom-right stack (max 400px) in a role=status aria-live=polite container, 200ms slide-in.
- interface: toast(message, tone, {ms}), actionToast(message, actionLabel, onAction, opts)
- external: 
- parameterise: Add dismiss-all, queue limit and pause-on-hover.
- evidence: app.js 570-640; used for every mutation result.

## web-dashboard / empty-skeleton-banner-states  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Honest empty, loading, error, offline and signed-out states
- paths: dashboard/styles.css, dashboard/index.html, dashboard/app.js
- summary: .empty (icon, h3, p), .note (dashed inline empty), .skeleton shimmer, .banner (connection/freshness via #connectionBanner), unconfirmed tags, partial-period chart tails, and a signed-out veil triggered by a 401 in api() which calls leaveForSignIn() with ?reason=ended and a plain sentence.
- interface: .empty, .note, .skeleton, .banner, api(path, options)
- external: 
- parameterise: Template the copy (what is missing, why, next step) and give each state an ARIA live-region policy.
- evidence: api() ~537, leaveForSignIn ~524; copy examples such as 'Could not load the fleet' plus reason and 'Try again', 'Not enough history yet. This chart fills in as checks accumulate.'

## web-design / button-badge-pill-set  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Button, badge and filter pill set
- paths: websites/prettyumakeovers/assets/css/style.css, websites/mysore-yoga/styles.css, websites/brev-theme/src/input.css, websites/HOR/assets/theme.css, index.html
- summary: Tracked-uppercase pill buttons (primary, secondary, gold, glossy, magnetic, minimal underline link), nested icon-circle button, luxury badge, eyebrow label and filter pills; min-height 52px on the main workshop button.
- interface: Classes .btn-primary/.btn-secondary/.btn-gold, .btn, .btn-icon-circle, .brev-btn-primary/-secondary, .btn-minimal*, .link-line, .badge-luxury, .eyebrow, .filter-pill/.filter-btn.
- external: 
- parameterise: Drive colour, radius and tracking from tokens; one shared class vocabulary.
- evidence: Used across all seven sites with the same shape; pure CSS.

## web-design / glass-spotlight-bezel-card-kit  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Glass, spotlight and double-bezel card kit
- paths: styles.css, websites/brev-theme/src/input.css, websites/restaurant-theme/src/input.css, websites/demo-site/src/styles/global.css, websites/mysore-yoga/styles.css, websites/prettyumakeovers/assets/css/style.css
- summary: Frosted glass panel, mouse-following spotlight card (--mouse-x/--mouse-y radial glow plus masked 1.5px border), border-glow, double-bezel frame, arch image frame, image card with gradient overlay, noise grain overlay at 2.5-3.2 percent opacity.
- interface: Classes .glass-panel, .glassmorphism(-light), .border-glow, .spotlight-card, .double-bezel, .arch-image-frame, .image-card-container, .image-overlay-gradient; JS sets --mouse-x/--mouse-y.
- external: 
- parameterise: Gate spotlight behind (hover:hover) and (pointer:fine); remove forced white text !important.
- evidence: Same card idea implemented in six places; spotlight and bezel are the most polished.

## content-machine / cm-shortcuts  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Keyboard shortcut engine
- paths: dashboard/src/app/theme.js, dashboard/src/app/AppShell.jsx, dashboard/src/pages/settings/SettingsPage.jsx
- summary: useShortcuts with mod+shift combos and shortcutBlocked rules (typing, overlays, key repeat except j/k/arrows), g-then-key chords with a 900ms window, and a Settings reference table using Kbd chords (table is hardcoded, not generated).
- interface: useShortcuts(map), shortcutBlocked(event), Kbd, KbdChord
- external: 
- parameterise: Single registry feeding both behaviour and the help table.
- evidence: Used in AppShell and ReviewPage (j k a r e); documented in Settings.

## content-machine / cm-brand-widgets  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Brand identity widgets and colour utilities
- paths: dashboard/src/ui/brand.jsx, dashboard/src/lib/format.js
- summary: BrandMark (logo or initials on a hashed-hue tile with luminance-chosen text), ColorSwatch, PaletteStrip, ContrastPill (AA/AAA/Large), FontPreview, LogoTile (checker/white/black), and relLuminance/contrastRatio/textOn/hashHue/initials helpers.
- interface: 
- external: 
- parameterise: useGoogleFont should be replaced by self-hosted font loading.
- evidence: Used on Home, Brands, Brand page, wizard; helpers pure and small.

## evntx / consequence-approval-dialogs  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Consequence list, approval and reason dialogs
- paths: packages/ui/src/components/consequence.tsx, packages/ui/src/components/confirm-approve.tsx, packages/ui/src/components/reason-dialog.tsx
- summary: Maker-checker interaction kit: Ledger rows with operator gutter, ConsequenceList and sticky ConsequenceFooter, ConfirmApprove (consequences, amount restated on the primary, ack checkbox, blockedReason, Ctrl/Cmd+Enter, error keeps dialog open) and ReasonDialog (min 10 chars, suggestion chips, audit notice).
- interface: ConfirmApprove({consequences,amount,onConfirm,blockedReason,tone}), ReasonDialog({minLength,suggestions,onSubmit}), ConsequenceFooter
- external: radix-ui AlertDialog
- parameterise: Copy slots, tone map, minimum reason length.
- evidence: Used in bill approval, payouts, invoice and estimate flows; Instruments section in specimen (shots/02).

## evntx / command-palette  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Command palette
- paths: packages/ui/src/components/command.tsx, apps/web/src/components/shell/command-palette.tsx
- summary: cmdk dialog skin (17px input with signal caret, 3px signal edge on the selected item, commandScore ranking) plus a 484-line app palette with scope chips (All, Actions, Pages, Records, Settings), match highlighting with a signal underline, preview pane and latency footer.
- interface: Command* primitives; CommandPalette consuming nav model and record search
- external: cmdk
- parameterise: Provide sources (pages, actions, records, settings) through a provider interface; make preview and latency optional.
- evidence: Production use; shortcuts dialog documents it.

## evntx / timeline-stepper  [experience]  reuse=4 maturity=4 coupling=medium effort=S
- name: Timeline and stepper
- paths: packages/ui/src/components/timeline.tsx, packages/ui/src/components/stepper.tsx, apps/web/src/components/audit-timeline.tsx, apps/web/src/components/portal/approval-timeline.tsx
- summary: Horizontal stepper with a 3px rule track and CURRENT tag, vertical square-marker stepper, rule-based timeline, plus audit and approval timeline compositions.
- interface: Stepper({steps,current,orientation}), Timeline({items})
- external: 
- parameterise: Item shapes; audit compositions are domain-specific.
- evidence: 230-line stepper; used in onboarding, opportunity detail, portal.

## evntx / small-utility-components  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Small utility components
- paths: packages/ui/src/components/copy-button.tsx, packages/ui/src/components/relative-time.tsx, packages/ui/src/components/avatar-stack.tsx, packages/ui/src/components/description-list.tsx, packages/ui/src/components/metric-delta.tsx, packages/ui/src/components/kbd.tsx, packages/ui/src/hooks/use-platform.ts
- summary: Copy-to-clipboard button, relative time, avatar stack, description list, signed metric delta, and platform-aware keycaps drawn as SVG.
- interface: Kbd, Shortcut({keys:['mod','k']}), CopyButton, RelativeTime, DescriptionList
- external: 
- parameterise: None needed.
- evidence: Used widely; Shortcut keys prop drives the shortcuts dialog.

## getfit / india-money-date-formatters  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Money/Count/Percent components and INR/IST formatters
- paths: src/ui/Money.tsx, src/lib/money.ts, src/lib/dates.ts, src/ui/PageGreeting.tsx
- summary: bigint paise to rupees with Indian digit grouping (12,34,567.89), compact L/Cr form, a real minus sign (U+2212); Percent always carries n/d and prints no data on a zero denominator; dates are formatted in Asia/Kolkata with en-IN and an ordinal greeting date.
- interface: formatINR(paise, {compact}), <Money>, <Count>, <Percent num den>, formatDate/DateTime/Time, <PageGreeting>
- external: 
- parameterise: Make currency code, minor-unit exponent, grouping locale and time zone config; keep the n/d rule.
- evidence: Unit tests exist for money, dates and PageGreeting.

## getfit / loop-video-and-motion-toggle  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: LoopVideo with poster, MotionToggle, Slot/Rise helpers
- paths: src/app/welcome/LoopVideo.tsx, src/app/welcome/MotionToggle.tsx, src/app/welcome/Slot.tsx
- summary: Looping hero video that always renders its poster, pauses or unmounts under reduced motion, and has a user-visible Pause/Play toggle; priority flag controls preload.
- interface: <LoopVideo src poster priority>, <MotionToggle>
- external: 
- parameterise: 
- evidence: welcome.spec.ts e2e.

## gmblr / native-dialog-preferences-panel  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Native <dialog> preferences panel
- paths: src/App.tsx:229-235, src/App.tsx:539-597, src/styles.css:972-1024, scripts/verify-browser.mjs:662-730
- summary: Settings as a real modal <dialog>: showModal() makes the page inert and restores focus on close, click on the backdrop closes, heading receives focus on open, panel scrolls on short screens (100dvh max-height), one soft shadow (0 12px 35px #20282020) and rgb(32 40 32 / .35) backdrop. Holds language select, larger-text checkbox and auto-follow checkbox.
- interface: dialog.preferences with aria-label; onClose; onClick target===currentTarget
- external: 
- parameterise: Generalise to <Dialog title onClose size/>; support bottom-sheet presentation under 760px; add a form variant.
- evidence: Browser suite section 4 'Preferences is a real dialog'; 0 axe violations.

## gmblr / scroll-strip-tabs-with-edge-shadows  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Horizontally scrolling tab strip with edge fades and auto-centering
- paths: src/research.css:376-418, src/research.css:1200-1245, src/ResearchView.tsx:344-360, src/ResearchView.tsx:596-627, src/research.ts:1536-1542, src/styles.css:454-488
- summary: Race list that is a vertical rail at >=701px and a horizontal strip on phones: background-attachment layered gradients create fade-out ends and scroll-shadow hints, the current item (aria-current) is centred with scrollTo (smooth unless reduced-motion), padding leaves room for focus rings. The demo's variant is a six-column grid of toggle buttons with aria-pressed.
- interface: nav[aria-label] > button[aria-current]; centredInStrip(left,width,stripWidth)
- external: 
- parameterise: Generic <ScrollTabs items current onSelect/>; fix clipped focus ring with inset outline; use role=tablist only when it truly is tabs.
- evidence: Used for the race list on every meeting; open item in launch-readiness: the focus ring can be clipped by the scroller.

## gmblr / jump-link-pill-nav  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: In-page jump links (pill row)
- paths: src/research.css:344-367, src/research.css:118-126, src/ResearchView.tsx:381-388, src/ResearchView.tsx:577-595
- summary: A row of 44px pill links (Runners, Check a price, Scorecard, Evidence, Find a horse) that wraps on desktop and slides on phones; click scrolls and focuses the target without writing a fragment into the URL (keeps share links clean); anchors carry scroll-margin-top for sticky bars; conditionally includes only sections present.
- interface: jumps: [id,label][] ; nav.research-jumps a
- external: 
- parameterise: Generalise as <JumpNav sections/> with IntersectionObserver current highlight.
- evidence: scripts/verify-research.mjs:1085-1095 clicks each jump link on a phone and asserts the target section receives focus and is brought into view.

## gmblr / disclosure-chevron-and-expand-toggle  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Disclosure patterns (details/summary chevron, aria-expanded toggle)
- paths: src/research.css:200-230, src/research.css:810-819, src/research.css:1006-1019, src/ResearchView.tsx:475-502, src/ResearchView.tsx:1601-1630
- summary: One pure-CSS chevron for every opener (border-rotated pseudo-element, rotates when [open]), 44-48px summaries; native <details> for 'Change racecourse' and phone-only 'Form and records'; a button with aria-expanded and a dynamic aria-label for 'History' panels; on phones secondary lines collapse behind one button so a 12-runner field is not 12 screens long.
- interface: details.research-venue, details.research-more, button[aria-expanded]
- external: 
- parameterise: Make <Disclosure/> and <Accordion/> components; keep native elements.
- evidence: Used in 3 places; rule 'One chevron for every control that opens a section' is documented in the CSS.

## gmblr / simple-expert-density-mode  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Simple / Expert progressive-disclosure mode
- paths: src/App.tsx:104, src/App.tsx:428, src/App.tsx:706-713, src/App.tsx:855-889, src/styles.css:410-421, src/styles.css:2273-2286, src/ResearchView.tsx:1419-1426, src/ResearchView.tsx:1751-1786
- summary: A toggle button (aria-pressed) flips a root class (simple-mode/expert-mode) and the data shown: Simple raises key sentences to 1.25rem and shows 2 runners; Expert shows the full field and evidence on the SAME payload (PRD: cannot show a different selection). On the desk the same idea is 'Show evidence' revealing scorecard, meters and provenance.
- interface: aria-pressed toggle; .simple-mode / .expert-mode
- external: 
- parameterise: <ModeSwitch/> + data-density attribute; define labels consistently (show the action, not the state).
- evidence: PRD rule: shared payload; both modes tested.

## gmblr / hear-this-audio-control  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: 'Hear this' speech control with failure fallbacks
- paths: src/speech.ts, src/App.tsx:252-287, src/App.tsx:626-654, src/ResearchView.tsx:984-998, src/ResearchView.tsx:1308-1374, src/ResearchView.tsx:1429-1443, src/research.css:459-481
- summary: Primary audio action: planSpeech picks language/voice (never English text to a Kannada voice), loadVoices waits up to 2s, rate 0.9, a 4s watchdog turns a silent failure into visible text, Stop audio returns focus to the trigger, 'No Kannada voice found. Hear in English' offers a fallback, and a status line is always in the DOM. Overlaps platform lens speech-and-preferences-kit; the UI states are the experience part.
- interface: planSpeech(language, english, kannada?), speakText(text, lang, onSpeaking, onError), stopSpeech()
- external: Web Speech API
- parameterise: Package <SpeakButton text lang/> + useSpeech(); template builders per app; offline-cached audio is a gap.
- evidence: speech.test.ts (108 lines) plus browser-suite section 5 with a speechSynthesis stub.

## isw / ui-toast-sonner  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Toast (sonner) with token overrides
- paths: packages/ui/src/components/toast.tsx
- summary: Sonner Toaster bottom-right with important-class overrides so toasts match the card, border and action-button styling (orange action with ink text).
- interface: <Toaster/>, toast() from sonner
- external: sonner ^1.7.1 (not declared in packages/ui/package.json)
- parameterise: Declare sonner in the package; token swap.
- evidence: Used by optimistic UI paths (pipeline stage move rollback toast).

## isw / ui-status-pill  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: StatusPill and GateHealthDot
- paths: packages/ui/src/components/status-pill.tsx
- summary: Tone-mapped pill (neutral, orange, green, red, gold, navy, blue) with optional dot and pulse, plus a RED/AMBER/GREEN GateHealthDot. Apps map domain enums to tones with small lookup tables (for example ATTENDEE_TONE).
- interface: <StatusPill tone dot pulse/>, <GateHealthDot health='RED/AMBER/GREEN'/>
- external: 
- parameterise: Define semantic tones (success/warning/danger/info) instead of colour names.
- evidence: Used by delegates, sponsorship, comms, club; blue tone is not a brand token.

## isw / ui-pagination  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Server-friendly Pagination
- paths: packages/ui/src/components/pagination.tsx
- summary: Prev/next links driven by searchParams (no client state), linkAs prop for next/link, aria-live status text.
- interface: <Pagination page pageSize total hrefForPage linkAs itemLabel/>
- external: 
- parameterise: None.
- evidence: Used in apps/web leads list page with searchParams filters.

## isw / site-ui-bits  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Marketing UI bits (btn, Eyebrow, SectionHeading, Container, PageHero, Steps)
- paths: apps/site/src/components/ui/bits.tsx, apps/site/src/components/ui/page-hero.tsx
- summary: Pill-shaped btn() variants (accent, dark, light, ghost; md min-h-11, lg min-h-14), Eyebrow, SectionHeading, Container (max-w-7xl px-5 sm:px-8), EmptyBlock, StatusBadge, navy PageHero and numbered Steps.
- interface: btn({variant,size}), <Container/>, <PageHero/>
- external: 
- parameterise: Merge with ui-button-cva (two parallel button systems today).
- evidence: Used on every public page; a11y.spec.ts audits all of them.

## isw / framer-motion-reveal-stagger  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Framer Motion Reveal/Stagger with MotionConfig
- paths: apps/club/src/components/motion/reveal.tsx, apps/club/app/providers.tsx
- summary: Reveal (0.55s, 22px rise, viewport margin -80px, once), Stagger and StaggerItem; MotionConfig reducedMotion='user' at the root so every framer animation obeys the OS setting.
- interface: <Reveal/>, <Stagger/>, <StaggerItem/>
- external: framer-motion ^13.4.0
- parameterise: None.
- evidence: Used across the club landing page.

## isw / site-media-facades  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Photo (self-removing on failure) and VideoEmbed (click-to-load)
- paths: apps/site/src/components/ui/photo.tsx, apps/site/src/components/ui/video-embed.tsx, apps/club/src/components/home/photo.tsx
- summary: Photo removes itself on load failure and uses next/image only for allow-listed hosts; VideoEmbed shows a poster and loads youtube-nocookie only on click.
- interface: <Photo .../>, <VideoEmbed id title/>
- external: next/image
- parameterise: Allow-list hosts.
- evidence: Used on home, microsite, press; privacy-by-default embed.

## nitksaa / ui-card-family  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Card family
- paths: src/components/ui/card.tsx
- summary: Card, CardHeader, CardTitle (0.9375rem), CardDescription, CardContent, CardFooter on surface with line border and shadow-xs. Used 42 times.
- interface: <Card><CardHeader><CardTitle/>...
- external: 
- parameterise: None.
- evidence: 

## nitksaa / ui-disclosure-details  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Disclosure (native details/summary)
- paths: src/components/ui/disclosure.tsx
- summary: A native <details> accordion with a rotating chevron, closed by default, working with JS disabled. Chosen over the declared-but-unused Radix accordion; 31 uses for 'What this changes' style progressive disclosure.
- interface: <Disclosure summary defaultOpen>
- external: 
- parameterise: 
- evidence: 31 uses; works on the no-JS public form (Add more detail)

## nitksaa / command-palette-aria-combobox  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Command palette (ARIA combobox/listbox)
- paths: src/components/app-shell/command-palette.tsx, src/components/app-shell/nav.ts, src/components/app-shell/icons.tsx
- summary: Ctrl/Cmd+K or / opens a modal palette built on the ARIA combobox/listbox pattern: ranked score 0-6 over label, keywords and description, arrow/Home/End/Enter, grouped headings, extra commands (toggle sidebar, shortcuts, sign out). Items come from the same role-filtered nav registry as the sidebar, so it never offers a forbidden page.
- interface: <CommandPalette items commands open onOpenChange/>; item = {href,label,description,keywords,icon key}
- external: 
- parameterise: Inject items and commands via props; icon-by-string-key map is needed because server components cannot pass component references.
- evidence: screenshot 06; no dedicated test located (tests/unit/auth/navigation.test.ts covers the registry that feeds it)

## nitksaa / status-timeline-and-audit-trail  [experience]  reuse=4 maturity=4 coupling=medium effort=S
- name: Status stepper and audit-trail timeline
- paths: src/components/public/status-timeline.tsx, src/components/queue/audit-trail.tsx
- summary: Two timelines: a public four-step stepper that says 'Done', 'Where it is now', 'Still to come' or 'Not reached' in words with aria-current=step and Asia/Kolkata en-GB dates, and an internal vertical audit trail, newest first.
- interface: <StatusTimeline steps/>, <AuditTrail events/>
- external: 
- parameterise: 
- evidence: tests/unit/public/pages.test.tsx

## picasso / file-drop  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: FileDrop with keyboard path and validation
- paths: src/components/ui/file-drop.tsx, src/components/ui/file-validation.ts, tests/unit/ui/file-validation.test.ts
- summary: Drag and drop zone with a keyboard-operable alternative (WCAG 2.5.7), accept-list and size validation, human-readable byte formatting and per-file rejection reasons. No upload logic.
- interface: <FileDrop accept maxBytes onFiles>, validateFiles, matchesAccept, describeAccept, formatBytes
- external: 
- parameterise: 
- evidence: 10 unit tests on validation.

## picasso / keyboard-grid-navigation  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Keyboard-first grid navigation model
- paths: src/components/review/keys.ts, src/components/review/shortcuts.tsx, src/components/review/grid-plan.ts, tests/unit/review/keys.test.ts, tests/unit/review/grid-plan.test.ts
- summary: A reusable pattern for high-frequency review: j/k/h/l and arrows, Home/End, single-letter actions, Enter/Space to open, slash to search, question mark for a shortcut sheet, one tab stop for the whole grid, ownsActivation() to stop double activation on focused buttons, and a density planner that picks solo/strip/compare/contact layouts by item count.
- interface: key-to-intent map in keys.ts, ownsActivation(), reviewGridPlan(), reviewGridTemplate(), reviewColumnsAt() in grid-plan.ts, ShortcutSheet, ShortcutBar
- external: 
- parameterise: Replace candidate/approve/reject with generic item and action names; make the key map configurable.
- evidence: 24 grid-plan and 5 keys tests; review is the product's highest-frequency task.

## planet-group / masthead-brand-lockup  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Brand lockup (4-quadrant emblem + eyebrow + wordmark)
- paths: apps/site/src/styles/brisk.css, apps/site/src/layouts/Base.astro
- summary: Brand mark built from a 2x2 CSS grid in blue/yellow/green/red with ink border and hard shadow, stacked with spaced uppercase eyebrow ('PLANET'), display wordmark and strapline. Replaced by an uploaded logo image when logoUrl is set; mini variant in the sticky nav.
- interface: brand.logoEyebrow, brand.logoText, brand.logoUrl; .pm-masthead-* , .nav-logo-mini, .b-logo-mark
- external: 
- parameterise: Brand tokens (accent quadrants as variables), SVG lockup component, size variants.
- evidence: Used for all 6 cities; same emblem is generated as favicon.svg by tools/assets.mjs.

## stridez / ui-toast-system  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Toast system: zustand store plus Toaster
- paths: src/components/ui/toast.tsx, src/components/ui/toast-store.ts, tests/components/toast.test.tsx
- summary: Imperative toast.success/error/warn/info backed by a zustand store; limit 4 on screen, default 5000ms, errors persist until dismissed; Toaster mounted once in the shell at z-toast 60.
- interface: toast.success(msg), toast.error(msg), toast.warn(msg), toast.info(msg); <Toaster/>.
- external: zustand ^5.0.2
- parameterise: Translate the sr-only status words; consider replacing zustand with a tiny external store if the dependency is unwanted.
- evidence: tests/components/toast.test.tsx; the only place zustand is used in the app.

## stridez / icon-system-line-24  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Line icon system on a 24px grid
- paths: src/components/icons/Icon.tsx, src/components/icons/paths.tsx, tests/components/icons.test.tsx
- summary: About 72 hand-drawn 1.5px round-cap line icons as path data in one 389-line file, an Icon component (currentColor; a title prop switches from aria-hidden to role=img), named wrapper components via makeIcon, and ICON_GROUPS for the gallery. Roughly 45 are generic (chevrons, close, search, filter, bell, user, share, info, check, alert, menu, calendar, clock, star, arrows, trend, refresh, settings, copy, eye, help, sun, moon) and about 27 are racing glyphs.
- interface: <Icon name size title/>, named exports from makeIcon, ICON_GROUPS.
- external: 
- parameterise: Split generic from domain glyphs into two files; add new domain glyphs per app.
- evidence: tests/components/icons.test.tsx; gallery icon section.

## stridez / motion-reveal-ambient  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Motion kit: Reveal, ArmOnView, Parallax, AmbientVideo, press and scroll-spine helpers
- paths: src/components/media/reveal.tsx, src/components/media/parallax.tsx, src/components/media/ambient-video.tsx, src/components/media/pattern.tsx, src/styles/globals.css, tests/components/reveal.test.tsx, tests/components/arm-on-view.test.tsx, tests/components/parallax.test.tsx
- summary: Reveal and ArmOnView share one useArmed hook and never hide content before it reveals; Parallax; AmbientVideo loads only past four gates (reduced motion, saveData, 4g or better, in view; D16); sz-press, sz-spine (scroll-driven fill), sz-anim-rise/fade, a global reduced-motion block; keyframes only inside no-preference media queries with the final state as base.
- interface: <Reveal/>, <ArmOnView/>, <Parallax/>, <AmbientVideo/>, classes sz-press, sz-spine, sz-anim-*.
- external: 
- parameterise: None; keep the never-hide-before-reveal contract.
- evidence: Three test files; D16 recorded; broadsheet.module.css applies the same rule.

## tcktng / accent-badge-dot  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: AccentBadge and AccentDot
- paths: src/components/AccentBadge.tsx
- summary: Small pill badge with three tones (soft, solid, photo) over a shared ACCENT_BADGE_BASE string, plus a pulsing AccentDot (accent-ping keyframe, motion-reduce:hidden). Solid tone uses dark text on orange (.text-on-accent) because white on orange is 2.5:1.
- interface: <AccentBadge tone='soft'/'solid'/'photo'>, <AccentDot />, ACCENT_BADGE_BASE.
- external: 
- parameterise: Rename to Badge, make tone map data-driven (success/warning/danger/info/accent).
- evidence: Used on event cards, nav and consoles; contrast rule pinned by scripts/test-accent.ts.

## tcktng / smart-image  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: SmartImage (next/image wrapper with host allowlist and fallback)
- paths: src/components/SmartImage.tsx, src/lib/image-hosts.ts
- summary: Wraps next/image, sets unoptimized unless canOptimizeImage(src) (allowlist in image-hosts.ts), and swaps to fallbackSrc once on error.
- interface: <SmartImage src fallbackSrc ...next/image props>; canOptimizeImage(src).
- external: next/image
- parameterise: Replace host allowlist; keep the single-shot fallback swap.
- evidence: Used for every poster and gallery image.

## tcktng / optimistic-toggle-button  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Optimistic toggle button (save / follow)
- paths: src/components/SaveButton.tsx, src/components/profile/FollowButton.tsx
- summary: 44px round toggle with optimistic state, revert on failure, 401 redirect to /login?redirect=..., active:scale-90 press feedback.
- interface: <SaveButton eventId initialSaved />
- external: fetch API route
- parameterise: Take endpoint and icon as props.
- evidence: Heart on every card.

## web-dashboard / icon-system-phosphor  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Inline Phosphor icon registry with size-dependent weight
- paths: dashboard/app.js, dashboard/index.html, dashboard/login.html, dashboard/fonts/NOTICE.txt, src/portfolioPage.js
- summary: PH_BOLD and PH_REGULAR path-data maps and icon(name, size, attrs, weight) that throws on an unknown name and uses bold at 16px and below; an ICON map of preset status glyphs. No icon font, no request, CSP-friendly.
- interface: icon(name, size = 14, attrs = '', weight), ICON.<tone>
- external: Phosphor Icons (MIT)
- parameterise: Generate a single sprite or ESM map from the Phosphor package, drop the four copies, add an icon-only button helper that requires an accessible name.
- evidence: Used by every view; Phosphor MIT notice kept in dashboard/fonts/NOTICE.txt. Path data is duplicated in four files.

## web-dashboard / stat-tile-countup  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Stat tiles with filter behaviour and count-up
- paths: dashboard/styles.css, dashboard/app.js
- summary: .tile grid (auto-fit minmax(170px,1fr)) with a 30px tone-coloured value, [data-filter] clickable tiles with aria-pressed, a changed-value pulse ring and a 480ms countTo animation; the headline tile states the exception (Site offline) or All sites up rather than a ratio.
- interface: .tile[data-tone][data-filter][aria-pressed], .tile-value, countTo(el, from, to)
- external: 
- parameterise: Pull the tone-to-copy mapping out of the monitoring domain; accept a value, label, tone and optional filter key.
- evidence: styles.css ~731, app.js renderIssueTiles ~1817 and countTo ~164.

## web-dashboard / command-palette  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Command palette with fuzzy scoring
- paths: dashboard/styles.css, dashboard/app.js, dashboard/index.html
- summary: Ctrl/Cmd+K palette (min(560px,100%), 12vh from top) with paletteScore fuzzy matcher, severity-ranked site results, arrow/Home/End/Enter navigation that wraps, data-active row, footer key hints, role-gated entries.
- interface: openPalette(), paletteScore(query, item); items assembled from app state
- external: 
- parameterise: Replace direct state access with a provider interface (sections, items, actions) and a result renderer.
- evidence: app.js paletteScore ~12456, openPalette ~12705; exercised by scripts/ui-test.js.

## clinicos / stat-kpi-card-and-sparkline  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: KPI stat card with tone map and sparkline
- paths: frontend/src/pages/Home.jsx, frontend/src/pages/superadmin/SuperAdminDashboard.jsx, frontend/src/pages/IPD.jsx
- summary: Card with icon tile, uppercase micro-label, large font-display number, optional delta badge and bottom-aligned recharts AreaChart sparkline (opacity 30/60); tone chosen from colorMap bg-50/text-600/badge triplets.
- interface: Inline per page.
- external: recharts, framer-motion, lucide-react
- parameterise: <StatCard label value delta tone icon trend/> with tone tokens and tabular numerals.
- evidence: Home.jsx colorMap and delay idx*0.07 stagger; SuperAdminDashboard 6 KPI cards.

## clinicos / faq-accordion  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: FAQ accordion
- paths: frontend/src/pages/marketing/LandingPage.jsx, frontend/src/pages/marketing/PricingPage.jsx
- summary: FAQS array rendered as an accordion with AnimatePresence height animation and chevron rotation; the same Q&A content is mirrored in index.html FAQPage JSON-LD.
- interface: Inline with openIndex state.
- external: framer-motion, lucide-react
- parameterise: <Accordion items allowMultiple/> with aria-expanded and optional JSON-LD generator.
- evidence: Code read in both files.

## cohost / stat-card-grid  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: KPI stat tile grid
- paths: app/(dashboard)/dashboard/page.tsx, app/(dashboard)/analytics/page.tsx
- summary: Six-up responsive grid (grid-cols-2 sm:grid-cols-3 lg:grid-cols-6) of bg-white rounded-xl border-gray-100 p-5 shadow-sm tiles with a 9x9 tinted icon tile, text-3xl font-black value, label and optional YoY badge; occupancy colour thresholds at 70 and 40.
- interface: Inline JSX; props would be {label, value, icon, tint, delta?, href?}
- external: lucide-react
- parameterise: Extract <StatCard> and <StatGrid>; fix min width and number wrapping; use tabular-nums (only 9 files do today).
- evidence: Pattern repeated across dashboard, analytics and admin pages; audit UI-desktop-2 shows tiles squeezed to 157px at 1280px.

## cohost / marketing-sections-kit  [experience]  reuse=5 maturity=3 coupling=medium effort=M
- name: Marketing sections: FAQ, comparison, marquee, pricing, bento
- paths: app/page.tsx, components/marketing/CommissionCalculator.tsx, components/marketing/BlogImagePlaceholder.tsx
- summary: Reusable section patterns living inside the landing page: aria-expanded FAQ accordion, scroll-region comparison table with sr-only caption, auto-scrolling testimonial strip with a Pause button and reduced-motion fallback (WCAG 2.2.2), 2-card pricing, bento grid with varied tints, watermark step numerals via CSS attr().
- interface: Inline JSX today; target props {items}, {rows}, {plans}
- external: framer-motion
- parameterise: Move content to arrays and replace stock portraits and unverifiable claims.
- evidence: Testimonial marquee uses useReducedMotion; FAQ feeds FAQPage JSON-LD. Not yet extracted to components.

## dd / pill-tabs-with-counts  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Pill tabs with mono counts (horizontal scroll)
- paths: exhibitors.html:222-239 (.hall-tab, .role-filter), exhibitors.html:653-684
- summary: Rounded-full buttons px-3 py-1.5 text-xs: active = bg-white text-black font-semibold shadow-sm, inactive = text-gray-300 hover:text-white hover:bg-#252525; trailing count in 11px mono at 70-75% opacity; container min-w-max inside overflow-x-auto. A secondary chip group (rounded, 11px) filters role.
- interface: data-hall attribute + .hall-tab.active
- external: Tailwind CDN
- parameterise: Tabs({items:[{value,label,count}], value, onChange}) with roving tabindex and aria-selected; counts computed.
- evidence: Works (filters data live). Counts are hard-coded (47/46/45/66) and disagree with the data (48/47/47/62). No role=tablist/tab or aria-selected, toggled via classList add/remove, buttons not keyboard-arrow navigable.

## dd / status-badge-pills  [experience]  reuse=5 maturity=3 coupling=medium effort=S
- name: Semantic badge pills (hall colours, sponsor-tier roles, headline)
- paths: exhibitors.html:368-396 (getHallBadgeClass, getRoleBadge)
- summary: Hall badges: A blue-900/30 + blue-300 + blue-800/50, B amber, C emerald, D rose, default gray-800. Role pills (rounded-full, 10px/600 uppercase tracking-wider, /20 bg, /40 border): Title amber, Platinum slate, Gold yellow, Associate/Silver cyan, other headline roles purple (VIP Lounge, Curated Pavilion). Stall chip = mono bold #262626 with #3A3A3A border.
- interface: Functions returning class strings / HTML strings
- external: Tailwind CDN
- parameterise: Badge({tone: info/success/warning/danger/neutral/accent, size}) + a tone map; role-to-tone mapping in data, not substring matches.
- evidence: Visible in screenshots 02 and 03; Platinum pill wraps to two lines in the card header. Operator-precedence bug: `item.role && x.includes('associate') // item.role.toLowerCase().includes('silver')` throws if role is undefined; role matched by substring.

## dd / stat-counter-strip  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: KPI counter strip (mono numerals, 2 to 4 columns, dividers)
- paths: exhibitors.html:130-148 (#statTotalExhibitors, #statHallsCount, #statSponsorsCount, #statFilteredCount)
- summary: Grid 2 cols (4 from sm) in a rounded-xl #1A1A1A card with border #2B2B2B; each cell: 20px bold mono numeral (white, gold, white, rust) over a 10px uppercase tracking-wider gray-400 label, separated by border-r. 'Showing' count updates live with filters.
- interface: Markup + id hooks
- external: Tailwind CDN
- parameterise: StatStrip({items:[{label, value, tone, delta}]}) with tabular-nums and AA tones.
- evidence: Screenshot 02. Rust numeral on near-black is 2.84:1 (fails AA). Static numbers 204/4/16 duplicated in copy.

## dd / empty-state-block  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: No-results empty state with reset action
- paths: exhibitors.html:308-321 (#noResultsState)
- summary: Centered 64px circle (bg #1E1E1E, border #333) with a 32px sad-face outline icon, Uncut Sans 700 heading 'No matching exhibitors found', 14px gray-400 helper text max-w-sm, secondary 'Reset All Filters' button (#262626, border #3A3A3A) which also resets tabs and select.
- interface: Markup + #btnResetFilters
- external: 
- parameterise: EmptyState({icon, title, body, action}).
- evidence: Triggered when filter result is empty in cards and table views.

## edubuddy / ui-primitives-token-driven  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: Token-driven UI primitive set
- paths: src/components/ui/index.tsx
- summary: Card, Button variants and sizes, IconButton, Badge, StatusPill, Table parts, PageHeader, EmptyState, Field, Meter, Avatar, Note and others that use only token utilities (no raw colours). Not deeply reviewed in this platform lens.
- interface: Card, CardHeader, CardBody, CardFooter, Button, IconButton, Badge, StatusPill, TableWrap, Table, Th, Td, Tr, PageHeader, EmptyState, Field, FieldGrid, Meter, Avatar, Hint, Note, Divider.
- external: react, clsx, tailwind-merge
- parameterise: Brand tokens only.
- evidence: Used by all three screens; no component tests. Experience lens owns the detail.

## edubuddy / ui-table-primitives  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Table primitives (TableWrap, Table, Th, Td, Tr)
- paths: src/components/ui/index.tsx
- summary: Dense semantic table kit: TableWrap = .scroll-x container; Table w-full collapse text-sm; Th scope=col, 12px uppercase tracking-wide ink-3 with numeric right alignment; Td px-3 py-2.5 border-b ink-2; Tr hover surface-inset. Numeric columns get tabular-nums from the base layer.
- interface: TableWrap(div), Table(table), Th({numeric?}), Td({numeric?}), Tr(tr).
- external: react ^19.2.8, tailwindcss ^4.3.3, clsx ^2.1.1, tailwind-merge ^3.6.0
- parameterise: Build a DataTable on top (TanStack Table, sticky header, sortable th with aria-sort, row selection, pagination, density), keep these as the visual layer; add caption prop.
- evidence: Used on /fees (recent payments) and /fees/reconciliation (exception queue); renders cleanly at 1440 and scrolls inside its card on /fees/reconciliation at 390px. No sorting, sticky header, selection, pagination, density toggle or empty state built in.

## edubuddy / ui-empty-state  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: EmptyState
- paths: src/components/ui/index.tsx
- summary: Centered block with optional icon, 15px/600 title, 13px description (max-w-md) and optional action; py-14.
- interface: EmptyState({icon?, title, description?, action?}).
- external: react ^19.2.8, tailwindcss ^4.3.3, clsx ^2.1.1, tailwind-merge ^3.6.0
- parameterise: Add size variants (inline/page), illustration slot, role=status; move the copy to a message catalogue.
- evidence: Used on all three pages, but only for 'no data / run pnpm db:reset' developer messages and 'Nothing to reconcile'; the copy is dev-facing, not user-facing.

## expenseflow / kpi-stat-card-grid  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: KPI stat card, amount card and report stat tile
- paths: dashboard/index.html:179-211, dashboard/index.html:312-318, dashboard/index.html:712-755
- summary: Cards with 10.9px uppercase 0.1em label, 35px 800-weight value (-0.03em tracking, line-height 1), muted sub-line, optional 2px top accent bar (red/grey/silver/dark), 1px hover lift; money card variant with right-aligned status tag; 4 columns collapsing to 2 (1100px) and 1 (480px).
- interface: Classes .kpi-grid .kpi .kpi-accent.{red/grey/silver/dark} .kpi-label .kpi-value .kpi-sub .amount-row .amount-card .amount-tag.{paid/pending} .report-stat .rs-label .rs-value .rs-sub
- external: 
- parameterise: Semantic tone prop (neutral/success/warning/danger) instead of four greys; trend delta; skeleton; tabular numerals; radius token.
- evidence: Rendered in screenshots exp-02/03/04/05. Accent bars are four near-identical greys plus red; values not tabular-nums; no loading skeleton; cards have no radius.

## expenseflow / status-badge-chip  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Status badge (tinted pill) with cross-channel status map
- paths: dashboard/index.html:256-267, bot/handlers/status_handler.py:11-24
- summary: Uppercase 10.4px 700-weight badge, 2px radius, tinted fill plus 1px border: submitted (shown as PENDING) amber #fbbf24, approved grey #9ca3af, paid green #6fcf97, rejected var(--red-light). Telegram uses a different mapping (blue, green, red, purple circle emoji).
- interface: span.badge.{submitted/approved/paid/rejected}; STATUS_EMOJI dict in status_handler.py
- external: 
- parameterise: Tone prop (neutral/success/warning/danger/info) with theme-aware tokens; one status-to-label-tone-emoji map shared by web, chat and sheet.
- evidence: Rendered; text plus colour so not colour-only. Colours not themed: contrast on white 1.67 (amber), 1.90 (green), 2.54 (grey). Cross-channel colour semantics disagree.

## expenseflow / button-variants-css  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Button set with async label-swap pattern
- paths: dashboard/index.html:125-137, dashboard/index.html:231-237, dashboard/index.html:297-311, dashboard/index.html:378-389, dashboard/index.html:1386-1400
- summary: Primary link-button (.btn-sheet), primary (.btn-export), outline (.btn-export-outline), compact row action (.btn-action with approve/reject/pay hover tints), sidebar sync button, pill toggles; async pattern where the label swaps to Syncing..., Synced or Failed and resets after 2.5s.
- interface: Classes .btn-sheet .btn-export .btn-export-outline .btn-action(.approve/.reject/.pay) .sync-btn .theme-toggle .ctrl
- external: 
- parameterise: Size scale with 44px touch size, focus-visible ring, destructive and loading variants, aria-busy, icon slot.
- evidence: Rendered. No :focus-visible or :active styles, no aria-busy, destructive variant conveyed only by hover colour, row action height 22px and Logout/theme 26px at mobile (measured) below 44px touch guideline.

## expenseflow / form-controls-field  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Text, select, date and textarea controls with label and field wrapper
- paths: dashboard/index.html:224-230, dashboard/index.html:322-330, webapp/index.html:60-96
- summary: Dashboard .ctrl (toolbar, 12.5px) and .sinput (settings, 13.1px) with uppercase 11px label (.slabel), 10px radius, red border on focus; Mini App inputs 15.2px, 8px radius, 12px/14px padding, accent border plus 3px glow ring on focus, red asterisk for required, currency-prefixed amount input.
- interface: Classes .ctrl .sfield .slabel .sinput; Mini App .field label input select textarea .amount-wrap .amount-prefix .req
- external: 
- parameterise: Use the Mini App 3px glow ring as the standard focus style; bind labels; add error and helper text slots, aria-invalid, 16px font on touch devices, chevron for select.
- evidence: Rendered on both surfaces. outline:none on all text inputs; labels not associated with inputs (no for, not wrapping); Mini App appearance:none removes the select chevron; font sizes below 16px trigger iOS focus zoom; no inputmode on amount.

## expenseflow / responsive-filter-table  [experience]  reuse=5 maturity=3 coupling=medium effort=M
- name: Data table with toolbar, search, status filter and role-gated row actions
- paths: dashboard/index.html:213-254, dashboard/index.html:757-777, dashboard/index.html:1148-1204
- summary: Table wrapper with toolbar (title and count, search input, status select, link-button), uppercase 10.4px sticky-less header, hover row, mono short-ID column, tabular-nums amount column, receipt chip, status badge, per-row actions; client-side filter over the fetched rows; empty-state message.
- interface: renderTable(data), filterTable(), allExpenses[]; classes .table-wrap .table-toolbar .toolbar-right .table-title .table-count table th td.emp td.amt td.mono
- external: 
- parameterise: Column definitions, escaping, overflow container at all widths, right-aligned numerics, sticky header, sort, pagination, debounced search, row selection, empty/loading/error slots.
- evidence: Rendered with 7 mock rows. Defects: no scroll container above 768px so the page is 1326px wide at 769-1279px; amounts left-aligned; no sort, pagination or sticky header; search re-renders innerHTML on every keystroke; unescaped interpolation of employee_name and narration (XSS risk); hard-coded col…

## isw / ui-form-controls  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Form controls (Input, Textarea, Label, FieldError, FieldHint, Checkbox, Switch)
- paths: packages/ui/src/components/form.tsx
- summary: Console-density controls: Input h-9 with 13px text, Label with required asterisk, FieldError and FieldHint helpers, Radix Checkbox and Switch.
- interface: Input, Textarea, Label, FieldError, FieldHint, Checkbox, Switch
- external: @radix-ui/react-checkbox, @radix-ui/react-switch
- parameterise: Raise the control border to a 3:1 token before reuse; add a 16px text variant for mobile.
- evidence: Border uses border-line (#E2DED2) which is 1.35:1 on white, below the 3:1 non-text contrast target; the site's inputCls uses border-ink/30 instead.

## mrko / glass-card-primitive  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: GlassCard
- paths: agency-os/src/components/ui/GlassCard.tsx
- summary: motion.div card with .glass-card styling, mount animation (opacity 0 to 1, y 12 to 0, 0.4s, ease [0.4,0,0.2,1]), optional hover lift (y -1.5), padding none/sm(p-3)/md(p-5)/lg(p-6), optional onClick (adds cursor-pointer).
- interface: <GlassCard hover? padding? onClick? className?>children</GlassCard>; used 168 times
- external: 
- parameterise: hover defaults to true even for static cards; add role/tabIndex/onKeyDown when onClick is set; forward ref and extra props; respect prefers-reduced-motion.
- evidence: 168 usages, the most-used primitive; no tests.

## mrko / toast-system  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Toast system (Zustand store + Toaster)
- paths: agency-os/src/components/ui/Toaster.tsx, agency-os/src/lib/toast-store.ts
- summary: Zustand toast queue with useToast() helpers success/error/info/warning, default 3500 ms (error 5000), max 5 retained, fixed bottom-5 right-5 z-[9999], 360 px max width, progress bar, always-dark glass card.
- interface: const toast = useToast(); toast.success(msg) / error / info / warning; <Toaster/> mounted once in AppShell
- external: zustand, framer-motion, lucide-react
- parameterise: Add role=status/alert and aria-live, pause on hover, action button, theme-aware surface (currently inline rgba(10,10,15,.85) in both themes), position prop, reduced motion.
- evidence: 25 call sites (35 success, 19 error, 2 info, 0 warning).

## mrko / badge-pill  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Badge / stage pill
- paths: agency-os/src/components/ui/Badge.tsx
- summary: Pill with dot, background ${color}18, border ${color}30, text colour = color, built on .stage-badge (radius 20px, 12px, weight 600). Colour comes from the status maps.
- interface: <Badge color='#hex' className?>label</Badge>
- external: 
- parameterise: Replace free hex input with semantic tone prop (success/warning/danger/info/neutral/brand) mapped to tokens; guarantee contrast (several mapped hues are 2.0-2.3:1 on white).
- evidence: 44 usages.

## mrko / stat-kpi-card  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Stat / KPI card pattern
- paths: agency-os/src/app/(dashboard)/dashboard/page.tsx, agency-os/src/app/(dashboard)/dashboard/analytics/page.tsx, agency-os/src/styles/globals.css
- summary: GlassCard with gradient icon tile (from-blue-500 to-indigo-500 etc.), label, large value, sub-line and optional alert colouring (text-amber-400), framer-motion stagger 0.08; .stat-card-glow variants exist in CSS but are unused.
- interface: 
- external: 
- parameterise: Extract <StatCard icon label value delta tone/> with trend arrow, loading skeleton and a11y; replace inline arrays of 4-6 hand-written cards on 6 pages.
- evidence: Repeated on dashboard, analytics, deliverables, invoices, team, social-analytics.

## planet-group / neo-editorial-primitives  [experience]  reuse=5 maturity=3 coupling=low effort=M
- name: Neo-editorial primitives (button, pill, chip, sticker, badge, panel)
- paths: apps/site/src/styles/brisk.css, apps/dashboard/src/app/globals.css
- summary: Hand-written CSS primitives sharing one signature: 2px ink border plus hard offset shadow that 'pops' on hover (translate -1px/-1px, shadow +1px). Button (blue default, ghost, green, yellow, red), filter pill with .active, status chip, rotated sticker label, badge-tag, panel, section head.
- interface: .b-btn(.ghost/.green/.yellow) .b-pill(.active) .b-chip(.green/.amber/.blue) .b-sticker(.blue/.green/.red) .badge-tag(.gold/.royal) .b-panel .b-section-head; dashboard: .btn(.ghost/.yellow/.green/.red/.sm) .chip(.live/.preview/.draft/.rejected) .panel
- external: 
- parameterise: Merge the site and dashboard copies into one package, add real states (focus-visible, active, disabled, loading), size scale (sm/md/lg with 44px touch target), a11y-safe colour pairs (white on #0a84d0 is 4.02:1), remove the !important colour hack, convert to React and Astro components with variant props.
- evidence: Core of all pages; hover feedback is the only interaction state; no :focus-visible, :active or :disabled styles on the site (dashboard has :disabled only).

## planet-group / copy-link-share-actions  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Copy-link / copy-brief buttons with transient feedback
- paths: apps/site/src/layouts/Base.astro, apps/site/src/pages/index.astro, apps/site/src/components/RegistryDetail.astro
- summary: [data-copy-url] buttons copy a URL or HTML badge snippet via navigator.clipboard and swap their label for 1.6-1.8s ('Link Copied', 'Copied Brief', 'Copy Unsupported').
- interface: button[data-copy-url]
- external: 
- parameterise: Toast instead of label swap, aria-live announcement, Web Share API.
- evidence: Used on guides, profiles, itineraries, shortlist.

## planet-group / admin-ui-primitives  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Admin UI primitives (button, chip, input, table, tabs, log)
- paths: apps/dashboard/src/app/globals.css, apps/dashboard/src/components/TopBar.tsx
- summary: Dashboard CSS kit: .btn variants + .sm, status chips (live/preview/draft/rejected), .input/.select (12px radius, 2px ink), yellow-header table, pill tabs, terminal-style .log, media cards, modal. The same visual language as the site in 254 lines.
- interface: .btn .chip .input .select .panel .kpi .tabs .tab table .log .media-card .modal-*
- external: 
- parameterise: Merge with site primitives into one package; React components with variants; table dense mode; label/aria-support.
- evidence: Screenshot 05; 205 inline style objects supplement it.

## rolo / section-header-label  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Uppercase section eyebrow header
- paths: lib/app/theme/app_typography.dart, lib/features/contacts/presentation/contact_detail_screen.dart, lib/features/search/presentation/search_screen.dart
- summary: The eyebrow label pattern (Inter 11, w600, letter-spacing 1.2, ALL CAPS, textTertiary) used 17 times; implemented as a public SectionHeader, a private duplicate and raw Text styles.
- interface: SectionHeader({title}); AppTypography.sectionHeader
- external: 
- parameterise: One SectionHeader widget with optional trailing action and Semantics(header: true); fix tertiary-text contrast; sentence-case alternative for localisation.
- evidence: Used in the running app; reviewed in on-device feedback rounds (progress.md Session 6, findings.md 2026-03-03). No tests (repo has no test/ dir).

## rolo / settings-row-kit  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Settings / list row family
- paths: lib/features/settings/presentation/settings_screen.dart, lib/features/contacts/presentation/contact_detail_screen.dart
- summary: Row primitives for grouped settings and detail lists inside a GlassCard: icon tile + title + subtitle + caret (_DataActionRow), title/subtitle + Switch (_ToggleRow), provider row with status dot + Connect button/Active text (_AccountRow), icon + label + value ListTile (_InfoRow), accent dot picker (_ColorDot).
- interface: _DataActionRow({icon,title,subtitle,onTap}); _ToggleRow({title,subtitle,value,onChanged}); _AccountRow({icon,name,status,isConnected,onConnect}); _InfoRow({icon,label,value,onTap}); _ColorDot({color,isActive,onTap})
- external: phosphor_flutter
- parameterise: Promote to public SettingsGroup + SettingsTile (leading, title, subtitle, trailing: caret/switch/status/button, destructive tone); 48 dp targets; semantics; dividers from theme.
- evidence: Used in the running app; reviewed in on-device feedback rounds (progress.md Session 6, findings.md 2026-03-03). No tests (repo has no test/ dir).

## tcktng / dialog-sheet-pattern  [experience]  reuse=5 maturity=3 coupling=low effort=M
- name: Bottom-sheet / modal dialog pattern
- paths: src/app/events/EventFilterSheet.tsx, src/components/CityPicker.tsx, src/app/account/tickets/TicketQRSheet.tsx
- summary: Reference implementations of the portal dialog: createPortal after mount, backdrop z-[60] rgba(0,0,0,0.6) with 2px blur, panel z-[61] rounded-t-3xl, maxHeight min(85vh, 85dvh), safe-area bottom padding, body scroll lock, focus into panel, Escape to close, Tab trap, focus restored to the trigger, spring (stiffness 320, damping 32). CityPicker centres on sm and up. EventFilterSheet is the most complete (fieldset/legend, aria-pressed chips, count badge, apply/clear).
- interface: open, onClose, trigger ref, title, children, footer actions.
- external: motion/react
- parameterise: Extract one <Dialog> / <Sheet> with the full trap, labelled-by title, and variant='sheet'/'center'; replace native confirm() with a <ConfirmDialog>.
- evidence: Hand-rolled in 11+ files (CityPicker, EventFilterSheet, TicketQRSheet, Refund/Badge/Transfer/ShareGroup/Resale buttons, SeatPicker, CancelEventButton, PayoutRequestButton, PublishDialog, ShowQrModal, ResultOverlay); this repetition is the strongest signal for a shared Dialog primitive.

## tcktng / menu-popover-dropdown  [experience]  reuse=5 maturity=3 coupling=low effort=M
- name: Menu / popover dropdown (menuitemradio pattern)
- paths: src/components/ThemeSwitcher.tsx, src/components/NotificationBell.tsx, src/components/Header.tsx
- summary: ThemeSwitcher menu variant is the correct reference (role=menu, menuitemradio, aria-haspopup, Escape, outside click). NotificationBell and the Header mobile menu lack these behaviours and should be rebuilt on it.
- interface: trigger button + menu items with roving focus.
- external: 
- parameterise: Extract <Menu>, <MenuItem>, <Popover> with focus management and Escape/outside-click.
- evidence: Gaps documented in the Inconsistencies section.

## tcktng / button-system  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Button class system and gradient CTA
- paths: src/app/organizer/ui.tsx, src/components/HomeHero.tsx, src/app/globals.css
- summary: BTN, BTN_PRIMARY (bg-brand-500 hover:bg-brand-600), BTN_GHOST and BTN_SMALL (min-h-11 on touch, sm:min-h-9) strings in the organiser kit, plus the hero CTA gradient linear-gradient(135deg,#7c3aed,#9b60fa) that is hand-typed in 75 places. No Button component exists.
- interface: className strings today; target <Button variant size loading icon>.
- external: 
- parameterise: Promote to a <Button> with variants primary/secondary/ghost/danger, sizes, loading state, and the gradient as a token (--gradient-cta).
- evidence: 75 hand-typed gradients prove the need.

## vep / a11y-base-focus-skip-touch  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Accessibility base: focus ring, skip link, landmarks, 24px target floor
- paths: apps/web/src/app/globals.css, apps/web/src/app/layout.tsx
- summary: Global :focus-visible 2px brand outline with 2px offset and 0.6rem radius; Skip to content link (sr-only until focus); semantic header/nav/main/footer with aria-labels; lang attribute; footer and sign-out targets forced to min-h-6 (WCAG 2.5.8) after a failing audit.
- interface: :where(a,button,input,select,textarea,[tabindex]):focus-visible; <a href=#main> skip link; main#main
- external: 
- parameterise: Make outline colour a token; add per-page titles; fix logo link name on mobile.
- evidence: Comment records first audit: 335 failing nodes across pages. My axe run still found logo link without a name below 640px and a non-focusable scroll region.

## vep / surface-card-page-header-kit  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Card, PageHeader, Eyebrow, SectionTitle, Figure, Panel
- paths: apps/web/src/components/ui.tsx, apps/web/src/components/erp-kit.tsx
- summary: Surface primitives: Card (title/hint/icon/accent/action, as section/div/article), PageHeader (eyebrow chip, h1 3xl/2.1rem, lede, action), Eyebrow, SectionTitle (centred h2 + sub), Figure (display-face number + label + hint), and ERP Panel (sunken header band with icon tile, actions slot, p-5 body).
- interface: <Card title hint icon accent action as className>; <PageHeader eyebrow icon accent title lede action>; <Eyebrow>; <SectionTitle sub>; <Figure value label hint accent>; <Panel title hint icon actions>
- external: lucide-react ^1.25.0, tailwindcss
- parameterise: Unify Card and Panel; add aria-labelledby wiring between title and section; remove hard-coded office tint on Panel icon.
- evidence: Used on student and parent pages and across 11 ERP modules; only 2 of 12 pages actually use PageHeader (others hand-roll).

## vep / badge-pill-status-chip  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Badge, Pill and StatusChip (tone chips, never colour alone)
- paths: apps/web/src/components/ui.tsx, apps/web/src/components/erp-kit.tsx, apps/web/src/components/viz.tsx
- summary: Tone chips: Badge (neutral/good/warn/bad/info, 11px, bad carries a ring so red-brand and overdue differ), Pill (same tones, 10px, different bad skin) and StatusChip (good/warning/serious/critical with glyph + label from the dataviz palette).
- interface: <Badge tone>; <Pill tone>; <StatusChip status label>
- external: tailwindcss
- parameterise: Merge Badge and Pill into one component; add success/warning/danger tokens with 4.5:1 tints (amber-700 on amber/14 measured 3.99).
- evidence: Documented WCAG 1.4.1 reasoning; but Badge.bad is never used and Pill.bad drifted to red-600/12; one axe contrast failure on the warn tone.

## vep / data-table-kit  [experience]  reuse=5 maturity=3 coupling=low effort=M
- name: Table, Row, Cell with scroll wrapper and hover row
- paths: apps/web/src/components/erp-kit.tsx, apps/web/src/app/globals.css
- summary: Table takes head: string[] and renders th scope=col uppercase 11px headers inside an overflow-x-auto bleed wrapper (-mx-5 px-5); Row adds row-hover tint and optional motion-flash; Cell p-2.5 pr-4. Used by every ERP list.
- interface: <Table head={string[]}>{rows}</Table>; <Row flash>; <Cell className>
- external: tailwindcss
- parameterise: Add column defs, sort (aria-sort), pagination or virtualisation, sticky header, selection, caption, density toggle and mobile card fallback.
- evidence: Used in 16 tables; there is no sort, pagination, caption or sticky header anywhere.

## web-design / accordion-faq-component  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Accordion and FAQ component
- paths: app.js, websites/brev-theme/js/animations.js, websites/mysore-yoga/app.js, websites/mysore-yoga/styles.css
- summary: Single-open FAQ accordion with max-height from scrollHeight and an .open class; Mysore 'FAQ vault' variant with sticky two-column editorial layout.
- interface: DOM: .faq-item with question and answer; class .open toggled by click.
- external: 
- parameterise: Rebuild on button aria-expanded/aria-controls and grid-template-rows 0fr to 1fr; honour prefers-reduced-motion.
- evidence: Three independent JS implementations; no aria-expanded in two of them.

## web-design / modal-dialog-overlay  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Modal and dialog overlay
- paths: app.js, styles.css, dashboard.html, websites/mysore-yoga/app.js
- summary: Overlay modal with .active state, ESC and backdrop close, form-group styling, and the Mysore search dialog (role=dialog aria-modal).
- interface: Classes .modal-overlay(.active); open and close functions; ESC and click-outside listeners.
- external: 
- parameterise: Use native dialog or a focus trap; restore focus on close.
- evidence: Used for lead form, admin site editor and command palette; no focus trap anywhere.

## web-design / motion-rig-lenis-gsap  [experience]  reuse=5 maturity=3 coupling=medium effort=M
- name: Motion rig (Lenis, GSAP, ScrollSmoother, magnetic, cursor, tilt)
- paths: websites/restaurant-theme/js/animations.js, websites/restaurant-theme/js/navigation.js, websites/demo-site/src/pages/index.astro, websites/brev-theme/js/animations.js, app.js, architecture/reusable_design_blueprints.md
- summary: Smooth scroll (Lenis 1.0.42 or ScrollSmoother smooth 1.5), GSAP section reveals, magnetic buttons (80px threshold, factor 0.38), quickTo cursor ring (32/56/72px with GO and VIEW labels), 3D tilt (+-8deg), SplitText kinetic type, clip-path curtain transition.
- interface: Init functions bound on DOMContentLoaded; data hooks on buttons and cards.
- external: gsap 3.12.5 / ^3.15.0, ScrollTrigger, ScrollSmoother, SplitText, @studio-freight/lenis ^1.0.42
- parameterise: Single initMotion(config) with reduced-motion and pointer gates; effects opt-in per element.
- evidence: Three working implementations; no prefers-reduced-motion handling anywhere; GSAP plugins vendored as minified files in restaurant-theme/js.

## cc / modal-dialog-primitive  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Modal dialog primitive
- paths: agencyos/src/components/ui/modal.tsx
- summary: Controlled modal: isOpen/onClose/title/size (sm..full), Escape-to-close, backdrop click, body scroll lock, scrollable body, header with close button.
- interface: <Modal isOpen onClose title? size?='md'>{children}</Modal>
- external: lucide-react
- parameterise: Theme classes (glass-strong), focus trap + return focus, aria-modal/role=dialog/labelledby, portal, stacking for nested modals
- evidence: Imported by calendar page, post-editor, approval-review-modal, settings page; other pages re-implement overlays inline

## clinicos / segmented-tabs-and-filter-pills  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Segmented tab control and filter pills
- paths: frontend/src/pages/Analytics.jsx, frontend/src/pages/patient/PatientApp.jsx, frontend/src/pages/Billing.jsx, frontend/src/pages/Appointments.jsx
- summary: Pill container (bg-slate-100 rounded-xl or rounded-2xl p-1) with active tab bg-white shadow-sm, TIME_RANGES pills (7D/30D/90D/1Y, active bg-slate-900 text-white), status filter tabs with count badges. Copy-pasted five times in Analytics alone.
- interface: Inline JSX per page.
- external: framer-motion (optional)
- parameterise: <Segmented options value onChange size/> and <FilterPills/> with keyboard and aria-selected support.
- evidence: Direct code reads; no role=tablist or arrow-key support.

## clinicos / command-palette-spotlight  [experience]  reuse=4 maturity=3 coupling=medium effort=S
- name: Cmd/Ctrl+K spotlight search modal
- paths: frontend/src/pages/superadmin/SuperAdminLayout.jsx
- summary: Global keyboard shortcut opens a centered search modal with debounced cross-tenant query, grouped results and Escape to close; the only keyboard-accessible overlay in the app.
- interface: Local component inside layout; keydown listener on window.
- external: lucide-react, useSuperAdmin search hook
- parameterise: Generic <CommandPalette providers=[{id,label,search,render,onSelect}]/> with arrow-key navigation and recent items.
- evidence: Code read in SuperAdminLayout.jsx; results are tied to clinic/user entities.

## clinicos / pagination-and-empty-state  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Pagination footer and empty/loading states
- paths: frontend/src/pages/Patients.jsx, frontend/src/pages/Appointments.jsx, frontend/src/pages/IPD.jsx, frontend/src/pages/Queue.jsx
- summary: 5-page windowed pagination with prev/next, and centred empty states (icon circle, bold title, helper text; distinct copy for searching vs none yet). About 55 ad-hoc empty states and 191 Loader2 spinners versus roughly one skeleton.
- interface: Inline JSX.
- external: lucide-react
- parameterise: <Pagination page pages onChange/>, <EmptyState icon title hint action/>, <Skeleton rows/> primitives.
- evidence: Patients.jsx: 'No patients found' vs 'No patients yet' branching; spinner colors vary (blue, sky, indigo, purple).

## clinicos / time-slot-picker  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Time-slot picker with Morning/Afternoon/Evening buckets
- paths: frontend/src/pages/patient/DoctorDirectory.jsx, frontend/src/pages/patient/ClinicBooking.jsx
- summary: Slot grid grouped into Morning, Afternoon and Evening tabs (emoji labels), selected-slot highlight and instant-booking drawer; documented in findings.md lesson 29.
- interface: Inline in InstantBookingDrawer and ClinicBooking.
- external: date-fns
- parameterise: <SlotPicker slots value onChange buckets locale/> with configurable bucket boundaries and disabled/booked states.
- evidence: Same bucketing duplicated in two files.

## cohost / status-banners  [experience]  reuse=4 maturity=3 coupling=medium effort=S
- name: Plan, verify-email and conflict banners
- paths: components/layout/TrialBanner.tsx, components/layout/VerifyEmailBanner.tsx, components/calendar/ConflictBanner.tsx
- summary: Full-width status banners above page content: amber/red trial and plan banner driven by planBanner(), a verify-email banner with resend and cooldown that never claims an email was delivered, and a collapsible red conflict banner.
- interface: <TrialBanner plan trialDaysLeft trialEndsAt/> (server component), <VerifyEmailBanner email linkState/>, <ConflictBanner conflicts/>
- external: lucide-react
- parameterise: Generalise to a single <Banner tone title action dismissible> primitive fed by the tone map.
- evidence: signup-verification-banner.test.ts covers the verify banner wording and cooldown rules.

## cohost / toggle-switch  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Toggle switch (role=switch) with optimistic revert
- paths: components/settings/NotificationToggles.tsx, components/automations/RecipeCard.tsx
- summary: 44x24 pill toggle with role=switch and aria-checked; NotificationToggles is the only optimistic update in the app and reverts on a failed save. RecipeCard has a second, separately-styled toggle.
- interface: <Toggle checked onChange disabled label/> (local to NotificationToggles)
- external: 
- parameterise: Extract to components/ui/Switch with label, busy state and error revert hook.
- evidence: role=switch appears in 2 files; two divergent implementations.

## cohost / copy-button  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Copy-to-clipboard button
- paths: components/ui/CopyButton.tsx, components/guest/GuestPortal.tsx
- summary: Default and ghost variants, clipboard API with an execCommand fallback and a 'Copied!' state that resets after 2 seconds. GuestPortal has a separate useCopy hook that also shows an honest failed state.
- interface: <CopyButton text variant='default'/'ghost'/>; useCopy() inside GuestPortal
- external: lucide-react
- parameterise: Add aria-live, use a contrast-safe success colour, merge useCopy into the shared component.
- evidence: Imported only by OnboardingWizard; GuestPortal re-implements it. Copied state is white on emerald-500 (2.54:1) and has no aria-live.

## cohost / guided-product-tour  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Spotlight product tour
- paths: components/onboarding/DashboardTour.tsx, components/onboarding/TourCallout.tsx, components/onboarding/tour-steps.ts, components/onboarding/tour-placement.ts
- summary: Measured spotlight ring plus callout card with pure placement maths (tour-placement.ts), step data in tour-steps.ts, dialog semantics via useDialog. Hard-codes #E8441A and #d63c16.
- interface: <DashboardTour/>; placeTourCard({...}) -> {left, top} with types TourBox, TourAnchor, TourPlacement in tour-placement.ts
- external: framer-motion
- parameterise: Step list, selectors, accent colour variable.
- evidence: signup-tour.test.ts covers placement and steps.

## cohost / embed-booking-widget  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Embeddable booking button and iframe page
- paths: public/embed/booking-button.js, app/embed/booking/[propertyId]/page.tsx, app/embed/layout.tsx, app/embed/not-found.tsx
- summary: Drop-in script that renders a floating pill button (data-color default #E8441A, data-label 'Book Now') and opens the booking page in an iframe, with frame-ancestors opened for embeds in next.config.js.
- interface: <script src data-property data-color data-label>
- external: 
- parameterise: Endpoint path, default colour, label, position.
- evidence: Read from source (script, embed layout, EmbedBookingClient uses DateRangePicker); not exercised in the scratch dev server. frame-ancestors is relaxed for embeds in next.config.js.

## cohost / photo-lightbox  [experience]  reuse=4 maturity=3 coupling=medium effort=S
- name: Photo lightbox dialog
- paths: components/properties/DirectBookingPage.tsx
- summary: PhotoLightbox inside DirectBookingPage with prev/next, close and keyboard handling written by hand rather than with useDialog.
- interface: PhotoLightbox (local to DirectBookingPage): photos, index, onClose
- external: next/image
- parameterise: Rebuild on useDialog; add swipe and preloading.
- evidence: Part of the public page that carries wiring tests.

## content-machine / cm-calendar-suite  [experience]  reuse=3 maturity=4 coupling=medium effort=L
- name: Content calendar (month, week, list, queue, plan)
- paths: dashboard/src/pages/calendar/
- summary: Month, week, list, queue and plan views with dnd-kit drag between days, dashed idea chips, group-by-idea, '+N more' popover, status silhouettes for colour-blind users at narrow widths, and add-concept actions.
- interface: 
- external: @dnd-kit/core, @dnd-kit/sortable, date-fns
- parameterise: Item renderer, status map, zone provider, drag handlers.
- evidence: MonthView, WeekView, CalendarItem read; ties to job/idea model and brand zone.

## dd / uppercase-cta-button  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Square uppercase CTA button (charcoal, YouTube-red and submit variants)
- paths: index.html:84-99 (a.inline-flex.bg-[#1E1E1E] x15), styles.css:148 (hover/active utilities)
- summary: Inline-flex, no radius, bg #1E1E1E hover #1a1a1a active #0d0d0d, white Roboto 700 uppercase leading-1 tracking 0.02em, padding 15x10 (14px text) then md 16x12 (16px text), gap 3px; red variant #E90F13 hover #c00d11 active #a00a0e (13px mobile / 0.9375rem md); submit variant 93x43 with disabled:opacity-60.
- interface: Anchor or button with utility classes
- external: Tailwind CSS
- parameterise: Button({variant: solid/brand/youtube, size, as}) with cva-style variants and a focus-visible ring token.
- evidence: Same class string repeated 15 times for 'VIEW ALL ...' / 'MORE IN ...' / 'EXPLORE FEATURES' actions. No :focus-visible ring anywhere in the repo.

## dd / speaker-person-card  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Speaker / person card (portrait ratio, name, role clamp)
- paths: index.html:84 (10 speakers, mobile list + desktop 3-up track)
- summary: Portrait image aspect 300/326 (mobile) to 345/375 (md), object-cover; name Roboto 700 15/17px; role line-clamp-2 400 weight; gap 6px/2px; mobile card width calc(100% - 80px) to show the next card.
- interface: Markup only
- external: Tailwind CSS
- parameterise: PersonCard({photo, name, title}); one DOM with responsive layout.
- evidence: 10 speakers rendered twice (mobile scroller and desktop track) = duplicated DOM.

## dd / hero-crossfade-slider  [experience]  reuse=4 maturity=3 coupling=low effort=M
- name: Auto-advancing full-viewport hero slider with dot pager (image / video-thumb / link slides)
- paths: index.html:84 (#home-banner), app.js:90-154
- summary: h-screen section with 3 absolutely stacked slides crossfaded by toggling inline opacity and z-index (Tailwind transition-opacity duration-1000); 6000ms auto-advance, pause on mouseenter, resume on mouseleave; pager = three buttons 4px tall, 10px wide (inactive, white/50) or 30px wide (active, #F6B401), aria-label 'Go to slide N'; slide 2 is a YouTube thumbnail with a 100x68 rounded-2xl play button (#212121/80, hover #FF0000).
- interface: Hooks: #home-banner, bottom buttons; constants slideDuration 6000
- external: 
- parameterise: Carousel({slides[], interval, fade, pager}) with prefers-reduced-motion off-switch, pause control, keyboard and 44px pager targets.
- evidence: Verified: slide opacity changes after 6s. Gaps: no reduced-motion, no pause button, no keyboard arrows, 4px-tall pager hit area, first image not marked high priority, h-screen (100vh) clips on mobile browser chrome. Selector depends on 'section > div.absolute.inset-0'.

## dd / peek-scroller-mobile  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Mobile peek scroller (cards at calc(100% - 80px), hidden scrollbar)
- paths: index.html:84,90-92 (div.hide-scrollbar.flex.overflow-x-auto, about 8 instances), styles.css:74-80
- summary: Horizontal flex list, gap 20px, overflow-x-auto overflow-y-hidden, .hide-scrollbar (scrollbar-width none, ::-webkit-scrollbar none), children flex-shrink-0 with width calc(100% - 80px) (or calc((100% - 20px)/1.7) for video cards) so the next card peeks in; swapped for a grid or fixed track at md.
- interface: CSS utility .hide-scrollbar
- external: 
- parameterise: Scroller({peek, gap, snap}) with scroll-snap-type x mandatory.
- evidence: Used for speakers, talks, focus, special exhibitions. No scroll-snap, so cards stop at arbitrary offsets. Hidden scrollbar removes the affordance for desktop mouse users.

## dd / segmented-view-toggle  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Segmented icon + label view switcher (Cards / Table / Floor Plans)
- paths: exhibitors.html:196-218 (#btnViewCards, #btnViewTable, #btnViewMaps), exhibitors.html:687-715
- summary: Container rounded-lg bg-#121212 border-#333 p-1; three buttons px-2.5 py-1.5 rounded text-xs with 14px outline icons (Heroicons-style) and labels hidden below md; active = bg-ddRed text-white. switchView() hides/shows three view containers and re-renders.
- interface: ids btnView*, view containers #cardsView #tableView #mapsView
- external: Heroicons-style inline SVG
- parameterise: SegmentedControl({options, value}) with role=radiogroup.
- evidence: Works; icons-only on mobile with title attribute. No aria-pressed/radiogroup semantics.

## dd / directory-listing-card  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Directory listing card (chips, initial avatar, description, action bar)
- paths: exhibitors.html:427-499 (renderCards), exhibitors.html:58-65 (.card-transition)
- summary: bg #191919, border #2B2B2B hover #444, rounded-xl p-5; header row = mono stall chip + hall badge (left), role pill (right); 36px rounded-lg initial tile (gold letter, #242424) + Uncut Sans 700 title + 11px category; 12px description gray-400; action bar border-t #262626 with rust 'Visit Website' button + mono hostname; hover lift translateY(-3px) with shadow 0 12px 24px -10px rgba(0,0,0,.5) over 200ms expo-out.
- interface: renderCards(data) string template
- external: Tailwind CDN
- parameterise: ListingCard({title, subtitle, chips[], badge, description, href}) escaped by the framework; avatar from initials or logo.
- evidence: Screenshot 02. Rendered with innerHTML template literals and unescaped ${item.brand}/${item.description} (XSS if data is ever user-supplied). 119 of 204 descriptions are one of four generic filler sentences, so cards look repetitive.

## edubuddy / svg-chart-kit-a11y  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: Hand-built accessible SVG chart kit
- paths: src/components/charts/index.tsx, src/components/charts/palette.ts
- summary: ChartFrame with mandatory tableView, bar, column and line charts, Sparkline, StatTile, HeroFigure, Heatmap, Funnel, DistributionStrip; palette.ts is deliberately not a client module and provides seriesColor(i) (8 fixed slots), seqColor and STATUS_COLORS; formatters passed as string tokens across the RSC boundary. Not deeply reviewed in this platform lens.
- interface: ChartFrame, BarChart, ColumnChart, LineChart, Sparkline, StatTile, HeroFigure, Heatmap, Funnel, DistributionStrip; seriesColor, seqColor, STATUS_COLORS, ValueFormat tokens number/inr/inrCompact/percent/decimal.
- external: react
- parameterise: Currency formats are hard-wired to INR tokens; hues validated only against this app's two surfaces.
- evidence: Used by the dashboard and fees pages; rules documented in CLAUDE.md (table view, legend at 2+ series, no dual axis).

## edubuddy / ui-note-hint-divider  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Note (toned callout), Hint, Divider
- paths: src/components/ui/index.tsx
- summary: Note is a toned callout (rounded-lg border, 13px/20px, bold optional title, body at 90% opacity) used to explain governance decisions in-product. Hint is 12px ink-3 helper text; Divider is a token-coloured hr.
- interface: Note({tone?, title?, children}); Hint({children, className?}); Divider({className?}).
- external: react ^19.2.8, tailwindcss ^4.3.3, clsx ^2.1.1, tailwind-merge ^3.6.0
- parameterise: Add role (note/alert/status) by tone, dismissible variant, leading icon; use it as the base for inline form errors.
- evidence: Note used on all three pages (brand and neutral tones); Hint and Divider unused.

## evntx / diff-table  [experience]  reuse=4 maturity=3 coupling=medium effort=S
- name: Version diff table
- paths: packages/ui/src/components/diff-table.tsx
- summary: Before-to-after comparison table with N/M/R gutter letters, struck-through old values, v-to-v header and a total row; works for any versioned line-item document.
- interface: DiffTable({rows,columns,from,to})
- external: 
- parameterise: Column definitions and value formatters.
- evidence: 262 lines; used in estimate compare dialog and portal change orders.

## evntx / money-components  [experience]  reuse=3 maturity=4 coupling=high effort=M
- name: Money display, money strip and tax trace
- paths: packages/ui/src/components/money.tsx, packages/ui/src/components/money-strip.tsx, packages/ui/src/components/tax-trace.tsx, packages/ui/src/lib/trace.ts
- summary: Money renders integer paise with Indian grouping, compact L/Cr, true minus and ink-3 decimals; MoneyStrip is a seven-number event money chain (625 lines); TaxTrace shows GST/TDS working.
- interface: Money({paise,compact,tone,wholeRupees}), MoneyStrip({layout}), TaxTrace
- external: 
- parameterise: Keep Money in core; make MoneyStrip and TaxTrace an optional ledger pack with currency and locale injected.
- evidence: status-trace.test.ts covers trace; used on every money screen.

## expenseflow / toggle-switch  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Apple-style toggle switch
- paths: dashboard/index.html:331-344, dashboard/index.html:880-887
- summary: 42x24 pill over a visually hidden checkbox, 18px knob sliding 18px over 0.2s, off colour surface3, on colour red.
- interface: label.stoggle > input[type=checkbox] + span.sslider
- external: 
- parameterise: Primary colour token, focus ring, role=switch, disabled state, size prop.
- evidence: Used for Require Receipt Photo and Boss Approval Required settings. Native checkbox keeps keyboard operability but there is no visible focus ring and no role=switch.

## expenseflow / table-to-card-collapse-mobile  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: CSS-only table to stacked card collapse under 600px
- paths: dashboard/index.html:562-617, dashboard/index.html:1154-1169
- summary: At 600px the table elements become blocks, the header row is moved off-screen, each row becomes a 12px-radius card, and each cell shows its label via td::before { content: attr(data-label) } with the value right-aligned.
- interface: Cells need data-label attributes; scoped to #tableWrap
- external: 
- parameterise: Generic selector (data-table), breakpoint token, remove inline cell styles, keep header accessible instead of top:-9999px.
- evidence: Rendered at 390px (exp-05). Known defect: the Narration cell's inline max-width:180px and white-space:nowrap defeats the 45% left padding so the label overlaps the value.

## getfit / qr-code-and-scanner  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Server-drawn SVG QR code and BarcodeDetector scanner
- paths: src/components/door/QrCode.tsx, src/components/kiosk/QrScanner.tsx
- summary: QR rendered as inline SVG (printable, no canvas) and a tablet camera scanner built on the browser BarcodeDetector API (no polyfill, so unsupported browsers need another path).
- interface: 
- external: 
- parameterise: None.
- evidence: 

## gmblr / speech-and-preferences-kit  [platform]  reuse=3 maturity=4 coupling=low effort=S
- name: Browser speech planner and storage-safe preferences
- paths: src/speech.ts, src/speech.test.ts, src/preferences.ts
- summary: planSpeech() picks text, language and a fallback flag (Kannada only spoken by a Kannada voice with Kannada script), speakText() loads voices with a timeout, cancels stale utterances by token and reports no-voice/unavailable outcomes; savedPreferences() reads language and large-text flags from storage defensively.
- interface: planSpeech(language, english, kannada?) -> {text, lang, englishFallback}; speakText(text, lang, onSpeaking, onError) -> Promise<'spoken'/'unavailable'/'no-voice'>; stopSpeech(); savedPreferences(read?)
- external: Web Speech API (speechSynthesis)
- parameterise: Replace language codes and rate with options; keep the token-cancel pattern and the 'never hand English words to a Kannada voice' guard.
- evidence: 9 Vitest cases; verify-browser.mjs checks speech and focus behaviour; Kannada wording unreviewed.

## gmblr / tappable-list-row-and-card-list  [experience]  reuse=3 maturity=4 coupling=low effort=S
- name: Tappable list rows in bordered card lists
- paths: src/styles.css:755-791, src/styles.css:1168-1201, src/styles.css:1460-1493, src/styles.css:1509-1544, src/research.css:657-695, src/App.tsx:866-889, src/App.tsx:1080-1116
- summary: Whole-row buttons (.registry-row, .runner-row) with tile, name, meta line, optional chips and chevron inside a 12px-radius bordered list that clips its children; record rows and numbered 'gate' rows with a status line; desk runner rows are an <ol> of flex rows that wrap and indent at 50-56px.
- interface: .horse-list > .registry-row; .record-row; .gate-row
- external: 
- parameterise: Unify as <ListRow leading title meta trailing onClick/>; keep 44px+ hit area and inset focus ring (-3px offset hack in .registry-row:focus-visible).
- evidence: Used for horses, runners, records, gates.

## gmblr / language-chooser-onboarding-card  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: First-run language chooser card
- paths: src/App.tsx:655-689, src/styles.css:942-971, src/domain.ts:79-83, src/App.tsx:116-121
- summary: Blue info card with a bilingual heading, two large language buttons (English / ಕನ್ನಡ), shown until a choice is made (saving the default is not a choice); replaces mandatory text-heavy onboarding. Weakness: button text computes to 12.3px, contradicting the audience.
- interface: .onboarding; hasChosenLanguage(language, chosen)
- external: 
- parameterise: Generalise as <FirstRunChooser options/> with 56px/1.25rem buttons and spoken sample.
- evidence: PRD: 'two large language choices'; hasChosenLanguage is imported and tested in src/domain.test.ts (lines 7, 134-136).

## gmblr / demo-mode-labelling-system  [experience]  reuse=4 maturity=3 coupling=medium effort=S
- name: Always-visible demonstration labelling system
- paths: src/App.tsx:486-516, src/App.tsx:1688-1722, src/demo.ts:81-104, src/styles.css:328-387, src/styles.css:895-928, scripts/verify-browser.mjs:297-316
- summary: How a sandbox lives next to the real product: sticky amber banner, DEMO chip in the top bar at every width, 'GMBLR demo (sample data)' document.title prefix, 'Sample Plate 1' fictional names, a 'Try a race-day situation' scenario selector (normal, delayed, stale quote, withdrawal, offline, confirmed start), separate URL (?view=demo), and tests that fail if the real venue name appears.
- interface: <DemoBanner/>, demoTitle(screen, name), scenario <select>
- external: 
- parameterise: Reusable <SandboxBanner/> + scenario simulator pattern for any app with a demo tenant.
- evidence: Docs: 'Demonstration status always visible'; 44 demo screens checked.

## gmblr / provenance-text-and-inline-facts  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Provenance text linkifier and wrap-safe inline facts
- paths: src/ResearchView.tsx:100-127, src/ResearchView.tsx:967-980, src/ResearchView.tsx:910-965
- summary: SourceText turns http(s) addresses into links named by hostname (rel=noopener) and trims ISO timestamps to 'YYYY-MM-DD hh:mm UTC'; Facts joins items with a non-breaking ' ·' glued to the previous item so lines never start with a separator and each fact wraps whole.
- interface: <SourceText text/>, <Facts items/>
- external: 
- parameterise: Add configurable allowed protocols and a visually-hidden full URL.
- evidence: Used for evidence provenance on every forecast and result.

## gmblr / chip-badge-and-pill-set  [experience]  reuse=3 maturity=4 coupling=low effort=S
- name: Chip, badge and pill set
- paths: src/styles.css:329-347, src/styles.css:532-542, src/styles.css:856-867, src/styles.css:1202-1219, src/research.css:354-367
- summary: Small status elements: DEMO chip (amber, 1px border, radius 6), preview pill (green-grey outline), status chip (clock + time), next-race number badge, form chips, jump pills. Always carry text; colour is secondary.
- interface: .demo-chip, .preview-pill, .status-chip, .next-number
- external: 
- parameterise: Unify as <Badge tone size/> with the same warning/info/neutral tones as banners.
- evidence: Used on shell, race card and lists.

## harness / status-vocabulary  [experience]  reuse=3 maturity=4 coupling=high effort=M
- name: Status vocabulary (LED, pills, priority, confidence, tags)
- paths: src/components/ui/Status.tsx, src/components/ui/Identity.tsx, src/lib/labels.ts
- summary: Square LED (running glows, needs-you breathes), StatusPill for task/job kinds, P0-P4 PriorityTag, ConfidenceBadge (live/high/estimated/stale/unknown readable in grayscale), Badge, Tag (pixel, dashed), plus provider/district/project identity tags and tone maps.
- interface: Led, StatusPill, PriorityTag, ConfidenceBadge, Badge, Tag, ProviderBadge, DistrictTag, ProjectTag; TONE_VAR
- external: 
- parameterise: Generic Led/Badge/Tag/ConfidenceBadge are portable; StatusPill kinds and identity tags are domain.
- evidence: styleguide screenshots shots/sg-status-dark.png; label dictionaries centralised

## harness / gallery-justified-virtual-grid  [experience]  reuse=3 maturity=4 coupling=medium effort=M
- name: Justified gallery with scroll window
- paths: src/features/gallery/justified.ts, src/features/gallery/useScrollWindow.ts, src/features/gallery/Gallery.tsx, src/features/gallery/Tile.tsx, tests/pages/justified.test.ts, tests/pages/gallery-model.test.ts
- summary: Justified-row layout algorithm, virtual scroll window hook, tiles with placeholder visuals and thumbnail drain.
- interface: justified(), useScrollWindow(), Gallery
- external: 
- parameterise: Generic once the item type is abstracted.
- evidence: justified and gallery model tests

## isw / ui-kanban-board  [experience]  reuse=4 maturity=3 coupling=low effort=M
- name: Kanban primitives (board, column, card)
- paths: packages/ui/src/components/kanban.tsx
- summary: Horizontal board with ResizeObserver edge fades, columns with drop highlight, count-flash and role=group aria-label, draggable cards that also open on Enter/Space. Drag-drop is mouse only; keyboard users can open but not move a card.
- interface: KanbanBoard, KanbanColumn, KanbanCard
- external: HTML5 drag events (no dnd library)
- parameterise: Add a keyboard 'move to stage' menu to meet WCAG 2.1.1 for drag operations.
- evidence: Drives the sponsorship pipeline; no keyboard move path.

## isw / sticky-mobile-cta-bars  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Sticky mobile CTA bars (join bar, ticket bar)
- paths: apps/club/src/components/home/join-bar.tsx, apps/site/src/components/microsite/blocks.tsx
- summary: Phone-only bottom bars that hide over the hero, final CTA and footer via IntersectionObserver, respect safe-area inset, and set visibility:hidden when hidden so they leave the tab order.
- interface: <JoinBar priceLabel/>, <StickyTicketBar city dates from href label/>
- external: IntersectionObserver
- parameterise: Label, href and hide-targets.
- evidence: Landing-page e2e in apps/club/e2e/landing-page.spec.ts.

## mrko / toast-notification-store  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Toast notification store and Toaster
- paths: agency-os/src/lib/toast-store.ts, agency-os/src/components/ui/Toaster.tsx
- summary: zustand toast queue with success/error/info/warning and a useToast hook rendered by Toaster.
- interface: useToastStore, useToast(), ToastType.
- external: zustand, framer-motion
- parameterise: Duration, position, max visible.
- evidence: Used across pages; no tests.

## mrko / avatar-initials  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Avatar
- paths: agency-os/src/components/ui/Avatar.tsx
- summary: Avatar with sizes xs(w-5, 8px text) / sm(w-8) / md(w-10) / lg(w-14), image or gradient-brand initials fallback.
- interface: <Avatar name src? size?/>
- external: 
- parameterise: Use next/image, add alt text, group/stack variant, status dot.
- evidence: 36 usages.

## mrko / error-boundary-and-pages  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Error boundary, error pages and 404
- paths: agency-os/src/components/ui/ErrorBoundary.tsx, agency-os/src/app/(dashboard)/error.tsx, agency-os/src/app/(client-portal)/error.tsx, agency-os/src/app/not-found.tsx
- summary: Class ErrorBoundary (getDerivedStateFromError) used once in the dashboard layout; route-level error.tsx with glass card, AlertTriangle in red-500/10 circle, error.message, btn-brand 'Try again' (reset); not-found with gradient '404', 'Page not found', link back to /dashboard.
- interface: 
- external: 
- parameterise: Hide raw error.message in production, add digest/support ID, add error/not-found for (public) and (viewer) groups, add loading.tsx.
- evidence: Only dashboard and client-portal groups have error.tsx.

## nitksaa / ui-radix-wrappers-switch-progress-tabs-tooltip-popover  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Radix wrappers: Switch, Progress, Tooltip, Popover, Separator (Tabs and Select unused)
- paths: src/components/ui/misc.tsx, src/components/ui/select.tsx
- summary: Thin styled wrappers over Radix: Switch h-5 w-9, Progress with tones brand/success/warning/danger (duration-300), Tooltip that also opens on focus (delay 200), Popover w-72, Separator, plus Tabs and a Radix Select that have zero call sites because the app hand-builds link tab bars and uses native selects.
- interface: Switch, Progress(tone), Tooltip/TooltipProvider, Popover, Separator, Tabs*, Select*
- external: @radix-ui/react-switch, @radix-ui/react-progress, @radix-ui/react-tooltip, @radix-ui/react-popover, @radix-ui/react-tabs, @radix-ui/react-select, @radix-ui/react-separator
- parameterise: Ship Switch/Progress/Tooltip/Popover; treat Tabs/Select as untested and exercise them in the Foundry gallery before trusting.
- evidence: Progress 11 uses, Switch 7, Popover 4, Tooltip 4; Tabs and Radix Select 0 uses

## nitksaa / ui-dropdown-menu  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Dropdown menu (Radix)
- paths: src/components/ui/dropdown-menu.tsx
- summary: Radix dropdown with Item (tone danger), CheckboxItem, Label, Separator and Sub* parts; used by the user menu and the roster export menu.
- interface: DropdownMenu, DropdownMenuItem tone, CheckboxItem, Sub*
- external: @radix-ui/react-dropdown-menu
- parameterise: 
- evidence: 

## nitksaa / ui-table-primitives  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Table primitives and sortable header links
- paths: src/components/ui/table.tsx, src/components/roster/roster-table.tsx
- summary: Table, THead, TBody, TRow (interactive variant) and TableWrap at text-[0.8125rem] with px-3 py-2 cells, plus a server-rendered sort header made of links. No sticky header, virtualization, column resize, selection or density toggle; some dashboard table cells truncate at 1440px.
- interface: <TableWrap><Table><THead/><TBody><TRow interactive/>
- external: 
- parameterise: Add sticky header, row selection and a density prop before it can stand in for a data-grid.
- evidence: 34 Table uses

## nitksaa / keyboard-shortcuts-registry-and-dialog  [experience]  reuse=3 maturity=4 coupling=medium effort=S
- name: Shortcut registry with visible alternatives and help dialog
- paths: src/components/app-shell/shortcuts-dialog.tsx, src/components/queue/shortcuts.ts, src/components/app-shell/app-shell.tsx
- summary: Shortcuts are declared as {keys, what, alsoAt} so the help dialog can print where each is also reachable by mouse; handlers ignore keystrokes while typing; ? opens the dialog; a/r/i/p in the queue use aria-keyshortcuts plus a visible kbd hint strip. Rule: no shortcut-only functionality.
- interface: SHORTCUTS: {keys, what, alsoAt}[]; aria-keyshortcuts on buttons
- external: 
- parameterise: Lift the global handler into a useShortcuts(registry) hook.
- evidence: tests/unit/queue/review-actions.test.tsx; docs/ACCESSIBILITY.md reports a 198-keystroke keyboard-only journey with 0 pointer events (tests/a11y/keyboard.spec.ts)

## nitksaa / link-tab-bars-and-segmented-controls  [experience]  reuse=4 maturity=3 coupling=medium effort=S
- name: Link-based tab bars and segmented controls
- paths: src/components/queue/queue-tabs.tsx, src/components/merge-review/queue-tabs.tsx, src/components/settings/settings-tabs.tsx, src/app/(app)/users/users-tabs.tsx, src/components/coverage/controls.tsx
- summary: Five hand-built tab bars that are plain <Link>s with aria-current and URL-as-state (queue tabs add a mask-image fade for horizontal scroll; coverage has ViewTabs and MeasureTabs as segmented controls). Works without JS and every tab is an address.
- interface: <LinkTabs items activeHref/> (to be extracted)
- external: 
- parameterise: Extract one LinkTabs component with scrollable and segmented variants.
- evidence: 5 copies; Radix Tabs wrapper unused

## nitksaa / pager-link-based  [experience]  reuse=4 maturity=3 coupling=medium effort=S
- name: Link-based pager
- paths: src/components/queue/pager.tsx, src/components/roster/pager.tsx, src/components/assets/pager.tsx, src/components/imports/pager.tsx, src/components/merge-review/pager.tsx
- summary: Server-friendly previous/next pager with page counts, copied five times (assets, imports, merge-review, queue, roster). Pure links so pagination state lives in the URL.
- interface: <Pager page pageSize total hrefFor/>
- external: 
- parameterise: Extract once; take a hrefFor callback.
- evidence: 5 copies

## nitksaa / copy-to-clipboard-controls  [experience]  reuse=3 maturity=4 coupling=low effort=S
- name: Copy-to-clipboard with textarea and manual-select fallbacks
- paths: src/components/batches/copy-link.tsx, src/components/assets/copy-url.tsx
- summary: Copy button that tries navigator.clipboard, then a hidden textarea execCommand fallback, then selects the text for manual copy, announcing the result in an aria-live region.
- interface: <CopyLink value label/>
- external: 
- parameterise: 
- evidence: 

## nitksaa / review-action-bar-and-decision-dialogs  [experience]  reuse=3 maturity=4 coupling=high effort=L
- name: Review action bar with decision dialogs
- paths: src/components/queue/action-bar.tsx, src/components/merge-review/decision-bar.tsx, src/components/queue/use-action.ts
- summary: Sticky bottom action bar (Approve, Reject, Request info, Publish, Archive, Reopen) where each action opens a dialog that names the recipient and the reference, states 'This cannot be unsent', and runs refusal logic before any round trip with a field-level error. Shortcuts a/r/i/p with a visible hint strip. Roughly 700 and 473 lines; the pattern is gold, the code is domain-bound.
- interface: 
- external: 
- parameterise: Extract the confirm-dialog shell (names target, irreversible warning, field error from ActionResult) and leave domain actions behind.
- evidence: tests/unit/queue/review-actions.test.tsx, tests/unit/merge-review/screen.test.tsx

## picasso / disclosure-and-tabs  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Tabs, Accordion, Collapsible
- paths: src/components/ui/tabs.tsx, src/components/ui/accordion.tsx, src/components/ui/collapsible.tsx
- summary: Thin Radix wrappers; Tabs has line and enclosed variants with icon and badge slots.
- interface: Tabs(variant), TabsList, TabsTrigger(icon, badge), Accordion, Collapsible
- external: @radix-ui/react-tabs, @radix-ui/react-accordion, @radix-ui/react-collapsible
- parameterise: 
- evidence: Used across surfaces; no dedicated tests.

## picasso / honest-status-patterns  [experience]  reuse=4 maturity=3 coupling=medium effort=S
- name: Honest-state status components
- paths: src/components/job/live-cost.tsx, src/components/shell/inference-pill.tsx, src/components/shell/inference-status.ts, src/components/shell/cap-readout.ts, tests/unit/shell/cap-readout.test.ts
- summary: Patterns that refuse to fake certainty: live cost with no invented ETA, a status pill whose popover says what is switched off and what still works, and a cap readout that shows a sentence instead of an empty bar when the month has no spend.
- interface: InferencePill(status), inferenceStatusFrom(switches), capReadout(input), monthLabel
- external: 
- parameterise: Replace inference/cap nouns and the STILL_WORKS list; cap-readout uses an English MONTH_NAMES array.
- evidence: 8 cap-readout tests; pattern documented in code comments.

## planet-group / prose-markdown-article-styles  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Prose styles for rendered Markdown
- paths: apps/site/src/styles/brisk.css, apps/site/src/lib/city.ts
- summary: Typography for long-form HTML: 1.05rem base, bordered rounded tables with yellow-tint header, bordered images, h2/h3 scale; pipeline gray-matter + marked in guides().
- interface: .b-prose; guides(): Guide[] {html,words,...}
- external: marked ^14, gray-matter ^4
- parameterise: Add code block, blockquote, list, callout styles; sanitise; table overflow scroll on mobile.
- evidence: Guides include comparison tables that rely on these styles.

## planet-group / cover-story-with-side-stack  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Cover story hero with curator side stack
- paths: apps/site/src/styles/brisk.css, apps/site/src/pages/index.astro
- summary: 1.6fr/1fr grid: large cover card (350px image, gradient scrim, yellow flagship badge, meta row, display title, excerpt, CTAs) beside a bordered list of 6 thumbnail + category + title rows with count pill.
- interface: .cover-story-card + .editor-side-stack
- external: 
- parameterise: Props-driven; single h1 rule (the cover title is the page h1).
- evidence: Screenshot 01.

## planet-group / icon-hub-card-grid  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Colour-coded icon hub cards
- paths: apps/site/src/styles/brisk.css, apps/site/src/pages/index.astro
- summary: Four-up grid (2 at 1100px, 1 at 600px) of cards with a tinted 44px icon tile, uppercase status badge, title, muted description and bold link; colour class chooses tint.
- interface: .pm-hub-grid > a.pm-hub-card.hub-(yellow/red/blue/green)
- external: 
- parameterise: Accept any icon set (inline SVG today), colour as prop.
- evidence: Screenshot 01.

## planet-group / photo-overlay-card-grid  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Photo cards with gradient overlay (pillar, filmstrip, ranked)
- paths: apps/site/src/styles/brisk.css, apps/site/src/pages/index.astro
- summary: Full-bleed image cards with bottom gradient and text overlay: pillar hubs (auto-fit 260px), dark '35mm' filmstrip section with location badge and caption, and ranked trending thumbs with 01-04 numerals.
- interface: .pm-pillar-card, .filmstrip-card, .trending-ranked-item
- external: 
- parameterise: Single card with overlay variant; lazy + sized images.
- evidence: Home page; text-on-image contrast relies on a 0.88-0.96 alpha scrim.

## planet-group / shortlist-bookmarks  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Saved shortlist (bookmark) with modal and brief export
- paths: apps/site/src/layouts/Base.astro, apps/site/src/components/RegistryDetail.astro
- summary: Header pill with live count, toggle buttons on every profile and guide, modal listing saved items with remove, Copy Brief for WhatsApp and Clear; per-city localStorage and a window.PlanetShortlist API.
- interface: window.PlanetShortlist.toggle({url,title,type}); [data-shortlist-btn]
- external: 
- parameterise: Escape output (textContent), cross-tab sync via storage event, sync to account.
- evidence: Works on built site; renders list with innerHTML from stored title/url (XSS-prone if storage is tampered).

## planet-group / reading-progress-bar  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Reading progress bar
- paths: apps/site/src/layouts/Base.astro
- summary: Fixed 3px blue bar whose width tracks scroll percentage; aria-hidden; passive scroll listener.
- interface: #b-read-progress
- external: 
- parameterise: Use scroll-timeline where supported, honour reduced motion, token colour.
- evidence: Every page.

## planet-group / city-map-leaflet-explorer  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Leaflet map explorer with filter pills and synced list
- paths: apps/site/src/pages/map/index.astro
- summary: Map page: Leaflet 1.9.4 with CARTO Voyager tiles, colour-coded circle markers (hubs #0a84d0, events #f50a0a, tech #0bc5a5, culture #ffa90f), filter pills, search box, scrolling pin list that flies to marker and opens popup, deterministic FNV-style offsets when coordinates are missing.
- interface: pins: {id,group,badge,title,subtitle,href,lat,lng}
- external: leaflet 1.9.4 (unpkg CDN, no SRI), CARTO basemap tiles
- parameterise: Real coordinates only, SRI/self-host Leaflet, escape popup HTML, marker clustering, keyboard access to pins.
- evidence: Built for 6 cities; markers for registries are synthetic (hash offsets), not real addresses.

## planet-group / terminal-log-panel  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Terminal-style log panel
- paths: apps/dashboard/src/app/globals.css, apps/dashboard/src/components/CityDetailClient.tsx
- summary: Dark mono pre block (max 260px, scroll) used for operation output; timestamp + action header; Clear button.
- interface: .log
- external: 
- parameterise: ANSI colour, copy button, streaming via SSE, aria-live=polite.
- evidence: Used in 3 screens.

## rolo / glass-card  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: GlassCard
- paths: lib/core/widgets/glass_card.dart
- summary: The single card primitive: rounded 16, 1px hairline border, 90% surface fill in dark (surface + outline in light), optional backdrop blur sigma 12, optional onTap. Default padding 16.
- interface: GlassCard({child, padding, margin, borderRadius, onTap, backgroundColor, borderColor, enableBlur=true, blurSigma, width, height})
- external: dart:ui
- parameterise: Default enableBlur to false (list rows pay a BackdropFilter each); add InkWell ripple, focus and Semantics(button) when onTap is set; read colours from a ThemeExtension; add variants (flat, elevated, tinted/accent, outlined).
- evidence: Used in the running app; reviewed in on-device feedback rounds (progress.md Session 6, findings.md 2026-03-03). Used in 10 files (26 call sites). No tests (repo has no test/ dir).

## rolo / status-badge-pill  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Tinted status badge / pill
- paths: lib/core/widgets/tier_badge.dart, lib/features/contacts/presentation/contact_detail_screen.dart, lib/features/communication/presentation/channel_picker_sheet.dart
- summary: The tint recipe repeated across TierBadge, _StatusChip and _ChannelChip: pill radius, background colour at 10-15% alpha, border at 30%, label in the full colour, optional compact size.
- interface: TierBadge({tier, compact}); _StatusChip({label, color}); _ChannelChip({icon, label, color, disabled, onTap})
- external: 
- parameterise: Unify into Badge(label, tone: neutral/accent/success/warning/danger/info, size, icon) with contrast-checked foreground per tone (gold/green fail 4.5:1 on light surfaces).
- evidence: Used in the running app; reviewed in on-device feedback rounds (progress.md Session 6, findings.md 2026-03-03). Three divergent implementations. No tests (repo has no test/ dir).

## rolo / offline-sync-status-ui  [experience]  reuse=4 maturity=3 coupling=medium effort=S
- name: Offline/sync status UI
- paths: lib/features/settings/presentation/settings_screen.dart, lib/main.dart, lib/core/providers/providers.dart
- summary: Status card pattern: coloured dot + ONLINE/OFFLINE label, relative 'Last synced: 5m ago' (just now / m / h / d, then d/m/yyyy), amber 'N changes waiting to sync' chip, spinner pill for in-progress sync; backed by isOnline/pendingSyncCount/lastSyncTime providers.
- interface: isOnlineProvider, pendingSyncCountProvider, lastSyncTimeProvider; _formatTimeAgo(DateTime)
- external: connectivity_plus, flutter_riverpod
- parameterise: SyncStatusBadge(state, pending, lastSyncedAt) + global banner variant; locale-aware relative time via intl; tap to retry.
- evidence: Used; maps directly to constitution rules 1 and 10 (offline-first, show last updated). No tests (repo has no test/ dir).

## stridez / ui-table-primitive  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Accessible table primitive
- paths: src/components/ui/table.tsx
- summary: Table, THead, TBody, TFoot, TR, TH, TD with a required caption, a focusable horizontally scrolling container, numeric columns on tabular figures, and a density prop (note: compact only shrinks text).
- interface: Table({caption,density}), TH({scope,numeric}), TD({numeric}).
- external: 
- parameterise: Add sorting, sticky header and column visibility if the next app needs a data grid.
- evidence: Used across race card, results, ops; axe e2e covers it.

## tcktng / brand-logo-themeable-svg  [experience]  reuse=3 maturity=4 coupling=high effort=S
- name: Themeable inline-SVG brand logo
- paths: src/lib/brand-logo.ts, src/components/BrandLogo.tsx
- summary: Inline SVG (viewBox '24 12 686 356') whose word and dot colours come from CSS variables --logo-word and --logo-dot, so one asset serves dark and light themes; BRAND_ORANGE and BRAND_GREY exported for OG images.
- interface: <BrandLogo />, BRAND_ORANGE, BRAND_GREY, logo path constants.
- external: 
- parameterise: Replace path data and the two colour variables; the pattern (CSS-variable fills) is the reusable part.
- evidence: Used in header, footer, OG route.

## tcktng / skeleton-loading-patterns  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Skeleton and loading.tsx patterns
- paths: src/app/organizer/Skeleton.tsx, src/app/(home)/loading.tsx, src/app/events/(browse)/loading.tsx
- summary: ConsoleSkeleton with animate-pulse, motion-reduce:animate-none, role=status and aria-label=Loading; per-route loading.tsx files shaped like the final layout using bg-white/6 and bg-white/8 blocks.
- interface: <ConsoleSkeleton />; loading.tsx convention.
- external: 
- parameterise: Create <Skeleton> primitive with shape props; use token colour instead of white alpha.
- evidence: Many per-route loading.tsx files.

## tcktng / status-verdict-overlay  [experience]  reuse=3 maturity=4 coupling=medium effort=S
- name: Full-screen verdict overlay (admit / warn / deny)
- paths: src/app/organizer/events/[id]/checkin/ResultOverlay.tsx, src/lib/door-result.ts
- summary: Full-screen result with colour (#047857 admit, #b45309 warn, #b91c1c deny, white text), a glyph (check / ! / X) and a word so it never relies on colour; 12 ms entrance; auto-dismiss with a draining bar (holdMs); focus on primary button; Escape.
- interface: <ResultOverlay result onDismiss holdMs />, OverlayResult type.
- external: 
- parameterise: Generalise THEME map to success/warning/danger and make the primary action a prop.
- evidence: Used at doors in production; verdict logic in door-result.ts is covered by scripts/test-door-logic.ts (pure, no DB, no browser).

## tcktng / combobox-search-bar  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: ARIA combobox search bar with recents
- paths: src/components/SearchBar.tsx
- summary: Proper ARIA 1.2 combobox (role=combobox, aria-expanded, aria-controls, aria-autocomplete=list, aria-activedescendant, listbox/option), 220 ms debounce, recent searches in localStorage (max 5), trending list. Uses an emoji category map that contradicts the no-emoji rule.
- interface: <SearchBar />; /api/search contract.
- external: localStorage
- parameterise: Inject fetcher, result renderer and recents key.
- evidence: Primary search entry on every page.

## tcktng / quantity-stepper  [experience]  reuse=3 maturity=4 coupling=low effort=S
- name: Quantity stepper with live count
- paths: src/app/events/[slug]/TicketSelector.tsx
- summary: 44px round minus/plus buttons with specific aria-labels ('Add one {name} ticket'), aria-live=polite count, max = min(10, remaining), fill bar and fee note.
- interface: inline in TicketSelector (719 lines); extract <Stepper value min max onChange label>.
- external: 
- parameterise: Extract as a standalone component.
- evidence: Core of the buy flow.

## tcktng / poster-event-card  [experience]  reuse=3 maturity=4 coupling=high effort=M
- name: 2:3 poster card (EventCard and PosterCard)
- paths: src/app/events/EventCard.tsx, src/components/HomeEventSections.tsx
- summary: Poster-ratio card with category chip, status badges (Sold Out, N left, Almost full, Today, Tomorrow), price in accent, going count, and a 2px capacity bar (>=80% amber). PosterCard adds spring hover (y -6, scale 1.015). Duplicated with different helper copies.
- interface: <EventCard event />, <PosterCard />.
- external: SmartImage
- parameterise: Generalise to <MediaCard> with badge slots, price slot and progress slot.
- evidence: Primary browse surface.

## vep / empty-state-kit-art  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Empty/Loading states with subject-specific line art
- paths: apps/web/src/components/art.tsx, apps/web/src/components/erp-kit.tsx
- summary: EmptyArt: 96x72 inline SVG on tokens with six subjects (students, money, books, calendar, inbox, search); Empty (art + message + optional action, motion-fade); LoadingRows (shaped skeleton, role=status). Copy rule: an empty table says what belongs there and how to fill it.
- interface: <EmptyArt kind className>; <Empty art action>message</Empty>; <LoadingRows rows>
- external: react
- parameterise: Make kind a registry (app registers its own drawings); separate loading from empty (ERP panels render <Empty>Loading...</Empty>).
- evidence: Used in ERP modules and audit trail; counsellor/grading pages use dashed boxes instead.

## vep / chat-thread-ui  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Chat thread: bubbles, citations, feedback, typing dots, suggestions, composer
- paths: apps/web/src/app/pilot/page.tsx
- summary: Full-height chat (h-[calc(100vh-13rem)]): gradient user bubble with tail, bordered sunken assistant bubble, amber abstained variant with 'Queued for your teacher' note, citation chips (raw refs mapped to human labels), route chip, thumbs up/down with optimistic state, bouncing-dot typing indicator, aria-live list, auto-scroll, mode badge always visible (copilot/tutor/exam), language tabs for suggested prompts, 48px composer.
- interface: Turn {role,text,meta?,feedback?}; MODE_LABEL; citationLabel(); ask(text); feedback(i,kind)
- external: lucide-react, MarkdownLite
- parameterise: Split into <ChatThread> / <Bubble> / <Composer> with streaming support (the PRD calls for SSE; the UI is request/response); replace animate-bounce with a reduced-motion-safe dots.
- evidence: Rendered in screenshot 03; error copy never leaves a blank state (comment cites PRD section 8).

## vep / markdown-lite-renderer  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: MarkdownLite safe renderer (no innerHTML)
- paths: apps/web/src/components/markdown.tsx
- summary: Renders bold, italic, code, blockquote, bullet and numbered lists, paragraphs, same-origin/https images with captions and YouTube-nocookie embeds as React elements only; unknown syntax stays text so model output cannot inject markup.
- interface: <MarkdownLite text>
- external: react
- parameterise: Add tables, headings, links with rel=noopener, KaTeX hook; fix paragraph join (lines are joined with an empty string so soft-wrapped lines fuse words).
- evidence: No unit tests in repo; paragraph.join('') defect read from code.

## web-dashboard / responsive-data-table  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Dense data table with pinned columns, density, column chooser, bulk bar and card collapse
- paths: dashboard/styles.css, dashboard/app.js
- summary: Sticky pinned columns (checkbox, domain, actions) with edge scrims, sortable headers with aria-sort, compact/comfortable density via table[data-density], column chooser, grouping, a bulk action bar that becomes sticky-bottom under 900px, and td::before{content:attr(data-label)} collapsing the table to stacked cards under 1024px.
- interface: table[data-density], th[aria-sort], td[data-label], .bulk-bar, .table-scroll
- external: 
- parameterise: Drive columns from a config array, remove id-selector overrides, fix pinned-column width accounting, add keyboard cell navigation.
- evidence: Used for sites, domains, leads and Google-link tables. Open defect: at 1440px the SEO header and right-most SSL chips are clipped behind the sticky actions column (reproduced in the survey run); table-specific rules are hard-coded by id selector (#sitesTable).

## web-dashboard / issue-triage-card-list  [experience]  reuse=3 maturity=4 coupling=medium effort=M
- name: Consequence-ranked issue cards with ack/snooze/mute lifecycle
- paths: dashboard/app.js, dashboard/styles.css
- summary: issueCard() with a 3px severity rail, grouped collapsible sets (by severity, site or problem), CONSEQUENCE tiers that order by what is at stake, SEVERITY_META copy, per-card and bulk actions (Acknowledge, Snooze 7d, Mute, Reopen, Acknowledge all, Snooze all 7d, Mute all).
- interface: issueCard(issue, {compact}), state.groupBy, state.collapsed/expanded
- external: 
- parameterise: Abstract issue schema (id, severity, title, evidence, fix, actions) and make the consequence ranking a pluggable comparator.
- evidence: app.js issueCard ~2130, renderIssueTiles ~1817; the Action Center is the default view and was rendered with 24 seeded sites.

## web-design / lightbox-gallery-with-filter-pills  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Lightbox gallery with filter pills and compare tabs
- paths: websites/prettyumakeovers/assets/js/main.js, websites/prettyumakeovers/assets/css/style.css, websites/prettyumakeovers/portfolio.html
- summary: Portfolio filter pills (opacity and scale transition), lightbox with prev, next, ESC and arrow keys, HD versus Airbrush compare tab switcher.
- interface: Classes .filter-pill, .lightbox-modal, data attributes for category; JS init on DOMContentLoaded.
- external: 
- parameterise: Add focus trap, swipe, lazy loading and reduced-motion.
- evidence: 290-line main.js and 551-line style.css in a deployed static site.

## web-design / marquee-countdown-progress-widgets  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Marquee, countdown and progress widgets
- paths: websites/prettyumakeovers/assets/css/style.css, websites/brev-theme/src/input.css, global-alumni-convention-2026.html, app.js, websites/mysore-yoga/app.js
- summary: Straight marquee (35s, pause on hover), slanted ribbon marquee (rotate -1.5deg, 25s), countdown hero card, reading progress bar (#readingProgressBar), scroll progress bar, pulsing status dot.
- interface: Classes .marquee-container, .countdown, #readingProgressBar.
- external: 
- parameterise: Countdown takes a target ISO date; reduced-motion pauses marquees.
- evidence: Small, self-contained CSS and JS pieces; root app.js countdown is a fake 24h loop.

## web-design / scroll-snap-carousel-testimonials  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Scroll-snap carousel and testimonial slider
- paths: index.html, app.js, websites/HOR/assets/theme.js
- summary: CSS scroll-snap carousel with 320px cards and 46px prev/next buttons, JS testimonial slider, HOR hero fade slider.
- interface: Container with overflow-x scroll-snap; button handlers scroll by card width.
- external: 
- parameterise: Dots, keyboard support, aria roles for carousel.
- evidence: Live in the Investoday page; root app.js slider is orphaned.

## web-design / budget-currency-calculator  [experience]  reuse=4 maturity=3 coupling=medium effort=S
- name: Budget and multi-currency calculator
- paths: websites/mysore-yoga/gokulam-budget-cost-of-living-calculator.html, websites/mysore-yoga/app.js, findings.md
- summary: Tier-button calculator with CURRENCY_RATES conversion, formatted totals and GA4 events (budget_calculator_*, gokulam_budget_tier_select); grid overflow fix documented (min-width:0, ellipsis, collapse to 1fr at 640px).
- interface: Tier selection; currency dropdown; computed totals.
- external: 
- parameterise: Rates and line items from config or API.
- evidence: Live page; HOR theme.js has a parallel currencyRates for INR, USD, GBP, EUR, AED.

## clinicos / status-badge-system  [experience]  reuse=5 maturity=2 coupling=low effort=S
- name: Status badge / chip system
- paths: frontend/src/pages/Appointments.jsx, frontend/src/pages/QueueBoard.jsx, frontend/src/pages/Billing.jsx, frontend/src/pages/Home.jsx, frontend/src/pages/Patients.jsx, frontend/src/pages/IPD.jsx, frontend/src/pages/superadmin/SuperAdminClinics.jsx
- summary: At least six independent implementations of colored status pills (STATUS_CONFIG maps, getStatusConfig, getStatusBadge switch, GENDER_COLORS, colorMap) with consistent visual recipe (bg-50 text-700 ring/border-200, rounded-full, text-[10px] uppercase) but mismatched vocabularies.
- interface: No shared component; each page defines its own map.
- external: 
- parameterise: One <StatusBadge tone label dot/> with semantic tones (neutral, info, success, warning, danger, accent) and a per-domain status-to-tone map.
- evidence: Counted by reading each file; Home.jsx renders queue statuses with an appointment map (bug). Chart status hex map in Analytics.jsx gives the canonical tone-to-hex pairing.

## clinicos / modal-drawer-bottom-sheet  [experience]  reuse=5 maturity=2 coupling=low effort=M
- name: Modal, drawer and bottom-sheet overlays
- paths: frontend/src/components/CSVImportWizard.jsx, frontend/src/pages/Encounter.jsx, frontend/src/pages/IPD.jsx, frontend/src/pages/Settings.jsx, frontend/src/pages/patient/PatientApp.jsx, frontend/src/pages/superadmin/SuperAdminClinics.jsx
- summary: About 64 hand-rolled fixed inset-0 overlays (centered dialogs, right-hand drawers in Encounter, bottom sheets items-end sm:items-center rounded-t-3xl in PatientApp) animated with AnimatePresence. Visual language is consistent (backdrop blur, rounded-2xl/3xl, shadow-2xl) but none has role=dialog, focus trap or Escape handling.
- interface: Inline JSX; no shared component.
- external: framer-motion
- parameterise: Single <Overlay variant='dialog/drawer/sheet'> with portal, focus trap, Escape, scroll lock, aria-modal and size tokens.
- evidence: Grep: 64 fixed inset-0, 0 role=dialog, 0 aria-modal, 1 Escape handler app-wide (SuperAdminLayout).

## dd / dark-data-table  [experience]  reuse=5 maturity=2 coupling=medium effort=M
- name: Dark data table (mono uppercase header, divided rows, badge cells)
- paths: exhibitors.html:258-277, exhibitors.html:501-545 (renderTable)
- summary: rounded-xl overflow-hidden wrapper (bg #181818, border #2B2B2B, shadow-xl) with overflow-x-auto; table text-xs; thead bg #202020 mono 11px uppercase tracking-wider gray-300; rows py-3 px-4, divide-y #262626, hover #1E1E1E; columns Stall (mono bold), Brand (title + 1-line clamped description), Hall badge, Category, Role badge or 'Exhibitor', Website (gold hostname + external-link icon, right aligned).
- interface: renderTable(data)
- external: Tailwind CDN
- parameterise: DataTable({columns, rows, sort, density}) with sticky head, sorting, empty and loading states.
- evidence: Screenshot 03. No sorting, pagination, sticky header, column visibility or row selection; innerHTML rendering; fixed width classes w-28/w-32/w-40/w-44. 66 of 204 website cells resolve to instagram.com and 6 to designdemocracy.in.

## edubuddy / ui-button  [experience]  reuse=5 maturity=2 coupling=low effort=S
- name: Button and IconButton
- paths: src/components/ui/index.tsx
- summary: Button with variants primary/secondary/ghost/danger/quiet and sizes sm (h-8) / md (h-10) / lg (h-12), default secondary/md, rounded-control, transition-colors, disabled: opacity-50 + pointer-events-none. IconButton requires `label` and applies it as aria-label and title; size-9, ghost styling.
- interface: Button({variant?, size?, ...button props}); IconButton({label, ...button props}).
- external: react ^19.2.8, tailwindcss ^4.3.3, clsx ^2.1.1, tailwind-merge ^3.6.0
- parameterise: Adopt cva (or a typed variant map), add loading + leftIcon/rightIcon, add polymorphic asChild for next/link, default type='button', raise sm/IconButton to 40px on coarse pointers, replace text-white/brightness hover on danger with tokens.
- evidence: Neither component is imported anywhere; pages hand-roll equivalent links (fees/page.tsx Reconciliation button) which breaks CLAUDE.md's own rule. No loading state, no icon slot, no asChild/link rendering, does not default type='button'. IconButton is 36px, below the 40px touch rule the file header …

## expenseflow / state-message-spinner-pulse  [experience]  reuse=5 maturity=2 coupling=low effort=S
- name: Loading, empty and error state message plus spinner and pulse indicator
- paths: dashboard/index.html:158-166, dashboard/index.html:269, dashboard/index.html:539-542, dashboard/index.html:641, dashboard/index.html:776
- summary: Centred muted .state-msg (56px padding) used for Loading records..., No records match the current filter., No data, Failed to load data.; 24px 3px-border spinner (1s linear); 7px green live dot with 2s opacity pulse.
- interface: div.state-msg; @keyframes spin and pulse
- external: 
- parameterise: EmptyState (icon, title, action), ErrorState with retry, Skeleton, Spinner with role=status, reduced-motion media query.
- evidence: Text-only states, no skeletons, no retry action, no icon, no role=status or aria-live, no prefers-reduced-motion handling.

## expenseflow / toast-pill-notification  [experience]  reuse=5 maturity=2 coupling=low effort=S
- name: Toast pill (success and error)
- paths: webapp/index.html:120-127, webapp/index.html:204-209
- summary: Fixed top-centre pill, 20px radius, success #2ecc71 or error #e74c3c background, white 13.6px 600-weight text, opacity fade 0.3s, auto-hide after 2.5s; used for the form validation messages.
- interface: showToast(msg, isError)
- external: 
- parameterise: Queue, tones, action button, aria-live region, timer cleanup, tokens; adopt on the dashboard to replace alert().
- evidence: Only in the Mini App; dashboard uses alert(). White on #2ecc71 is 2.10 and on #e74c3c is 3.82 contrast; no aria-live; overlapping timers are not cleared; single instance only.

## mrko / button-primitive  [experience]  reuse=5 maturity=2 coupling=low effort=S
- name: Button
- paths: agency-os/src/components/ui/Button.tsx
- summary: motion.button with variants brand (.btn-brand gradient) / glass / ghost / danger, sizes sm/md/lg, whileHover scale 1.02, whileTap 0.98.
- interface: <Button variant='brand'/'glass'/'ghost'/'danger' size='sm'/'md'/'lg' ...ButtonHTMLAttributes>
- external: 
- parameterise: Add inline-flex, whitespace-nowrap, gap, loading and disabled styling, icon slots, focus-visible ring; remove the as-any prop spread; drop scale animation under reduced motion. Primitive adoption is low (131 <Button vs 439 raw <button).
- evidence: Screenshot shows '+ Add Lead' wrapping icon above text and taller than neighbours (clients page).

## mrko / form-field-primitives  [experience]  reuse=5 maturity=2 coupling=low effort=S
- name: Input and Select primitives
- paths: agency-os/src/components/ui/Input.tsx, agency-os/src/components/ui/Select.tsx, agency-os/src/styles/globals.css
- summary: Input (forwardRef, label, error with red-400 border) and Select (native, appearance-none, options[]) built on .glass-input (radius 12px, padding 12px 16px, focus border rgba(103,73,246,.5) plus 3px ring rgba(103,73,246,.1)).
- interface: <Input label? error? ...inputProps/>, <Select label? options=[{value,label}] .../>
- external: 
- parameterise: Link label with htmlFor/id (4 htmlFor vs 206 <label> in the app), aria-invalid and aria-describedby for errors, add a chevron to Select (appearance-none removes it), add Textarea, Checkbox, Switch siblings.
- evidence: Input x126 vs raw <input x118; Select x40 vs raw <select x38.

## mrko / modal-dialog  [experience]  reuse=5 maturity=2 coupling=low effort=S
- name: Modal
- paths: agency-os/src/components/ui/Modal.tsx
- summary: Controlled modal with title, sizes sm(max-w-md)/md(lg)/lg(2xl)/xl(4xl), Escape to close, body scroll lock, backdrop bg-black/40 backdrop-blur-sm, AnimatePresence scale .95 / y 20 over 0.2s.
- interface: <Modal isOpen onClose title? size?>children</Modal>
- external: 
- parameterise: Add role=dialog, aria-modal, aria-labelledby, focus trap and focus restore, portal to document.body, click-outside option, mobile bottom-sheet variant (client portal hand-rolls one with items-end sm:items-center).
- evidence: 32 usages; no focus management.

## mrko / destructive-confirm-patterns  [experience]  reuse=5 maturity=2 coupling=medium effort=S
- name: Destructive action confirm patterns
- paths: agency-os/src/app/(dashboard)/dashboard/activity/page.tsx, agency-os/src/app/(dashboard)/dashboard/team/page.tsx, agency-os/src/app/(viewer)/p/[token]/respond-buttons.tsx, agency-os/src/app/(dashboard)/dashboard/portfolio/api-keys/page.tsx
- summary: Three coexisting confirm styles: inline two-step (trash icon becomes Delete/X, activity), modal confirm with impact list (team DeleteMemberConfirm lists affected clients), two-step Accept/Decline with result card (public proposal). Native confirm() is used in 3 portfolio pages.
- interface: 
- external: 
- parameterise: Standardise on ConfirmDialog (modal, danger tone, impact list slot, typed-confirm option) plus an InlineConfirm button; remove native confirm().
- evidence: Pattern inconsistency is itself the finding.

## planet-group / modal-dialog-primitive  [experience]  reuse=5 maturity=2 coupling=low effort=S
- name: Modal / dialog shell
- paths: apps/site/src/styles/brisk.css, apps/site/src/layouts/Base.astro, apps/dashboard/src/app/globals.css, apps/dashboard/src/components/cms/ItemModal.tsx
- summary: Site .b-modal (fixed scrim rgba(16,17,20,.56), 680px card, yellow-tint head with 'Esc' pill, scroll list) used for search, network switcher and shortlist; dashboard .modal-backdrop/.modal-card (860px) for the editor.
- interface: .b-modal[hidden] > .b-modal-card > .b-modal-head + body; .modal-backdrop > .panel.modal-card
- external: 
- parameterise: Rebuild on <dialog> or Radix Dialog: focus trap, aria-labelledby, Esc, scroll lock, return focus, size variants, drawer variant for mobile.
- evidence: Only the search modal handles Escape; the network and shortlist modals show an 'Esc' button but ignore the key; none trap focus or restore it; dashboard modal has no role=dialog.

## rolo / glass-bottom-sheet-kit  [experience]  reuse=5 maturity=2 coupling=low effort=M
- name: Bottom-sheet scaffold (handle, rounded top, frosted/solid, draggable)
- paths: lib/features/communication/presentation/channel_picker_sheet.dart, lib/features/lists/presentation/rule_editor_sheet.dart, lib/features/lists/presentation/list_member_picker_sheet.dart, lib/features/contacts/presentation/contact_detail_screen.dart, lib/features/dashboard/presentation/dashboard_screen.dart, lib/features/settings/presentation/connected_accounts_screen.dart
- summary: Seven hand-built modal sheets share one look (top radius 16-24, drag handle 40x4 at 30% tertiary, 20-24 padding, title + action row, optional frosted blur or DraggableScrollableSheet 0.4-0.9) but each re-draws the container. Unifying them is the highest-leverage cleanup.
- interface: showModalBottomSheet wrappers: ChannelPickerSheet.show, RuleEditorSheet.show, ListMemberPickerSheet.show, InteractionLogDialog, _showMoreActions, _NotificationsSheet, _AddAccountSheet
- external: 
- parameterise: AppSheet.show(context, title, trailing, child, size: auto/half/full, frosted) handling handle, safe area, keyboard inset, scroll controller, dismiss rules; use theme bottomSheetTheme for radius and colour.
- evidence: Used in 7 flows. No tests (repo has no test/ dir). Radii vary (16/20/24) and surface colours vary (surface, surfaceVariant, background).

## rolo / empty-state  [experience]  reuse=5 maturity=2 coupling=low effort=S
- name: Empty state block
- paths: lib/features/contacts/presentation/contacts_screen.dart, lib/features/lists/presentation/lists_screen.dart, lib/features/search/presentation/search_screen.dart, lib/features/lists/presentation/list_detail_screen.dart
- summary: Centred 48 px tertiary icon + titleMedium + bodySmall hint, repeated four times (one omits the icon). Copy pattern: 'No X found' + a next-action hint.
- interface: (none; inline)
- external: phosphor_flutter
- parameterise: EmptyState(icon, title, message, action) with optional illustration; also LoadingState (skeleton) and ErrorState(retry) siblings.
- evidence: 4 copies. No tests (repo has no test/ dir).

## rolo / snackbar-feedback-system  [experience]  reuse=5 maturity=2 coupling=low effort=S
- name: Global toast and connectivity feedback
- paths: lib/main.dart, lib/app/theme/app_theme.dart
- summary: Root ScaffoldMessengerKey plus a Riverpod listener that shows floating snackbars when connectivity flips (offline amber 'You are offline. Changes saved locally.'; online green 'Back online! Syncing N changes...'). Theme sets floating, radius 12, surfaceVariant background. 97 call sites elsewhere build ad-hoc snackbars with emoji prefixes.
- interface: rootScaffoldMessengerKey; ref.listen<bool>(isOnlineProvider)
- external: flutter_riverpod, connectivity_plus ^7.0.0
- parameterise: Toast service with typed levels (success/info/warning/error), dedupe/replace, optional action, contrast-safe tokens, icon not emoji, Semantics live region; message catalogue for localisation.
- evidence: Works on device. No tests (repo has no test/ dir). White text on the green and amber backgrounds fails contrast (1.74 and 1.67).

## rolo / destructive-confirm-dialog  [experience]  reuse=5 maturity=2 coupling=low effort=S
- name: Destructive confirmation dialog
- paths: lib/features/contacts/presentation/contact_detail_screen.dart, lib/features/contacts/presentation/contact_form_screen.dart, lib/features/settings/presentation/connected_accounts_screen.dart
- summary: AlertDialog with Cancel and a red confirm text button for delete contact (twice, with different wording) and disconnect account. No undo, no type-to-confirm for bulk actions.
- interface: (none; inline showDialog<bool>)
- external: 
- parameterise: confirmDestructive(context, title, message, confirmLabel) returning bool, optionally with undo snackbar; consistent copy; focus on Cancel.
- evidence: 3 copies. No tests (repo has no test/ dir).

## vep / button-kit  [experience]  reuse=5 maturity=2 coupling=low effort=S
- name: Buttons: LinkButton (gradient, accent) and Button (ink/ghost/danger, busy)
- paths: apps/web/src/components/ui.tsx, apps/web/src/components/erp-kit.tsx
- summary: LinkButton: 44px min-height, per-accent two-stop gradient with same-hue glow, secondary glass variant. Button: variant primary (ink on canvas)/ghost/danger, busy prop swaps icon for Spinner and disables, pressable press feedback. Two incompatible implementations plus 34 raw <button> tags with inline class strings across the app.
- interface: <LinkButton href variant accent>; <Button variant busy icon ...button props>
- external: lucide-react, next/link
- parameterise: Merge into one Button with as=link/button, size sm/md/lg (40/44/48), variant primary/secondary/ghost/danger/accent; set one primary action colour.
- evidence: Button danger variant is unused; primary action colour differs by page (ink, teach, brand gradient, amber-600, red-700).

## cc / social-platform-icon-set  [platform]  reuse=3 maturity=3 coupling=low effort=S
- name: Social platform icon set
- paths: agencyos/src/components/ui/social-icons.tsx
- summary: Inline SVG path map for 8 platforms (Instagram, Facebook, YouTube, LinkedIn, Twitter/X, TikTok, Pinterest, Threads) with brand colors and a <SocialIcon platform size className/> component plus PlatformIcon export.
- interface: <SocialIcon platform size? className?/>; SocialPlatform union
- external: 
- parameterise: Brand-color map and platform list from config; confirm brand-asset licensing
- evidence: Used on clients, client detail, reports and analytics pages

## clinicos / progress-ring-and-score-bar  [experience]  reuse=3 maturity=3 coupling=low effort=S
- name: Progress ring and score bar
- paths: frontend/src/pages/patient/PatientApp.jsx, frontend/src/pages/superadmin/SuperAdminDashboard.jsx
- summary: Zero-dependency SVG adherence ring (r=28, circumference 175.9, stroke-dashoffset animation) and a Platform Health Index score bar; findings.md lessons favor SVG-only visuals.
- interface: Inline SVG with computed dashoffset.
- external: 
- parameterise: <ProgressRing value size stroke tone label/> and <ScoreBar value thresholds/>.
- evidence: Code read; constants verified.

## clinicos / resource-occupancy-grid  [experience]  reuse=3 maturity=3 coupling=medium effort=S
- name: Resource occupancy grid (ward bed map)
- paths: frontend/src/pages/IPD.jsx
- summary: Responsive grid (grid-cols-2 sm:grid-cols-4 lg:grid-cols-6) of tiles with available, occupied and maintenance states shown by colour dots and hover overlay actions; reusable for rooms, tables, seats or desks.
- interface: Inline in IPD map tab.
- external: lucide-react
- parameterise: <ResourceGrid items states renderActions/> with touch-visible actions.
- evidence: Code read; overlay actions are hover-only.

## clinicos / phone-chat-mockup  [experience]  reuse=3 maturity=3 coupling=low effort=S
- name: Phone-frame chat mockup (WhatsApp style)
- paths: frontend/src/pages/patient/WhatsAppDemo.jsx
- summary: max-w-[400px] h-[800px] rounded-[3rem] border-[8px] device frame with #008069 header, #e5ddd5 background, #d9fdd3 outgoing bubbles, #53bdeb ticks and a scripted typing sequence; a trust-building product-demo widget (findings.md lesson 30).
- interface: Page component with scripted messages array.
- external: framer-motion
- parameterise: <PhoneMockup><ChatThread script/></PhoneMockup> with brand colors and message script as props.
- evidence: Hex palette read from the file.

## cohost / goal-progress-widgets  [experience]  reuse=3 maturity=3 coupling=medium effort=S
- name: Revenue goal, setup checklist and progress widgets
- paths: components/dashboard/RevenueGoal.tsx, app/(dashboard)/dashboard/page.tsx, app/(dashboard)/billing/page.tsx
- summary: RevenueGoal (role=progressbar with on-track logic), setup checklist with progress bar, and the billing trial countdown ring.
- interface: <RevenueGoal goal actual monthLabel dayOfMonth daysInMonth/>
- external: 
- parameterise: Currency formatter, target period, thresholds.
- evidence: Audit REV-dashboard-analytics-honesty-14 says What's New overclaims the goal tracker.

## cohost / week-strip-smart-cards  [experience]  reuse=3 maturity=3 coupling=medium effort=S
- name: Week strip and dismissible suggestion cards
- paths: components/dashboard/WeekStrip.tsx, components/dashboard/SmartActionCards.tsx
- summary: A 7-day strip of check-in/out dots with aria-labelled day buttons, and dismissible suggestion cards whose dismissals persist in guarded localStorage with key pruning.
- interface: <WeekStrip days/>, <SmartActionCards cards/>
- external: lucide-react
- parameterise: Generic event type and card schema.
- evidence: Audit REV-dashboard-analytics-honesty-5 (cards hard to read and dismiss on phones); enquiries counted as departures (D6).

## cohost / calendar-month-grid  [experience]  reuse=3 maturity=3 coupling=high effort=L
- name: Calendar month grid with booking drawer
- paths: components/calendar/CalendarView.tsx, components/calendar/BookingDrawer.tsx, components/calendar/NewBookingModal.tsx, components/calendar/BlockDatesButton.tsx, components/calendar/GapAlerts.tsx, components/calendar/CalendarSyncStatus.tsx
- summary: Month grid with per-property colour chips, hatched unavailable days, conflict ring and '+N more' overflow, plus a side drawer and modals. Today is marked bg-blue-600 (not brand) and prev/next are text arrows without aria-labels.
- interface: <CalendarView bookings properties blockedRanges conflictIds todayIso/>
- external: 
- parameterise: Event model, colour source, week start, locale.
- evidence: Core screen; audit UI-desktop-19 (drawer not an accessible dialog), UI-mobile-23 (div date cells).

## content-machine / cm-layer-editor  [experience]  reuse=3 maturity=3 coupling=high effort=L
- name: Canvas layer editor
- paths: dashboard/src/pages/layers/, dashboard/src/styles/layers.css
- summary: Full-screen design editor with a pure geometry/snap/align/history model (about 780 lines), pointer-gesture canvas with smart guides, marquee, pinch/zoom, Alt free-place, layer list, inspector, check chip, AI job overlay, and bottom-sheet panels on phones.
- interface: 
- external: 
- parameterise: Layer document format (cm.layers) and server renderer.
- evidence: model.js and LayerCanvas.jsx headers read; no JS unit tests found in dashboard/.

## content-machine / cm-responsive-table-cards  [experience]  reuse=3 maturity=3 coupling=low effort=S
- name: Tables that collapse to cards
- paths: dashboard/src/styles/components.css, dashboard/src/styles/pages.css
- summary: .table and .table-wrap plus plan-table (cards at 720px) and channels table (cards at 640px via grid-template-areas); a pattern to turn into a real DataTable primitive.
- interface: 
- external: 
- parameterise: Column spec to grid areas.
- evidence: CSS read; tables are hand-written per page, no shared component.

## evntx / kanban-board  [experience]  reuse=3 maturity=3 coupling=high effort=M
- name: Pipeline kanban board
- paths: apps/web/src/app/(app)/pipeline/_components/pipeline-board.tsx
- summary: dnd-kit board with pointer and keyboard sensors, drag overlay, six stages with parked column, list/board toggle, stale-in-stage cues and a detail sheet; stage logic and actions are domain-bound.
- interface: PipelineBoard({opportunities})
- external: @dnd-kit/core
- parameterise: Extract a generic Board shell with stage config and a card renderer.
- evidence: Single large client component; e2e crm spec exists.

## evntx / spreadsheet-grid-editor  [experience]  reuse=3 maturity=3 coupling=high effort=L
- name: Virtualised spreadsheet-style line editor
- paths: apps/web/src/app/(app)/estimates/[id]/_components/grid.tsx, apps/web/src/app/(app)/estimates/[id]/_components/cells.tsx, apps/web/src/app/(app)/estimates/[id]/_components/editor-store.ts, apps/web/src/app/(app)/estimates/[id]/_components/tsv.ts
- summary: Density-sized virtualised grid with sections, zustand editor store, TSV paste in and out, inline per-line issue highlighting, vendor/code pickers and rate hints; coupled to the estimating engine. Missing formula bar, fill handle and per-cell diff tint.
- interface: Grid({codes,vendors,issues}), EditorStoreContext, linesFromTsv/linesToTsv
- external: @tanstack/react-virtual, zustand
- parameterise: Column model, compute function and pickers must be injected.
- evidence: 1092-line grid plus 469-line cells; estimating e2e spec.

## expenseflow / image-fallback-placeholder-svg  [experience]  reuse=3 maturity=3 coupling=low effort=S
- name: Image-unavailable placeholder SVG served by the API
- paths: app.py:450-475
- summary: 400x300 inline SVG (bg #111214, circle #1c1d21, red exclamation stroke #ef4444, text Receipt Image Not Found and a hint line) returned with 200 for missing, invalid or unfetchable receipt ids so the modal never shows a broken image.
- interface: FALLBACK_SVG constant, GET /api/receipt/{file_id}
- external: 
- parameterise: Token colours, copy string, title for accessibility, reuse as generic image-unavailable asset.
- evidence: In production per progress.md (receipt proxy fix). Colours hard-coded for dark only, no title element.

## gmblr / identity-number-tile  [experience]  reuse=3 maturity=3 coupling=medium effort=S
- name: Saddlecloth/identity number tile
- paths: src/styles.css:581-599, src/styles.css:1226-1230, src/research.css:670-680, src/demo.ts:12-80, src/App.tsx:355-362
- summary: Number-in-a-coloured-square used instead of photos when no verified image exists (68x76 hero, 44x48 small, 84x94 profile; desk variant is neutral 40x40 with a hairline). Colour is supplied per entity (six categorical colours, all >=4.49:1 against white).
- interface: .number-tile[.small], style background
- external: 
- parameterise: Generalise as <IdentityTile label color size/> (jersey number, seat, avatar-initial); compute readable text colour; add colour-vision-safe palette.
- evidence: PRD: 'If a photo is unavailable, use a clear number tile and spoken identity'.

## mrko / score-ring-svg  [experience]  reuse=3 maturity=3 coupling=medium effort=S
- name: Score ring and score badge (SVG)
- paths: agency-os/src/components/research/ResearchPanel.tsx, agency-os/src/app/(viewer)/p/[token]/page.tsx
- summary: SVG circular gauge (circumference/dashoffset, default size 72) with verdict colours (strong #22c55e >=70, average #f59e0b >=40, weak #ef4444) and a ScoreBadge variant on the public proposal.
- interface: ScoreRing({score,size?}), ScoreBadge({score}), VERDICT_COLORS
- external: 
- parameterise: Unify the two implementations; expose thresholds and tone tokens; add role=img with aria-label.
- evidence: Two separate implementations of the same idea.

## mrko / activity-timeline-feed  [experience]  reuse=3 maturity=3 coupling=medium effort=S
- name: Activity timeline feed
- paths: agency-os/src/app/(dashboard)/dashboard/activity/page.tsx
- summary: Entries grouped by date, floating icon circle per type (ACTIVITY_TYPES array of {value,label,color}), type filter chips, inline two-step delete, empty states.
- interface: 
- external: 
- parameterise: Generic <Timeline groups renderItem/>; localise date headings.
- evidence: One consumer.

## nitksaa / export-menu-with-consent-dialog  [experience]  reuse=3 maturity=3 coupling=medium effort=S
- name: Export menu with consent dialog
- paths: src/components/roster/export-menu.tsx
- summary: Dropdown listing export formats; choosing one opens a Dialog that states what personal data leaves the system before the download starts.
- interface: <ExportMenu formats consentText/>
- external: 
- parameterise: 
- evidence: 

## nitksaa / wordmark-and-brand-lockup  [experience]  reuse=3 maturity=3 coupling=medium effort=S
- name: Wordmark and masthead lockup
- paths: src/components/app-shell/wordmark.tsx, src/components/public/masthead.tsx
- summary: No image assets exist; the mark is a bg-brand 'NA' tile (size-7 internal, size-10 public) beside a two-line name. The public masthead is deliberately not a link.
- interface: <Wordmark compact/>, <PublicMasthead/>
- external: 
- parameterise: Replace the monogram with a configured logo slot and an org-name constant.
- evidence: 

## planet-group / story-avatars-reel  [experience]  reuse=3 maturity=3 coupling=low effort=S
- name: Story avatars reel
- paths: apps/site/src/styles/brisk.css, apps/site/src/pages/index.astro
- summary: Horizontally scrolling row of 74px circular images in an amber gradient ring with a black pill badge and two-line label, Instagram-stories style entry points into hubs, guides, dishes and events.
- interface: .story-avatar-item > .story-avatar-ring > .story-avatar-img-wrap img + .story-avatar-badge
- external: 
- parameterise: Seen/unseen ring state, keyboard scroll affordance, off-palette amber gradient (#d97706..#92400e) should become tokens.
- evidence: Screenshot 01; images use loading=eager (8 at once).

## planet-group / pull-quote-card  [experience]  reuse=3 maturity=3 coupling=low effort=S
- name: Pull-quote card with author deck
- paths: apps/site/src/styles/brisk.css, apps/site/src/pages/index.astro
- summary: Cream card with oversized yellow quote mark (text-shadow ink), display-font quote, initials avatar, name and title; stacks at 640px.
- interface: .curator-quote-card
- external: 
- parameterise: Testimonial component with avatar image, rating, source.
- evidence: Home page; the quote is just the brand tagline.

## planet-group / interactive-checklist-progress  [experience]  reuse=3 maturity=3 coupling=low effort=S
- name: Interactive checklist with progress bar (localStorage)
- paths: apps/site/src/styles/brisk.css, apps/site/src/pages/index.astro
- summary: Grid of toggle buttons with checkbox, number and text; green fill progress track and 'n / total Completed' counter; state persisted per city in localStorage.
- interface: #bucket-grid[data-total] .bucket-item[data-bucket-id]; localStorage key planet_bucket_<city>
- external: 
- parameterise: aria-pressed, role=progressbar, multi-list support, server sync.
- evidence: Home page.

## planet-group / itinerary-pill-tabs-share  [experience]  reuse=3 maturity=3 coupling=medium effort=S
- name: Itinerary tabs with WhatsApp copy
- paths: apps/site/src/pages/index.astro, apps/site/src/styles/brisk.css
- summary: Pill tabs switch panes of time-stamped stop cards; a button composes plain text from the visible pane and copies it for WhatsApp, with transient 'Copied' feedback.
- interface: city.itineraries[{id,label,summary,stops[{time,place,note}]}]
- external: 
- parameterise: Proper tab semantics; share via Web Share API fallback to clipboard.
- evidence: Home page of 6 cities; tabs lack role=tab/aria-selected.

## planet-group / live-pulse-topbar-clock-weather  [experience]  reuse=3 maturity=3 coupling=medium effort=S
- name: Live pulse utility strip (IST clock + Open-Meteo temperature)
- paths: apps/site/src/layouts/Base.astro
- summary: Dark strip text updated to 'City Live . HH:MM IST . 28 C' from the browser clock and a no-key Open-Meteo call, with Switch City and Shortlist pills on the right.
- interface: #b-city-pulse[data-lat][data-lng][data-city]
- external: api.open-meteo.com
- parameterise: Timezone from config, interval tick, cache, locale formatting.
- evidence: Screenshot 01.

## rolo / score-ring-avatar  [experience]  reuse=3 maturity=3 coupling=low effort=S
- name: Score ring around avatar
- paths: lib/core/widgets/health_ring.dart, lib/app/theme/app_colors.dart
- summary: CustomPainter arc (12 o'clock start, round caps, 2.5 px) coloured by 5 score bands around any child, with optional track. Generalises to progress/health/completion ring.
- interface: HealthRing({score, child, size=46, strokeWidth=2.5, showBackground=true}); AppColors.healthColor(int)
- external: 
- parameterise: Rename to ProgressRing; pass a colour/band resolver instead of hard-wired health bands; add an implicit animation to the sweep and a Semantics label ('Health 72 of 100').
- evidence: Used in the running app; reviewed in on-device feedback rounds (progress.md Session 6, findings.md 2026-03-03). Repaint guarded by score/stroke. No tests (repo has no test/ dir).

## tcktng / location-scope-picker  [experience]  reuse=3 maturity=3 coupling=medium effort=S
- name: City / location scope picker
- paths: src/components/CityPicker.tsx
- summary: Dialog that persists a chosen city in a cookie, offers opt-in geolocation and announces status with role=status. Bottom sheet on mobile, centred on sm. No Tab trap.
- interface: <CityPicker cities />
- external: navigator.geolocation
- parameterise: Rename scope; data-driven options.
- evidence: Used in header.

## tcktng / profile-page-parts  [experience]  reuse=3 maturity=3 coupling=medium effort=M
- name: Public profile page parts
- paths: src/components/profile/parts.tsx, src/components/profile/Gallery.tsx, src/components/profile/SectionNav.tsx, src/components/profile/ShareButton.tsx
- summary: Shared surface class, Section, StatStrip (dl grid), Facilities (regex to Lucide icon), Hours with IST today marker, Player (Spotify/YouTube iframe sandbox with host allowlist), ClaimBanner (accent-glow), ClaimedBadge, PendingBanner (role=status).
- interface: Section, StatStrip, Facilities, Hours, Player, ClaimBanner, ClaimedBadge, PendingBanner.
- external: lucide-react, lib/page-links.ts
- parameterise: Domain nouns and icon regex map.
- evidence: Used by venue and artist pages.

## vep / consent-switch-list  [experience]  reuse=3 maturity=3 coupling=medium effort=S
- name: Per-purpose consent switch list with guardian read-only mode
- paths: apps/web/src/app/student/page.tsx, apps/web/src/app/parent/page.tsx
- summary: List of purposes with ON/OFF pill buttons using role=switch + aria-checked; revoking asks window.confirm; guardian-managed variant shows read-only ON/OFF badges and explains why; copy says each purpose is separate and instantly revocable.
- interface: PURPOSE_LABEL map; toggleConsent(consent); managedBy 'self'/'guardian'
- external: 
- parameterise: Extract <SwitchRow label checked onChange disabled reason>; replace window.confirm with the confirm dialog primitive; labels from i18n.
- evidence: Two copies (student, parent) with different sizes; behaviour tested at API level only.

## vep / human-in-loop-review-card  [experience]  reuse=3 maturity=3 coupling=high effort=M
- name: AI pre-grade review card with override and draft-publish stages
- paths: apps/web/src/app/maestro/grading/page.tsx, apps/web/src/app/maestro/assessments/page.tsx, apps/web/src/app/maestro/library/page.tsx
- summary: Review list where each card shows context, quoted submission, proposed score + rationale box, a Confirm button that relabels to 'Release as N/M' when an override is typed, override number + 'why? (becomes an exemplar)' input; assessments page is a form -> draft -> published -> submitted stage machine with status chips; library has answer textarea + verify button.
- interface: QueueItem; override state {score, rationale}; Stage 'form'/'draft'/'published'/'submitted'
- external: useDemoRole
- parameterise: Generic <ReviewCard proposal evidence onConfirm onOverride>; reusable for any human-confirms-AI workflow.
- evidence: Copy rule: nothing reaches a student until faculty confirm.

## vep / timetable-grid  [experience]  reuse=3 maturity=3 coupling=medium effort=S
- name: Weekly timetable grid with add-slot form
- paths: apps/web/src/app/erp/panels.tsx
- summary: Period x day table (Mon-Sat, 6 periods) with filled cells as sunken rounded tiles (subject + room) and dashed empty cells, th scope=row period labels, form with clash error shown as role=alert.
- interface: TimetablePanel({call, sectionId}); DAYS; byKey Map
- external: 
- parameterise: Extract <WeekGrid slots days periods onCellClick>; add drag and edit; start-of-week by locale.
- evidence: Server-side clash check (platform lens).

## web-design / svg-map-commute-engine  [platform]  reuse=3 maturity=3 coupling=high effort=M
- name: SVG vector map with Haversine commute matrix
- paths: websites/mysore-yoga/app.js, websites/mysore-yoga/gokulam-mysore-yoga-interactive-map.html
- summary: Interactive SVG map with node coordinates and a Haversine commute-time matrix.
- interface: 
- external: 
- parameterise: Coordinates, nodes, travel speeds.
- evidence: Live; data embedded in script; no tests.

## cc / kanban-status-board-dnd  [platform]  reuse=4 maturity=2 coupling=medium effort=M
- name: Kanban status board with HTML5 drag and drop
- paths: agencyos/src/app/(dashboard)/tasks/page.tsx, agencyos/src/app/(dashboard)/shoots/page.tsx, agencyos/src/app/(dashboard)/crm/page.tsx
- summary: Three kanban boards built on native draggable/dataTransfer: columns from a stage list, dragged id state, dragOver highlight, drop -> PATCH status -> local state update (tasks, shoots) or local-only (crm). Stage config objects carry label/color/icon.
- interface: handlers: handleDragStart(e,id), handleDragOver(e,stage), handleDragLeave, handleDrop(e,stage); config: stageOrder[], stageConfig{label,color,icon}; PATCH /api/<res> {id/shootId, status}
- external: lucide-react, native HTML5 DnD (no library)
- parameterise: One generic <KanbanBoard columns items onMove renderCard> with optimistic update + rollback; touch/keyboard support (dnd-kit); WIP limits; column ordering within a stage
- evidence: Tasks and shoots persist moves via API; crm does not

## cc / approval-review-modal  [platform]  reuse=4 maturity=2 coupling=low effort=M
- name: Approval review modal (media carousel + comments + decision)
- paths: agencyos/src/components/approvals/approval-review-modal.tsx
- summary: Modal for reviewing a submitted item: image/video carousel with prev/next, metadata, comment thread (client vs internal), and three decisions (approve with optional comment, reject and request-revision both requiring a comment).
- interface: <ApprovalReviewModal isOpen onClose approval onApprove(id, comment?) onReject(id, comment) onRequestRevision(id, comment)/>; ApprovalData {id, client, type, title, media[], comments[], status: pending/approved/rejected/revision_requested}
- external: components/ui/modal, lucide-react
- parameterise: Backing API + persisted comments, attachment storage, reviewer identity from session, notification on decision
- evidence: Wired on the dashboard with mock data; handlers only console.log (dashboard/page.tsx:397-410)

## dd / partner-tier-accordion  [experience]  reuse=4 maturity=2 coupling=medium effort=M
- name: Sponsor-tier accordion with logo wall (rust band, white open panel)
- paths: index.html:99 (#partner-header-*, #partner-content-*)
- summary: Section background #A6362C; heading 'DD PARTNERS 2026' (5rem on md); 9 tier headers (Title, Platinum, Gold, Silver, Associate, Mot, Launch Party, Satellite Party, VIP Lounge Sponsor) as full-width buttons 1.375rem/30px Uncut Sans 700 uppercase, transparent with 1px #9F9E9ECC separators; the open one turns white with black text; panels use role=region with max-height and opacity transitions (duration-500), logos h18/w85 (md h100/w200) object-contain with gap-x-110px and hover:opacity-80. aria-expanded and aria-controls are present.
- interface: ARIA pattern: button[aria-expanded][aria-controls] + div[role=region]
- external: 
- parameterise: Accordion({items, multiple}) with real toggle JS or <details>; LogoWall({logos, size}) as a separate component.
- evidence: Probed: clicking a header changes nothing (aria-expanded stays false, max-height stays 0px): the toggle logic from the original React app was not ported to app.js. A hidden duplicate measuring row (invisible absolute aria-hidden) sits in every panel. 'Mot Sponsor' tier label looks truncated; 'SUNRO…

## dd / video-lightbox-modal  [experience]  reuse=4 maturity=2 coupling=low effort=S
- name: YouTube lightbox modal (Esc, backdrop, iframe reset)
- paths: index.html:133 (#dd-video-modal), app.js:230-294, styles.css:111-114
- summary: Fixed inset-0 z-100 flex, bg-black/90, 16:9 max-w-4xl container with rounded-lg and shadow-2xl, 40px round close button (white on black/60, hover red-600); openVideo(id) sets iframe src to youtube.com/embed/ID?autoplay=1&rel=0 and locks body scroll, closeVideo clears src; also intercepts any youtu.be / youtube.com/watch link and parses the id.
- interface: Hooks: #dd-video-modal, #dd-video-iframe, #dd-video-modal-close, button[aria-label='Play video']
- external: YouTube iframe
- parameterise: VideoModal({provider, id}) using the native <dialog>, nocookie domain, focus management.
- evidence: Never initialises because of the carousel exception (probed: play click leaves modal display none). role=dialog without aria-modal or label, no focus trap or return focus, not youtube-nocookie.

## edubuddy / ui-field-definition-list  [experience]  reuse=4 maturity=2 coupling=medium effort=S
- name: Field and FieldGrid (definition-list detail rows with masked state)
- paths: src/components/ui/index.tsx
- summary: dt/dd detail row (12px uppercase label, 14px value, em dash for null) with a `masked` mode that renders an explicit 'Restricted for your role' marker instead of hiding the row, so users can tell not-permitted from not-recorded. FieldGrid lays rows out 1/2/3 columns responsively (grid-cols-1, sm:2, lg:3).
- interface: Field({label, value, masked?, hint?}); FieldGrid({children, columns?: 1/2/3}).
- external: react ^19.2.8, tailwindcss ^4.3.3, clsx ^2.1.1, tailwind-merge ^3.6.0
- parameterise: Replace emoji with a lucide Lock icon; make the masked label a prop/i18n key; support copy-to-clipboard and monospace values.
- evidence: Not imported by any page. Uses a literal lock emoji, the only emoji among lucide icons.

## edubuddy / ui-meter  [experience]  reuse=4 maturity=2 coupling=low effort=S
- name: Meter (severity progress bar)
- paths: src/components/ui/index.tsx
- summary: role=meter bar with label and caption row, tone-coloured fill on a sunken track, h-2 (h-1.5 compact), transition-[width], value clamped 0..100 against `max`.
- interface: Meter({value, max?, tone?, label?, caption?, compact?}).
- external: react ^19.2.8, tailwindcss ^4.3.3, clsx ^2.1.1, tailwind-merge ^3.6.0
- parameterise: Hoist the fill map, expose aria-valuetext, support indeterminate and threshold bands.
- evidence: Unused by any page. aria-valuemax is hard-coded to 100 and aria-valuenow is the rounded percentage even when `max` is not 100; the per-tone fill map is re-created every render.

## edubuddy / ui-avatar  [experience]  reuse=4 maturity=2 coupling=low effort=S
- name: Avatar (initials)
- paths: src/components/ui/index.tsx, src/lib/utils.ts
- summary: Round brand-soft chip with initials (or <img> when src is provided), sized by prop with proportional font-size; decorative (aria-hidden, alt=''). lib/utils also has initials(name) and stableIndex(seed, n) for deterministic avatar tints.
- interface: Avatar({name, src?, size?}); initials(name); stableIndex(seed, length).
- external: react ^19.2.8, tailwindcss ^4.3.3, clsx ^2.1.1, tailwind-merge ^3.6.0
- parameterise: Use next/image, call utils.initials, add tint palette via stableIndex, add status dot and group stack.
- evidence: Unused; the shell re-implements initials inline for the actor button, and the Avatar's own initials logic duplicates utils.initials() (which handles single-word names better).

## expenseflow / image-lightbox-modal  [experience]  reuse=4 maturity=2 coupling=low effort=S
- name: Image lightbox modal
- paths: dashboard/index.html:780-786, dashboard/index.html:1185-1195
- summary: Fixed scrim rgba(0,0,0,0.85), image up to 90% wide and 85vh high with 12px radius and large shadow, close pill button, click backdrop to close, zoom-out cursor.
- interface: viewReceipt(fileId), closeReceipt(); #receiptModal #receiptImg
- external: 
- parameterise: Generic Dialog and Lightbox components with a11y behaviour, image error and loading states, token-based scrim.
- evidence: Used for receipts. Entirely inline-styled; no Esc, focus trap, role=dialog or focus return; no image error state (server returns an SVG fallback with HTTP 200).

## mrko / kanban-board-readonly  [experience]  reuse=4 maturity=2 coupling=medium effort=M
- name: Kanban board (read-only)
- paths: agency-os/src/app/(dashboard)/dashboard/clients/page.tsx
- summary: Columns w-72 with colour dot headers and 3 px left border, cards inside, counts. No drag and drop.
- interface: 
- external: 
- parameterise: Add drag and drop with keyboard alternative (dnd-kit), column WIP limits and empty column states.
- evidence: Read-only by design today.

## mrko / month-calendar-grid  [experience]  reuse=4 maturity=2 coupling=high effort=M
- name: Month calendar grid with day detail
- paths: agency-os/src/app/(dashboard)/dashboard/calendar/page.tsx, agency-os/src/app/(dashboard)/dashboard/calendar/plan/page.tsx, agency-os/src/app/(dashboard)/dashboard/calendar/preview/page.tsx
- summary: grid-cols-7 month view with aspect-square cells, platform-coloured 7 px chips, selected-day detail panel, calendar/list toggle, four filters, share, print and plan-month planner.
- interface: 
- external: 
- parameterise: Generic <MonthGrid events renderChip onSelectDay/>; use semantic tokens instead of local #6c47ff/#a78bfa; add keyboard grid navigation and aria roles.
- evidence: Screenshot calendar-light.png was reviewed (not copied).

## rolo / segmented-pill-toggle  [experience]  reuse=4 maturity=2 coupling=low effort=S
- name: Segmented pill toggle
- paths: lib/features/lists/presentation/lists_screen.dart, lib/features/lists/presentation/rule_editor_sheet.dart
- summary: Two implementations of a pill segmented control: a full-width 44 px two-tab toggle (My Lists / Smart Lists) and a compact AND/OR toggle.
- interface: _TabButton({label, isActive, onTap}); _LogicToggle({value, onChanged})
- external: 
- parameterise: One SegmentedPill<T>(options, value, onChanged, size); animated thumb; Semantics(selected, role tab/radio); theme-aware colours.
- evidence: Used on lists and rule editor. No tests (repo has no test/ dir).

## rolo / entity-list-row-card  [experience]  reuse=4 maturity=2 coupling=medium effort=S
- name: Entity list row (avatar ring + title/subtitle + meta + badge)
- paths: lib/features/contacts/presentation/contacts_screen.dart, lib/features/lists/presentation/list_detail_screen.dart, lib/features/dashboard/presentation/dashboard_screen.dart, lib/features/search/presentation/search_screen.dart
- summary: Four near-identical glass rows: ringed initials avatar, name, role, optional platform dots, tier badge/caret or 'Reach Out' pill. Lazy lists of these power Contacts, List detail, Search and Dashboard.
- interface: _ContactRow({id,name,role,healthScore,tier,platforms}); _MemberRow({name,role,health,tier,id}); _SuggestionRow({id,name,reason,healthScore}); search result card
- external: phosphor_flutter, flutter_animate
- parameterise: Generic EntityRow(leading, title, subtitle, trailing[], onTap) with slots; non-blurred default; Dismissible/swipe actions; image avatar via cached_network_image fallback to initials.
- evidence: Used on 4 screens. No tests (repo has no test/ dir). Initials code can throw on empty names; each row uses a blurred GlassCard.

## rolo / ai-snapshot-card  [experience]  reuse=4 maturity=2 coupling=low effort=S
- name: AI-generated content card (labelled, markdown)
- paths: lib/features/contacts/presentation/contact_detail_screen.dart
- summary: Accent-tinted container (primary 5% fill, 15% border, radius 16) under an 'AI SNAPSHOT' eyebrow with sparkle, rendering Markdown with token-styled paragraph/strong/bullet styles, or an instructive empty prompt. Implements the 'AI Transparency' rule.
- interface: inline in _InsightsTabContent
- external: flutter_markdown ^0.7.7+1 (check upstream maintenance status before reuse)
- parameterise: AiContentCard(markdown, generatedAt, onRegenerate, model label, feedback buttons); stale-badge; copy action; semantic label 'AI generated'.
- evidence: Used in Insights tab. No tests (repo has no test/ dir).

## tcktng / notification-bell-dropdown  [experience]  reuse=4 maturity=2 coupling=medium effort=S
- name: Notification bell dropdown
- paths: src/components/NotificationBell.tsx
- summary: Polls /api/notifications every 30 s, shows unread dot and count badge, 80-wide dropdown. Missing aria-expanded, menu role and Escape; carries a dead isDark prop and inline JS hover handlers.
- interface: <NotificationBell />
- external: 
- parameterise: Use for the idea and API shape, not the markup.
- evidence: Works but is the weakest a11y component; needs rebuild on the menu pattern.

## vep / detail-sheet-slide-over  [experience]  reuse=4 maturity=2 coupling=medium effort=M
- name: Right-side detail sheet with sticky header and sectioned record
- paths: apps/web/src/components/student-record.tsx
- summary: Slide-over (fixed inset-0, backdrop button, aside max-w-lg, shadow-2xl, motion-rise) showing one entity: sticky blurred header with large avatar and close, KPI trio, Section blocks (icon + uppercase title), list rows with Pills, PDF downloads fetched as blobs with a key header and opened in a new tab.
- interface: <StudentRecord studentId adminKey call onClose>; internal <Section title icon>
- external: lucide-react
- parameterise: Generalise to <DetailSheet title subtitle avatar sections>; add focus trap, initial focus and focus return (aria-modal is set but nothing moves focus), scroll lock.
- evidence: Esc handler present; comment claims the sheet takes focus but no focus() call exists in the repo.

## cc / inline-editable-cell  [platform]  reuse=3 maturity=2 coupling=low effort=S
- name: Click-to-edit table cell
- paths: agencyos/src/app/(dashboard)/calendar/page.tsx, agencyos/src/app/(dashboard)/crm/page.tsx
- summary: EditableCell: shows text, click turns it into input/textarea, Enter saves (single line), Escape cancels, blur saves, placeholder 'Click to edit...'. Implemented twice (calendar/page.tsx:259-326, crm/page.tsx:84-125).
- interface: <EditableCell value onChange(value) type='text' multiline? className?/>
- external: 
- parameterise: Type variants (number, select, date), validation hook, async save with pending/error state, a11y (role, aria-label), controlled external value sync
- evidence: Defined in the calendar and crm pages (PRD changelog also claims retainers/ads tables); duplicated code

## clinicos / drag-reorder-queue-board  [experience]  reuse=3 maturity=2 coupling=medium effort=M
- name: Drag-to-reorder queue board with wait-time chips
- paths: frontend/src/pages/Queue.jsx, frontend/src/pages/QueueBoard.jsx
- summary: Queue.jsx (691 lines, imported but never routed) holds the richer board: framer-motion Reorder.Group/Reorder.Item, token circles with renumbering, wait chips (green under 15 min, amber over 15, red over 30), urgent flag, walk-in modal with search/register tabs. QueueBoard.jsx is the routed simpler table with role-based hover-only actions.
- interface: Page components; useQueue hooks.
- external: framer-motion
- parameterise: Generic <ReorderList items onReorder renderItem/> and <WaitChip minutes thresholds/>.
- evidence: App.jsx routes QueueBoard only; shots/app-queue.jpg renders the routed version.

## clinicos / digital-id-pass-card  [experience]  reuse=3 maturity=2 coupling=medium effort=S
- name: Digital ID / emergency pass card with QR
- paths: frontend/src/pages/patient/PatientApp.jsx
- summary: Metallic dark card modal with UHID, blood group, key facts and QR. The QR is generated by an external service (api.qrserver.com) with the patient id in the URL, and the card hard-codes No Known Drug Allergies and Verified Insurance Active.
- interface: Inline modal.
- external: api.qrserver.com (third party, should be replaced by client-side QR)
- parameterise: <IdCard fields qrValue tone/> with client-side QR generation and explicit unknown/none states.
- evidence: URL pattern and hard-coded strings verified in PatientApp.jsx.

## clinicos / video-call-room-ui  [experience]  reuse=3 maturity=2 coupling=medium effort=M
- name: Video call room UI (waiting room, PIP, control bar)
- paths: frontend/src/pages/TeleConsult.jsx, frontend/src/pages/patient/PatientTelemedicine.jsx, frontend/src/pages/patient/PatientWaitingRoom.jsx
- summary: Dark video layout with picture-in-picture self view, rounded-full control bar (bg-slate-800/80), waiting-room screen, and a top-right toast. UI only; media transport is outside this lens.
- interface: Page components.
- external: socket.io-client, lucide-react
- parameterise: <CallRoom local remote controls onEnd/> and <WaitingRoom position/> separated from signalling.
- evidence: Read in slices; Telemedicine.jsx and TeleConsult.jsx overlap.

## clinicos / image-viewer-lightbox  [experience]  reuse=3 maturity=2 coupling=medium effort=S
- name: Image viewer with zoom, brightness and contrast
- paths: frontend/src/components/ImageViewer.jsx
- summary: Full-screen viewer with zoom, drag-pan, brightness and contrast sliders. Contains a hard-coded fake AI Radiologist finding (suspected hairline fracture, 94%) and an Unsplash fallback image that must be removed before reuse.
- interface: <ImageViewer src onClose/>.
- external: lucide-react, Unsplash (fallback image URL)
- parameterise: Remove demo finding, accept annotations prop, add keyboard controls and focus trap.
- evidence: Code read; undefined tooltip/data-tip classes.

## cohost / skeleton-set  [experience]  reuse=3 maturity=2 coupling=low effort=S
- name: Skeleton loading placeholders
- paths: components/ui/Skeleton.tsx, app/blog/(index)/loading.tsx
- summary: Skeleton, CalendarSkeleton, BookingListSkeleton and DrawerSkeleton with animate-pulse. Only CalendarSkeleton is used (Suspense in the calendar page); the repo has a single loading.tsx.
- interface: <Skeleton className/>, <CalendarSkeleton/>
- external: 
- parameterise: Provide generic table/card/list skeletons and per-route loading.tsx scaffolding.
- evidence: animate-pulse appears 16 times, animate-spin 51 times (spinners dominate).

## cohost / settings-tabs-forms  [experience]  reuse=3 maturity=2 coupling=medium effort=S
- name: Settings tabs and profile/preferences forms
- paths: components/settings/SettingsTabs.tsx, components/settings/ProfileForm.tsx, components/settings/PreferencesForm.tsx, components/settings/BrandForm.tsx, components/settings/DeleteAccountButton.tsx
- summary: Button-based tab strip (no tablist/tab roles, danger tab styled red) and form panels; BrandForm submit uses bg-purple-600, off-palette.
- interface: <SettingsTabs defaultTab>{panels}</SettingsTabs>
- external: 
- parameterise: Replace with an ARIA tabs primitive and a shared form field set.
- evidence: Audit UI-desktop-15 (tab strip clips Danger zone). role=tab count in the repo is 0.

## getfit / browser-barcode-scanner  [platform]  reuse=3 maturity=2 coupling=low effort=S
- name: Camera QR scan via BarcodeDetector
- paths: src/components/kiosk/QrScanner.tsx
- summary: A client component that scans QR codes with the browser BarcodeDetector API and no library.
- interface: QrScanner React component
- external: 
- parameterise: Callback and styling.
- evidence: Only the head was read; BarcodeDetector is not available in all browsers (add a fallback decoder).

## getfit / membership-card-canvas  [experience]  reuse=2 maturity=3 coupling=high effort=M
- name: Canvas-rendered CR80 membership card
- paths: src/components/members/MembershipCard.tsx
- summary: Draws a printable ID card on a canvas: member photo cropped to a disc (initials on the disc when there is no photo) plus text; one of two places with hard-coded hex values (white and black for print).
- interface: 
- external: 
- parameterise: Card text and layout are gym-specific.
- evidence: 

## isw / tab-strip-url-state  [experience]  reuse=3 maturity=2 coupling=low effort=S
- name: Server-rendered URL-state tab strips
- paths: apps/web/components/editions/edition-tab-strip.tsx, apps/web/components/finance/finance-tab-strip.tsx, apps/web/components/vendors/vendors-tab-strip.tsx, apps/web/components/club/club-card-tab-strip.tsx
- summary: Tab links that set ?tab= so the state is shareable and server-rendered, with an orange underline for the active tab. The same markup is copied four times.
- interface: <XTabStrip current/> (per feature)
- external: 
- parameterise: Collapse into one <TabLinks items current/> in the UI package.
- evidence: Duplicated per feature; Tabs in @isw/ui covers client tabs only.

## mrko / collapsible-section  [experience]  reuse=3 maturity=2 coupling=low effort=S
- name: CollapsibleSection
- paths: agency-os/src/components/ui/CollapsibleSection.tsx
- summary: Header-toggled section with AnimatePresence height animation (0.2s).
- interface: 
- external: 
- parameterise: Add aria-expanded/aria-controls, controlled mode.
- evidence: 3 usages.

## mrko / markdown-renderer-lite  [experience]  reuse=3 maturity=2 coupling=low effort=S
- name: Lightweight Markdown renderer
- paths: agency-os/src/app/(dashboard)/dashboard/knowledge/[id]/page.tsx
- summary: Hand-rolled MarkdownRenderer: headings, tables, code blocks, bold/italic/inline code, links, lists, styled with theme variables.
- interface: 
- external: 
- parameterise: Sanitise link hrefs (javascript: URLs pass through unchecked) or swap for react-markdown with a sanitising plugin; share typography classes with a Prose component.
- evidence: One consumer; no tests.

## planet-group / shortlist-and-share-widgets  [platform]  reuse=2 maturity=3 coupling=medium effort=S
- name: localStorage shortlist, copy-for-WhatsApp, city pulse clock/weather bar
- paths: apps/site/src/layouts/Base.astro (PlanetShortlist, city pulse, network switcher, copy-link), apps/site/src/pages/index.astro (itinerary copy, bucket list)
- summary: Client-only utilities: a localStorage shortlist (key planet_shortlist_<cityId>) with toggle/has/render, modal list and a copy-as-text brief for WhatsApp; a city-pulse bar (IST clock plus Open-Meteo current temperature, no key); reading-progress bar; copy-share-link buttons; itinerary copy and a bucket-list checklist in localStorage. Gotchas: The shortlist modal builds HTML by string concatenation from stored title and url (self-XSS if a title carries markup; titles come from data attributes). The Open-Meteo fetch has no timeout or cache. IST and en-IN hard-coded.
- interface: window.PlanetShortlist {toggle, has, render}; attributes data-shortlist-btn, data-sl-url/title/type, data-copy-url.
- external: Open-Meteo API (no key), localStorage
- parameterise: Namespace the storage key, timezone and copy; escape output; ship as a framework-agnostic module.
- evidence: Present on all six tenants. Tests: none

## planet-group / city-map-leaflet-page  [platform]  reuse=3 maturity=2 coupling=medium effort=S
- name: Leaflet map page with grouped pins, filters and fly-to cards
- paths: apps/site/src/pages/map/index.astro
- summary: Leaflet 1.9.4 (unpkg CDN) with CARTO Voyager tiles: pins for hubs, the first 35 events, 8 startups/industries and 8 legends/creators, group filter chips, text search and click-card-to-fly with popup. Gotchas: Hubs, registry entities and events without venue coordinates get hash-derived pseudo-random offsets around the city centre (deterministicOffset, FNV-1a), so most pins are not real locations (data-honesty risk). Popups concatenate unescaped titles into HTML. Leaflet is loaded from unpkg without SRI.
- interface: Build-time pins array injected with define:vars.
- external: leaflet 1.9.4 (CDN), CARTO tiles
- parameterise: Require real coordinates or hide the pin; self-host Leaflet with SRI; escape popups; add a geocoding step to the data pipeline.
- evidence: Route is in the sitemap and audited. Tests: none

## planet-group / mega-dropdown-nav  [experience]  reuse=3 maturity=2 coupling=low effort=S
- name: Mega dropdown nav with coloured link dots
- paths: apps/site/src/styles/brisk.css, apps/site/src/layouts/Base.astro
- summary: Pill nav items with a pulsing red live dot, and two 440px dropdown panels (tinted header strip + 2-column grid of dot/title/subtitle links). Opens on hover and on click; click-away closes.
- interface: .pm-has-dropdown > button.pm-dropdown-trigger + .pm-dropdown-menu(.pm-dropdown-head .pm-dropdown-grid a.pm-dropdown-link)
- external: 
- parameterise: Rebuild on a disclosure/popover pattern with correct aria and focus handling; data-driven.
- evidence: aria-expanded is hard-coded false and never updated, role=menu without arrow-key handling, no Escape.

## rolo / gradient-background  [experience]  reuse=3 maturity=2 coupling=low effort=S
- name: GradientBackground
- paths: lib/core/widgets/gradient_background.dart
- summary: Full-screen vertical gradient wrapper (dark: surface to #0D1120; light: white to #F2F4F9) used under every screen, making the scaffold token background mostly invisible.
- interface: GradientBackground({child})
- external: 
- parameterise: Pull gradient stops from tokens; make it optional/page-level via the theme rather than wrapper-per-screen; support accent-tinted halo variant.
- evidence: Used in the running app; reviewed in on-device feedback rounds (progress.md Session 6, findings.md 2026-03-03). No tests (repo has no test/ dir).

## rolo / action-channel-picker  [experience]  reuse=3 maturity=2 coupling=medium effort=S
- name: Action/channel chooser sheet
- paths: lib/features/communication/presentation/channel_picker_sheet.dart, lib/features/communication/domain/communication_service.dart
- summary: Frosted sheet listing available actions as brand-coloured pill chips (icon + label), with unavailable ones greyed at 35% in a 'Not available' group and an empty-state warning. Channel metadata (label, icon, colour, availability rule) lives in CommunicationService.allChannels.
- interface: ChannelPickerSheet({contact, commService}).show(); CommunicationService.allChannels / getAvailableChannels(contact)
- external: phosphor_flutter
- parameterise: Make it a generic ActionPicker(items[{id,label,icon,color,enabled,reason}]); show why an item is unavailable; Semantics and larger targets.
- evidence: Used from contact detail. No tests (repo has no test/ dir).

## rolo / scan-frame-overlay  [experience]  reuse=3 maturity=2 coupling=medium effort=M
- name: Camera scan frame, controls and QR overlay
- paths: lib/features/scanner/presentation/scanner_screen.dart, lib/features/scanner/presentation/qr_scanner_screen.dart
- summary: Camera screen UI: 1.6:1 card guide frame with four 30 px accent corner brackets over the preview, gallery / 80 px white shutter / QR controls, processing scrim; QR screen with rounded-corner CustomPainter overlay, torch toggle (warning colour when on) and a result dialog (Scan Again / primary action).
- interface: ScannerScreen, QrScannerScreen, _ScanOverlayPainter
- external: camera ^0.11.0+2, mobile_scanner ^7.2.0, image_picker
- parameterise: Separate pure UI overlay from camera plumbing; aspect ratio and copy as parameters; haptic on detect; permission-denied state.
- evidence: Used. No tests (repo has no test/ dir).

## rolo / interaction-timeline-tile  [experience]  reuse=3 maturity=2 coupling=medium effort=S
- name: Activity/timeline tile
- paths: lib/features/contacts/presentation/contact_detail_screen.dart
- summary: Row with an 18 px icon in a surface tile, channel name, ISO date right-aligned and summary, fade+slide entrance; channel to icon mapping (phone, envelope, linkedin, coffee, chat).
- interface: _InteractionTile({type, date, summary, icon})
- external: phosphor_flutter, flutter_animate
- parameterise: TimelineTile with connector line, grouped by day, locale date formatting, expandable body.
- evidence: Used in Interactions tab. No tests (repo has no test/ dir). Dates are raw ISO strings.

## vep / campus-scene-illustration  [experience]  reuse=2 maturity=3 coupling=high effort=S
- name: Token-driven inline SVG illustration (campus scene, ruled paper)
- paths: apps/web/src/components/art.tsx
- summary: CampusScene (720x260 hall with dome, wings, students, soft glow, no hard edge) and RuledPaper pattern drawn in SVG with CSS variables, so they inherit the palette, cost no request and scale. Principle: illustrate the actual place, not abstract blobs.
- interface: <CampusScene className>; <RuledPaper className>
- external: 
- parameterise: Keep the technique (SVG + var(--token)); replace the subject per app.
- evidence: Rendered in screenshot 01; comments record colour fixes (light red reads pink).

## web-design / procedural-web-audio  [platform]  reuse=2 maturity=3 coupling=medium effort=S
- name: Procedural Web Audio drone, bell and tanpura
- paths: websites/mysore-yoga/app.js
- summary: Oscillator-based OM (136.1/272.2 Hz), bell (432/864 Hz) and tanpura synthesis (YoganagariAudio, YoganagariTanpura, initChantingStudio).
- interface: 
- external: 
- parameterise: 
- evidence: Live in production; needs a user gesture; no tests.

## web-design / webgl-canvas-fx  [experience]  reuse=3 maturity=2 coupling=medium effort=M
- name: WebGL and canvas effects (bubbles, pointer trail, scroll scene)
- paths: websites/brev-theme/js/animations.js, websites/demo-site/src/pages/index.astro, websites/demo-site/src/styles/global.css, architecture/webgl_performance_optimization_sop.md
- summary: Canvas bubble background (#bubble-canvas), pointer trail (#pointer-canvas, #cursor-trail-canvas), Three.js torus-knot scroll scene with lime, cyan and gold lerp; cursor-hiding class.
- interface: Canvas elements by id; requestAnimationFrame loops.
- external: three ^0.184.0
- parameterise: Lazy-load, pause when hidden, off by default on touch and reduced-motion.
- evidence: Working demos; no reduced-motion or pause-offscreen; demo-site hides cursor globally.

## web-design / web-audio-procedural-sound-engine  [experience]  reuse=2 maturity=3 coupling=medium effort=S
- name: Procedural Web Audio sound engine
- paths: websites/mysore-yoga/app.js, projects/mysore-yoga/app.js
- summary: Asset-free synthesis: Om 136.1 Hz and 272.2 Hz with 4 Hz LFO, bell 432 and 864 Hz at Q8, tanpura drone; user-gesture start.
- interface: Classes YoganagariAudio, YoganagariTanpura; start and stop methods.
- external: 
- parameterise: Generalise to a sound-pack config (frequencies, envelopes).
- evidence: YoganagariAudio and YoganagariTanpura classes in a 1447-line app.js.

## clinicos / toast-and-confirm-feedback  [experience]  reuse=5 maturity=1 coupling=low effort=S
- name: Toast notifications (extract) and confirm dialogs (missing)
- paths: frontend/src/pages/InvoiceDetail.jsx, frontend/src/pages/TeleConsult.jsx, frontend/src/pages/superadmin/SuperAdminClinics.jsx
- summary: The only toast is an inline fixed top-6 right-6 green card with framer-motion and auto-hide in InvoiceDetail (TeleConsult has a second copy); everything else uses 146 native alert/confirm/prompt calls. There is no toast provider or confirm dialog component.
- interface: showToast/toastMessage local state per page.
- external: framer-motion
- parameterise: Global ToastProvider + useToast() with success/error/info tones, aria-live region, and useConfirm() promise dialog replacing window.confirm.
- evidence: Grep counts: 146 alert/confirm/prompt, no toast library in package.json.

## mrko / empty-state-block  [experience]  reuse=5 maturity=1 coupling=low effort=S
- name: EmptyState
- paths: agency-os/src/components/ui/EmptyState.tsx
- summary: Icon + title + description + action empty-state block. Zero importers: every page hand-rolls its own empty state (no data vs no match variants appear in clients and activity pages).
- interface: 
- external: 
- parameterise: Adopt as the only empty/no-results/error block with variants; add illustration slot.
- evidence: Dead code (0 imports).

## rolo / initials-avatar  [experience]  reuse=5 maturity=1 coupling=low effort=S
- name: Initials avatar helper
- paths: lib/features/contacts/presentation/contacts_screen.dart, lib/features/dashboard/presentation/dashboard_screen.dart, lib/features/contacts/presentation/contact_detail_screen.dart, lib/features/lists/presentation/list_detail_screen.dart, lib/features/search/presentation/search_screen.dart, lib/features/lists/presentation/list_member_picker_sheet.dart
- summary: Initials-in-circle avatar re-implemented six times (CircleAvatar + name.split(' ').map(w => w[0])), with crash risk on empty names/double spaces and no image support.
- interface: (none; inline)
- external: cached_network_image (declared, unused)
- parameterise: Create Avatar(name, imageUrl, size, ringScore?, tone) with safe initials (Unicode-aware, max 2), deterministic background tint from name hash, image fallback, Semantics label.
- evidence: Pattern appears in 6 files. No tests (repo has no test/ dir). Crash-prone.

## dd / step-carousel-counter  [experience]  reuse=4 maturity=1 coupling=low effort=M
- name: Step carousel with n/N counter and arrow buttons (desktop translate, mobile swipe)
- paths: index.html:84 (speakers), index.html:92 (DD Focus), app.js:159-225
- summary: Desktop: flex track of cards each flex-basis calc((100% - 36px)/3) with 18px gaps moved by translateX(calc(-i * (card + 18px))) over 450ms expo-out; arrows are text glyph buttons '←' '→' (w-11px) with enabled:text-[#1E1E1E] disabled:opacity-30 and a 'n/10' counter in Helvetica 1.125rem #9F9E9E underlined. Mobile: overflow-x-auto hide-scrollbar list with a touchstart/touchend swipe (40px threshold) calling scrollBy.
- interface: Hooks currently found by text content; should be data-carousel attributes
- external: 
- parameterise: Carousel({itemsPerView, gap, counter}) using scroll-snap + buttons with aria-labels; isolate each init in try/catch.
- evidence: BROKEN in this repo: initSpeakersCarousel calls document.querySelector('button:contains("←")'), an invalid selector, which throws a DOMException; the exception aborts the DOMContentLoaded handler so initVideoModal and initNewsletterForm never run either. Probed: clicking the next arrow leaves trans…

## mrko / skeleton-loaders  [experience]  reuse=4 maturity=1 coupling=low effort=S
- name: Skeleton loaders
- paths: agency-os/src/components/ui/Skeleton.tsx
- summary: Skeleton, StatCardSkeleton, TableRowSkeleton using animate-pulse bg-white/5. Zero importers: the app has no loading.tsx and no loading states beyond Loader2 spinners.
- interface: 
- external: 
- parameterise: Make theme-safe (bg-white/5 only becomes a faint rgba(0,0,0,.04) on light surfaces through the global remap hack), add CardSkeleton and ListSkeleton, wire into loading.tsx templates.
- evidence: Dead code (0 imports).

## vep / stepper-live-flow  [experience]  reuse=2 maturity=2 coupling=high effort=S
- name: Three-step live flow cards with polling status
- paths: apps/web/src/components/maestro-live.tsx
- summary: Three bordered step cards (open period -> students scan -> confirm and close) that turn emerald when reached, inline buttons, QR nonce preview, and a 4-second poll showing 'syncing...' spinner then 'ERP synced'.
- interface: Step 'idle'/'opened'/'scanned'/'closed'; poll interval 4000ms
- external: lucide-react
- parameterise: Generic <StepCards steps current>; the date fix (Intl en-CA local date) is the reusable lesson.
- evidence: Demo-only simulate endpoint.

## dd / skeleton-shimmer-placeholders  [experience]  reuse=3 maturity=1 coupling=low effort=S
- name: Skeleton blocks and shimmer overlay
- paths: index.html:84,92,99 (animate-pulse bg-gray-100 blocks), index.html:100-105 (<style> @keyframes shimmer, shimmer overlays), styles.css:148
- summary: Fixed-size placeholders (h-320px full width, h-600px, 822x250px) with animate-pulse bg-gray-100, a shimmer gradient on 7 overlays (linear-gradient 90deg transparent, rgba(255,255,255,.15), transparent; background-size 200%) over the Instagram frames, and a 40px border-spinner.
- interface: Tailwind animate-pulse, custom keyframes shimmer
- external: 
- parameterise: Skeleton({shape, lines, ratio}) bound to loading state; unmount when data arrives.
- evidence: In this static repo the placeholders never resolve: 3 sections show grey boxes forever (lazy sections whose data loader was not ported).

## dd / social-embed-reel-carousel  [experience]  reuse=2 maturity=1 coupling=medium effort=M
- name: Instagram reel embed carousel with loading overlay
- paths: index.html:105 (Follow Design Democracy section, 7 iframes)
- summary: Row of 7 cards (w-[85vw] min-w-[260px] mobile, calc((100%-90px)/4) md), each 740px tall with rounded-sm border-gray-100 shadow-sm containing an instagram.com/reel/.../embed/captioned iframe under a bg-black/30 + shimmer overlay ('Loading Instagram...'); arrows with aria-label Previous/Next reel and a '1-1/7' counter; handle link @designdemocracy.in hover teal.
- interface: Static markup
- external: Instagram embed iframes
- parameterise: Lazy embed wrapper that removes its overlay on iframe load or timeout.
- evidence: The overlay (z-20, opacity 1, pointer-events auto) is never removed in this repo, so all 7 reels are permanently covered; iframes lack loading=lazy.
