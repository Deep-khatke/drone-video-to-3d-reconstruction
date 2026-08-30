import sys
from unittest.mock import MagicMock

# Mock out unavailable dependencies
sys.modules['pycolmap'] = MagicMock()
sys.modules['open3d'] = MagicMock()

from reconstruction.interface import ReconstructionEngine
from reconstruction.schemas import ReconstructionConfig

print("Testing Reconstruction Mock Mode...")
engine = ReconstructionEngine(ReconstructionConfig(use_mock_reconstruction=True))
result = engine.process(
    frames_directory='unused',
    project_id='demo_001',
)
print(f"Reconstruction Mock Mode Status: {result.status}")
print(f"Reconstruction Mock Mode Model Path: {result.model}")

from code_person_4_ai.interface import AIProcessor
# wait, code person 4 ai is in 'code person 4/ai' which is not a valid python module path.
