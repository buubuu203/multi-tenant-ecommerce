"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Icon } from "./Icon";
import { searchSuggestionsAction, type SearchSuggestion } from "./search-actions";

export function SearchBox({ placeholder }: { placeholder: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [value, setValue] = useState(() => searchParams.get("q") ?? "");
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);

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

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function fetchSuggestions(q: string) {
    clearTimeout(debounceRef.current);
    if (q.trim().length < 2) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      const results = await searchSuggestionsAction(q.trim());
      setSuggestions(results);
      setShowSuggestions(results.length > 0);
      setActiveIndex(-1);
    }, 250);
  }

  function submit() {
    setShowSuggestions(false);
    const params = new URLSearchParams(pathname === "/" ? searchParams.toString() : "");
    if (value.trim()) params.set("q", value.trim());
    else params.delete("q");
    router.push(`/${params.toString() ? `?${params.toString()}` : ""}`);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") {
      e.preventDefault();
      if (activeIndex >= 0 && suggestions[activeIndex]) {
        setShowSuggestions(false);
        router.push(`/products/${suggestions[activeIndex].id}`);
      } else {
        submit();
      }
      return;
    }
    if (e.key === "Escape") {
      setShowSuggestions(false);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (i < suggestions.length - 1 ? i + 1 : 0));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => (i > 0 ? i - 1 : suggestions.length - 1));
    }
  }

  return (
    <div ref={containerRef} className="relative flex-1" style={{ maxWidth: "560px", margin: "0 auto" }}>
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
        onChange={(e) => {
          setValue(e.target.value);
          fetchSuggestions(e.target.value);
        }}
        onFocus={() => { if (suggestions.length > 0) setShowSuggestions(true); }}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        aria-label={placeholder}
        aria-expanded={showSuggestions}
        aria-autocomplete="list"
        aria-controls={showSuggestions ? "search-suggestions" : undefined}
        aria-activedescendant={activeIndex >= 0 ? `search-suggestion-${activeIndex}` : undefined}
        role="combobox"
        autoComplete="off"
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

      {showSuggestions && (
        <ul
          id="search-suggestions"
          role="listbox"
          className="glass absolute left-0 right-0 z-50 mt-1 overflow-hidden py-1"
          style={{ borderRadius: "var(--radius-card)", top: "100%", boxShadow: "0 8px 24px rgba(0,0,0,0.12)" }}
        >
          {suggestions.map((item, i) => (
            <li
              key={item.id}
              id={`search-suggestion-${i}`}
              role="option"
              aria-selected={i === activeIndex}
            >
              <Link
                href={`/products/${item.id}`}
                onClick={() => setShowSuggestions(false)}
                className="flex items-center gap-3 px-4 py-2.5 text-sm transition-colors"
                style={{
                  background: i === activeIndex ? "var(--chip-fill, rgba(0,0,0,0.04))" : "transparent",
                }}
                onMouseEnter={() => setActiveIndex(i)}
              >
                {item.imageUrl ? (
                  <img
                    src={item.imageUrl}
                    alt=""
                    className="size-10 flex-shrink-0 rounded-lg object-cover"
                  />
                ) : (
                  <span
                    className="flex size-10 flex-shrink-0 items-center justify-center rounded-lg"
                    style={{ background: "var(--chip-fill)" }}
                  >
                    <Icon name="box" size={16} />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium" style={{ margin: 0 }}>{item.name}</p>
                  <p className="money text-xs" style={{ margin: 0, color: "var(--ink-2)" }}>
                    {item.price.toLocaleString("vi-VN")} ₫
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
