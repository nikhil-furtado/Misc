// Specimens: every public component of ui-scaffold in every state that applies. The kitchen-sink renders each state in
// every theme and mode; test/specimens.test.tsx runs axe (jsdom, no colour contrast) over the same list.
//
// The shape is the exemplar for every ui module: `specimens` is an array of { export, states: [{ name, render }] }.
import { useRef, useState, type ReactElement } from "react";
import {
  AppLink,
  LinkProvider,
  LiveRegion,
  ScrollRegion,
  SkipLink,
  Slot,
  VisuallyHidden,
  announce,
  cn,
  cva,
  nameWithCount,
  useRescueFocus,
  useReturnFocus,
  useNavigate,
  useRovingTabIndex,
  type LinkComponentProps,
} from "./src/index";

/** One rendered state of one export. */
export interface SpecimenState {
  readonly name: string;
  readonly render: () => ReactElement;
}

/** Every state of one public export. */
export interface Specimen {
  readonly export: string;
  readonly states: readonly SpecimenState[];
}

const LONG = "A deliberately long link label that wraps across several lines on a narrow screen without losing its meaning";

function RouterLink({ prefetch: _prefetch, className, ...props }: LinkComponentProps) {
  return <a data-router="specimen" className={cn("text-signal-ink underline", className)} {...props} />;
}
const noNavigate = (): void => undefined;

const chip = cva("inline-flex items-center gap-3xs rounded-pill px-2xs text-step-n1", {
  variants: { tone: { positive: "bg-positive-wash text-positive", critical: "bg-critical-wash text-critical", info: "bg-info-wash text-info" } },
  defaultVariants: { tone: "info" },
});

function NavigateButton({ to, children }: { to: string; children: string }) {
  const navigate = useNavigate();
  return (
    <button type="button" className="target-floor rounded-control border border-line-2 px-2xs" onClick={() => navigate(to)}>
      {children}
    </button>
  );
}

function ReturnFocusDemo() {
  const [open, setOpen] = useState(false);
  useReturnFocus(open, ["#specimen-fallback"]);
  return (
    <div className="flex flex-col gap-2xs">
      <button type="button" className="target-floor rounded-control border border-line-2 px-2xs" onClick={() => setOpen(true)}>
        Open details
      </button>
      {open ? (
        <section aria-label="Details" className="rounded-card border border-line-1 p-xs">
          <p>Focus returns to the button when this closes.</p>
          <button type="button" className="target-floor rounded-control border border-line-2 px-2xs" onClick={() => setOpen(false)}>
            Close details
          </button>
        </section>
      ) : null}
    </div>
  );
}

