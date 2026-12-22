"use client";

import type { CSSProperties, ReactNode } from "react";
import { usePathname } from "next/navigation";

import { OnboardingFlow } from "@/components/onboarding/onboarding-flow";
import { BottomNavigation } from "@/components/navigation/bottom-navigation";
import { useSettings } from "@/components/providers/settings-provider";
import { SettingsBackgroundOverlay } from "@/components/settings/settings-background-overlay";
import { useVirtualKeyboard } from "@/lib/use-virtual-keyboard";

type AppShellStyle = CSSProperties & {
  "--app-viewport-height"?: string;
  "--bottom-nav-clearance"?: string;
};

function CinematicBackground() {
  return (
    <div
      aria-hidden="true"
      data-cinematic-background
      className="pointer-events-none fixed inset-0 z-0 min-h-dvh w-screen bg-[url('/assets/background.webp')] bg-cover bg-top bg-no-repeat"
    />
  );
}

export function AppExperience({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { isHydrated, onboardingCompleted } = useSettings();
  const { isOpen: isVirtualKeyboardOpen, viewportHeight } =
    useVirtualKeyboard();

  if (!isHydrated) {
    return <div className="min-h-dvh bg-background" />;
  }

  const developmentPreview = process.env.NODE_ENV === "development" && pathname.startsWith("/dev/");

  if (!onboardingCompleted && !developmentPreview) {
    return (
      <div className="relative min-h-dvh">
        <CinematicBackground />
        <div
          aria-hidden="true"
          data-background-overlay
          className="pointer-events-none fixed inset-0 z-0 bg-black/35"
        />
        <div
          data-app-shell
          className="relative z-10 mx-auto min-h-dvh w-full max-w-[var(--content-width)] overflow-hidden"
        >
          <OnboardingFlow />
        </div>
      </div>
    );
  }

  const appShellStyle: AppShellStyle | undefined = isVirtualKeyboardOpen
    ? {
        "--app-viewport-height": `${viewportHeight}px`,
        "--bottom-nav-clearance": "0px",
      }
    : undefined;

  return (
    <div className="relative min-h-dvh">
      <CinematicBackground />
      <div
        data-app-shell
        data-virtual-keyboard={isVirtualKeyboardOpen ? "open" : "closed"}
        style={appShellStyle}
        className="relative z-10 mx-auto flex min-h-[var(--app-viewport-height)] w-full max-w-[var(--content-width)] flex-col px-4 pt-[var(--app-top-inset)] pb-[var(--bottom-nav-clearance)] sm:px-6"
      >
        <SettingsBackgroundOverlay />
        <main className="relative z-10 flex flex-1 flex-col">{children}</main>
        <BottomNavigation hidden={isVirtualKeyboardOpen} />
      </div>
    </div>
  );
}
