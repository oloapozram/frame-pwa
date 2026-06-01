"use client";

import { ReactNode } from "react";

interface FormFieldProps {
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  children: ReactNode;
}

export default function FormField({ label, htmlFor, required, hint, children }: FormFieldProps) {
  return (
    <div className="space-y-1">
      <label
        htmlFor={htmlFor}
        className="font-display tracking-widest text-xs text-stone-400 uppercase block"
      >
        {label}
        {required && <span className="text-brand ml-1">*</span>}
      </label>
      {children}
      {hint && (
        <p className="font-mono text-xs text-stone-500 leading-relaxed">{hint}</p>
      )}
    </div>
  );
}
