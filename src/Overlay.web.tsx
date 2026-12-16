import type { ReactNode } from "react";
import { createPortal } from "react-dom";

// Renders outside the scroll container, so fixed positioning follows the viewport.
export function Overlay({ children }: { children: ReactNode }) {
  return typeof document === "undefined"
    ? null
    : createPortal(children, document.body);
}
