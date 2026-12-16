"use client";

import type { ReactElement } from "react";
import { cn } from "@/lib/cn";

interface FeatureCardProps {
  title: string;
  text: string;
  icon: ReactElement;
  onClick?: () => void;
  className?: string;
}

export const FeatureCard = ({ title, text, icon, onClick, className }: FeatureCardProps) => {
  return (
    <div
      onClick={onClick}
      className={cn(
        "rounded-[2rem] bg-page p-8 transition-colors",
        className,
        onClick && "cursor-pointer hover:bg-tonal",
      )}
    >
      <div className="mb-10 text-brand [&>svg]:size-8">
        {icon}
      </div>
      <h3 className="text-2xl font-semibold tracking-tight text-ink">{title}</h3>
      <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">{text}</p>
    </div>
  );
};
