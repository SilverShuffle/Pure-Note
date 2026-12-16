"use client";

import { ChevronDown } from "lucide-react";
import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/cn";

const fieldBase =
  "w-full rounded-xl border border-line bg-surface text-[15px] text-ink outline-none " +
  "placeholder:text-ink-soft/80 transition-colors hover:border-ink-soft " +
  "focus:border-brand focus:ring-1 focus:ring-brand disabled:opacity-60";

type Tone = "muted" | "success" | "danger";
const toneClass: Record<Tone, string> = {
  muted: "text-ink-soft",
  success: "text-success",
  danger: "text-danger",
};

function FieldShell({
  label,
  hint,
  tone = "muted",
  children,
}: {
  label?: string;
  hint?: ReactNode;
  tone?: Tone;
  children: ReactNode;
}) {
  return (
    <label className="block text-left">
      {label && <span className="mb-1.5 block text-sm font-medium text-ink">{label}</span>}
      {children}
      {hint && <span className={cn("mt-1.5 block text-xs", toneClass[tone])}>{hint}</span>}
    </label>
  );
}

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "className"> {
  label?: string;
  icon?: ReactNode;
  trailing?: ReactNode;
  hint?: ReactNode;
  tone?: Tone;
  className?: string;
}

export function TextField({
  label,
  icon,
  trailing,
  hint,
  tone,
  className,
  ...rest
}: TextFieldProps) {
  return (
    <FieldShell label={label} hint={hint} tone={tone}>
      <span className="relative block">
        {icon && (
          <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-ink-soft [&>svg]:size-[18px]">
            {icon}
          </span>
        )}
        <input
          {...rest}
          className={cn(
            fieldBase,
            "h-12",
            icon ? "pl-11" : "pl-4",
            trailing ? "pr-12" : "pr-4",
            className,
          )}
        />
        {trailing && (
          <span className="absolute inset-y-0 right-2 flex items-center">{trailing}</span>
        )}
      </span>
    </FieldShell>
  );
}

interface TextAreaProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "className"> {
  label?: string;
  hint?: ReactNode;
}

export function TextArea({ label, hint, ...rest }: TextAreaProps) {
  return (
    <FieldShell label={label} hint={hint}>
      <textarea {...rest} className={cn(fieldBase, "min-h-24 resize-y px-4 py-3")} />
    </FieldShell>
  );
}

interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "className"> {
  label?: string;
}

export function SelectField({ label, children, ...rest }: SelectFieldProps) {
  return (
    <FieldShell label={label}>
      <span className="relative block">
        <select
          {...rest}
          className={cn(
            fieldBase,
            "h-12 appearance-none pl-4 pr-10",
            rest.value === "" && "text-ink-soft/80",
          )}
        >
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 size-[18px] -translate-y-1/2 text-ink-soft" />
      </span>
    </FieldShell>
  );
}

/** Small round icon button used inside fields (e.g. show/hide password). */
export const iconButtonClass =
  "inline-flex size-9 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-tonal hover:text-ink";