function RescueFocusDemo({ items }: { items: readonly string[] }) {
  const [list, setList] = useState(items);
  const heading = useRef<HTMLHeadingElement>(null);
  useRescueFocus(heading);
  return (
    <section aria-labelledby="rescue-heading">
      <h2 id="rescue-heading" ref={heading} tabIndex={-1} className="text-step-1">
        Saved filters
      </h2>
      {list.length === 0 ? <p className="text-ink-3">No saved filters yet.</p> : null}
      <ul className="flex flex-col gap-3xs">
        {list.map((name) => (
          <li key={name} className="flex items-center gap-2xs">
            <span>{name}</span>
            <button type="button" className="target-floor rounded-control border border-line-2 px-2xs" onClick={() => setList((l) => l.filter((x) => x !== name))}>
              Remove <VisuallyHidden>{name}</VisuallyHidden>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function RovingToolbar({ labels, dense = false }: { labels: readonly string[]; dense?: boolean }) {
  const { getItemProps } = useRovingTabIndex(labels.length);
  return (
    <div role="toolbar" aria-label="Text formatting" className={cn("flex gap-3xs", dense && "gap-0")}>
      {labels.map((label, i) => (
        <button key={label} type="button" className={cn("target-floor rounded-control border border-line-2 px-2xs", dense && "px-3xs text-step-n1")} {...getItemProps(i)}>
          {label}
        </button>
      ))}
    </div>
  );
}

const WIDE = Array.from({ length: 12 }, (_, i) => `Column ${i + 1}`);

export const specimens: readonly Specimen[] = [
  { export: "AppLink", states: [
    { name: "default (no provider)", render: () => <AppLink href="/reports">Reports</AppLink> },
    { name: "with provider", render: () => <LinkProvider component={RouterLink} navigate={noNavigate}><AppLink href="/reports">Reports</AppLink></LinkProvider> },
    { name: "long text", render: () => <AppLink href="/reports" className="max-w-[20ch]">{LONG}</AppLink> },
  ] },
  { export: "LinkProvider", states: [
    { name: "dense list", render: () => (
      <LinkProvider component={RouterLink} navigate={noNavigate}>
        <nav aria-label="Sections"><ul className="flex gap-2xs text-step-n1">{["Overview", "People", "Settings"].map((s) => <li key={s}><AppLink href={`/${s.toLowerCase()}`}>{s}</AppLink></li>)}</ul></nav>
      </LinkProvider>
    ) },
  ] },
  { export: "useNavigate", states: [
    { name: "with provider", render: () => <LinkProvider component={RouterLink} navigate={noNavigate}><NavigateButton to="/next">Continue</NavigateButton></LinkProvider> },
    { name: "disabled", render: () => <button type="button" disabled className="target-floor rounded-control border border-line-2 px-2xs">Continue</button> },
  ] },
  { export: "SkipLink", states: [
    { name: "default", render: () => <><SkipLink /><main id="main"><h1>Page title</h1></main></> },
    { name: "custom target and label", render: () => <><SkipLink target="results">Skip to results</SkipLink><section id="results" aria-label="Results"><p>Results</p></section></> },
  ] },
  { export: "LiveRegion", states: [
    { name: "empty", render: () => <LiveRegion /> },
    { name: "with a trigger", render: () => <><LiveRegion /><button type="button" className="target-floor rounded-control border border-line-2 px-2xs" onClick={() => announce("Filters saved")}>Save filters</button></> },
  ] },
  { export: "VisuallyHidden", states: [
    { name: "icon button name", render: () => <button type="button" className="target-floor rounded-control border border-line-2 px-2xs"><span aria-hidden="true">+</span><VisuallyHidden>Add a person</VisuallyHidden></button> },
  ] },
  { export: "ScrollRegion", states: [
    { name: "short content", render: () => <ScrollRegion label="Summary"><p>Two rows fit without scrolling.</p></ScrollRegion> },
    { name: "wide table", render: () => (
      <ScrollRegion label="Monthly figures" className="max-w-[40ch]">
        <table><thead><tr>{WIDE.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead><tbody><tr>{WIDE.map((c) => <td key={c}>0</td>)}</tr></tbody></table>
      </ScrollRegion>
    ) },
  ] },
  { export: "Slot", states: [
    { name: "asChild link", render: () => <Slot className="rounded-control border border-line-2 px-2xs"><a href="/start">Start</a></Slot> },
  ] },
  { export: "cva", states: [
    { name: "tones with labels", render: () => <p className="flex gap-2xs">{(["positive", "critical", "info"] as const).map((tone) => <span key={tone} className={chip({ tone })}>{tone === "positive" ? "Paid" : tone === "critical" ? "Overdue" : "Draft"}</span>)}</p> },
  ] },
  { export: "nameWithCount", states: [
    { name: "filter chips", render: () => <div role="group" aria-label="Filters" className="flex gap-2xs">{([["All", 860], ["Active", 614]] as const).map(([l, n]) => <button key={l} type="button" aria-label={nameWithCount(l, n)} className="target-floor rounded-pill border border-line-2 px-2xs"><span>{l}</span> <span className="text-ink-3">{n}</span></button>)}</div> },
  ] },
  { export: "useReturnFocus", states: [{ name: "closed", render: () => <><ReturnFocusDemo /><h2 id="specimen-fallback" tabIndex={-1}>Fallback</h2></> }] },
  { export: "useRescueFocus", states: [
    { name: "list", render: () => <RescueFocusDemo items={["Due this week", "Unassigned", "Mine"]} /> },
    { name: "empty", render: () => <RescueFocusDemo items={[]} /> },
  ] },
  { export: "useRovingTabIndex", states: [
    { name: "toolbar", render: () => <RovingToolbar labels={["Bold", "Italic", "Underline"]} /> },
    { name: "dense", render: () => <RovingToolbar labels={["Left", "Centre", "Right", "Justify"]} dense /> },
  ] },
];

export default specimens;
