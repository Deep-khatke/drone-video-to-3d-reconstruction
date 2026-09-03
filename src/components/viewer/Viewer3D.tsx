import { Suspense, useCallback, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { DemoScene } from './DemoScene';
import { GLBModel } from './GLBModel';
import type { SemanticCategory, SemanticObject } from '../../types';

interface Props {
  modelUrl: string | null; // null → render the procedural demo scene
  objects: SemanticObject[];
  visibleCategories: Set<SemanticCategory>;
  selectedId: string | null;
  onSelect: (obj: SemanticObject) => void;
  measuring?: boolean;
  onMeasurePoint?: (p: THREE.Vector3) => void;
}

const DEFAULT_CAMERA: [number, number, number] = [11, 9, 12];

function Loader() {
  return (
    <mesh>
      <sphereGeometry args={[0.001]} />
      <meshBasicMaterial />
    </mesh>
  );
}

export function Viewer3D({ modelUrl, objects, visibleCategories, selectedId, onSelect, measuring, onMeasurePoint }: Props) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const resetCamera = useCallback(() => {
    controlsRef.current?.reset();
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen?.();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.();
      setIsFullscreen(false);
    }
  }, []);

  const handleFramed = useCallback((box: THREE.Box3) => {
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z, 1);
    const dist = maxDim * 1.6;
    controlsRef.current?.object.position.set(dist, dist * 0.7, dist);
    controlsRef.current?.update();
  }, []);

  return (
    <div ref={containerRef} className="relative h-full w-full viewer-grid bg-[var(--void)]">
      <Canvas shadows dpr={[1, 2]} onError={() => setLoadError('Failed to load model.glb')}>
        <PerspectiveCamera makeDefault position={DEFAULT_CAMERA} fov={45} />
        <OrbitControls
          ref={controlsRef}
          makeDefault
          enableDamping
          dampingFactor={0.08}
          target={[0, 1, 0]}
        />

        {/* Section 9 — simple, professional lighting; no PBR pipeline */}
        <hemisphereLight args={['#cfe8ff', '#1a1f24', 0.8]} />
        <directionalLight
          position={[10, 14, 6]}
          intensity={1.4}
          castShadow
          shadow-mapSize={[2048, 2048]}
        />
        <ambientLight intensity={0.15} />

        <Suspense fallback={<Loader />}>
          {modelUrl ? (
            <group
              onPointerDown={(e) => {
                if (measuring && onMeasurePoint) {
                  e.stopPropagation();
                  onMeasurePoint(e.point.clone());
                }
              }}
            >
              <GLBModel url={modelUrl} onFramed={handleFramed} />
            </group>
          ) : (
            <DemoScene
              objects={objects}
              visibleCategories={visibleCategories}
              selectedId={selectedId}
              onSelect={onSelect}
            />
          )}
        </Suspense>
      </Canvas>

      {/* viewer chrome */}
      <div className="absolute top-4 right-4 flex flex-col gap-2">
        <button
          onClick={resetCamera}
          title="Reset camera"
          className="w-9 h-9 flex items-center justify-center bg-[var(--panel)]/90 border border-[var(--line)] text-[var(--muted)] hover:text-[var(--text)] hover:border-[var(--line-bright)] mono text-xs"
        >
          ⟲
        </button>
        <button
          onClick={toggleFullscreen}
          title="Fullscreen"
          className="w-9 h-9 flex items-center justify-center bg-[var(--panel)]/90 border border-[var(--line)] text-[var(--muted)] hover:text-[var(--text)] hover:border-[var(--line-bright)] mono text-xs"
        >
          {isFullscreen ? '⤡' : '⤢'}
        </button>
      </div>

      <div className="absolute bottom-4 left-4 mono text-[10px] tracking-widest text-[var(--muted-dim)] pointer-events-none">
        LEFT DRAG · ROTATE&nbsp;&nbsp;&nbsp;RIGHT DRAG · PAN&nbsp;&nbsp;&nbsp;SCROLL · ZOOM
      </div>

      {loadError && (
        <div className="absolute inset-0 flex items-center justify-center bg-[var(--void)]/90">
          <div className="border border-[var(--err)]/40 bg-[var(--err)]/5 px-6 py-4 max-w-sm text-center">
            <div className="mono text-xs text-[var(--err)] tracking-widest mb-2">MODEL LOAD FAILED</div>
            <p className="text-sm text-[var(--muted)]">{loadError}</p>
          </div>
        </div>
      )}
    </div>
  );
}
