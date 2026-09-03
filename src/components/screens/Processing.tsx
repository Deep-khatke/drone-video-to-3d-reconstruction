import { STAGE_LABEL, STAGE_ORDER, type CaptureQuality, type ProcessingStage, type StageState } from '../../types';
import { CaptureQualityCard } from './CaptureQualityCard';

interface Props {
  currentStage: ProcessingStage;
  failed?: { title: string; detail: string; cause?: string; suggestion?: string };
  capture?: CaptureQuality | null;
}

function stateFor(stage: ProcessingStage, current: ProcessingStage, failed: boolean): StageState {
  const currentIdx = STAGE_ORDER.indexOf(current);
  const stageIdx = STAGE_ORDER.indexOf(stage);
  if (failed && stageIdx === currentIdx) return 'failed';
  if (stageIdx < currentIdx) return 'completed';
  if (stageIdx === currentIdx) return 'processing';
  return 'pending';
}

const ICON: Record<StageState, string> = {
  completed: '✓',
  processing: '●',
  pending: '○',
  failed: '✕',
};

const COLOR: Record<StageState, string> = {
  completed: 'text-[var(--ok)]',
  processing: 'text-[var(--amber)]',
  pending: 'text-[var(--muted-dim)]',
  failed: 'text-[var(--err)]',
};

export function Processing({ currentStage, failed, capture }: Props) {
  const isFailed = !!failed;

  return (
    <div className="h-full w-full flex flex-col items-center justify-center px-6">
      <div className="w-full max-w-xl">
        <div className="mono text-xs tracking-[0.3em] text-[var(--muted)] mb-2">STEP 2 OF 2</div>
        <h2 className="text-2xl font-semibold mb-8">
          {isFailed ? 'Reconstruction Failed' : 'Building Digital Twin'}
        </h2>

        <div className="border border-[var(--line)] bg-[var(--panel)] rounded-sm divide-y divide-[var(--line)]">
          {STAGE_ORDER.map((stage) => {
            const state = stateFor(stage, currentStage, isFailed);
            return (
              <div key={stage} className="flex items-center gap-4 px-5 py-4">
                <span className={`mono text-lg w-5 text-center ${COLOR[state]}`}>{ICON[state]}</span>
                <div className="flex-1">
                  <div className={`text-sm ${state === 'pending' ? 'text-[var(--muted-dim)]' : 'text-[var(--text)]'}`}>
                    {STAGE_LABEL[stage]}
                  </div>
                  {state === 'processing' && (
                    <div className="mono text-xs text-[var(--amber)] mt-0.5">Status: Processing…</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {!isFailed && (
          <div className="relative mt-6 h-1 bg-[var(--panel-raised)] overflow-hidden rounded-full">
            <div className="progress-sweep absolute inset-0" />
          </div>
        )}

        {capture && <CaptureQualityCard capture={capture} />}

        {isFailed && failed && (
          <div className="mt-6 border border-[var(--err)]/40 bg-[var(--err)]/5 rounded-sm p-5">
            <div className="mono text-xs tracking-widest text-[var(--err)] mb-2">{failed.title}</div>
            <p className="text-sm text-[var(--text)]">{failed.detail}</p>
            {failed.cause && (
              <p className="text-sm text-[var(--muted)] mt-2">
                <span className="text-[var(--muted)]">Possible cause: </span>{failed.cause}
              </p>
            )}
            {failed.suggestion && (
              <p className="text-sm text-[var(--muted)] mt-1">
                <span className="text-[var(--muted)]">Try: </span>{failed.suggestion}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
