import { useEffect, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

interface Props {
  url: string;
  onFramed?: (box: THREE.Box3) => void;
}

// Loads model.glb, then re-centers it on its own bounding box rather than
// trusting the exported origin (Section 8: "Do not assume the model origin
// is correct").
export function GLBModel({ url, onFramed }: Props) {
  const { scene } = useGLTF(url);

  const centered = useMemo(() => {
    const clone = scene.clone(true);
    const box = new THREE.Box3().setFromObject(clone);
    const center = box.getCenter(new THREE.Vector3());
    clone.position.sub(center);
    return { clone, box };
  }, [scene]);

  useEffect(() => {
    onFramed?.(centered.box);
  }, [centered, onFramed]);

  return <primitive object={centered.clone} />;
}

useGLTF.preload;
