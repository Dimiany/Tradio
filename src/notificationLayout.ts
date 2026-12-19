export function notificationLayout(
  width: number,
  height: number,
  anchor: { top: number; right: number },
) {
  const margin = 12;
  const panelWidth = Math.min(380, width - 2 * margin);
  const right = Math.min(
    Math.max(margin, anchor.right),
    width - panelWidth - margin,
  );
  const top = Math.max(margin, Math.min(anchor.top, height - 260));
  return {
    top,
    right,
    width: panelWidth,
    maxHeight: Math.max(0, height - top - margin),
  };
}
