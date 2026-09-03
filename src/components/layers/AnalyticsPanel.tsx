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
  const ms = analytics.metric_scale;
  const conf = analytics.confidence;
  const dm = analytics.dynamic_masking;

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

      {ms && (
        <div>
          <div className="mono text-[11px] tracking-[0.2em] text-[var(--muted)] mb-2">
            METRIC ACCURACY {ms.is_synthetic_gps && <span className="text-[var(--warn)]">· SYNTHETIC GPS</span>}
          </div>
          <div className="border-t border-[var(--line)] pt-1">
            <Row label="Scale (m / unit)" value={ms.metres_per_unit.toFixed(3)} />
            <Row label="GPS alignment RMS" value={`${ms.rms_error_m.toFixed(2)} m`} />
            {ms.anchor_lat != null && ms.anchor_lon != null && (
              <Row label="Geo-anchor" value={`${ms.anchor_lat.toFixed(4)}, ${ms.anchor_lon.toFixed(4)}`} />
            )}
          </div>
        </div>
      )}

      {conf && (
        <div>
          <div className="mono text-[11px] tracking-[0.2em] text-[var(--muted)] mb-2">CONFIDENCE &amp; COVERAGE</div>
          <div className="border-t border-[var(--line)] pt-1">
            <Row label="Overall confidence" value={`${Math.round(conf.overall_confidence * 100)}%`} />
            <Row label="Coverage" value={`${Math.round(conf.coverage_score * 100)}%`} />
            <div className="flex h-2 rounded overflow-hidden my-2">
              <div style={{ width: `${conf.high_conf_fraction * 100}%`, background: 'var(--ok)' }} title="high" />
              <div style={{ width: `${conf.medium_conf_fraction * 100}%`, background: 'var(--warn)' }} title="medium" />
              <div style={{ width: `${conf.low_conf_fraction * 100}%`, background: 'var(--err)' }} title="low" />
            </div>
            <Row label="Weak regions flagged" value={`${conf.weak_region_count}`} />
          </div>
          {conf.notes && <p className="text-[10px] text-[var(--muted-dim)] mt-1 leading-snug">{conf.notes}</p>}
        </div>
      )}

      {dm && (
        <div>
          <div className="mono text-[11px] tracking-[0.2em] text-[var(--muted)] mb-2">DYNAMIC OBJECT MASKING</div>
          <div className="border-t border-[var(--line)] pt-1">
            <Row label="Dynamic detections" value={`${dm.dynamic_detections}`} />
            <Row label="Frames masked" value={`${dm.images_masked}/${dm.total_images}`} />
            <Row label="Pixels excluded" value={`${(dm.mean_masked_fraction * 100).toFixed(1)}%`} />
          </div>
        </div>
      )}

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
