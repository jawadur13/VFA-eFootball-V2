"use client";

import { Suspense } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Tabs } from "@/components/ui/tabs";
import { useNavigate } from "@/lib/use-navigate";

/**
 * Tabs whose selection lives in the URL.
 *
 * Two things follow from that, both of which the plain `Tabs` cannot do. A
 * tab becomes a link — "look at the participants of the Super Shield" is an
 * address rather than an instruction — and it survives a reload, which matters
 * on a page where saving revalidates the route.
 *
 * `replace` rather than `push`, so switching tabs does not fill the back
 * button with steps the reader has to walk back through.
 */
type UrlTabsProps = {
  param?: string;
  defaultValue: string;
  className?: string;
  children: React.ReactNode;
};

/**
 * On a prerendered page the URL is only known in the browser, so until then
 * the default tab shows (docs/18, "CPU first").
 */
export function UrlTabs(props: UrlTabsProps) {
  return (
    <Suspense
      fallback={
        <Tabs value={props.defaultValue} className={props.className}>
          {props.children}
        </Tabs>
      }
    >
      <LiveUrlTabs {...props} />
    </Suspense>
  );
}

function LiveUrlTabs({ param = "tab", defaultValue, className, children }: UrlTabsProps) {
  const { navigate, pending } = useNavigate();
  const pathname = usePathname();
  const params = useSearchParams();

  const value = params.get(param) ?? defaultValue;

  return (
    <Tabs
      value={value}
      onValueChange={(next) => {
        const query = new URLSearchParams(params.toString());
        // The default tab is the plain URL, so a link to the page is not
        // cluttered with the tab it was already going to open on.
        if (next === defaultValue) query.delete(param);
        else query.set(param, next);
        const search = query.toString();
        navigate(search ? `${pathname}?${search}` : pathname, { replace: true, scroll: false });
      }}
      aria-busy={pending || undefined}
      className={className}
    >
      {children}
    </Tabs>
  );
}
