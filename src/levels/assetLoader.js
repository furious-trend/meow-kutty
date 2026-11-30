import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader, DRACO_GLTF_CONFIG } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

let sharedLoader = null;

export function getGltfLoader() {
  if (sharedLoader) return sharedLoader;
  const draco = new DRACOLoader().setDecoderPath(DRACO_GLTF_CONFIG);
  sharedLoader = new GLTFLoader()
    .setDRACOLoader(draco)
    .setMeshoptDecoder(MeshoptDecoder);
  return sharedLoader;
}

/**
 * Loads an optional GLB from /models/<name>.glb, returning null if not present
 * so procedural stylized furniture can seamlessly take over.
 */
export async function tryLoadModel(url) {
  try {
    const res = await fetch(url, { method: 'HEAD' });
    if (!res.ok) return null;
    const gltf = await getGltfLoader().loadAsync(url);
    return gltf.scene;
  } catch {
    return null;
  }
}
