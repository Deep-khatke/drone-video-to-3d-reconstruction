import { useState } from 'react';
import { Header } from '../Header';
import { Sidebar } from '../Sidebar';
import { Viewer3D } from '../viewer/Viewer3D';
import { ObjectPanel } from '../ObjectPanel';
import { StatusBar } from '../StatusBar';
import type { AnalyticsResponse, SemanticCategory, SemanticObject } from '../../types';

interface Props {
  projectName: string;
  demoMode: boolean;
  modelUrl: string | null;
  objects: SemanticObject[];
  analytics: AnalyticsResponse;
}

const ALL_CATEGORIES: SemanticCategory[] = ['Vehicle', 'Building', 'Person', 'Vegetation'];

export function DigitalTwin({ projectName, demoMode, modelUrl, objects, analytics }: Props) {
  const [visibleCategories, setVisibleCategories] = useState<Set<SemanticCategory>>(
    () => new Set(ALL_CATEGORIES.filter((c) => c !== 'Person')) // matches Section 5 mockup default (☐ People)
  );
  const [selected, setSelected] = useState<SemanticObject | null>(null);

  const toggleCategory = (cat: SemanticCategory) => {
    setVisibleCategories((prev) => {
      const next = new Set(prev);
      next.has(cat) ? next.delete(cat) : next.add(cat);
      return next;
    });
  };

  return (
    <div className="h-full w-full flex flex-col">
      <Header projectName={projectName} demoMode={demoMode} />

      <div className="flex-1 flex min-h-0">
        <Sidebar
          analytics={analytics}
          visibleCategories={visibleCategories}
          onToggleCategory={toggleCategory}
          onExport={() => window.alert(modelUrl ? `Exporting ${modelUrl}` : 'Demo mode: no real model.glb to export yet.')}
        />

        <main className="flex-1 relative min-w-0">
          <Viewer3D
            modelUrl={modelUrl}
            objects={objects}
            visibleCategories={visibleCategories}
            selectedId={selected?.id ?? null}
            onSelect={setSelected}
          />
          <ObjectPanel object={selected} onClose={() => setSelected(null)} />
        </main>
      </div>

      <StatusBar analytics={analytics} />
    </div>
  );
}
