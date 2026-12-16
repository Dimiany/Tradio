import type { ReactNode } from "react";

// Native has no document. The web build uses Overlay.web.tsx.
export function Overlay({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
