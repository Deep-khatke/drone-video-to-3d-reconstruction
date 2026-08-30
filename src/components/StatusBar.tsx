import type { AnalyticsResponse } from '../types';

interface Props {
  analytics: AnalyticsResponse;
}

function qualityLabel(rate: number): { label: string; color: string } {
  if (rate >= 90) return { label: 'GOOD', color: 'var(--ok)' };
  if (rate >= 70) return { label: 'FAIR', color: 'var(--warn)' };
  return { label: 'POOR', color: 'var(--err)' };
}

export function StatusBar({ analytics }: Props) {
  const quality = qualityLabel(analytics.registration_rate);

  return (
    <footer className="h-10 flex items-center gap-8 px-5 border-t border-[var(--line)] bg-[var(--panel)] mono text-xs">
      <span className="flex items-center gap-2">
        <span className="text-[var(--muted)]">Reconstruction:</span>
        <span style={{ color: quality.color }}>{quality.label}</span>
      </span>
      <span className="flex items-center gap-2">
        <span className="text-[var(--muted)]">Registration:</span>
        <span className="text-[var(--text)]">{analytics.registration_rate.toFixed(1)}%</span>
      </span>
      <span className="flex items-center gap-2">
        <span className="text-[var(--muted)]">AI:</span>
        <span className="text-[var(--ok)]">READY</span>
      </span>
      <span className="ml-auto text-[var(--muted-dim)]">
        {analytics.objects} objects · {analytics.input_images} images
      </span>
    </footer>
  );
}
