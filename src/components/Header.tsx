import { useEffect, useState } from 'react';

interface Props {
  projectName: string;
  demoMode: boolean;
}

export function Header({ projectName, demoMode }: Props) {
  const [clock, setClock] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <header className="h-14 flex items-center justify-between px-5 border-b border-[var(--line)] bg-[var(--panel)]">
      <div className="flex items-center gap-4">
        <span className="mono font-bold text-sm tracking-wide">
          DRISHTI<span className="text-[var(--amber)]">-3D</span>
        </span>
        <span className="w-px h-4 bg-[var(--line)]" />
        <span className="mono text-xs text-[var(--muted)]">Project: {projectName}</span>
      </div>

      <div className="flex items-center gap-5 mono text-[11px] text-[var(--muted)]">
        {demoMode && (
          <span className="flex items-center gap-1.5 text-[var(--amber)]">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--amber)] status-dot-live" />
            DEMO MODE
          </span>
        )}
        <span>{clock.toLocaleTimeString([], { hour12: false })}</span>
      </div>
    </header>
  );
}
