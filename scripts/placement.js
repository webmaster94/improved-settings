export function shouldPlace(child, mode) {
  return !!child.source && !child.userMoved && (mode === "follow" || (mode === "once" && child.oncePending));
}

/** Match a new render request to the launcher while it is still handling the click. */
export function canAdopt(app, pending) {
  if (!pending || app.document || app.rendered || pending.existing.has(app)) return false;
  if (pending.picker) return pending.picker.picker === app && pending.pickerBefore !== app;
  return pending.event.eventPhase !== 0 && (!pending.type || app instanceof pending.type);
}

/** Find a position in viewport pixels without changing the window's dimensions. */
export function placementFor(parent, child, viewport, { nested = false } = {}) {
  const gap = 12;
  const margin = 8;
  const maxLeft = viewport.width - child.width - margin;
  const maxTop = viewport.height - child.height - margin;
  if (maxLeft < margin || maxTop < margin) return null;

  const leftSpace = parent.left - gap - margin;
  const rightSpace = viewport.width - parent.right - gap - margin;
  const top = Math.max(margin, Math.min(parent.top, maxTop));
  if (Math.max(leftSpace, rightSpace) >= child.width) {
    if (rightSpace >= leftSpace) return { side: "right", left: parent.right + gap, top };
    return { side: "left", left: parent.left - gap - child.width, top };
  }
  if (!nested) return null;

  // Keep the launcher exposed when the new window needs to overlap it.
  const offset = 32;
  const left = parent.left + offset <= maxLeft ? parent.left + offset : parent.left - offset;
  const offsetTop = parent.top + offset <= maxTop ? parent.top + offset : parent.top - offset;
  return {
    side: "offset",
    left: Math.max(margin, Math.min(left, maxLeft)),
    top: Math.max(margin, Math.min(offsetTop, maxTop))
  };
}
