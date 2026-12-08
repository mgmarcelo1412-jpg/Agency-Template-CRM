"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

/** Measures an element's width and keeps it updated, so SVG charts can draw at real pixel size. */
export function useElementWidth<T extends HTMLElement>(): [RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setWidth(Math.floor(el.getBoundingClientRect().width));
    update();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return [ref, width];
}

/** Round a maximum up to a tidy axis value (1, 2, 5 times a power of ten). */
export function niceMax(value: number): number {
  if (value <= 0) return 1;
  const exp = Math.pow(10, Math.floor(Math.log10(value)));
  const f = value / exp;
  const nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
  return nf * exp;
}

export function niceRange(min: number, max: number): [number, number] {
  const hi = max > 0 ? niceMax(max) : 0;
  const lo = min < 0 ? -niceMax(-min) : 0;
  return hi === lo ? [lo, lo + 1] : [lo, hi];
}
