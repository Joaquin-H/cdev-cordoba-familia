import * as THREE from 'three';
import { loadGLTF } from './loader.js';

export const placements = {
  async poi(THREERef, scene, cell, props = {}, env = {}) {
    const size = Math.min(cell.halfW, cell.halfD) * 0.6;
    const h = 2.2;
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(size * 0.25, h, size * 0.25),
      new THREE.MeshStandardMaterial({ color: 0x2266ff, roughness: 0.6, metalness: 0.15 })
    );
    m.position.set(cell.cx, h / 2, cell.cz);
    m.userData = {
      id: props.id || `poi_${cell.i}_${cell.j}`,
      name: props.name || 'Punto Turístico',
      info: props.info || '-',
      dialogIndex: 0,
      visited: false,
      repeat: props.repeat !== undefined ? !!props.repeat : false,
      _queued: false,
      photos: Array.isArray(props.photos) ? props.photos : null,
      dialogueKey: (typeof props.dialogueKey === 'string' ? props.dialogueKey : undefined)
    };
    
    if (props.dialog && Array.isArray(props.dialog)) {
      m.userData.dialog = props.dialog;
    } else {
      m.userData.dialog = [
        { speaker: 'Guía', text: `Este es ${m.userData.name}.`, side: 'left' },
        { speaker: 'Hijo', text: '¡Qué interesante!', side: 'right' }
      ];
    }
    scene.add(m);
    return {
      meshes: [m],
      asBuildings: [{ mesh: m, halfSize: new THREE.Vector2((size * 0.25)/2, (size * 0.25)/2), i: cell.i, j: cell.j }],
      landmarks: [m]
    };
  },

  
  async roundabout(THREERef, scene, cell, props = {}, env = {}) {
    const streetWidth = env.streetWidth || 5;
    const inner = Math.max(1.0, (typeof props.inner === 'number' ? props.inner : 4));
    const width = Math.max(2.5, (typeof props.width === 'number' ? props.width : 5));
    const ringIn = Math.min(cell.halfW, cell.halfD) - width - 0.5;
    const innerR = Math.max(1.0, Math.min(ringIn, inner));
    const outerR = innerR + width;

    const ringGeo = new THREE.RingGeometry(innerR, outerR, 64);
    const ringMat = new THREE.MeshLambertMaterial({ color: 0x252525, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(cell.cx, 0.015, cell.cz);
  ring.receiveShadow = true;
    scene.add(ring);

    
    const laneRingIn = innerR + width * 0.5 - 0.08;
    const laneRingOut = innerR + width * 0.5 + 0.08;
    const laneRingGeo = new THREE.RingGeometry(laneRingIn, laneRingOut, 64);
    const laneMat = new THREE.MeshBasicMaterial({ color: 0xeeeeee, side: THREE.DoubleSide });
  const laneRing = new THREE.Mesh(laneRingGeo, laneMat);
    laneRing.rotation.x = -Math.PI / 2;
    laneRing.position.set(cell.cx, 0.016, cell.cz);
    scene.add(laneRing);

    const connLen = Math.min(cell.halfW, cell.halfD) - innerR;
    const connW = Math.max(2.5, streetWidth * 0.9);
    const connectorGeo = new THREE.PlaneGeometry(connW, connLen);
    const makeConn = (x, z, rot) => {
      const m = new THREE.Mesh(connectorGeo, new THREE.MeshStandardMaterial({ color: 0x3f3f3f, roughness: 0.7, metalness: 0.05 }));
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = rot;
      m.position.set(x, 0.016, z);
      m.receiveShadow = true;
      scene.add(m);
      return m;
    };
    const m1 = makeConn(cell.cx, cell.cz - innerR - connLen / 2, 0);
    const m2 = makeConn(cell.cx, cell.cz + innerR + connLen / 2, 0);
    const m3 = makeConn(cell.cx - innerR - connLen / 2, cell.cz, Math.PI / 2);
    const m4 = makeConn(cell.cx + innerR + connLen / 2, cell.cz, Math.PI / 2);

    
    const DASH_LEN = 0.6, DASH_GAP = 1.4, DASH_W = 0.16;
    const dashMat = laneMat;
    const addVerticalDashes = (x, zCenter, length) => {
      const y = 0.0175;
      const dashGeo = new THREE.PlaneGeometry(DASH_W, DASH_LEN);
      const startZ = zCenter - length/2 + DASH_LEN/2;
      const endZ = zCenter + length/2 - DASH_LEN/2;
      for (let z = startZ; z <= endZ; z += (DASH_LEN + DASH_GAP)){
        const d = new THREE.Mesh(dashGeo, dashMat);
        d.rotation.x = -Math.PI/2;
        d.position.set(x, y, z);
        scene.add(d);
      }
    };
    const addHorizontalDashes = (xCenter, z, length) => {
      const y = 0.0175;
      const dashGeo = new THREE.PlaneGeometry(DASH_LEN, DASH_W);
      const startX = xCenter - length/2 + DASH_LEN/2;
      const endX = xCenter + length/2 - DASH_LEN/2;
      for (let x = startX; x <= endX; x += (DASH_LEN + DASH_GAP)){
        const d = new THREE.Mesh(dashGeo, dashMat);
        d.rotation.x = -Math.PI/2;
        d.position.set(x, y, z);
        scene.add(d);
      }
    };
    addVerticalDashes(cell.cx, cell.cz - innerR - 0, connLen);
    addVerticalDashes(cell.cx, cell.cz + innerR + 0, connLen);
    addHorizontalDashes(cell.cx - innerR - 0, cell.cz, connLen);
    addHorizontalDashes(cell.cx + innerR + 0, cell.cz, connLen);

    return { meshes: [ring, laneRing, m1, m2, m3, m4] };
  },

  
  async autopista(THREERef, scene, cell, props = {}, env = {}) {
    const streetWidth = env.streetWidth || 5;
    const orient = (props.orientation === 'horizontal' || props.orientation === 'vertical') ? props.orientation : 'auto';
    const widthFactor = Math.max(1.5, props.widthFactor || 2.0);
  const mat = new THREE.MeshStandardMaterial({ color: 0x3a3a3a, roughness: 0.7, metalness: 0.05 });
  const laneMat = new THREE.MeshBasicMaterial({ color: 0xeeeeee });
  const DASH_LEN = 0.6, DASH_GAP = 1.4, DASH_W = 0.16;
    const horizontal = orient === 'horizontal' || (orient === 'auto' && cell.w >= cell.d);
    if (horizontal) {
      
      const wX = cell.w + streetWidth * 1.2;
      const wZ = Math.max(streetWidth * widthFactor, cell.d * 0.7);
      const g = new THREE.PlaneGeometry(wX, wZ);
  const m = new THREE.Mesh(g, mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(cell.cx, 0.013, cell.cz);
  m.receiveShadow = true;
      scene.add(m);
      
      const y = 0.0135;
      const dashGeo = new THREE.PlaneGeometry(DASH_LEN, DASH_W);
      const startX = cell.cx - wX/2 + DASH_LEN/2;
      const endX = cell.cx + wX/2 - DASH_LEN/2;
      for (let x = startX; x <= endX; x += (DASH_LEN + DASH_GAP)){
        const d = new THREE.Mesh(dashGeo, laneMat);
        d.rotation.x = -Math.PI/2;
        d.position.set(x, y + 0.0005, cell.cz);
        scene.add(d);
      }
      return { meshes: [m] };
    } else {
      const wX = Math.max(streetWidth * widthFactor, cell.w * 0.7);
      const wZ = cell.d + streetWidth * 1.2;
      const g = new THREE.PlaneGeometry(wX, wZ);
  const m = new THREE.Mesh(g, mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(cell.cx, 0.013, cell.cz);
  m.receiveShadow = true;
      scene.add(m);
      const y = 0.0135;
      const dashGeo = new THREE.PlaneGeometry(DASH_W, DASH_LEN);
      const startZ = cell.cz - wZ/2 + DASH_LEN/2;
      const endZ = cell.cz + wZ/2 - DASH_LEN/2;
      for (let z = startZ; z <= endZ; z += (DASH_LEN + DASH_GAP)){
        const d = new THREE.Mesh(dashGeo, laneMat);
        d.rotation.x = -Math.PI/2;
        d.position.set(cell.cx, y + 0.0005, z);
        scene.add(d);
      }
      return { meshes: [m] };
    }
  },

  
  async gltf(THREERef, scene, cell, props = {}, env = {}) {
    const url = props.url;
    if (!url) return null;

    let obj;
    try {
      
  
  const fitTo = (props.fitTo === 'max' || props.fitTo === 'width' || props.fitTo === 'depth') ? props.fitTo : 'min';
  let fitBase = Math.min(cell.w, cell.d);
  if (fitTo === 'max') fitBase = Math.max(cell.w, cell.d);
  else if (fitTo === 'width') fitBase = cell.w;
  else if (fitTo === 'depth') fitBase = cell.d;
  const defaultTarget = fitBase * 0.985;
      let computedTarget = (typeof props.targetSize === 'number') ? props.targetSize : defaultTarget;
      if (typeof props.targetSizeMultiplier === 'number') computedTarget = computedTarget * props.targetSizeMultiplier;
      obj = await loadGLTF(url, {
        targetSize: computedTarget,
        rotationY: props.rotationY || 0,
        rotationZ: props.rotationZ || 0
      });
    } catch (e) {
      console.warn('[template:gltf] no se pudo cargar', url, e);
      return null;
    }
    if (!obj) return null;
    if (props.scale && obj.scale) obj.scale.setScalar(props.scale);
    const y = (typeof props.y === 'number') ? props.y : 0;
    
    obj.position.set(cell.cx, y, cell.cz);

    
    if (typeof props.color === 'number') {
      try {
        const tint = new THREE.Color(props.color);
        obj.traverse((m) => {
          if (!m.isMesh || !m.material) return;
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          for (const mm of mats) {
            if (!mm) continue;
            
            if (mm.emissive && typeof mm.emissive.set === 'function') {
              const e = tint.clone().multiplyScalar(0.22);
              mm.emissive.set(e);
            }
            try { mm.needsUpdate = true; } catch(_) {}
          }
        });
      } catch (_) {}
    }

  
    let box = new THREE.Box3().setFromObject(obj);
    const size = new THREE.Vector3(); box.getSize(size);
    if (props.fitWithinCell) {
      try {
        const margin = 0.985;
        const maxW = cell.w * margin;
        const maxD = cell.d * margin;
        const s = Math.min(maxW / Math.max(size.x, 1e-6), maxD / Math.max(size.z, 1e-6));
        const adjust = Math.min(s, 1.0);
        if (adjust > 0 && adjust !== 1) {
          obj.scale.multiplyScalar(adjust);
          box.setFromObject(obj); box.getSize(size);
        }
      } catch(_) {}
    }
    const halfX = Math.max(0.5, size.x / 2);
    const halfZ = Math.max(0.5, size.z / 2);

    
    try {
      const bboxCenter = new THREE.Vector3();
      box.getCenter(bboxCenter);
      const dxCenter = bboxCenter.x - cell.cx;
      const dzCenter = bboxCenter.z - cell.cz;
      if (Math.abs(dxCenter) > 0.01 || Math.abs(dzCenter) > 0.01) {
        obj.position.x -= dxCenter;
        obj.position.z -= dzCenter;
        box.setFromObject(obj); box.getSize(size);
      }
    } catch (_) {}

    
    try {
      const minY = box.min.y;
      const desiredMin = 0.02;
      if (minY < desiredMin) {
        obj.position.y += (desiredMin - minY);
        box.setFromObject(obj); box.getSize(size);
      }
    } catch (_) {}

    
    if (props.expandLot) {
      try {
        const w = Math.max(size.x + 0.5, cell.w);
        const d = Math.max(size.z + 0.5, cell.d);
        const g = new THREE.PlaneGeometry(w, d);
        const mat = new THREE.MeshLambertMaterial({ color: 0xdddddd });
        const lot = new THREE.Mesh(g, mat);
        lot.rotation.x = -Math.PI / 2;
        lot.position.set(cell.cx, 0.02, cell.cz);
        lot.renderOrder = 20000;
        lot.userData._placementHelper = 'expandLot';
        scene.add(lot);
      } catch(_) {}
    }

    
    try {
      const dump = [];
      obj.traverse((m) => {
        if (!m.isMesh) return;
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        const matInfo = mats.map((mm) => ({
          type: mm ? mm.type : null,
          transparent: mm ? !!mm.transparent : null,
          opacity: mm && typeof mm.opacity === 'number' ? mm.opacity : null,
          side: mm && mm.side !== undefined ? mm.side : null,
          color: mm && mm.color ? mm.color.getHexString() : null,
          depthWrite: mm ? !!mm.depthWrite : null,
          colorWrite: mm ? !!mm.colorWrite : null,
          stencilWrite: mm ? !!mm.stencilWrite : null
        }));
        dump.push({ name: m.name || '(unnamed)', visible: !!m.visible, layers: m.layers.mask, renderOrder: m.renderOrder, mat: matInfo });
      });
    } catch (e) {
      console.warn('[placement:gltf] debug dump failed', e);
    }

    
    try {
      obj.traverse((m) => {
        if (!m.isMesh) return;
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mm of mats) {
          if (!mm) continue;
          let changed = false;
          if (mm.colorWrite === false) { mm.colorWrite = true; changed = true; }
          if (mm.depthWrite === false) { mm.depthWrite = true; changed = true; }
          if (typeof mm.opacity === 'number' && mm.opacity === 0) { mm.opacity = 1.0; mm.transparent = false; changed = true; }
          if (typeof mm.alphaTest === 'number' && mm.alphaTest >= 1.0) { mm.alphaTest = 0; changed = true; }
          if (changed) {
            try { mm.needsUpdate = true; } catch(_) {}
            
          }
        }
        
        try { m.visible = true; m.frustumCulled = false; } catch(_) {}
      });
    } catch (_) {}

    
    try {
      const applyStencil = (node) => {
        const mats = Array.isArray(node.material) ? node.material : (node.material ? [node.material] : []);
        for (const m of mats) {
          if (!m) continue;
          m.stencilWrite = true;
          m.stencilRef = 1;
          m.stencilFunc = THREE.NotEqualStencilFunc;
          m.stencilMask = 0xff;
          m.stencilFail = THREE.KeepStencilOp;
          m.stencilZFail = THREE.KeepStencilOp;
          m.stencilZPass = THREE.KeepStencilOp;
        }
        if (node.children && node.children.length) {
          for (const ch of node.children) applyStencil(ch);
        }
      };
      applyStencil(obj);
    } catch (e) { console.warn('[placement:gltf] failed to apply stencil', e); }

    
    try { scene.add(obj); } catch (_) { console.warn('[placement:gltf] failed scene.add(obj)'); }

    
    let halfSize = new THREE.Vector2(size.x / 2, size.z / 2);
    if (typeof props.colliderScale === 'number' && isFinite(props.colliderScale) && props.colliderScale > 0) {
      halfSize.multiplyScalar(props.colliderScale);
    }    const asBuildings = [{ mesh: obj, halfSize: halfSize, i: cell.i, j: cell.j }];
    const landmarks = [];
    
    if (props.interaction || props.interactionReach) {
      try {
        const streetW = (env && env.streetWidth) ? env.streetWidth : 5;
        const extraHalfX = cell.halfW + streetW * 0.5;
        const extraHalfZ = cell.halfD + streetW * 0.5;
        const interactionObj = new THREE.Object3D();
        
        interactionObj.position.set(cell.cx, 0, cell.cz);
        interactionObj.userData = interactionObj.userData || {};
        interactionObj.userData.isCollider = true;
        interactionObj.userData.colliderType = 'landmarkInteraction';
        interactionObj.userData.id = props.id || `poi_${cell.i}_${cell.j}`;
        
        obj.userData = obj.userData || {};
        obj.userData._interactionHalf = new THREE.Vector2(extraHalfX, extraHalfZ);
        obj.userData._interactionCollider = interactionObj;
        
        scene.add(interactionObj);
      } catch (_) {}
    }
    
    if (props.interaction || props.interactionReach) {
      try {
        const borderW = cell.w + 0.2;
        const borderD = cell.d + 0.2;
        const boxGeo = new THREE.BoxGeometry(borderW, 0.02, borderD);
        const edges = new THREE.EdgesGeometry(boxGeo);
  const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: (props.borderColor || 0xffcc33) }));
  line.position.set(0, 0.06, 0);
  line.visible = false;
  obj.add(line);
  obj.userData = obj.userData || {};
  obj.userData._interactionBorder = line;
      } catch (_) {}

      
      try {
        const markerRadius = 2.2;
        const markerGeo = new THREE.CircleGeometry(markerRadius, 32);
        const markerMat = new THREE.MeshBasicMaterial({ 
          color: 0xff2244, 
          transparent: true, 
          opacity: 0.75,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        const marker = new THREE.Mesh(markerGeo, markerMat);
        marker.rotation.x = -Math.PI / 2;
        
        let markerPos;
        if (props.markerOffset && typeof props.markerOffset.x === 'number' && typeof props.markerOffset.z === 'number') {
          
          markerPos = new THREE.Vector3(props.markerOffset.x, 0.03, props.markerOffset.z);
        } else {
          
          const rotY = (typeof props.rotationY === 'number') ? props.rotationY : 0;
          const forward = new THREE.Vector3(0, 0, 1);
          forward.applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
          const distanceFromCenter = Math.max(size.x, size.z) / 2 + 3.5;
          markerPos = new THREE.Vector3(cell.cx, 0.03, cell.cz);
          markerPos.add(forward.multiplyScalar(distanceFromCenter));
        }
        
        marker.position.copy(markerPos);
        marker.renderOrder = 10002;
        
        scene.add(marker);
        
        obj.userData._interactionMarker = marker;
        obj.userData._markerRadius = markerRadius;
      } catch (e) { console.warn('[placement:gltf] failed to create interaction marker', e); }
    }
    if (props.landmark || props.id) {
      obj.userData = {
        ...(obj.userData || {}),
        id: props.id || `poi_${cell.i}_${cell.j}`,
        name: props.name || 'Punto Turístico',
        info: props.info || '-',
        dialogIndex: 0,
        visited: false,
        repeat: !!props.repeat,
        _queued: false,
        photos: Array.isArray(props.photos) ? props.photos : null,
        dialogueKey: (typeof props.dialogueKey === 'string' ? props.dialogueKey : (obj.userData && obj.userData.dialogueKey))
      };
      landmarks.push(obj);
    }
    return { meshes: [obj], asBuildings, landmarks };
  }
};

export default placements;