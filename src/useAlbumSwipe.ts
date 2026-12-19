import { useCallback, useRef } from "react";
import { Platform, type GestureResponderEvent, type View } from "react-native";
import { swipeStep } from "./albumPages";

type Point = { pageX: number; pageY: number };
type Step = ReturnType<typeof swipeStep>;

export function useAlbumSwipe(
  finish: (step: Step) => void,
  drag?: (dx: number) => void,
  enabled = true,
) {
  const handlers = useRef({ finish, drag, enabled });
  handlers.current = { finish, drag, enabled };
  const origin = useRef<{ x: number; y: number; claimed: boolean } | null>(
    null,
  );
  function cancel() {
    if (origin.current?.claimed) handlers.current.finish(0);
    origin.current = null;
  }
  function begin(t?: Point) {
    cancel();
    if (t && handlers.current.enabled)
      origin.current = { x: t.pageX, y: t.pageY, claimed: false };
    return false;
  }
  function move(t?: Point) {
    const from = origin.current;
    if (!from || !t) return false;
    const dx = t.pageX - from.x,
      dy = t.pageY - from.y;
    if (!from.claimed) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return false;
      if (Math.abs(dx) < Math.abs(dy) * 1.3) {
        cancel();
        return false;
      }
      from.claimed = true;
    }
    handlers.current.drag?.(dx);
    return true;
  }
  function end(t?: Point) {
    const from = origin.current;
    origin.current = null;
    if (from?.claimed)
      handlers.current.finish(
        t ? swipeStep(t.pageX - from.x, t.pageY - from.y) : 0,
      );
  }
  // WebKit can hand a drag to the scroll view before RN's responder fires.
  // Reserve only horizontal movement, leaving vertical scroll and zoom native.
  const attach = useCallback((view: React.ComponentRef<typeof View> | null) => {
    if (!view) return;
    const node = view as unknown as HTMLElement;
    node.style.touchAction = "pan-y pinch-zoom";
    node.style.userSelect = "none";
    node.style.webkitUserSelect = "none";
    function start(e: TouchEvent) {
      begin(e.touches.length === 1 ? e.touches[0] : undefined);
    }
    function update(e: TouchEvent) {
      if (e.touches.length !== 1) return cancel();
      if (move(e.touches[0]) && e.cancelable) e.preventDefault();
    }
    function release(e: TouchEvent) {
      end(e.changedTouches[0]);
    }
    node.addEventListener("touchstart", start);
    node.addEventListener("touchmove", update, { passive: false });
    node.addEventListener("touchend", release);
    node.addEventListener("touchcancel", cancel);
    return () => {
      node.removeEventListener("touchstart", start);
      node.removeEventListener("touchmove", update);
      node.removeEventListener("touchend", release);
      node.removeEventListener("touchcancel", cancel);
      origin.current = null;
    };
  }, []);
  if (Platform.OS === "web") return { ref: attach };
  return {
    onStartShouldSetResponderCapture: ({
      nativeEvent: e,
    }: GestureResponderEvent) =>
      begin(e.touches.length === 1 ? e.touches[0] : undefined),
    onMoveShouldSetResponderCapture: ({
      nativeEvent: e,
    }: GestureResponderEvent) => move(e.touches[0]),
    onResponderMove: ({ nativeEvent: e }: GestureResponderEvent) => {
      if (e.touches.length === 1) move(e.touches[0]);
      else cancel();
    },
    onResponderRelease: ({ nativeEvent: e }: GestureResponderEvent) =>
      end(e.changedTouches[0]),
    onResponderTerminate: cancel,
  };
}
