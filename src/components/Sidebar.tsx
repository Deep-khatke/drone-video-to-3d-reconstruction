import type { AnalyticsResponse, SemanticCategory } from '../types';
import { LayersPanel } from './layers/LayersPanel';
import { AnalyticsPanel } from './layers/AnalyticsPanel';

interface Props {
  analytics: AnalyticsResponse;
  visibleCategories: Set<SemanticCategory>;
  onToggleCategory: (cat: SemanticCategory) => void;
  onExport: () => void;
}

export function Sidebar({ analytics, visibleCategories, onToggleCategory, onExport }: Props) {
  const counts: Record<SemanticCategory, number> = {
    Vehicle: analytics.vehicles,
    Building: analytics.buildings,
    Person: analytics.people,
    Vegetation: analytics.vegetation,
  };

  return (
    <aside className="w-72 flex-shrink-0 border-r border-[var(--line)] bg-[var(--panel)] flex flex-col overflow-y-auto">
      <div className="p-4 space-y-6 flex-1">
        <LayersPanel visible={visibleCategories} counts={counts} onToggle={onToggleCategory} />
        <AnalyticsPanel analytics={analytics} />
      </div>

      <div className="p-4 border-t border-[var(--line)] space-y-2">
        <button
          onClick={onExport}
          className="w-full text-left px-3 py-2 text-sm border border-[var(--line-bright)] hover:border-[var(--amber)] hover:text-[var(--amber)] transition-colors"
        >
          Export 3D Model
        </button>
      </div>
    </aside>
  );
}
