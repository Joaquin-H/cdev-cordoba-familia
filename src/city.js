import * as THREE from 'three';
import { loadGLTF } from './loader.js';
import { placements as placementRegistry } from './placements.js';

export async function createCity(
  scene,
  {
    cols = 11,
    rows = 11,
    blockSize = 14,
    altBlockSize = 20,

    streetWidth = 5,
    padding = 1,
    reservedCells = [],
    buildingsPerCell = [3, 4],
    pattern = 'checker',
    addEntryRoad = true,
    entrySide = 'south',
    entryLength = 140,
    addPerimeterRoads = true,
    perimeterWallMargin = 1.7,
    landmarksCount = 0,
    autoReserveLandmarkCells = false,
    landmarkMinSeparationCells = 2,
    landmarkMinFromCenterCells = 1,
    landmarkMaxFromCenterCells = 5,
    cellPlacements = [],
  
  buildingTextures = [],
  buildingTextureSets = [],
    buildingTextureDensity = 0.33,
      cityKey = '',
  } = {}
) {
  const UNIT_BOX = new THREE.BoxGeometry(1,1,1);
  const UNIT_PLANE = new THREE.PlaneGeometry(1,1);
  const buildings = [];
  const landmarks = [];
  const landmarkSpots = [];
  const reservedForLandmarks = [];
  const templateInstances = [];
  const boundaryColliders = [];
  const entryRoadColliders = [];

  const key = (i, j) => `${i},${j}`;
  const reservedSet = new Set(reservedCells.map(c => key(c.i, c.j)));
  if (cellPlacements && cellPlacements.length) {
    for (const p of cellPlacements) {
      const spanCols = Math.max(1, Math.min(cols - p.i, (p.props && Number.isFinite(p.props.spanCols)) ? Math.floor(p.props.spanCols) : 1));
      const spanRows = Math.max(1, Math.min(rows - p.j, (p.props && Number.isFinite(p.props.spanRows)) ? Math.floor(p.props.spanRows) : 1));
      for (let di = 0; di < spanCols; di++) {
        for (let dj = 0; dj < spanRows; dj++) {
          reservedSet.add(key(p.i + di, p.j + dj));
        }
      }
      if (spanCols === 1 && spanRows === 1) {
        reservedSet.add(key(p.i, p.j));
      }
    }
  }
  const reserve = (i, j) => reservedSet.add(key(i, j));
  const isReserved = (i, j) => reservedSet.has(key(i, j));

  const chooseSize = (a, b, cond) => (cond ? b : a);
  const colWidths = Array.from({ length: cols }, (_, i) => {
    switch (pattern) {
      case 'cols':
        return chooseSize(blockSize, altBlockSize, i % 2 === 1);
      case 'random':
        return chooseSize(blockSize, altBlockSize, Math.random() < 0.5);
      case 'checker':
      case 'rows':
      default:
        return chooseSize(blockSize, altBlockSize, i % 2 === 1);
    }
  });

  const rowDepths = Array.from({ length: rows }, (_, j) => {
    switch (pattern) {
      case 'rows':
        return chooseSize(blockSize, altBlockSize, j % 2 === 1);
      case 'random':
        return chooseSize(blockSize, altBlockSize, Math.random() < 0.5);
      case 'checker':
      case 'cols':
      default:
        return chooseSize(blockSize, altBlockSize, j % 2 === 1);
    }
  });

  const sum = (arr) => arr.reduce((a, b) => a + b, 0);
  const totalWidth = sum(colWidths) + streetWidth * (cols - 1);
  const totalDepth = sum(rowDepths) + streetWidth * (rows - 1);

  const colCenters = [];
  {
    let x = -totalWidth / 2;
    for (let i = 0; i < cols; i++) {
      x += colWidths[i] / 2;
      colCenters[i] = x;
      x += colWidths[i] / 2;
      if (i < cols - 1) x += streetWidth;
    }
  }
  const rowCenters = [];
  {
    let z = -totalDepth / 2;
    for (let j = 0; j < rows; j++) {
      z += rowDepths[j] / 2;
      rowCenters[j] = z;
      z += rowDepths[j] / 2;
      if (j < rows - 1) z += streetWidth;
    }
  }

  const cells = [];
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const w = colWidths[i];
      const d = rowDepths[j];
      const cx = colCenters[i];
      const cz = rowCenters[j];
      cells.push({
        i, j, w, d, cx, cz,
        halfW: w / 2,
        halfD: d / 2,
      });
    }
  }

  if (autoReserveLandmarkCells && landmarksCount > 0) {
    const midI = Math.floor(cols / 2);
    const midJ = Math.floor(rows / 2);

    const distCells = (a, b) => Math.abs(a.i - b.i) + Math.abs(a.j - b.j);
    const distFromCenter = (c) => Math.abs(c.i - midI) + Math.abs(c.j - midJ);

    const candidates = cells.filter(c => !isReserved(c.i, c.j));
    const filtered = candidates.filter(c => {
      const d = distFromCenter(c);
      return d >= landmarkMinFromCenterCells && d <= landmarkMaxFromCenterCells;
    });

    for (let tries = 0; tries < 3 && reservedForLandmarks.length < landmarksCount; tries++) {
      filtered.sort(() => Math.random() - 0.5);
      const chosen = [];
      for (const c of filtered) {
        if (chosen.every(x => distCells(x, c) >= landmarkMinSeparationCells)) {
          chosen.push(c);
          if (chosen.length >= landmarksCount) break;
        }
      }
      if (chosen.length > 0) {
        for (const c of chosen) {
          if (!isReserved(c.i, c.j) && reservedForLandmarks.length < landmarksCount) {
            reserve(c.i, c.j);
            reservedForLandmarks.push({ i: c.i, j: c.j });
            landmarkSpots.push(new THREE.Vector3(c.cx, 0, c.cz));
          }
        }
      }
    }
  }

  
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x8a8a8a });
  const lotMat = new THREE.MeshLambertMaterial({ color: 0xdddddd });
  
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x3f3f3f, roughness: 0.7, metalness: 0.05 });
  const roadBorderMat = new THREE.MeshStandardMaterial({ color: 0x6a6a6a, roughness: 0.9, metalness: 0.02 });
  const laneMat = new THREE.MeshBasicMaterial({ color: 0xeeeeee });
  
  const railMetalMat = new THREE.MeshBasicMaterial({ color: 0x9da0a6 });

  const texLoader = new THREE.TextureLoader();
  function resolveAltName(url){
    if (!url) return null;
    
    const base = url.split('/').pop().split('.')[0];
    if (/^textura_edificio_\d+$/i.test(base)) {
      const idx = parseInt(base.replace(/[^0-9]/g, ''), 10);
      if (idx === 1) return 'assets/textures/buildings/brick_diffuse.jpg';
      if (idx === 2) return 'assets/textures/buildings/concrete_diffuse.jpg';
      if (idx === 3) return 'assets/textures/buildings/windows_1_diffuse.jpg';
    }
    return null;
  }
  const loadTexSafe = (url) => new Promise((resolve) => {
    if (!url || typeof url !== 'string') return resolve(null);
    const tryUrl = (u) => texLoader.load(u, tex => { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; resolve(tex); }, undefined, (err) => {
      
      const alt = resolveAltName(url);
      if (alt && alt !== u) {
        texLoader.load(alt, tex => { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; resolve(tex); }, undefined, () => resolve(null));
      } else {
        resolve(null);
      }
    });
    tryUrl(url);
  });
  const loadedTexSets = [];
  try {
    if (buildingTextures && buildingTextures.length) {
      for (const url of buildingTextures) {
        const map = await loadTexSafe(url);
        loadedTexSets.push({ map, normalMap: null, roughnessMap: null });
      }
    } else if (buildingTextureSets && buildingTextureSets.length) {
      for (const s of buildingTextureSets) {
        const [map, normalMap, roughnessMap] = await Promise.all([
          loadTexSafe(s.map),
          loadTexSafe(s.normalMap),
          loadTexSafe(s.roughnessMap)
        ]);
        loadedTexSets.push({ map, normalMap, roughnessMap });
      }
    }
  } catch(_) {}
  try {
    const anyValid = loadedTexSets.some(s => s && s.map);
    if (!anyValid) {
      const def1 = await loadTexSafe('assets/textures/buildings/brick_diffuse.jpg');
      loadedTexSets.push({ map: def1, normalMap: null, roughnessMap: null });
    }
  } catch(_) {}

  function roundedRectShape(w, h, r) {
    const rw = Math.max(0, w - 2*r), rh = Math.max(0, h - 2*r);
    const s = new THREE.Shape();
    s.moveTo(-rw/2, -rh/2 - r);
    s.lineTo(rw/2, -rh/2 - r);
    s.quadraticCurveTo(rw/2 + r, -rh/2 - r, rw/2 + r, -rh/2);
    s.lineTo(rw/2 + r, rh/2);
    s.quadraticCurveTo(rw/2 + r, rh/2 + r, rw/2, rh/2 + r);
    s.lineTo(-rw/2, rh/2 + r);
    s.quadraticCurveTo(-rw/2 - r, rh/2 + r, -rw/2 - r, rh/2);
    s.lineTo(-rw/2 - r, -rh/2);
    s.quadraticCurveTo(-rw/2 - r, -rh/2 - r, -rw/2, -rh/2 - r);
    return s;
  }

  const baseY = 0.004;
  const gridBorderY = 0.0065;
  const GRID_BORDER_W = 0.24;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const w = colWidths[i];
      const d = rowDepths[j];
      const cx = colCenters[i];
      const cz = rowCenters[j];
      const r = Math.min(1.2, Math.min(w, d) * 0.12);
      const shape = roundedRectShape(w, d, r);
  const g = new THREE.ShapeGeometry(shape, 16);
  const m = new THREE.Mesh(g, lotMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(cx, baseY, cz);
  m.receiveShadow = true;
      scene.add(m);

      const outer = roundedRectShape(w + GRID_BORDER_W*2, d + GRID_BORDER_W*2, r + GRID_BORDER_W);
      const innerHole = roundedRectShape(w, d, r);
      outer.holes.push(innerHole);
      const gbGeo = new THREE.ShapeGeometry(outer, 16);
      const gbMesh = new THREE.Mesh(gbGeo, roadBorderMat);
      gbMesh.rotation.x = -Math.PI / 2;
      gbMesh.position.set(cx, gridBorderY, cz);
      gbMesh.receiveShadow = true;
      scene.add(gbMesh);
    }
  }

  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      if (isReserved(i, j)) continue;

      const cellW = colWidths[i];
      const cellD = rowDepths[j];
      const cx = colCenters[i];
      const cz = rowCenters[j];

  
  const insetVar = (0.65 + Math.random() * 0.7);
  const padX = padding * insetVar;
  const padZ = padding * (1.6 - insetVar);
  const wAvail = Math.max(0.5, cellW - padX * 2);
  const dAvail = Math.max(0.5, cellD - padZ * 2);

  const minB = Math.max(1, buildingsPerCell[0] | 0);
  const maxB = Math.max(minB, buildingsPerCell[1] | 0);
  const bias = Math.random() * Math.random();
  const count = Math.min(maxB, Math.max(minB, Math.round(minB + bias * (maxB - minB))));

  const plotGap = Math.max(0.05, Math.min(0.2, streetWidth * 0.08));

      let nx = 1;
      let nz = 1;
      if (count >= 4) {
        nx = 2;
        nz = 2;
      } else if (count === 3) {
        if (wAvail >= dAvail) {
          nx = 3;
          nz = 1;
        } else {
          nx = 1;
          nz = 3;
        }
      }

      const totalGapX = (nx - 1) * plotGap;
      const totalGapZ = (nz - 1) * plotGap;
      const plotW = wAvail / nx - totalGapX / nx;
      const plotD = dAvail / nz - totalGapZ / nz;

      const startLocalX = -wAvail / 2 + plotW / 2;
      const startLocalZ = -dAvail / 2 + plotD / 2;

      let created = 0;
      for (let ix = 0; ix < nx; ix++) {
        for (let iz = 0; iz < nz; iz++) {
          if (created >= count) break;

          const localX = startLocalX + ix * (plotW + plotGap);
          const localZ = startLocalZ + iz * (plotD + plotGap);

          const inset = Math.min(plotW, plotD) * (0.02 + Math.random() * 0.14);
          const bw = Math.max(0.5, plotW - inset);
          const bd = Math.max(0.5, plotD - inset);

          
          const baseH = 2.3 + Math.random() * 0.6;
          const varH = 5.5 + (Math.max(cellW, cellD) - blockSize) * 0.35;
          const shapeBias = (bw * bd) / (plotW * plotD);
          const h = baseH + (0.3 + 0.7 * shapeBias) * (Math.random() * varH);

          const geo = new THREE.BoxGeometry(bw, h, bd);
          const pickSet = loadedTexSets[Math.floor(Math.random() * loadedTexSets.length)] || {};
          const baseMap = pickSet.map;
          const texCache = (createCity._texCache = createCity._texCache || new Map());
          const makeFacadeMat = (wMeters, hMeters) => {
            let tex = null;
            const m = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.04, roughness: 0.86 });
            if (baseMap) {
              const rx = Math.max(1, Math.round(wMeters * buildingTextureDensity));
              const ry = Math.max(1, Math.round(hMeters * buildingTextureDensity));
              const key = `${baseMap.uuid}|${rx}x${ry}`;
              if (texCache.has(key)) {
                tex = texCache.get(key);
              } else {
                tex = baseMap.clone();
                tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
                tex.repeat.set(rx, ry);
                tex.center.set(0.5, 0.5);
                tex.rotation = 0;
                tex.needsUpdate = true;
                texCache.set(key, tex);
              }
              m.map = tex;
            }
            return m;
          };
          const roofBase = new THREE.Color(0x6b6762);
          const roofVar = 0.9 + Math.random() * 0.15;
          const roofCol = roofBase.clone().multiplyScalar(roofVar);
          const roofMat = new THREE.MeshStandardMaterial({ color: roofCol, metalness: 0.02, roughness: 0.95 });
          const bottomMat = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.0, roughness: 1.0 });

          const matRight = makeFacadeMat(bd, h);
          const matLeft  = makeFacadeMat(bd, h);
          const matTop   = roofMat;
          const matBottom= bottomMat;
          const matFront = makeFacadeMat(bw, h);
          const matBack  = makeFacadeMat(bw, h);

          const b = new THREE.Mesh(geo, [matRight, matLeft, matTop, matBottom, matFront, matBack]);
          b.userData.facadeMats = { right: matRight, left: matLeft, front: matFront, back: matBack };
          b.position.set(cx + localX, h / 2, cz + localZ);
          b.castShadow = true;
          b.receiveShadow = true;
          scene.add(b);

          const roofGroup = new THREE.Group();
          try {
            const parapetH = Math.min(0.24, Math.max(0.12, Math.min(h, Math.min(bw, bd)) * 0.04));
            const parapetT = Math.min(0.12, Math.max(0.06, Math.min(bw, bd) * 0.035));
            const yPar = h / 2 + parapetH / 2;
            const parapetMat = new THREE.MeshStandardMaterial({ color: 0x4a4741, roughness: 0.9, metalness: 0.02 });
            const north = new THREE.Mesh(UNIT_BOX, parapetMat);
            north.scale.set(bw, parapetH, parapetT);
            north.position.set(0, yPar, bd/2 - parapetT/2);
            const south = new THREE.Mesh(UNIT_BOX, parapetMat);
            south.scale.set(bw, parapetH, parapetT);
            south.position.set(0, yPar, -bd/2 + parapetT/2);
            const east = new THREE.Mesh(UNIT_BOX, parapetMat);
            east.scale.set(parapetT, parapetH, bd);
            east.position.set(bw/2 - parapetT/2, yPar, 0);
            const west = new THREE.Mesh(UNIT_BOX, parapetMat);
            west.scale.set(parapetT, parapetH, bd);
            west.position.set(-bw/2 + parapetT/2, yPar, 0);
            for (const m of [north, south, east, west]) { m.castShadow = true; m.receiveShadow = true; roofGroup.add(m); }
          } catch(_) {}

          try {
            if (Math.random() < 0.35) {
              const units = (Math.random() < 0.15) ? 2 : 1;
              const margin = Math.max(0.3, Math.min(bw, bd) * 0.12);
              const matHV = new THREE.MeshStandardMaterial({ color: 0x6c6c6c, roughness: 0.8, metalness: 0.05 });
              for (let u = 0; u < units; u++) {
                const hvW = Math.max(0.25, Math.min(0.7, bw * (0.12 + Math.random() * 0.12)));
                const hvD = Math.max(0.22, Math.min(0.6, bd * (0.10 + Math.random() * 0.12)));
                const hvH = Math.max(0.12, 0.28 * (0.7 + Math.random() * 0.6));
                const gx = (Math.random() * (bw - 2*margin - hvW)) - (bw/2 - margin - hvW/2);
                const gz = (Math.random() * (bd - 2*margin - hvD)) - (bd/2 - margin - hvD/2);
                const hv = new THREE.Mesh(UNIT_BOX, matHV);
                hv.scale.set(hvW, hvH, hvD);
                hv.position.set(gx, h/2 + hvH/2 + 0.01, gz);
                hv.castShadow = true; hv.receiveShadow = true;
                roofGroup.add(hv);
              }
            }
          } catch(_) {}
          if (roofGroup.children.length > 0) {
            b.add(roofGroup);
            b.userData.roofGroup = roofGroup;
          }

          try {
            if (Math.random() < 0.15) {
              const group = new THREE.Group();
              const gFront = new THREE.Group();
              const gBack  = new THREE.Group();
              const gRight = new THREE.Group();
              const gLeft  = new THREE.Group();
              const facadeInset = 0.01;
              const winW = Math.max(0.12, Math.min(0.28, bw * 0.12));
              const winH = Math.max(0.14, Math.min(0.32, h * 0.08));
              const cols = Math.max(2, Math.floor(bw / (winW * 2.2)));
              const rows = Math.max(2, Math.floor(h / (winH * 2.8)));
              const matWin = new THREE.MeshBasicMaterial({ color: 0xfff2a1, transparent: true, opacity: 0.85, side: THREE.FrontSide });
              const dummy = new THREE.Object3D();
              const frontTransforms = [];
              const backTransforms  = [];
              const rightTransforms = [];
              const leftTransforms  = [];
              for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                  if (Math.random() < 0.5) continue;
                  const x = -bw/2 + winW/2 + (c + 0.5) * (bw / cols);
                  const y = -h/2 + winH/2 + (r + 1) * (h / (rows + 1));
                  frontTransforms.push({ x, y, z: bd/2 + facadeInset, ry: 0 });
                }
              }
              for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                  if (Math.random() < 0.5) continue;
                  const x = -bw/2 + winW/2 + (c + 0.5) * (bw / cols);
                  const y = -h/2 + winH/2 + (r + 1) * (h / (rows + 1));
                  backTransforms.push({ x, y, z: -bd/2 - facadeInset, ry: Math.PI });
                }
              }
              const cols2 = Math.max(2, Math.floor(bd / (winW * 1.8)));
              for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols2; c++) {
                  if (Math.random() < 0.6) continue;
                  const z = -bd/2 + winW/2 + (c + 0.5) * (bd / cols2);
                  const y = -h/2 + winH/2 + (r + 1) * (h / (rows + 1));
                  rightTransforms.push({ x: bw/2 + facadeInset, y, z, ry: -Math.PI/2 });
                }
              }
              for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols2; c++) {
                  if (Math.random() < 0.6) continue;
                  const z = -bd/2 + winW/2 + (c + 0.5) * (bd / cols2);
                  const y = -h/2 + winH/2 + (r + 1) * (h / (rows + 1));
                  leftTransforms.push({ x: -bw/2 - facadeInset, y, z, ry: Math.PI/2 });
                }
              }
              const makeInstances = (transforms) => {
                if (!transforms.length) return null;
                const inst = new THREE.InstancedMesh(UNIT_PLANE, matWin, transforms.length);
                for (let i = 0; i < transforms.length; i++) {
                  const t = transforms[i];
                  dummy.position.set(t.x, t.y, t.z);
                  dummy.rotation.set(0, t.ry, 0);
                  dummy.scale.set(winW, winH, 1);
                  dummy.updateMatrix();
                  inst.setMatrixAt(i, dummy.matrix);
                }
                inst.instanceMatrix.needsUpdate = true;
                return inst;
              };
              const iFront = makeInstances(frontTransforms); if (iFront) gFront.add(iFront);
              const iBack  = makeInstances(backTransforms);  if (iBack)  gBack.add(iBack);
              const iRight = makeInstances(rightTransforms); if (iRight) gRight.add(iRight);
              const iLeft  = makeInstances(leftTransforms);  if (iLeft)  gLeft.add(iLeft);
              group.add(gFront); group.add(gBack); group.add(gRight); group.add(gLeft);
              group.position.set(0, 0, 0);
              b.add(group);
              b.userData.windowGroups = { front: gFront, back: gBack, right: gRight, left: gLeft };
            }
          } catch(_) {}

          buildings.push({
            mesh: b,
            halfSize: new THREE.Vector2(bw / 2, bd / 2),
            i,
            j,
          });

          created++;
        }
      }
    }
  }

  if (cellPlacements && cellPlacements.length) {
    for (const p of cellPlacements) {
      const c = cells.find(cc => cc.i === p.i && cc.j === p.j);
      if (!c) continue;
      const keyT = String(p.template || '').trim();
      const fn = placementRegistry[keyT];
      if (typeof fn === 'function') {
        try {
          const spanCols = Math.max(1, Math.min(cols - p.i, (p.props && Number.isFinite(p.props.spanCols)) ? Math.floor(p.props.spanCols) : 1));
          const spanRows = Math.max(1, Math.min(rows - p.j, (p.props && Number.isFinite(p.props.spanRows)) ? Math.floor(p.props.spanRows) : 1));

          let cellForPlacement = c;
          if (spanCols > 1 || spanRows > 1) {
            const endI = p.i + spanCols - 1;
            const endJ = p.j + spanRows - 1;
            const left = colCenters[p.i] - colWidths[p.i] / 2;
            const rightLots = colCenters[endI] + colWidths[endI] / 2;
            const bottom = rowCenters[p.j] - rowDepths[p.j] / 2;
            const topLots = rowCenters[endJ] + rowDepths[endJ] / 2;
            const w = (rightLots - left) + streetWidth * (endI - p.i);
            const d = (topLots - bottom) + streetWidth * (endJ - p.j);
            const cx = (left + rightLots) / 2;
            const cz = (bottom + topLots) / 2;
            cellForPlacement = { ...c, w, d, cx, cz, halfW: w / 2, halfD: d / 2 };
            if (p.props && p.props.expandLot === true) {
            } else {
              p.props = { ...(p.props || {}), expandLot: false };
            }
            const maskMat = new THREE.MeshLambertMaterial({ color: 0xdddddd });
            const maskY = 0.02;
            for (let ii = p.i; ii < endI; ii++) {
              const rightEdgeLeftLot = colCenters[ii] + colWidths[ii] / 2;
              const leftEdgeRightLot = colCenters[ii + 1] - colWidths[ii + 1] / 2;
              const xStreetCenter = (rightEdgeLeftLot + leftEdgeRightLot) / 2;
              const geo = new THREE.PlaneGeometry(streetWidth + 0.01, d + 0.02);
              const m = new THREE.Mesh(geo, maskMat);
              m.rotation.x = -Math.PI / 2;
              m.position.set(xStreetCenter, maskY, cz);
              m.renderOrder = 20000;
              scene.add(m);
            }
            for (let jj = p.j; jj < endJ; jj++) {
              const topEdgeBottomRow = rowCenters[jj] + rowDepths[jj] / 2;
              const bottomEdgeTopRow = rowCenters[jj + 1] - rowDepths[jj + 1] / 2;
              const zStreetCenter = (topEdgeBottomRow + bottomEdgeTopRow) / 2;
              const geo = new THREE.PlaneGeometry(w + 0.02, streetWidth + 0.01);
              const m = new THREE.Mesh(geo, maskMat);
              m.rotation.x = -Math.PI / 2;
              m.position.set(cx, maskY, zStreetCenter);
              m.renderOrder = 20000;
              scene.add(m);
            }
            if (!p.props || p.props.fixColliderToCell === undefined) {
              p.props = { ...(p.props || {}), fixColliderToCell: true };
            }
          }

          const inst = await fn(THREE, scene, cellForPlacement, p.props || {}, { streetWidth });
          templateInstances.push({ i: p.i, j: p.j, template: keyT, result: inst });
          if (inst && inst.asBuildings && Array.isArray(inst.asBuildings)) {
            for (const b of inst.asBuildings) buildings.push(b);
          }
          if (inst && inst.landmarks && Array.isArray(inst.landmarks)) {
            for (const lm of inst.landmarks) landmarks.push(lm);
          }
        } catch (e) {
          console.warn('[template] fallo al instanciar', keyT, e);
        }
      }
    }
  }

  
  const roadY = 0.01;

  
  const DASH_LEN = 0.6, DASH_GAP = 1.4, DASH_W = 0.16;
  
  function addHorizontalDecor(zCenter, length, width, xCenter = 0){
    const y = roadY + 0.001;
    const dashGeo = new THREE.PlaneGeometry(DASH_LEN, DASH_W);
    const startX = xCenter - length/2 + DASH_LEN/2;
    const endX = xCenter + length/2 - DASH_LEN/2;
    for (let x = startX; x <= endX; x += (DASH_LEN + DASH_GAP)){
      const d = new THREE.Mesh(dashGeo, laneMat);
      d.rotation.x = -Math.PI/2;
      d.position.set(x, y + 0.0005, zCenter);
      scene.add(d);
    }
  }
  function addVerticalDecor(xCenter, length, width, zCenter = 0){
    const y = roadY + 0.001;
    const dashGeo = new THREE.PlaneGeometry(DASH_W, DASH_LEN);
    const startZ = zCenter - length/2 + DASH_LEN/2;
    const endZ = zCenter + length/2 - DASH_LEN/2;
    for (let z = startZ; z <= endZ; z += (DASH_LEN + DASH_GAP)){
      const d = new THREE.Mesh(dashGeo, laneMat);
      d.rotation.x = -Math.PI/2;
      d.position.set(xCenter, y + 0.0005, z);
      scene.add(d);
    }
  }

  
  const hStreetZs = [];
  {
    let zRunner = -totalDepth / 2;
    for (let j = 0; j < rows - 1; j++) {
      zRunner += rowDepths[j];
      const z = zRunner + streetWidth / 2;
      const geo = new THREE.PlaneGeometry(totalWidth + streetWidth * 2, streetWidth);
  const r = new THREE.Mesh(geo, roadMat);
      r.rotation.x = -Math.PI / 2;
      r.position.set(0, roadY, z);
  r.receiveShadow = true;
      scene.add(r);
      
  addHorizontalDecor(z, totalWidth + streetWidth * 2, streetWidth, 0);
      hStreetZs.push(z);
      zRunner += streetWidth;
    }
  }

  
  const vStreetXs = [];
  {
    let xRunner = -totalWidth / 2;
    for (let i = 0; i < cols - 1; i++) {
      xRunner += colWidths[i];
      const x = xRunner + streetWidth / 2;
      const geo = new THREE.PlaneGeometry(streetWidth, totalDepth + streetWidth * 2);
  const r = new THREE.Mesh(geo, roadMat);
      r.rotation.x = -Math.PI / 2;
      r.position.set(x, roadY, 0);
  r.receiveShadow = true;
      scene.add(r);
  addVerticalDecor(x, totalDepth + streetWidth * 2, streetWidth, 0);
      vStreetXs.push(x);
      xRunner += streetWidth;
    }
  }

  
  const halfW = totalWidth / 2;
  const halfD = totalDepth / 2;
  const bottomZ = -halfD - streetWidth / 2;
  const topZ = halfD + streetWidth / 2;
  const leftX = -halfW - streetWidth / 2;
  const rightX = halfW + streetWidth / 2;

  if (addPerimeterRoads) {
    
    for (const z of [bottomZ, topZ]) {
      const geo = new THREE.PlaneGeometry(totalWidth + streetWidth * 2, streetWidth);
  const r = new THREE.Mesh(geo, roadMat);
      r.rotation.x = -Math.PI / 2;
      r.position.set(0, roadY, z);
  r.receiveShadow = true;
      scene.add(r);
  addHorizontalDecor(z, totalWidth + streetWidth * 2, streetWidth, 0);
    }
    
    for (const x of [leftX, rightX]) {
      const geo = new THREE.PlaneGeometry(streetWidth, totalDepth + streetWidth * 2);
  const r = new THREE.Mesh(geo, roadMat);
      r.rotation.x = -Math.PI / 2;
      r.position.set(x, roadY, 0);
  r.receiveShadow = true;
      scene.add(r);
  addVerticalDecor(x, totalDepth + streetWidth * 2, streetWidth, 0);
    }
  }

  

  
  let playerSpawn = null;
  let playerSpawnYaw = null;
  
  let entryGateCoord = null;
  let entryRoadThickness = null;
  if (addEntryRoad) {
    
    const pickNearest = (arr, target) =>
      arr.length ? arr.reduce((a, b) => (Math.abs(a - target) < Math.abs(b - target) ? a : b)) : 0;

    const roadThickness = Math.max(streetWidth, 4.5);
    entryRoadThickness = roadThickness;

    let spawnX = 0, spawnZ = 0;
    const spawnMargin = 4;

    if (entrySide === 'south') {
      const x = pickNearest(vStreetXs, 0);
      const geo = new THREE.PlaneGeometry(roadThickness, entryLength);
  const r = new THREE.Mesh(geo, roadMat);
      r.rotation.x = -Math.PI / 2;
      r.position.set(x, roadY, bottomZ - entryLength / 2);
  r.receiveShadow = true;
      scene.add(r);
      
  addVerticalDecor(x, entryLength, roadThickness, bottomZ - entryLength / 2);
      entryGateCoord = x;
      spawnX = x;
      spawnZ = bottomZ - entryLength + spawnMargin;
      playerSpawnYaw = 0;
    } else if (entrySide === 'north') {
      const x = pickNearest(vStreetXs, 0);
      const geo = new THREE.PlaneGeometry(roadThickness, entryLength);
  const r = new THREE.Mesh(geo, roadMat);
      r.rotation.x = -Math.PI / 2;
      r.position.set(x, roadY, topZ + entryLength / 2);
  r.receiveShadow = true;
      scene.add(r);
  addVerticalDecor(x, entryLength, roadThickness, topZ + entryLength / 2);
      entryGateCoord = x;
      spawnX = x;
      spawnZ = topZ + entryLength - spawnMargin;
      playerSpawnYaw = Math.PI;
    } else if (entrySide === 'west') {
      const z = pickNearest(hStreetZs, 0);
      const geo = new THREE.PlaneGeometry(entryLength, roadThickness);
  const r = new THREE.Mesh(geo, roadMat);
      r.rotation.x = -Math.PI / 2;
      r.position.set(leftX - entryLength / 2, roadY, z);
  r.receiveShadow = true;
      scene.add(r);
  addHorizontalDecor(z, entryLength, roadThickness, leftX - entryLength / 2);
      entryGateCoord = z;
      spawnZ = z;
      spawnX = leftX - entryLength + spawnMargin;
      playerSpawnYaw = -Math.PI / 2;
    } else if (entrySide === 'east') {
      const z = pickNearest(hStreetZs, 0);
      const geo = new THREE.PlaneGeometry(entryLength, roadThickness);
  const r = new THREE.Mesh(geo, roadMat);
      r.rotation.x = -Math.PI / 2;
      r.position.set(rightX + entryLength / 2, roadY, z);
  r.receiveShadow = true;
      scene.add(r);
  addHorizontalDecor(z, entryLength, roadThickness, rightX + entryLength / 2);
      entryGateCoord = z;
      spawnZ = z;
      spawnX = rightX + entryLength - spawnMargin;
      playerSpawnYaw = Math.PI / 2;
    }

    playerSpawn = new THREE.Vector3(spawnX, 0, spawnZ);

    
  const perimeterMargin = perimeterWallMargin;
  const thickness = 0.5;
    const railThickness = 0.35;
    const gap = (entryRoadThickness ? (entryRoadThickness + 2.0) : (streetWidth + 2.0));

    
    const addHorizontalWall = (zPos, gateX = null) => {
      if (gateX == null) {
        const w = new THREE.Object3D();
        w.position.set(0, 0, zPos);
        w.userData.isCollider = true;
        w.userData.colliderType = 'boundary';
        boundaryColliders.push({ mesh: w, halfSize: new THREE.Vector2(totalWidth / 2 + streetWidth, thickness / 2) });
        return;
      }
      
      const leftHalf = gateX - (-halfW - streetWidth) - gap / 2;
      if (leftHalf > 0) {
        const wL = new THREE.Object3D();
        const centerX = (-halfW - streetWidth) + leftHalf / 2;
        wL.position.set(centerX, 0, zPos);
        wL.userData.isCollider = true;
        wL.userData.colliderType = 'boundary';
        boundaryColliders.push({ mesh: wL, halfSize: new THREE.Vector2(leftHalf / 2, thickness / 2) });
      }
      const rightHalf = (halfW + streetWidth) - (gateX + gap / 2);
      if (rightHalf > 0) {
        const wR = new THREE.Object3D();
        const centerX = (gateX + gap / 2) + rightHalf / 2;
        wR.position.set(centerX, 0, zPos);
        wR.userData.isCollider = true;
        wR.userData.colliderType = 'boundary';
        boundaryColliders.push({ mesh: wR, halfSize: new THREE.Vector2(rightHalf / 2, thickness / 2) });
      }
    };

    const addVerticalWall = (xPos, gateZ = null) => {
      if (gateZ == null) {
        const w = new THREE.Object3D();
        w.position.set(xPos, 0, 0);
        w.userData.isCollider = true;
        w.userData.colliderType = 'boundary';
        boundaryColliders.push({ mesh: w, halfSize: new THREE.Vector2(thickness / 2, totalDepth / 2 + streetWidth) });
        return;
      }
      
      const bottomHalf = gateZ - (-halfD - streetWidth) - gap / 2;
      if (bottomHalf > 0) {
        const wB = new THREE.Object3D();
        const centerZ = (-halfD - streetWidth) + bottomHalf / 2;
        wB.position.set(xPos, 0, centerZ);
        wB.userData.isCollider = true;
        wB.userData.colliderType = 'boundary';
        boundaryColliders.push({ mesh: wB, halfSize: new THREE.Vector2(thickness / 2, bottomHalf / 2) });
      }
      const topHalf = (halfD + streetWidth) - (gateZ + gap / 2);
      if (topHalf > 0) {
        const wT = new THREE.Object3D();
        const centerZ = (gateZ + gap / 2) + topHalf / 2;
        wT.position.set(xPos, 0, centerZ);
        wT.userData.isCollider = true;
        wT.userData.colliderType = 'boundary';
        boundaryColliders.push({ mesh: wT, halfSize: new THREE.Vector2(thickness / 2, topHalf / 2) });
      }
    };

    
    if (addPerimeterRoads) {
      const railInset = streetWidth / 2 + 0.90;
      const outward = 0.0;
      if (entrySide === 'south') addHorizontalWall(bottomZ - railInset - outward, entryGateCoord); else addHorizontalWall(bottomZ - railInset - outward, null);
      if (entrySide === 'north') addHorizontalWall(topZ + railInset + outward,    entryGateCoord); else addHorizontalWall(topZ + railInset + outward,    null);
      if (entrySide === 'west')  addVerticalWall  (leftX  - railInset - outward,  entryGateCoord); else addVerticalWall  (leftX  - railInset - outward,  null);
      if (entrySide === 'east')  addVerticalWall  (rightX + railInset + outward,  entryGateCoord); else addVerticalWall  (rightX + railInset + outward,  null);
    }

    
    try {
      const railHeight = 0.7, railBeamY = 0.55, railBeamT = 0.08, railBeamW = 0.22, postEvery = 5.0;
      const yBase = roadY + 0.02;
  const inset = streetWidth / 2 + 0.90;
      const mkPostsHoriz = (z, xa, xb) => {
        for (let x = xa; x <= xb + 0.001; x += postEvery) {
          const p = new THREE.Mesh(UNIT_BOX, railMetalMat);
          p.scale.set(0.10, railHeight, 0.10);
          p.position.set(x, yBase + railHeight / 2, z);
          scene.add(p);
        }
      };
      const mkPostsVert = (x, za, zb) => {
        for (let z = za; z <= zb + 0.001; z += postEvery) {
          const p = new THREE.Mesh(UNIT_BOX, railMetalMat);
          p.scale.set(0.10, railHeight, 0.10);
          p.position.set(x, yBase + railHeight / 2, z);
          scene.add(p);
        }
      };
      const addHorizWithGate = (z, xFrom, xTo, gateX, gapW) => {
        const halfGap = (gapW || 0) / 2;
        const segs = (gateX == null) ? [[xFrom, xTo]] : [[xFrom, gateX - halfGap], [gateX + halfGap, xTo]];
        for (const [xa, xb] of segs) {
          const length = Math.max(0, xb - xa);
          if (length <= 0.5) continue;
          const beam = new THREE.Mesh(UNIT_BOX, railMetalMat);
          beam.scale.set(length, railBeamT, railBeamW);
          beam.position.set((xa + xb) / 2, yBase + railBeamY, z);
          scene.add(beam);
          mkPostsHoriz(z, xa, xb);
        }
      };
      const addVertWithGate = (x, zFrom, zTo, gateZ, gapW) => {
        const halfGap = (gapW || 0) / 2;
        const segs = (gateZ == null) ? [[zFrom, zTo]] : [[zFrom, gateZ - halfGap], [gateZ + halfGap, zTo]];
        for (const [za, zb] of segs) {
          const length = Math.max(0, zb - za);
          if (length <= 0.5) continue;
          const beam = new THREE.Mesh(UNIT_BOX, railMetalMat);
          beam.scale.set(railBeamW, railBeamT, length);
          beam.position.set(x, yBase + railBeamY, (za + zb) / 2);
          scene.add(beam);
          mkPostsVert(x, za, zb);
        }
      };
      const gapW = (entryRoadThickness ? (entryRoadThickness + 2.0) : (streetWidth + 2.0));
      
      addHorizWithGate(bottomZ - inset, -halfW - streetWidth, halfW + streetWidth, (entrySide === 'south' ? entryGateCoord : null), gapW);
      addHorizWithGate(topZ + inset,    -halfW - streetWidth, halfW + streetWidth, (entrySide === 'north' ? entryGateCoord : null), gapW);
      
      addVertWithGate(leftX - inset,  -halfD - streetWidth, halfD + streetWidth, (entrySide === 'west' ? entryGateCoord : null), gapW);
      addVertWithGate(rightX + inset, -halfD - streetWidth, halfD + streetWidth, (entrySide === 'east' ? entryGateCoord : null), gapW);
    } catch(e) { console.warn('Barandas perimetrales con gate fallaron', e); }



    
try {
  if ((cityKey || '').toLowerCase() === 'punilla') {

    let yModel = 0.1;
    let zModel = topZ + -55.0;

    
    const cols = 4;
    const blockSize = 10;
    const streetWidth = 5;

    const cityWidth = (cols * blockSize) + ((cols - 1) * streetWidth);
    const extraOffset = 45;

    let xModel = -(cityWidth / 2) - extraOffset;
    

    const baseSize = Math.max(totalWidth, totalDepth);
    const cerro = await loadGLTF('assets/models/modelo-CerroUritorco.glb', { 
      targetSize: baseSize * 1.1,
      rotationY: -Math.PI / 2 
    });

    cerro.position.set(xModel, yModel, zModel);
    cerro.matrixAutoUpdate = false;
    cerro.updateMatrix();

    cerro.renderOrder = 2000;

    cerro.traverse((child) => {
      if (child.isMesh) {
        child.receiveShadow = true;
        child.castShadow = true;
      }
    });

    scene.add(cerro);
    templateInstances.push({ external: 'cerro_uritorco', mesh: cerro });

  }
} catch(e) { 
  console.warn('Error al posicionar CerroUritorco', e); 
}



    


 
    if (entryRoadThickness && entryGateCoord != null) {
  const sideOffset = entryRoadThickness / 2 + 0.6;
  const endMargin = 0.8;
  let length = Math.max(2, entryLength - 2 * endMargin);
      const capThickness = Math.max(4, thickness);

      if (entrySide === 'south' || entrySide === 'north') {
        const zCenter = (entrySide === 'south') ? (bottomZ - entryLength / 2) : (topZ + entryLength / 2);
        let railsZMid = zCenter;
        
        try {
          
          const stopInset = streetWidth / 2 + 0.90;
          const zInnerStop = (entrySide === 'south') ? (bottomZ - stopInset) : (topZ + stopInset);
          const zFarStop   = (entrySide === 'south') ? (bottomZ - entryLength + endMargin) : (topZ + entryLength - endMargin);
          const zFrom = Math.min(zInnerStop, zFarStop);
          const zTo   = Math.max(zInnerStop, zFarStop);
          length = Math.max(2, Math.abs(zTo - zFrom));
          railsZMid = (zFrom + zTo) / 2;
          const yBase = roadY + 0.02;
          const railHeight = 0.7, railBeamY = 0.55, railBeamT = 0.08, railBeamW = 0.22, postEvery = 5.0;
          const putBeam = (xConst) => {
            const beam = new THREE.Mesh(UNIT_BOX, railMetalMat);
            beam.scale.set(railBeamW, railBeamT, Math.abs(zTo - zFrom));
            beam.position.set(xConst, yBase + railBeamY, railsZMid);
            scene.add(beam);
            for (let z = zFrom; z <= zTo + 0.001; z += postEvery) {
              const p = new THREE.Mesh(UNIT_BOX, railMetalMat);
              p.scale.set(0.10, railHeight, 0.10);
              p.position.set(xConst, yBase + railHeight / 2, z);
              scene.add(p);
            }
          };
          putBeam(entryGateCoord - sideOffset);
          putBeam(entryGateCoord + sideOffset);
          
          const zCap = (entrySide === 'south') ? (bottomZ - entryLength - 0.8) : (topZ + entryLength + 0.8);
          const crossLen = 2 * sideOffset + 0.8;
          const xLeft = entryGateCoord - crossLen / 2;
          const xRight = entryGateCoord + crossLen / 2;
          const crossBeam = new THREE.Mesh(UNIT_BOX, railMetalMat);
          crossBeam.scale.set(crossLen, railBeamT, railBeamW);
          crossBeam.position.set(entryGateCoord, yBase + railBeamY, zCap);
          scene.add(crossBeam);
          const mkPostX = (x) => {
            const p = new THREE.Mesh(UNIT_BOX, railMetalMat);
            p.scale.set(0.10, railHeight, 0.10);
            p.position.set(x, yBase + railHeight / 2, zCap);
            scene.add(p);
          };
          mkPostX(xLeft + 0.25);
          mkPostX(xRight - 0.25);
        } catch(_) {}
  const guardL = new THREE.Object3D();
  guardL.position.set(entryGateCoord - sideOffset, 0, railsZMid);
        guardL.userData.isCollider = true;
        guardL.userData.colliderType = 'entryGuard';
        entryRoadColliders.push({ mesh: guardL, halfSize: new THREE.Vector2(railThickness / 2, length / 2) });
  const guardR = new THREE.Object3D();
  guardR.position.set(entryGateCoord + sideOffset, 0, railsZMid);
        guardR.userData.isCollider = true;
        guardR.userData.colliderType = 'entryGuard';
        entryRoadColliders.push({ mesh: guardR, halfSize: new THREE.Vector2(railThickness / 2, length / 2) });

        const cap = new THREE.Object3D();
        const capZ = (entrySide === 'south') ? (bottomZ - entryLength - capThickness / 2 - 1.0)
                                             : (topZ + entryLength + capThickness / 2 + 1.0);
        cap.position.set(entryGateCoord, 0, capZ);
        cap.userData.isCollider = true;
        cap.userData.colliderType = 'entryCap';
        entryRoadColliders.push({ mesh: cap, halfSize: new THREE.Vector2(entryRoadThickness / 2 + 1.2, capThickness / 2) });
      } else {
        const xCenter = (entrySide === 'west') ? (leftX - entryLength / 2) : (rightX + entryLength / 2);
        let railsXMid = xCenter;
        
        try {
          
          const stopInset = streetWidth / 2 + 0.90;
          const xInnerStop = (entrySide === 'west') ? (leftX - stopInset) : (rightX + stopInset);
          const xFarStop   = (entrySide === 'west') ? (leftX - entryLength + endMargin) : (rightX + entryLength - endMargin);
          const xFrom = Math.min(xInnerStop, xFarStop);
          const xTo   = Math.max(xInnerStop, xFarStop);
          length = Math.max(2, Math.abs(xTo - xFrom));
          railsXMid = (xFrom + xTo) / 2;
          const yBase = roadY + 0.02;
          const railHeight = 0.7, railBeamY = 0.55, railBeamT = 0.08, railBeamW = 0.22, postEvery = 5.0;
          const putBeam = (zConst) => {
            const beam = new THREE.Mesh(UNIT_BOX, railMetalMat);
            beam.scale.set(Math.abs(xTo - xFrom), railBeamT, railBeamW);
            beam.position.set(railsXMid, yBase + railBeamY, zConst);
            scene.add(beam);
            for (let x = xFrom; x <= xTo + 0.001; x += postEvery) {
              const p = new THREE.Mesh(UNIT_BOX, railMetalMat);
              p.scale.set(0.10, railHeight, 0.10);
              p.position.set(x, yBase + railHeight / 2, zConst);
              scene.add(p);
            }
          };
          putBeam(entryGateCoord - sideOffset);
          putBeam(entryGateCoord + sideOffset);
          
          const xCap = (entrySide === 'west') ? (leftX - entryLength - 0.8) : (rightX + entryLength + 0.8);
          const crossLen = 2 * sideOffset + 0.8;
          const zBot = entryGateCoord - crossLen / 2;
          const zTop = entryGateCoord + crossLen / 2;
          const crossBeam = new THREE.Mesh(UNIT_BOX, railMetalMat);
          crossBeam.scale.set(railBeamW, railBeamT, crossLen);
          crossBeam.position.set(xCap, yBase + railBeamY, entryGateCoord);
          scene.add(crossBeam);
          const mkPostZ = (z) => {
            const p = new THREE.Mesh(UNIT_BOX, railMetalMat);
            p.scale.set(0.10, railHeight, 0.10);
            p.position.set(xCap, yBase + railHeight / 2, z);
            scene.add(p);
          };
          mkPostZ(zBot + 0.25);
          mkPostZ(zTop - 0.25);
        } catch(_) {}
  const guardB = new THREE.Object3D();
  guardB.position.set(railsXMid, 0, entryGateCoord - sideOffset);
        guardB.userData.isCollider = true;
        guardB.userData.colliderType = 'entryGuard';
        entryRoadColliders.push({ mesh: guardB, halfSize: new THREE.Vector2(length / 2, railThickness / 2) });
  const guardT = new THREE.Object3D();
  guardT.position.set(railsXMid, 0, entryGateCoord + sideOffset);
        guardT.userData.isCollider = true;
        guardT.userData.colliderType = 'entryGuard';
        entryRoadColliders.push({ mesh: guardT, halfSize: new THREE.Vector2(length / 2, railThickness / 2) });

        const cap = new THREE.Object3D();
        const capX = (entrySide === 'west') ? (leftX - entryLength - capThickness / 2 - 1.0)
                                            : (rightX + entryLength + capThickness / 2 + 1.0);
        cap.position.set(capX, 0, entryGateCoord);
        cap.userData.isCollider = true;
        cap.userData.colliderType = 'entryCap';
        entryRoadColliders.push({ mesh: cap, halfSize: new THREE.Vector2(capThickness / 2, entryRoadThickness / 2 + 1.2) });
      }
    }
  }

  return {
    buildings,
    totalWidth,
    totalDepth,

    
    startX: -totalWidth / 2,
    startZ: -totalDepth / 2,

    blockSize,
    altBlockSize,
    streetWidth,
    cols,
    rows,
    colWidths,
    rowDepths,
    colCenters,
    rowCenters,

  
    cells,
    reservedForLandmarks,
    landmarkSpots,

  
    playerSpawn,
    playerSpawnYaw,

    
    landmarks,
    
    boundaryColliders,
    entryRoadColliders,

    
    templateInstances,
  };
}
