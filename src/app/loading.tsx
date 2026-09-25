import { copy } from "@/lib/copy";

/** Matches `app/icon.svg` — notebook mark on Baynote green. */
function BaynoteMark({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden
    >
      <rect width="32" height="32" fill="#445427" />
      <rect x="6" y="6" width="4" height="20" fill="#fbf8f1" />
      <rect
        x="10"
        y="6"
        width="16"
        height="20"
        fill="none"
        stroke="#fbf8f1"
        strokeWidth="2"
      />
      <line x1="13" y1="12" x2="22" y2="12" stroke="#fbf8f1" strokeWidth="2" />
      <line x1="13" y1="16" x2="22" y2="16" stroke="#fbf8f1" strokeWidth="2" />
      <line x1="13" y1="20" x2="19" y2="20" stroke="#fbf8f1" strokeWidth="2" />
    </svg>
  );
}

/**
 * Root loading: brand + circular progress only.
 * Avoids PageSkeleton layout shift against real app chrome.
 */
export default function Loading() {
  return (
    <div
      className="flex min-h-dvh flex-1 flex-col items-center justify-center gap-8 bg-backdrop px-4"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="flex flex-col items-center gap-4">
        <BaynoteMark className="size-16 shadow-sm" />
        <p className="font-display text-2xl uppercase tracking-[0.12em] text-foreground">
          {copy.appName}
        </p>
      </div>

      <div className="relative size-10" aria-hidden>
        <div className="absolute inset-0 rounded-full border-2 border-border" />
        <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-foreground" />
      </div>

      <span className="sr-only">{copy.common.loading}</span>
    </div>
  );
}
