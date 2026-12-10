"use client";

import {
  type KeyboardEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import { useI18n } from "@/i18n/provider";
import type { Locale } from "@/i18n/types";

const languageOptions: ReadonlyArray<{ value: Locale; label: string }> = [
  { value: "en", label: "English" },
  { value: "fr", label: "Français" },
];

export function WelcomeLanguageSelector() {
  const { locale, setLocale, t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const menuId = useId();
  const activeIndex = languageOptions.findIndex(
    (option) => option.value === locale,
  );

  useEffect(() => {
    if (!isOpen) return;

    optionRefs.current[activeIndex]?.focus();

    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    function handleEscape(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [activeIndex, isOpen]);

  function openAt(index: number) {
    setIsOpen(true);
    requestAnimationFrame(() => optionRefs.current[index]?.focus());
  }

  function handleTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      openAt(event.key === "ArrowDown" ? activeIndex : languageOptions.length - 1);
    }
  }

  function handleOptionKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    let nextIndex: number | null = null;

    if (event.key === "ArrowDown") {
      nextIndex = (index + 1) % languageOptions.length;
    } else if (event.key === "ArrowUp") {
      nextIndex = (index - 1 + languageOptions.length) % languageOptions.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = languageOptions.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      optionRefs.current[nextIndex]?.focus();
    } else if (event.key === "Tab") {
      setIsOpen(false);
    }
  }

  function selectLocale(nextLocale: Locale) {
    setLocale(nextLocale);
    setIsOpen(false);
    triggerRef.current?.focus();
  }

  const activeLanguage = languageOptions[activeIndex] ?? languageOptions[0];

  return (
    <div
      ref={rootRef}
      className="absolute top-[max(1.25rem,env(safe-area-inset-top))] right-4 z-20"
    >
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={menuId}
        onClick={() => setIsOpen((open) => !open)}
        onKeyDown={handleTriggerKeyDown}
        className="poppi-control flex min-h-12 min-w-36 items-center justify-between gap-3 rounded-full border border-white/65 bg-black/25 px-4 text-base font-normal text-white backdrop-blur-md"
      >
        <span className="flex min-w-0 items-center gap-3">
          <GlobeIcon />
          <span>{activeLanguage.label}</span>
        </span>
        <ChevronIcon open={isOpen} />
      </button>

      {isOpen && (
        <div
          id={menuId}
          role="menu"
          aria-label={t("settings.language")}
          className="absolute top-[calc(100%+0.5rem)] right-0 w-44 overflow-hidden rounded-2xl border border-white/40 bg-[#292929] p-1.5 shadow-[0_16px_38px_rgba(0,0,0,0.42)]"
        >
          {languageOptions.map((option, index) => {
            const selected = option.value === locale;
            return (
              <button
                key={option.value}
                ref={(element) => {
                  optionRefs.current[index] = element;
                }}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                tabIndex={-1}
                onClick={() => selectLocale(option.value)}
                onKeyDown={(event) => handleOptionKeyDown(event, index)}
                className="poppi-control flex min-h-12 w-full items-center justify-between rounded-xl px-3 text-left text-base font-normal text-white"
              >
                {option.label}
                {selected && <CheckIcon />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function GlobeIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-6 w-6 shrink-0"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a14.8 14.8 0 0 1 0 18M12 3a14.8 14.8 0 0 0 0 18" />
    </svg>
  );
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`h-5 w-5 shrink-0 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5 shrink-0 text-accent-on-dark"
    >
      <path d="m5 12 4 4L19 6" />
    </svg>
  );
}
