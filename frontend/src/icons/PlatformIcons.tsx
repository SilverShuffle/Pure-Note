import type { IconProps } from ".";
import { iconSizeVariants } from ".";

export const LinkedInIcon = ({ size }: IconProps) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.8}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={iconSizeVariants[size]}
    aria-hidden="true"
  >
    <rect x="3" y="3" width="18" height="18" rx="3" />
    <path d="M8 11v6M8 7v.01M12 17v-6m0 2.5c0-3.5 5-3.5 5 0V17" />
  </svg>
);
export const ThreadsIcon = ({ size }: IconProps) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.8}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={iconSizeVariants[size]}
    aria-hidden="true"
  >
    <path d="M16 12a4 4 0 1 1-4-4c3 0 5 2 5 5s-2 3-2.5 1.5M16 12v1c0 6-4 8-4 8a9 9 0 1 1 8-12" />
  </svg>
);
export const SnapchatIcon = ({ size }: IconProps) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.8}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={iconSizeVariants[size]}
    aria-hidden="true"
  >
    <path d="M12 3c3 0 5 2 5 5v3l3 1-3 2c1 2 2 3 4 3-1 2-3 1-4 2s-3 2-5 2-4-1-5-2-3 0-4-2c2 0 3-1 4-3l-3-2 3-1V8c0-3 2-5 5-5z" />
  </svg>
);
