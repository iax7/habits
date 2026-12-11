import { useEffect, type RefObject } from "react";

/**
 * Pins an open modal dialog to the visual viewport while the on-screen
 * keyboard is open. iOS only shrinks the visual viewport, so a centered
 * dialog otherwise ends up behind the keyboard.
 */
export function useDialogViewport(ref: RefObject<HTMLDialogElement | null>, open: boolean) {
  useEffect(() => {
    const dialog = ref.current;
    const viewport = window.visualViewport;
    if (!dialog || !viewport || !open) return;

    const reset = () => {
      dialog.style.removeProperty("top");
      dialog.style.removeProperty("max-height");
      dialog.style.removeProperty("margin-top");
      dialog.style.removeProperty("margin-bottom");
    };

    const sync = () => {
      if (window.innerHeight - viewport.height < 120) {
        reset();
        return;
      }
      dialog.style.top = `${viewport.offsetTop + 8}px`;
      dialog.style.maxHeight = `${viewport.height - 16}px`;
      dialog.style.marginTop = "0";
      dialog.style.marginBottom = "0";
    };

    sync();
    viewport.addEventListener("resize", sync);
    viewport.addEventListener("scroll", sync);
    return () => {
      viewport.removeEventListener("resize", sync);
      viewport.removeEventListener("scroll", sync);
      reset();
    };
  }, [ref, open]);
}
