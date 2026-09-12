"use client";

import { useEffect, useState } from "react";

function abbreviate(value: string) {
  return value.replace(".", "").slice(0, 3);
}

function stampFor(now: Date) {
  const weekday = abbreviate(
    new Intl.DateTimeFormat("es-VE", { weekday: "short" }).format(now),
  );
  const day = new Intl.DateTimeFormat("es-VE", { day: "2-digit" }).format(now);
  const month = abbreviate(
    new Intl.DateTimeFormat("es-VE", { month: "short" }).format(now),
  );
  const time = new Intl.DateTimeFormat("es-VE", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(now);

  return {
    date: `${weekday} ${day} ${month} ${now.getFullYear()}`.toUpperCase(),
    shortDate: `${weekday} ${day} ${month}`.toUpperCase(),
    time,
  };
}

/**
 * Rendered client-side only: the server and the browser sit in different
 * timezones, so painting a timestamp during SSR would mismatch on hydration.
 */
export function ShellClock({
  show = "full",
  className,
}: {
  show?: "full" | "shortDate" | "time";
  className?: string;
}) {
  const [stamp, setStamp] = useState<ReturnType<typeof stampFor> | null>(null);

  useEffect(() => {
    const tick = () => setStamp(stampFor(new Date()));
    tick();
    const timer = window.setInterval(tick, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  if (!stamp) {
    return <span className={className} aria-hidden />;
  }

  const text =
    show === "time"
      ? stamp.time
      : show === "shortDate"
        ? stamp.shortDate
        : `${stamp.date} · ${stamp.time}`;

  return <span className={className}>{text}</span>;
}
