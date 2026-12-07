"use client";

import { useState, type ChangeEvent } from "react";

type FieldEvent = ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>;

/** Tiny controlled-form helper. All values are strings (or booleans) until the form is submitted. */
export function useForm<T extends Record<string, string | boolean>>(initial: T) {
  const [values, setValues] = useState<T>(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof T, string>>>({});

  const bind = (key: keyof T & string) => ({
    value: values[key] as string,
    onChange: (event: FieldEvent) => {
      const value = event.target.value;
      setValues((v) => ({ ...v, [key]: value }));
      setErrors((e) => (e[key] ? { ...e, [key]: undefined } : e));
    },
  });

  const set = <K extends keyof T>(key: K, value: T[K]) => setValues((v) => ({ ...v, [key]: value }));

  return { values, errors, setErrors, bind, set };
}

/** Parse a form number. Returns `null` when the text is empty or not a finite number. */
export function toNumber(text: string): number | null {
  if (text.trim() === "") return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}

export function isEmail(text: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text);
}
