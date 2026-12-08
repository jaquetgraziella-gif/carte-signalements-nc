const NAV = [
  { href: "#carte", label: "Carte" },
  { href: "#registre", label: "Registre" },
  { href: "#chiffres", label: "Chiffres" },
  { href: "#citer", label: "Citer" },
  { href: "#signaler", label: "Signaler" },
  { href: "#methode", label: "Méthode" },
];

export function ServiceBar() {
  return (
    <div className="fixed inset-x-0 top-0 z-50 h-[52px] border-b border-ink/15 bg-paper/92 backdrop-blur-sm">
      <div className="mx-auto flex h-full max-w-[1600px] items-center gap-4 px-4 sm:px-8">
        <a href="#top" className="group flex shrink-0 items-center gap-2.5">
          <svg viewBox="0 0 32 32" className="h-6 w-6" aria-hidden="true">
            <circle cx="16" cy="16" r="14.2" fill="none" stroke="#10222e" strokeWidth="1.1" />
            <path d="M16 1.8 L19.4 12.6 L30.2 16 L19.4 19.4 L16 30.2 L12.6 19.4 L1.8 16 L12.6 12.6 Z" fill="#10222e" />
            <circle cx="16" cy="16" r="3.4" fill="#f2ede3" stroke="#c6371f" strokeWidth="1.6" />
          </svg>
          <span className="lbl text-[11px] leading-none">
            Registre<span className="text-vermillon"> NC</span>
          </span>
        </a>

        <span className="hidden h-4 w-px bg-ink/20 sm:block" />

        <nav className="hidden flex-1 items-center gap-5 lg:flex">
          {NAV.map((n) => (
            <a
              key={n.href}
              href={n.href}
              className="lbl text-[10px] text-ink/65 transition-colors hover:text-vermillon focus-visible:text-vermillon"
            >
              {n.label}
            </a>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-3 lg:ml-0">
          <span className="lbl hidden text-[10px] text-ink/50 sm:inline">
            Nouvelle-Calédonie · 22°16′S 166°27′E
          </span>
          <span className="flex items-center gap-1.5 border border-ink/20 px-2 py-1">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-encre opacity-70" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-encre" />
            </span>
            <span className="lbl text-[9px] text-ink/70">Ouvert</span>
          </span>
        </div>
      </div>
    </div>
  );
}
