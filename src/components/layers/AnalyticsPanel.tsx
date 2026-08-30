import type { AnalyticsResponse } from '../../types';

interface Props {
  analytics: AnalyticsResponse;
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between py-1">
      <span className="text-xs text-[var(--muted)]">{label}</span>
      <span className="mono text-sm text-[var(--text)]">{value}</span>
    </div>
  );
}

function fmt(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return `${n}`;
}

export function AnalyticsPanel({ analytics }: Props) {
  return (
    <div className="space-y-5">
      <div>
        <div className="mono text-[11px] tracking-[0.2em] text-[var(--muted)] mb-2">RECONSTRUCTION</div>
        <div className="border-t border-[var(--line)] pt-1">
          <Row label="Input images" value={`${analytics.input_images}`} />
          <Row label="Registered" value={`${analytics.registered_images}`} />
          <Row label="Registration rate" value={`${analytics.registration_rate.toFixed(1)}%`} />
          <Row label="Sparse points" value={fmt(analytics.sparse_points)} />
          <Row label="Dense points" value={fmt(analytics.dense_points)} />
        </div>
      </div>

      <div>
        <div className="mono text-[11px] tracking-[0.2em] text-[var(--muted)] mb-2">AI ANALYSIS</div>
        <div className="border-t border-[var(--line)] pt-1">
          <Row label="Objects" value={`${analytics.objects}`} />
          <Row label="Vehicles" value={`${analytics.vehicles}`} />
          <Row label="Buildings" value={`${analytics.buildings}`} />
          <Row label="People" value={`${analytics.people}`} />
          <Row label="Vegetation" value={`${analytics.vegetation}`} />
          <Row label="Avg. detection confidence" value={`${Math.round(analytics.average_detection_confidence * 100)}%`} />
        </div>
      </div>
    </div>
  );
}
