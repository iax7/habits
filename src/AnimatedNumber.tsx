import { animate, useMotionValue, useMotionValueEvent, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

export function AnimatedNumber({ value, className = "" }: { value: number; className?: string }) {
  const reduce = useReducedMotion();
  const motionValue = useMotionValue(0);
  const [shown, setShown] = useState(0);

  useMotionValueEvent(motionValue, "change", (latest) => setShown(Math.round(latest)));

  useEffect(() => {
    if (reduce) {
      motionValue.set(value);
      return;
    }
    const controls = animate(motionValue, value, {
      type: "spring",
      stiffness: 170,
      damping: 22,
    });
    return () => controls.stop();
  }, [motionValue, reduce, value]);

  return <span className={`tabular-nums ${className}`}>{reduce ? value : shown}</span>;
}
