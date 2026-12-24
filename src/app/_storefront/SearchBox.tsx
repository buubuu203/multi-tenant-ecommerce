"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";

// The header's search box (Board 5) — the single search input on the
// page; ProductList reads its own filter state from the `?q=` URL param
// this writes, rather than owning a second input (see ProductList.tsx's
// doc comment on why it dropped its old inline one). Submitting from any
// page navigates to "/" with the query attached, since the catalog only
// renders on the home route.
export function SearchBox({ placeholder }: { placeholder: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [value, setValue] = useState(() => searchParams.get("q") ?? "");
  const inputRef = useRef<HTMLInputElement>(null);

  // Keep the field in sync if the URL changes from elsewhere (e.g. the
  // browser back button after a search) — genuinely subscribing to an
  // external system (the URL) and syncing local state from it, the exact
  // case this lint rule's own description carves out.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing from the URL (an external system), not a synchronization loop
    setValue(searchParams.get("q") ?? "");
  }, [searchParams]);

  const handleGlobalKey = useCallback((e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "k") {
      e.preventDefault();
      inputRef.current?.focus();
    }
    if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if ((e.target as HTMLElement).isContentEditable) return;
      e.preventDefault();
      inputRef.current?.focus();
    }
  }, []);

  useEffect(() => {
    document.addEventListener("keydown", handleGlobalKey);
    return () => document.removeEventListener("keydown", handleGlobalKey);
  }, [handleGlobalKey]);

  function submit() {
    const params = new URLSearchParams(pathname === "/" ? searchParams.toString() : "");
    if (value.trim()) params.set("q", value.trim());
    else params.delete("q");
    router.push(`/${params.toString() ? `?${params.toString()}` : ""}`);
  }

  return (
    <div className="relative flex-1" style={{ maxWidth: "560px", margin: "0 auto" }}>
      <span
        className="pointer-events-none absolute"
        style={{ left: "16px", top: "50%", transform: "translateY(-50%)", color: "var(--ink-3)" }}
      >
        <Icon name="search" size={20} />
      </span>
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            submit();
          }
        }}
        placeholder={placeholder}
        aria-label={placeholder}
        className="field-glass"
        style={{ paddingLeft: "46px", borderRadius: "var(--radius-pill)" }}
      />
      <kbd
        className="pointer-events-none absolute hidden items-center gap-0.5 rounded-md border px-1.5 text-xs sm:flex"
        style={{
          right: "12px",
          top: "50%",
          transform: "translateY(-50%)",
          borderColor: "var(--divider)",
          color: "var(--ink-3)",
          fontFamily: "inherit",
          lineHeight: 1.6,
        }}
      >
        /
      </kbd>
    </div>
  );
}
