import { animate } from "motion/mini";
import { useLayoutEffect, useRef } from "react";

export function useReveal<T extends HTMLElement>(
  kind: "bars" | "panel",
  active = true,
) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const node = ref.current;
    if (
      !node ||
      !active ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const animation =
      kind === "bars"
        ? animate(
            node.querySelectorAll<HTMLElement>("[data-bar]"),
            { transform: ["scaleX(0)", "scaleX(1)"] },
            { duration: 0.36, ease: "easeOut" },
          )
        : animate(
            node,
            {
              opacity: [0, 1],
              transform: ["translateY(-4px)", "translateY(0)"],
            },
            { duration: 0.16, ease: "easeOut" },
          );
    return () => animation.cancel();
  }, [kind, active]);
  return ref;
}
