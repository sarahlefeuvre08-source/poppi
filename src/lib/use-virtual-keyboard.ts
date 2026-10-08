"use client";

import { useEffect, useState } from "react";

const keyboardOpenViewportRatio = 0.8;
const orientationWidthChangeRatio = 0.2;

type VirtualKeyboardState = {
  isOpen: boolean;
  viewportHeight?: number;
};

const closedState: VirtualKeyboardState = { isOpen: false };

function isEditableElement(element: Element | null) {
  return (
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement ||
    (element instanceof HTMLElement && element.isContentEditable)
  );
}

export function useVirtualKeyboard(): VirtualKeyboardState {
  const [state, setState] = useState<VirtualKeyboardState>(closedState);

  useEffect(() => {
    const currentViewport = window.visualViewport;
    if (!currentViewport) return;
    const viewport: VisualViewport = currentViewport;
    let baselineHeight = viewport.height;
    let baselineWidth = viewport.width;
    let wasOpen = false;

    function update() {
      const widthChangeRatio =
        Math.abs(viewport.width - baselineWidth) / baselineWidth;
      if (widthChangeRatio > orientationWidthChangeRatio) {
        baselineWidth = viewport.width;
        baselineHeight = viewport.height;
        wasOpen = false;
      }

      const hasEditableFocus = isEditableElement(document.activeElement);
      const viewportIsContracted =
        viewport.height < baselineHeight * keyboardOpenViewportRatio;
      const isOpen = viewportIsContracted && (hasEditableFocus || wasOpen);

      if (!isOpen && !hasEditableFocus) {
        baselineHeight = Math.max(baselineHeight, viewport.height);
      }

      wasOpen = isOpen;
      const viewportHeight = isOpen ? Math.round(viewport.height) : undefined;

      setState((current) =>
        current.isOpen === isOpen && current.viewportHeight === viewportHeight
          ? current
          : { isOpen, viewportHeight },
      );
    }

    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    window.addEventListener("focusin", update);
    window.addEventListener("focusout", update);
    window.addEventListener("orientationchange", update);

    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      window.removeEventListener("focusin", update);
      window.removeEventListener("focusout", update);
      window.removeEventListener("orientationchange", update);
    };
  }, []);

  return state;
}
