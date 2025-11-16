import * as THREE from 'three';

export const LightingPresets = {
  morning: {
    background: 0xf0f4da,
    fog: { color: 0xf0f4da, near: 90, far: 440 },
    hemi: { sky: 0xfff5dd, ground: 0xaec3a9, intensity: 1.1 },
    ambient: { color: 0xfff2dd, intensity: 0.45 },
    dir: { color: 0xffe4b0, intensity: 0.4, pos: new THREE.Vector3(45, 70, 15) },
    exposure: 0.98
  },
  afternoon: {
    background: 0xfff1cc,
    fog: { color: 0xfff1cc, near: 80, far: 420 },
    hemi: { sky: 0xfff3cc, ground: 0xc8c08e, intensity: 1.1 },
    ambient: { color: 0xfff2cc, intensity: 0.26 },
    dir: { color: 0xffd27a, intensity: 1.8, pos: new THREE.Vector3(50, 80, 20) },
    exposure: 1.02
  },
  dusk: {
    background: 0xffc38a,
    fog: { color: 0xffc38a, near: 60, far: 360 },
    hemi: { sky: 0xffcaa0, ground: 0x6b4d33, intensity: 0.8 },
    ambient: { color: 0xffc9a3, intensity: 0.2 },
    dir: { color: 0xff8c3a, intensity: 1.4, pos: new THREE.Vector3(-40, 40, -30) },
    exposure: 0.96
  },
  night: {
    background: 0x141c2f,
    fog: { color: 0x141c2f, near: 70, far: 360 },
    hemi: { sky: 0x3a5a8c, ground: 0x151a22, intensity: 1.15 },
    ambient: { color: 0x88aaff, intensity: 0.22 },
    dir: { color: 0xcfe2ff, intensity: 1.25, pos: new THREE.Vector3(30, 60, -40) },
    exposure: 1.12
  }
};

export function presetForCity(cityKey) {
  const k = (cityKey || '').toLowerCase();
  if (k.includes('cordoba') || k.includes('córdoba') || k.includes('capital')) return 'morning';
  if (k.includes('punilla')) return 'night';
  if (k.includes('carlos') || k.includes('paz')) return 'dusk';
  return 'afternoon';
}

function removeManagedLights(root) {
  if (!root) return;
  const toRemove = [];
  root.traverse((obj) => {
    if (obj.isLight && obj.userData && obj.userData._lightingManaged) {
      toRemove.push(obj);
    }
  });
  toRemove.forEach(l => l.parent && l.parent.remove(l));
}

export function setupLighting({ scene, overlayScene, renderer, ground, presetKey = 'afternoon' }) {
  const p = LightingPresets[presetKey] || LightingPresets.afternoon;

  if (renderer) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = p.exposure;
  }

  if (scene) {
    scene.background = new THREE.Color(p.background);
    scene.fog = new THREE.Fog(p.fog.color, p.fog.near, p.fog.far);
  }

  if (ground && ground.material && ground.material.color) {
    const groundColors = {
      morning: 0x9dcd9d,
      afternoon: 0x8fbf8f,
      dusk: 0x6a7d6a,
      night: 0x3a4652
    };
    const gCol = groundColors[presetKey] || groundColors.afternoon;
    ground.material.color.setHex(gCol);
    ground.receiveShadow = true;
  }

  removeManagedLights(scene);
  removeManagedLights(overlayScene);

  if (scene) {
    const hemi = new THREE.HemisphereLight(p.hemi.sky, p.hemi.ground, p.hemi.intensity);
    hemi.position.set(0, 80, 0);
    hemi.userData._lightingManaged = true;
    scene.add(hemi);

    const dir = new THREE.DirectionalLight(p.dir.color, p.dir.intensity);
    dir.position.copy(p.dir.pos);
    dir.castShadow = true;
    dir.shadow.mapSize.set(2048, 2048);
    const cam = dir.shadow.camera;
    cam.left = -140; cam.right = 140; cam.top = 140; cam.bottom = -140; cam.near = 1; cam.far = 420;
    dir.userData._lightingManaged = true;
    scene.add(dir);

    const amb = new THREE.AmbientLight(p.ambient.color, p.ambient.intensity);
    amb.userData._lightingManaged = true;
    scene.add(amb);
  }

  if (overlayScene) {
    const oHemi = new THREE.HemisphereLight(p.hemi.sky, p.hemi.ground, Math.min(1.5, p.hemi.intensity + 0.2));
    oHemi.position.set(0, 80, 0);
    oHemi.userData._lightingManaged = true;
    overlayScene.add(oHemi);

    const oDir = new THREE.DirectionalLight(p.dir.color, Math.min(2.0, p.dir.intensity + 0.2));
    oDir.position.copy(p.dir.pos);
    oDir.castShadow = false;
    oDir.userData._lightingManaged = true;
    overlayScene.add(oDir);

    const oAmb = new THREE.AmbientLight(p.ambient.color, Math.min(0.5, p.ambient.intensity + 0.1));
    oAmb.userData._lightingManaged = true;
    overlayScene.add(oAmb);
  }
}

// removed unused default export
