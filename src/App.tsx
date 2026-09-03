import { useCallback, useEffect, useRef, useState } from 'react';
import { Landing } from './components/screens/Landing';
import { Upload } from './components/screens/Upload';
import { Processing } from './components/screens/Processing';
import { DigitalTwin } from './components/screens/DigitalTwin';
import { DEMO_ANALYTICS, DEMO_OBJECTS, DEMO_PROJECT } from './data/demoData';
import { api } from './lib/api';
import {
  STAGE_ORDER,
  type AnalyticsResponse,
  type CaptureQuality,
  type ProcessingStage,
  type SemanticObject,
} from './types';

// Demo mode drives the full journey with precomputed data and no backend.
// Set VITE_DEMO_MODE=false (and VITE_API_BASE_URL) to use the real backend
// via src/lib/api.ts. Defaults to demo so the frontend runs standalone.
const DEMO_MODE = (import.meta.env.VITE_DEMO_MODE ?? 'true') !== 'false';

type Screen = 'landing' | 'upload' | 'processing' | 'twin';

const STAGE_DURATION_MS = 900;
const POLL_INTERVAL_MS = 1500;

interface FailureInfo {
  title: string;
  detail: string;
  cause?: string;
  suggestion?: string;
}

function App() {
  const [screen, setScreen] = useState<Screen>('landing');
  const [stageIndex, setStageIndex] = useState(0);
  const [currentStage, setCurrentStage] = useState<ProcessingStage>(STAGE_ORDER[0]);
  const [failure, setFailure] = useState<FailureInfo | null>(null);
  const timer = useRef<number | null>(null);

  // Real-backend result state.
  const [projectName, setProjectName] = useState(DEMO_PROJECT.name);
  const [modelUrl, setModelUrl] = useState<string | null>(DEMO_PROJECT.model_url);
  const [objects, setObjects] = useState<SemanticObject[]>(DEMO_OBJECTS);
  const [analytics, setAnalytics] = useState<AnalyticsResponse>(DEMO_ANALYTICS);
  const [capture, setCapture] = useState<CaptureQuality | null>(null);

  // ---- Demo-mode synthetic stage timer (unchanged behaviour) ----
  useEffect(() => {
    if (DEMO_MODE === false) return;
    if (screen !== 'processing') return;
    if (stageIndex >= STAGE_ORDER.length - 1) {
      const t = window.setTimeout(() => setScreen('twin'), STAGE_DURATION_MS);
      return () => window.clearTimeout(t);
    }
    timer.current = window.setTimeout(() => setStageIndex((i) => i + 1), STAGE_DURATION_MS);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [screen, stageIndex]);

  useEffect(() => {
    setCurrentStage(STAGE_ORDER[Math.min(stageIndex, STAGE_ORDER.length - 1)]);
  }, [stageIndex]);

  // ---- Real backend flow: create -> upload -> poll -> results ----
  const runRealPipeline = useCallback(async (file: File | null) => {
    try {
      setFailure(null);
      setCapture(null);
      setScreen('processing');
      setStageIndex(0);

      const name = `UAV-${new Date().toISOString().slice(0, 10)}`;
      setProjectName(name);
      const { project_id } = await api.createProject(name);

      // Upload the chosen video. A backend can also seed a demo video, so
      // if no file was chosen we still hit upload with an empty placeholder.
      if (file) {
        await api.uploadVideo(project_id, file);
      } else {
        // No file: create a tiny placeholder so the backend has something
        // to accept. The backend runs in mock mode regardless.
        const placeholder = new File([new Uint8Array([0])], 'demo.mp4', { type: 'video/mp4' });
        await api.uploadVideo(project_id, placeholder);
      }

      // Poll status until COMPLETED or FAILED.
      let capFetched = false;
      // eslint-disable-next-line no-constant-condition
      while (true) {
        const status = await api.getStatus(project_id);
        if (status.stage) setCurrentStage(status.stage);

        // Capture quality is available very early (analyzed first). Fetch once.
        if (!capFetched) {
          try {
            const cq = await api.getCapture(project_id);
            setCapture(cq);
            capFetched = true;
          } catch {
            /* not ready yet */
          }
        }

        if (status.status === 'FAILED') {
          setFailure(
            status.error ?? {
              title: 'Processing failed',
              detail: 'The backend reported a failure without details.',
            },
          );
          return;
        }
        if (status.status === 'COMPLETED') break;
        await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
      }

      // Fetch results.
      const [info, sem, ana] = await Promise.all([
        api.getModelInfo(project_id),
        api.getSemantic(project_id),
        api.getAnalytics(project_id),
      ]);
      setModelUrl(info.available ? api.modelFileUrl(project_id) : null);
      setObjects(sem);
      setAnalytics(ana);
      setScreen('twin');
    } catch (err) {
      setFailure({
        title: 'Cannot reach backend',
        detail: err instanceof Error ? err.message : String(err),
        suggestion:
          'Confirm the backend is running and VITE_API_BASE_URL points at it, ' +
          'or unset VITE_DEMO_MODE to use demo mode.',
      });
    }
  }, []);

  const handleVideoReady = (file: File | null) => {
    if (DEMO_MODE) {
      setStageIndex(0);
      setScreen('processing');
    } else {
      void runRealPipeline(file);
    }
  };

  return (
    <div className="h-screen w-screen bg-[var(--void)] text-[var(--text)] overflow-hidden">
      {screen === 'landing' && <Landing onCreateProject={() => setScreen('upload')} />}

      {screen === 'upload' && <Upload onVideoReady={handleVideoReady} />}

      {screen === 'processing' && (
        <Processing currentStage={currentStage} failed={failure ?? undefined} capture={capture} />
      )}

      {screen === 'twin' && (
        <DigitalTwin
          projectName={projectName}
          demoMode={DEMO_MODE}
          modelUrl={modelUrl}
          objects={objects}
          analytics={analytics}
        />
      )}
    </div>
  );
}

export default App;
