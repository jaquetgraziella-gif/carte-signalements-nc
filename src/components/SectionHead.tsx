import type { ReactNode } from "react";

type Props = {
  num: string;
  kicker: string;
  title: ReactNode;
  sub?: string;
  tone?: "paper" | "plate";
};

export function SectionHead({ num, kicker, title, sub, tone = "paper" }: Props) {
  const dark = tone === "plate";
  return (
    <div
      className={`grid gap-x-10 gap-y-4 border-t pt-5 md:grid-cols-12 ${
        dark ? "border-paper/25" : "border-ink/25"
      }`}
    >
      <div className="md:col-span-3">
        <div className={`lbl text-[10px] ${dark ? "text-paper/55" : "text-ink/50"}`}>
          <span className={dark ? "text-ocre" : "text-vermillon"}>{num}</span>
          <span className="mx-2 opacity-40">/</span>
          {kicker}
        </div>
      </div>
      <div className="md:col-span-6">
        <h2
          className={`font-display text-[clamp(1.9rem,3.6vw,3.1rem)] leading-[1.02] tracking-[-0.015em] ${
            dark ? "text-paper" : "text-ink"
          }`}
        >
          {title}
        </h2>
      </div>
      <div className="md:col-span-3">
        {sub ? (
          <p
            className={`max-w-[38ch] text-[13.5px] leading-[1.6] ${
              dark ? "text-paper/65" : "text-ink/65"
            }`}
          >
            {sub}
          </p>
        ) : null}
      </div>
    </div>
  );
}
