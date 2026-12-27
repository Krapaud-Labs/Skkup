export function lockDocumentScrollPosition(): () => void {
  const body = document.body;
  const root = document.documentElement;
  const scrollX = window.scrollX;
  const scrollY = window.scrollY;
  const scrollbarWidth = window.innerWidth - root.clientWidth;
  const previousBodyStyles = {
    position: body.style.position,
    top: body.style.top,
    right: body.style.right,
    bottom: body.style.bottom,
    left: body.style.left,
    width: body.style.width,
    overflow: body.style.overflow,
    paddingRight: body.style.paddingRight,
  };
  const previousRootStyles = {
    overscrollBehaviorY: root.style.overscrollBehaviorY,
    scrollBehavior: root.style.scrollBehavior,
  };

  body.style.position = "fixed";
  body.style.top = `${-scrollY}px`;
  body.style.right = "0";
  body.style.bottom = "auto";
  body.style.left = "0";
  body.style.width = `${root.clientWidth}px`;
  body.style.overflow = "hidden";
  if (scrollbarWidth > 0) {
    const currentPadding = Number.parseFloat(window.getComputedStyle(body).paddingRight) || 0;
    body.style.paddingRight = `${currentPadding + scrollbarWidth}px`;
  }
  root.style.overscrollBehaviorY = "none";
  root.style.scrollBehavior = "auto";

  let unlocked = false;
  return () => {
    if (unlocked) return;
    unlocked = true;
    Object.assign(body.style, previousBodyStyles);
    root.style.scrollBehavior = "auto";
    if (window.scrollX !== scrollX || window.scrollY !== scrollY) window.scrollTo(scrollX, scrollY);
    Object.assign(root.style, previousRootStyles);
  };
}
