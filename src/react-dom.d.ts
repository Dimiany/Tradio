// Only the portal API is used (src/Overlay.web.tsx). Avoids a types dependency.
declare module "react-dom" {
  import type { ReactNode, ReactPortal } from "react";
  export function createPortal(
    children: ReactNode,
    container: Element,
  ): ReactPortal;
}
