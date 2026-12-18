"use client";
// Glue entry ("./next"): the one file of this module that may import next/*. Mount it once in the root layout:
//   <NextLinkProvider>{children}</NextLinkProvider>
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, type ReactNode } from "react";
import { LinkProvider, type LinkComponentProps } from "./link";

/** The framework's Link behind the seam's props (its handler props take no explicit undefined). */
export function NextLinkAdapter({ prefetch, onClick, onMouseEnter, onTouchStart, ...rest }: LinkComponentProps) {
  const extra = {
    ...(prefetch === undefined ? {} : { prefetch }),
    ...(onClick ? { onClick } : {}),
    ...(onMouseEnter ? { onMouseEnter } : {}),
    ...(onTouchStart ? { onTouchStart } : {}),
  };
  return <NextLink {...rest} {...extra} />;
}

/** LinkProvider wired to the framework's Link and router. */
export function NextLinkProvider({ children }: { children?: ReactNode }) {
  const router = useRouter();
  const navigate = useCallback((href: string) => router.push(href), [router]);
  return (
    <LinkProvider component={NextLinkAdapter} navigate={navigate}>
      {children}
    </LinkProvider>
  );
}
