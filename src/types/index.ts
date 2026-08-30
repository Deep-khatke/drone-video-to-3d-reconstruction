// ---- Project status schema (Section 18) ----
export type ProjectStatus =
  | 'CREATED'
  | 'UPLOADING'
  | 'PROCESSING'
  | 'COMPLETED'
  | 'FAILED';

export type ProcessingStage =
  | 'VIDEO_ANALYSIS'
  | 'FRAME_SELECTION'
  | 'RECONSTRUCTION'
  | 'SEMANTIC_ANALYSIS'
  | 'FINALIZATION';

export type StageState = 'pending' | 'processing' | 'completed' | 'failed';

export interface ProjectStatusResponse {
  project_id: string;
  status: ProjectStatus;
  stage: ProcessingStage | null;
  progress: number | null; // usually null — stage-based, not %-based (Section 18)
  error?: {
    title: string;
    detail: string;
    cause?: string;
    suggestion?: string;
  };
}

export const STAGE_ORDER: ProcessingStage[] = [
  'VIDEO_ANALYSIS',
  'FRAME_SELECTION',
  'RECONSTRUCTION',
  'SEMANTIC_ANALYSIS',
  'FINALIZATION',
];

export const STAGE_LABEL: Record<ProcessingStage, string> = {
  VIDEO_ANALYSIS: 'Video uploaded',
  FRAME_SELECTION: 'Frame extraction & quality analysis',
  RECONSTRUCTION: '3D reconstruction',
  SEMANTIC_ANALYSIS: 'Semantic analysis',
  FINALIZATION: 'Digital twin generation',
};

// ---- Semantic objects (Section 13) ----
export type SemanticCategory = 'Vehicle' | 'Building' | 'Person' | 'Vegetation';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface SemanticObject {
  id: string;
  class: string;
  category: SemanticCategory;
  confidence: number; // 0..1
  observations: number;
  estimated_3d_position: Vec3 | null; // null → "3D Association: Unavailable"
}

// ---- Analytics schema (Section 19) ----
export interface AnalyticsResponse {
  input_images: number;
  registered_images: number;
  registration_rate: number; // percent, e.g. 95.45
  sparse_points: number;
  dense_points: number;
  objects: number;
  vehicles: number;
  buildings: number;
  people: number;
  vegetation: number;
  average_detection_confidence: number; // 0..1
  processing_time_seconds?: number;
}

export interface Project {
  project_id: string;
  name: string;
  created_at: string;
  model_url: string | null;
}

export const CATEGORY_COLOR: Record<SemanticCategory, string> = {
  Vehicle: 'var(--cat-vehicle)',
  Building: 'var(--cat-building)',
  Person: 'var(--cat-person)',
  Vegetation: 'var(--cat-vegetation)',
};

export const CATEGORY_LAYER_LABEL: Record<SemanticCategory, string> = {
  Vehicle: 'Vehicles',
  Building: 'Buildings',
  Person: 'People',
  Vegetation: 'Vegetation',
};
