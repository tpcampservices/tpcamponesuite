import { useEffect, useState } from "react";
import { countdownTo } from "@/lib/campaign.core";

/** Counts down to a fixed UTC instant, so every visitor sees the same AST deadline. */
export function Countdown({ targetMs, label }: { targetMs: number; label: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const c = now === null ? null : countdownTo(targetMs, now);
  const parts: [string, number | undefined][] = [["Days", c?.days], ["Hours", c?.hours], ["Minutes", c?.minutes], ["Seconds", c?.seconds]];
  return (
    <div aria-label={label} role="timer">
      <div className="grid grid-cols-4 gap-2 sm:gap-4">
        {parts.map(([k, v]) => (
          <div key={k} className="rounded-xl border border-primary/25 bg-card/70 px-2 py-4 text-center backdrop-blur-sm sm:px-4">
            <p className="font-display text-3xl font-semibold tabular-nums text-primary sm:text-5xl">{v === undefined ? "--" : String(v).padStart(2, "0")}</p>
            <p className="mt-1 font-mono text-[10px] tracking-widest text-muted-foreground uppercase">{k}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
