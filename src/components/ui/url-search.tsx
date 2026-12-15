"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { SearchInput } from "@/components/ui/filters";

type Props = { placeholder: string; className?: string; param?: string };

/**
 * The search box for lists drawn on the server: what is typed goes into the address (?q=…) a moment after typing
 * stops, so the page filters on the server and the search survives a reload or a shared link. Same box, voice
 * search included, as the lists filtered in the browser.
 */
export function UrlSearch(props: Props) {
  return (
    <Suspense fallback={<SearchInput value="" onChange={() => {}} placeholder={props.placeholder} className={props.className} />}>
      <UrlSearchBox {...props} />
    </Suspense>
  );
}

function UrlSearchBox({ placeholder, className, param = "q" }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const current = params.get(param) ?? "";
  const [value, setValue] = useState(current);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // The address changed from elsewhere (Back, Clear): the box follows it.
  const [seen, setSeen] = useState(current);
  if (current !== seen) {
    setSeen(current);
    setValue(current);
  }

  useEffect(() => () => clearTimeout(timer.current), []);

  function change(next: string) {
    setValue(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const q = new URLSearchParams(params.toString());
      if (next.trim()) q.set(param, next.trim());
      else q.delete(param);
      const s = q.toString();
      router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false });
    }, 300);
  }

  return <SearchInput value={value} onChange={change} placeholder={placeholder} className={className} />;
}
