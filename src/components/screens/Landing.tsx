interface Props {
  onCreateProject: () => void;
}

export function Landing({ onCreateProject }: Props) {
  return (
    <div className="h-full w-full flex flex-col items-center justify-center relative overflow-hidden">
      <div className="absolute inset-0 viewer-grid opacity-40" />
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[var(--void)]" />

      <div className="relative z-10 flex flex-col items-center text-center px-6">
        <div className="mono text-xs tracking-[0.35em] text-[var(--amber)] mb-6 flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--amber)] status-dot-live" />
          SINGLE-PASS RECONSTRUCTION ENGINE
        </div>

        <h1 className="mono font-bold text-6xl md:text-7xl tracking-tight text-[var(--text)]">
          DRISHTI<span className="text-[var(--amber)]">-3D</span>
        </h1>

        <p className="mt-5 text-lg text-[var(--muted)] max-w-xl leading-relaxed">
          Single-pass drone video, in. An accurate, interactive 3D digital twin, out.
        </p>

        <div className="mt-3 mono text-sm text-[var(--muted-dim)] flex items-center gap-3">
          <span>UPLOAD</span>
          <span className="text-[var(--amber-dim)]">→</span>
          <span>RECONSTRUCT</span>
          <span className="text-[var(--amber-dim)]">→</span>
          <span>INSPECT</span>
        </div>

        <button
          onClick={onCreateProject}
          className="mt-12 group relative px-8 py-3.5 bg-[var(--amber)] text-black font-semibold text-sm tracking-wide hover:brightness-110 transition"
        >
          Create New Project
          <span className="ml-2 inline-block transition-transform group-hover:translate-x-1">→</span>
        </button>

        <div className="mt-16 grid grid-cols-3 gap-10 mono text-xs text-[var(--muted)]">
          <div className="text-center">
            <div className="text-[var(--text)] text-xl font-semibold">1</div>
            <div className="mt-1 tracking-wide">VIDEO PASS</div>
          </div>
          <div className="text-center border-x border-[var(--line)] px-10">
            <div className="text-[var(--text)] text-xl font-semibold">GLB</div>
            <div className="mt-1 tracking-wide">DIGITAL TWIN</div>
          </div>
          <div className="text-center">
            <div className="text-[var(--text)] text-xl font-semibold">AI</div>
            <div className="mt-1 tracking-wide">SEMANTIC LAYERS</div>
          </div>
        </div>
      </div>
    </div>
  );
}
