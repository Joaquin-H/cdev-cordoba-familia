import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
export async function loadGLTF(path, { targetSize = 2.5, rotationY = 0, rotationZ = 0 } = {}) {
  const loader = new GLTFLoader();
  return new Promise((resolve, reject) => {
    loader.load(
      path,
      (gltf) => {
        const root = gltf.scene || gltf.scenes[0];
        
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        box.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z);

        if (maxDim === 0) {
          reject(new Error('Modelo con tamaño 0 (bbox vacío)'));
          return;
        }

        
        const scale = targetSize / maxDim;
        root.scale.setScalar(scale);
        try {
          if (typeof rotationY === 'number' && rotationY !== 0) { root.rotation.y = rotationY; }
          if (typeof rotationZ === 'number' && rotationZ !== 0) { root.rotation.z = rotationZ; }
        } catch(_){ }
        const box2 = new THREE.Box3().setFromObject(root);
        const center = new THREE.Vector3();
        box2.getCenter(center);
        root.position.sub(center);
        box2.setFromObject(root);
        const minY = box2.min.y;
        root.position.y -= minY;

        root.traverse((c) => {
          if (c.isMesh) {
            c.castShadow = true;
            c.receiveShadow = true;
            c.renderOrder = 10;
          }
        });

        resolve(root);
      },
      undefined,
      (err) => {
        reject(err);
      }
    );
  });
}
