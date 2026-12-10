"use client";

import type { ReactElement } from "react";
import { cn } from "@/lib/cn";

interface FeatureCardProps {
  title: string;
  text: string;
  icon: ReactElement;
  onClick?: () => void;
}

export const FeatureCard = ({ title, text, icon, onClick }: FeatureCardProps) => {
  return (
    <div
      onClick={onClick}
      className={cn(
        "rounded-3xl border border-line bg-surface p-7 transition-colors",
        onClick && "cursor-pointer hover:bg-tonal",
      )}
    >
      <div className="mb-5 flex size-12 items-center justify-center rounded-2xl bg-brand-tonal text-brand-on-tonal [&>svg]:size-6">
        {icon}
      </div>
      <h3 className="text-xl font-medium text-ink">{title}</h3>
      <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">{text}</p>
    </div>
  );
};
