import { useEffect, useRef, useState } from 'react';
import { Landing } from './components/screens/Landing';
import { Upload } from './components/screens/Upload';
import { Processing } from './components/screens/Processing';
import { DigitalTwin } from './components/screens/DigitalTwin';
import { DEMO_ANALYTICS, DEMO_OBJECTS, DEMO_PROJECT } from './data/demoData';
import { STAGE_ORDER, type ProcessingStage } from './types';

// No live backend is wired into this environment, so demo mode drives the
// full journey (Section 21). Point VITE_API_BASE_URL at a real backend and
// flip this to false to use src/lib/api.ts instead.
const DEMO_MODE = true;

type Screen = 'landing' | 'upload' | 'processing' | 'twin';

const STAGE_DURATION_MS = 900;

function App() {
  const [screen, setScreen] = useState<Screen>('landing');
  const [stageIndex, setStageIndex] = useState(0);
  const timer = useRef<number | null>(null);

  const startProcessing = () => {
    setStageIndex(0);
    setScreen('processing');
  };

  useEffect(() => {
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

  const currentStage: ProcessingStage = STAGE_ORDER[Math.min(stageIndex, STAGE_ORDER.length - 1)];

  return (
    <div className="h-screen w-screen bg-[var(--void)] text-[var(--text)] overflow-hidden">
      {screen === 'landing' && <Landing onCreateProject={() => setScreen('upload')} />}

      {screen === 'upload' && <Upload onVideoReady={() => startProcessing()} />}

      {screen === 'processing' && <Processing currentStage={currentStage} />}

      {screen === 'twin' && (
        <DigitalTwin
          projectName={DEMO_PROJECT.name}
          demoMode={DEMO_MODE}
          modelUrl={DEMO_PROJECT.model_url}
          objects={DEMO_OBJECTS}
          analytics={DEMO_ANALYTICS}
        />
      )}
    </div>
  );
}

export default App;
