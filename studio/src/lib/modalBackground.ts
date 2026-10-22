type Background = {
  hasAttribute: (name: string) => boolean;
  getAttribute: (name: string) => string | null;
  setAttribute: (name: string, value: string) => void;
  removeAttribute: (name: string) => void;
  toggleAttribute: (name: string, force: boolean) => boolean;
};

/** Nested dialogs can unmount in either order; restore only after the last one. */
export const createModalBackground = () => {
  let count = 0;
  let restore: (() => void) | undefined;
  return (root: Background, supportsInert: boolean): (() => void) => {
    if (count === 0) {
      const wasInert = root.hasAttribute("inert");
      const wasHidden = root.getAttribute("aria-hidden");
      restore = () => {
        root.toggleAttribute("inert", wasInert);
        if (wasHidden === null) root.removeAttribute("aria-hidden");
        else root.setAttribute("aria-hidden", wasHidden);
      };
      if (supportsInert) root.setAttribute("inert", "");
      else root.setAttribute("aria-hidden", "true");
    }
    count += 1;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      count -= 1;
      if (count === 0) {
        restore?.();
        restore = undefined;
      }
    };
  };
};

export const acquireModalBackground = createModalBackground();
