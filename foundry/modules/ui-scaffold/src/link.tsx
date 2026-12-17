"use client";
// The link seam. Nothing in a ui module imports next/* (a second copy of the framework breaks router context, and the
// module would only run in one framework). The app injects its router once, near the root:
//   <LinkProvider component={RouterLink} navigate={(href) => router.push(href)}>...</LinkProvider>
// Components that link use <AppLink> and useNavigate(), which fall back to a plain <a> and location.assign.
import { createContext, useContext, useMemo, type ComponentProps, type ComponentType, type ReactNode } from "react";

/** The props every link component receives: an anchor's props with a required href. */
export type LinkComponentProps = ComponentProps<"a"> & { href: string; prefetch?: boolean };
/** A router's link component, adapted to LinkComponentProps. */
export type LinkComponent = ComponentType<LinkComponentProps>;

interface LinkSeam {
  readonly component: LinkComponent;
  readonly navigate: (href: string) => void;
}

function PlainLink({ prefetch: _prefetch, ...props }: LinkComponentProps) {
  return <a {...props} />;
}

function assign(href: string): void {
  window.location.assign(href);
}

const LinkContext = createContext<LinkSeam>({ component: PlainLink, navigate: assign });

/** Supplies the app's link component and navigation function to every AppLink and useNavigate below it. */
export function LinkProvider({ component, navigate, children }: { component: LinkComponent; navigate: (href: string) => void; children?: ReactNode }) {
  const value = useMemo<LinkSeam>(() => ({ component, navigate }), [component, navigate]);
  return <LinkContext.Provider value={value}>{children}</LinkContext.Provider>;
}

/** A link through the app's router; a plain anchor when no LinkProvider is mounted. */
export function AppLink(props: LinkComponentProps) {
  const { component: Link } = useContext(LinkContext);
  return <Link data-slot="link" {...props} />;
}

/** Imperative navigation through the app's router; location.assign when no LinkProvider is mounted. */
export function useNavigate(): (href: string) => void {
  return useContext(LinkContext).navigate;
}
