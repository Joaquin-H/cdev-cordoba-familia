import * as THREE from 'three';
import { Player } from './player.js';
import { loadGLTF } from './loader.js';
import { createCity } from './city.js';
import { setupLighting, presetForCity } from './lighting.js';
import { setupUI, createFader } from './ui.js';
import { Dialogue } from './dialogue.js';

let dialoguesMap = {};
let dialoguesMapLC = {};
let dialogueQueue = [];
let dialogueProcessing = false;
const usedDialogueKeys = new Set();

let scene, overlayScene, camera, renderer, clock;
let _eventsBound = false;
let _animationStarted = false;
let maskMesh = null;
let maskRadius = 2.4;
let lensScaleX = 1.0;
let lensScaleY = 1.0;
let player, keys = {};
let playerShadow = null;
let headlightL = null, headlightR = null;
let cabinLight = null;
let cityData;
let ui;
let fader = null;
let landmarks = [];
let dialogue;
let dialogueActive = false;
let isPaused = false;
let _pauseStartedAtMs = 0;
let _timerPauseOffsetMs = 0;
let playerMeta = { character: 'padre', pet: 'perro', characterModel: null, petModel: null };
let selectedCityKey = null;
let currentCityName = 'Ciudad';
let currentCityKey = 'cordoba_capital';
let _newSession = false;
const cityOrder = ['cordoba_capital', 'carlos_paz', 'punilla'];
const CITY_STORAGE_KEY = 'cef_current_city';
const TOUR_COUNT_KEY = 'cef_tour_count';
const DIST_TOTAL_KEY = 'cef_total_distance_m';
const SESSION_START_KEY = 'cef_session_start_ms';
let collisionsEnabled = true;
let debugCollisions = false;
let _lastCollisionLog = 0;
let debugCameraCollision = false;
let _lastCamCollLog = 0;
let debugRenderPass = false;
let _lastRenderLog = 0;
const _LAYER0 = new THREE.Layers(); _LAYER0.set(0);
const _LAYER1 = new THREE.Layers(); _LAYER1.set(1);

let occlusionRaycaster = null;
let occlusionMeshes = [];
let meshIdToBuilding = new Map();
let cellToBuildings = new Map();
 
let _occlTarget = false;
let _lensAlpha = 0.0;
const LENS_FADE_SPEED_ON = 8;
const LENS_FADE_SPEED_OFF = 0.5;
const OCCL_PROX_MARGIN = 2.0;
const OCCL_SIDE_SAMPLES = 8;
const SIDE_RADIUS_FACTOR = 1.5;
const OCCL_PROX_BONUS = 0.6;

function setMeshOpacity(mesh, opacity) {
  if (!mesh || !mesh.material) return;
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  mats.forEach(m => {
    if (!m) return;
    m.transparent = true;
    m.opacity = opacity;
  });
}

function restoreMeshOpacity(mesh) {
  if (!mesh || !mesh.material) return;
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  mats.forEach(m => {
    if (!m) return;
    const orig = mesh.userData && mesh.userData._origOpacity !== undefined ? mesh.userData._origOpacity : 1.0;
    const origT = mesh.userData && mesh.userData._origTransparent !== undefined ? mesh.userData._origTransparent : false;
    m.opacity = orig;
    m.transparent = origT;
  });
}

ui = setupUI(() => location.reload(), startGame);
fader = createFader();
 
try {
  if (!window.__cefLangBound) {
    document.addEventListener('cef-lang-changed', () => { reloadDialogues(); });
    window.__cefLangBound = true;
  }
} catch(_) {}

async function startGame(selection) {
  if (selection) {
    if (selection.cityKey) selectedCityKey = selection.cityKey;
    if (selection.character) playerMeta.character = selection.character;
    if (selection.pet) playerMeta.pet = selection.pet;
    if (selection.characterModel) playerMeta.characterModel = selection.characterModel;
    if (selection.petModel) playerMeta.petModel = selection.petModel;
  }
  _newSession = true;
  try {
    const center = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    await fader.toBlack({ duration: 500, center });
  } catch(_) {}
  await initGame();
  try {
    const center = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    await fader.fromBlack({ duration: 700, center });
  } catch(_) {}
}

async function loadDialogues() {
  const normalizeLang = (raw) => {
    if (!raw) return 'es';
    let v = String(raw).trim().toLowerCase().replace('_','-');
    if (v.startsWith('es')) return 'es';
    if (v.startsWith('en')) return 'en';
    if (v.startsWith('pt')) return 'pt-br';
    return 'es';
  };
  const LANGUAGE_FILES = {
    'es': 'assets/data/dialogues.json',
    'en': 'assets/data/dialogues.en.json',
    'pt-br': 'assets/data/dialogues.pt-br.json'
  };
  const selected = normalizeLang(localStorage.getItem('opt_lang') || 'es');
  const attemptOrder = [selected, 'es'];
  let loaded = null;
  let sourceLang = null;
  for (const code of attemptOrder) {
    const path = LANGUAGE_FILES[code];
    if (!path) continue;
    try {
      const res = await fetch(path, { cache: 'no-store' });
      if (!res.ok) {
        console.warn(`[dialogues] ${code} status!=OK`, res.status);
        continue;
      }
      const json = await res.json();
      const hasLm = Object.keys(json).some(k => /^lm_\d+/i.test(k));
      if (!hasLm) {
        console.warn(`[dialogues] ${code} sin claves lm_* válidas, ignorando`);
        continue;
      }
      loaded = json; sourceLang = code; break;
    } catch (e) {
      console.warn(`[dialogues] fallo cargando ${code}`, e);
    }
  }
  if (!loaded) {
    console.warn('[dialogues] no se pudo cargar ningún archivo; usando objeto vacío');
    dialoguesMapLC = {};
    return {};
  }
  const normalized = {}; const normalizedLC = {};
  Object.keys(loaded).forEach(k => {
    const nk = String(k).trim();
    normalized[nk] = loaded[k];
    normalizedLC[nk.toLowerCase()] = loaded[k];
  });
  normalized._sourceLang = sourceLang;
  dialoguesMapLC = normalizedLC;
  return normalized;
}

async function reloadDialogues() {
  dialoguesMap = await loadDialogues();
  usedDialogueKeys.clear();
}

async function loadJSON(url) {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return {};
    return await res.json();
  } catch (_) {
    return {};
  }
}

function createUritorcoMarker(scene, position) {
  const markerRadius = 3.5;
  const markerGeom = new THREE.CircleGeometry(markerRadius, 32);
  const markerMat = new THREE.MeshBasicMaterial({ 
    color: 0xff0000, 
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.8
  });
  const marker = new THREE.Mesh(markerGeom, markerMat);
  marker.rotation.x = -Math.PI / 2;
  marker.position.set(position.x, 0.02, position.z);
  marker.layers.set(0);
  scene.add(marker);

  const colliderSize = { x: 8, z: 8 };
  const colliderGeom = new THREE.BoxGeometry(colliderSize.x, 0.1, colliderSize.z);
  const colliderMat = new THREE.MeshBasicMaterial({ visible: false });
  const collider = new THREE.Mesh(colliderGeom, colliderMat);
  collider.position.set(position.x, 0.05, position.z);
  collider.layers.set(0);
  
  collider.userData = {
    id: 'cerro_uritorco',
    dialogueKey: 'lm_7',
    name: 'Cerro Uritorco',
    interaction: true,
    visited: false,
    dialogIndex: 0,
    repeat: false,
    _queued: false,
    _interactionMarker: marker,
    _markerRadius: markerRadius,
    _interactionCollider: collider,
    _interactionHalf: { x: colliderSize.x / 2, y: colliderSize.z / 2 }
  };
  
  scene.add(collider);
  
  return collider;
}

function enqueueDialogue(landmark) {
  if (!landmark || !landmark.userData) return;
  
  if (landmark.userData.visited && !landmark.userData.repeat) return;
  const id = landmark.userData.id;
  const dialogueKey = (landmark.userData.dialogueKey && String(landmark.userData.dialogueKey).trim()) || '';
  let sequences = null;
  
  if (dialogueKey) {
    sequences = dialoguesMap[dialogueKey] || dialoguesMapLC[dialogueKey.toLowerCase()];
  }
  
  if (!sequences || !sequences.length) {
    sequences = dialoguesMap[id] || (id && dialoguesMapLC[id.toLowerCase()]);
  }

  
  if ((!sequences || !sequences.length) && typeof id === 'string') {
    const m = id.match(/_(\d+)$/);
    if (m) {
      const n = parseInt(m[1], 10);
      const candidates = [
        `lm_${Math.max(0, n - 1)}`,
        `lm_${n}`
      ];
      for (const k of candidates) {
        if (dialoguesMap[k] && dialoguesMap[k].length) { sequences = dialoguesMap[k]; break; }
        const kl = k.toLowerCase();
        if (dialoguesMapLC[kl] && dialoguesMapLC[kl].length) { sequences = dialoguesMapLC[kl]; break; }
      }
    }
  }

  
  if ((!sequences || !sequences.length) && dialoguesMap && Object.keys(dialoguesMap).length) {
    const keys = Object.keys(dialoguesMap).filter(k => k.toLowerCase().startsWith('lm_'));
    for (const k of keys) {
      if (!usedDialogueKeys.has(k)) {
        usedDialogueKeys.add(k);
        landmark.userData._assignedDialogueKey = k;
        landmark.userData.id = k;
        sequences = dialoguesMap[k];
        break;
      }
    }
  }

  
  if (!sequences || !sequences.length) {
    
    const fallback = landmark.userData.dialog;
    if (!fallback || !fallback.length) return;
    if (landmark.userData.visited && !landmark.userData.repeat) return;
    
    if (landmark.userData._queued) return;
    landmark.userData._queued = true;
    dialogueQueue.push({ landmark, sequence: fallback, isFallback: true });
    processDialogueQueue();
    return;
  }

  const seqIdx = landmark.userData.dialogIndex || 0;
  if (seqIdx >= sequences.length && !landmark.userData.repeat) return;

  const sequence = sequences[seqIdx] || sequences[sequences.length - 1];

  if (landmark.userData._queued) return;
  landmark.userData._queued = true;

  dialogueQueue.push({ landmark, sequence, isFallback: false });
  processDialogueQueue();
}

async function processDialogueQueue() {
  if (dialogueProcessing) return;
  dialogueProcessing = true;
  while (dialogueQueue.length) {
    const item = dialogueQueue.shift();
    const lm = item.landmark;
    const sequence = item.sequence;
    if (!lm) continue;
    lm.userData._queued = false;
    dialogueActive = true;

    await new Promise((resolve) => {
      
      const galleryIdMap = {
        
        'cp_poi_1': 'poi_entrada_1',
        'cp_poi_2': 'poi_entrada_2', 
        'cp_poi_3': 'poi_entrada_3',
        
        'pu_poi_1': 'poi_entrada_1',
        'cerro_uritorco': 'poi_entrada_2'
      };
      
      
      let photos = (lm && lm.userData && Array.isArray(lm.userData.photos)) ? lm.userData.photos : [];
      if (!photos || photos.length === 0) {
        try {
          const id = (lm && lm.userData && lm.userData.id) ? String(lm.userData.id) : '';
          if (id) {
            
            const galleryId = galleryIdMap[id] || id;
            const base = `assets/textures/ui/gallery/${currentCityKey}/${galleryId}/`;
            const nums = [1,2,3,4,5,6,7,8,9,10];
            const list = [];
            
            nums.forEach(n => { 
              list.push(`${base}${n}.png`, `${base}${n}.jpg`, `${base}${n}.jpeg`); 
            });
            photos = list;
            
          }
        } catch (_) {}
      }
  
      
      try {
        import('./gallery.js').then(g => {
          if (photos && photos.length) g.showPhotos && g.showPhotos(photos);
          else g.hide && g.hide();
        });
      } catch(_) {}
      dialogue.start(sequence, {
        onComplete: () => {
          dialogueActive = false;
          const firstTime = !lm.userData.visited;
          lm.userData.visited = true;
          
          lm.userData.dialogIndex = (lm.userData.dialogIndex || 0) + 1;
          if (lm.userData.repeat) {
            lm.userData.dialogIndex = 0;
          }
          if (firstTime && !lm.userData._counted) {
            lm.userData._counted = true;
            try { incrementTourCountAndMaybeAdvance(); } catch(_) {}
          }
          try { import('./gallery.js').then(g => g.hide && g.hide()); } catch(_) {}
          resolve();
        }
      });
    });
  }
  dialogueProcessing = false;
}

async function initGame() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xa8d0ff);
  overlayScene = new THREE.Scene();

  const width = innerWidth; const height = innerHeight; const aspect = width/height; const frustum=40;
  camera = new THREE.OrthographicCamera(-frustum*aspect/2, frustum*aspect/2, frustum/2, -frustum/2, 0.1, 1000);
  camera.position.set(30,30,30); camera.lookAt(0,0,0);

  if (!renderer) {
    renderer = new THREE.WebGLRenderer({antialias:true, stencil:true, powerPreference:'high-performance'});
    renderer.setSize(width,height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.autoClear = true;
    renderer.domElement.tabIndex = 0;
    renderer.domElement.style.outline = 'none';
    document.body.appendChild(renderer.domElement);
    try { renderer.domElement.focus(); } catch(e){}
    renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    }, false);
    renderer.domElement.addEventListener('webglcontextrestored', () => {
      console.warn('[webgl] context restored');
    }, false);
  } else {
    renderer.setSize(width,height);
  }

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200,200), new THREE.MeshLambertMaterial({color:0x8fbf8f}));
  ground.rotation.x = -Math.PI/2; scene.add(ground);
  try {
    const tex = createGroundTexture();
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 16);
    ground.material.map = tex;
    ground.material.needsUpdate = true;
  } catch(_) {}
  
  
  setupLighting({ scene, overlayScene, renderer, ground, presetKey: 'afternoon' });

  dialoguesMap = await loadDialogues();
  if (!Object.keys(dialoguesMap).length) console.warn('[dialogues] mapa vacío o no encontrado; se usará fallback si existe en landmarks');

  const defaults = {
    cols: 13,
    rows: 13,
    blockSize: 14,
    altBlockSize: 20,
    streetWidth: 5,
    padding: 1,
    buildingsPerCell: [3, 4],
    pattern: 'checker',
    addEntryRoad: true,
    entrySide: 'south',
    entryLength: 180,
    addPerimeterRoads: true,
    perimeterWallMargin: 3.0,
    landmarksCount: 5,
    autoReserveLandmarkCells: true,
    landmarkMinSeparationCells: 2,
    landmarkMinFromCenterCells: 1,
    landmarkMaxFromCenterCells: 5,
  };
  const getQueryParam = (k) => new URLSearchParams(window.location.search).get(k);
  const fromMenu = (selectedCityKey && selectedCityKey.match(/^[a-zA-Z0-9_\-]+$/)) ? selectedCityKey : '';
  const fromQuery = (() => {
    const raw = (getQueryParam('city') || '').trim();
    return raw.match(/^[a-zA-Z0-9_\-]+$/) ? raw : '';
  })();
  let safeCity = fromMenu || fromQuery || (localStorage.getItem(CITY_STORAGE_KEY) || 'cordoba_capital');
  if (!cityOrder.includes(safeCity)) safeCity = 'cordoba_capital';
  const cityFile = `assets/data/city_templates/${safeCity}.json`;

  let preset = await loadJSON(cityFile);
  if (!Object.keys(preset).length && !safeCity) {
    preset = await loadJSON('assets/data/city_templates/carlos_paz.json');
  }

  if (preset && Array.isArray(preset.includes)) {
    for (const inc of preset.includes) {
      const incPath = `assets/data/city_templates/${inc}`;
      const extra = await loadJSON(incPath);
      if (extra && Array.isArray(extra.cellPlacements)) {
        preset.cellPlacements = (preset.cellPlacements || []).concat(extra.cellPlacements);
      }
    }
  }

  const cityOptions = { ...defaults, ...preset };
  try { cityOptions.cityKey = safeCity; } catch(_) {}
  if (typeof cityOptions.entryLength === 'number') {
    cityOptions.entryLength = Math.min(cityOptions.entryLength, 90);
  } else {
    cityOptions.entryLength = 90;
  }
  if (!cityOptions.buildingTextures || !Array.isArray(cityOptions.buildingTextures) || cityOptions.buildingTextures.length === 0) {
    cityOptions.buildingTextures = [
      'assets/textures/buildings/Textura_edificio_1.jpg',
      'assets/textures/buildings/Textura_edificio_2.jpg',
      'assets/textures/buildings/Textura_edificio_3.jpg',
      'assets/textures/buildings/Textura_edificio_4.jpg'
    ];
  }
  currentCityName = (preset && (preset.name || '').trim()) || safeCity;
  currentCityKey = safeCity;

  const jsonLighting = (preset && (preset.lighting || preset.timeOfDay)) || '';
  const targetPreset = (jsonLighting && String(jsonLighting).toLowerCase()) || presetForCity(safeCity);
  setupLighting({ scene, overlayScene, renderer, ground, presetKey: targetPreset });

  cityData = await createCity(scene, cityOptions);
  landmarks = cityData.landmarks;
  
  if (safeCity === 'punilla') {
    const originalMarkerPos = { x: -45, z: 20 };
    const uritorcoMarker = createUritorcoMarker(scene, originalMarkerPos);
    landmarks.push(uritorcoMarker);
    try {
      const ext = cityData.templateInstances?.find(t => t.external === 'cerro_uritorco');
      if (ext && ext.mesh) {
        ext.mesh.position.set(originalMarkerPos.x, ext.mesh.position.y, originalMarkerPos.z);
      }
      const newMarkerPos = { x: -35.12, z: 17.87 };
      uritorcoMarker.userData._interactionMarker.position.set(newMarkerPos.x, 0.02, newMarkerPos.z);
      uritorcoMarker.userData._interactionCollider.position.set(newMarkerPos.x, 0.05, newMarkerPos.z);
    } catch(e) { console.warn('No se pudo reubicar modelo/marcador Cerro Uritorco', e); }
  }
  
  try { localStorage.setItem(CITY_STORAGE_KEY, safeCity); } catch(_) {}

  try {
    if (_newSession) {
      localStorage.setItem(TOUR_COUNT_KEY, '0');
      localStorage.setItem(DIST_TOTAL_KEY, '0');
      localStorage.setItem(SESSION_START_KEY, String(Date.now()));
      _newSession = false;
    }
    ui.ensureGameBars();
    ui.ensureRightPanel();
    try { ui.ensurePauseOverlay && ui.ensurePauseOverlay(); } catch(_) {}
    if (!window.__cefPauseBound) {
      document.addEventListener('cef-pause-changed', (ev) => {
        const p = !!(ev && ev.detail && ev.detail.paused);
        if (p && !isPaused) { isPaused = true; _pauseStartedAtMs = Date.now(); }
        else if (!p && isPaused) { isPaused = false; if (_pauseStartedAtMs) { _timerPauseOffsetMs += (Date.now() - _pauseStartedAtMs); _pauseStartedAtMs = 0; } }
      });
      window.__cefPauseBound = true;
    }
    if (!localStorage.getItem(SESSION_START_KEY)) {
      localStorage.setItem(SESSION_START_KEY, String(Date.now()));
    }
  const c = parseInt(localStorage.getItem(TOUR_COUNT_KEY) || '0', 10) || 0;
  const requiredPOIs = (safeCity === 'punilla') ? 2 : 3;
  ui.updatePoiCount(c, requiredPOIs);
  const meters = parseFloat(localStorage.getItem(DIST_TOTAL_KEY) || '0') || 0;
  ui.updateKm(meters);
  } catch(_) {}

  try {
    const needed = Math.max(cityData.totalWidth, cityData.totalDepth) + (cityOptions.entryLength || 0) + 120;
    if (ground && ground.geometry) {
      ground.geometry.dispose?.();
      ground.geometry = new THREE.PlaneGeometry(needed, needed);
    }
  } catch (e) { console.warn('No se pudo ajustar el ground', e); }

  
  
  for (const b of cityData.buildings) {
    if (b && b.mesh) {
      const mats = Array.isArray(b.mesh.material) ? b.mesh.material : [b.mesh.material];
      b.mesh.userData._origOpacity = mats[0] && mats[0].opacity !== undefined ? mats[0].opacity : 1.0;
      b.mesh.userData._origTransparent = mats[0] && mats[0].transparent !== undefined ? mats[0].transparent : false;
    }
  }

  cellToBuildings = new Map();
  for (const b of cityData.buildings) {
    if (!b || !b.mesh || b.mesh.userData?.isCollider) continue;
    if (b.i === undefined || b.j === undefined) continue;
    const k = `${b.i},${b.j}`;
    if (!cellToBuildings.has(k)) cellToBuildings.set(k, []);
    cellToBuildings.get(k).push(b);
  }

  
  if (cityData.boundaryColliders && cityData.boundaryColliders.length) {
    cityData.buildings.push(...cityData.boundaryColliders);
  }
  if (cityData.entryRoadColliders && cityData.entryRoadColliders.length) {
    cityData.buildings.push(...cityData.entryRoadColliders);
  }
  
  occlusionMeshes = cityData.buildings
    .filter(b => b && b.mesh && !b.mesh.userData?.isCollider)
    .map(b => b.mesh);
  meshIdToBuilding = new Map(cityData.buildings.map(b => [b.mesh.id, b]));
  
  occlusionRaycaster = new THREE.Raycaster();

  
  try {
    maskRadius = 2.4;
  const maskGeom = new THREE.CircleGeometry(1.0, 48);
    const maskMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
    maskMat.colorWrite = false;
    maskMat.depthTest = false;
    maskMat.depthWrite = false;
    maskMat.stencilWrite = true;
    maskMat.stencilRef = 1;
    maskMat.stencilFunc = THREE.AlwaysStencilFunc;
    maskMat.stencilMask = 0xff;
    maskMat.stencilFail = THREE.KeepStencilOp;
    maskMat.stencilZFail = THREE.KeepStencilOp;
    maskMat.stencilZPass = THREE.ReplaceStencilOp;
  maskMesh = new THREE.Mesh(maskGeom, maskMat);
    maskMesh.position.set(0, 0.0, 0);
    maskMesh.renderOrder = -10000;
    maskMesh.scale.set(0, 0, 1);
    scene.add(maskMesh);
    maskMesh.visible = false;
  } catch (e) { console.warn('Failed to create stencil mask', e); }

  
  try {
    for (const b of cityData.buildings) {
      if (!b || !b.mesh || b.mesh.userData?.isCollider) continue;
      const applyStencil = (obj) => {
        const mats = Array.isArray(obj.material) ? obj.material : (obj.material ? [obj.material] : []);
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
        if (obj.children && obj.children.length) {
          for (const ch of obj.children) applyStencil(ch);
        }
      };
      applyStencil(b.mesh);
    }
  } catch (e) { console.warn('Failed to setup building stencil', e); }

  
  function cellCenterToWorld(i, j){
    if (!cityData || !cityData.colCenters || !cityData.rowCenters) return new THREE.Vector3(0,0,0);
    const x = cityData.colCenters[i] ?? 0;
    const z = cityData.rowCenters[j] ?? 0;
    return new THREE.Vector3(x, 0, z);
  }

  
  const lmMat = new THREE.MeshStandardMaterial({ color: 0x2266ff ,  roughness: 0.6, metalness: 0.2});
  const lmPositions = (cityData.landmarkSpots && cityData.landmarkSpots.length)
    ? cityData.landmarkSpots
    : [];
  for (let idx = 0; idx < lmPositions.length; idx++){
    const pos = lmPositions[idx];
    const lm = new THREE.Mesh(new THREE.BoxGeometry(3,3,3), lmMat.clone());
    lm.position.set(pos.x, 1.5, pos.z);

    const id = `lm_${idx+1}`;
    lm.userData = {
      id,
      name: `Punto Turistico ${idx+1}`,
      info: '-',
      dialogIndex: 0,
      visited: false,
      repeat: false,
      _queued: false
    };

    if (!dialoguesMap[id]) {
      lm.userData.dialog = [
        { speaker: 'Padre', model: playerMeta.characterModel, text: `Este es el punto turístico ${idx+1}. ¿Lo recuerdas?`, side: 'left' },
        { speaker: 'Hijo', model: 'assets/models/hijo.glb', text: 'Sí, lo recuerdo.', side: 'right' }
      ];
    }

    scene.add(lm);
    landmarks.push(lm);
  }

  if (!_eventsBound) {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    renderer.domElement.addEventListener('keydown', onKeyDown);
    renderer.domElement.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);
    _eventsBound = true;
  }

  
  let _lastFacadeUpdate = 0;
  let _singleFacadeMode = false;
  const WINDOW_CULL_DIST = 140;
  const ROOF_CULL_DIST = 160;
  function updateFacadesByCamera(nowTs){
    if ((nowTs - _lastFacadeUpdate) < 200) return;
    _lastFacadeUpdate = nowTs;
    const cx = camera.position.x, cz = camera.position.z;
    for (const b of cityData.buildings) {
      if (!b || !b.mesh || b.mesh.userData?.isCollider) continue;
      const bx = b.mesh.position.x, bz = b.mesh.position.z;
      const dx = bx - cx;
      const dz = bz - cz;
      const dist2 = dx*dx + dz*dz;
      const farSkip = 600*600;
      if (dist2 > farSkip) continue;
      const visX = (dx >= 0) ? 'right' : 'left';
      const hidX = (dx >= 0) ? 'left' : 'right';
      const visZ = (dz >= 0) ? 'front' : 'back';
      const hidZ = (dz >= 0) ? 'back' : 'front';

      const fm = b.mesh.userData.facadeMats || {};
      if (_singleFacadeMode) {
        const dom = (Math.abs(dx) > Math.abs(dz)) ? visX : visZ;
        if (fm.right) fm.right.visible = (dom === 'right');
        if (fm.left)  fm.left.visible  = (dom === 'left');
        if (fm.front) fm.front.visible = (dom === 'front');
        if (fm.back)  fm.back.visible  = (dom === 'back');
      } else {
        if (fm.right) fm.right.visible = (visX === 'right');
        if (fm.left)  fm.left.visible  = (visX === 'left');
        if (fm.front) fm.front.visible = (visZ === 'front');
        if (fm.back)  fm.back.visible  = (visZ === 'back');
      }

      const wg = b.mesh.userData.windowGroups || {};
      const dist = Math.sqrt(dist2);
      const windowsVisible = dist < WINDOW_CULL_DIST;
      if (windowsVisible) {
        if (_singleFacadeMode) {
          const dom = (Math.abs(dx) > Math.abs(dz)) ? visX : visZ;
          if (wg.right) wg.right.visible = (dom === 'right');
          if (wg.left)  wg.left.visible  = (dom === 'left');
          if (wg.front) wg.front.visible = (dom === 'front');
          if (wg.back)  wg.back.visible  = (dom === 'back');
        } else {
          if (wg.right) wg.right.visible = (visX === 'right');
          if (wg.left)  wg.left.visible  = (visX === 'left');
          if (wg.front) wg.front.visible = (visZ === 'front');
          if (wg.back)  wg.back.visible  = (visZ === 'back');
        }
      } else {
        if (wg.right) wg.right.visible = false;
        if (wg.left)  wg.left.visible  = false;
        if (wg.front) wg.front.visible = false;
        if (wg.back)  wg.back.visible  = false;
      }

      const roofGroup = b.mesh.userData.roofGroup;
      if (roofGroup) roofGroup.visible = (dist < ROOF_CULL_DIST);
    }
  }

  dialogue = new Dialogue({ parent: document.body });

  try {
  const car = await loadGLTF('assets/models/car.glb', { targetSize: 3, rotationY: Math.PI });
    overlayScene.add(car);
    player = new Player(car);
    
    const spawnPos = (cityData.playerSpawn ? cityData.playerSpawn.clone() : new THREE.Vector3(0,0,0));
    spawnPos.y = 0.5;
    player.mesh.position.copy(spawnPos);
    if (typeof cityData.playerSpawnYaw === 'number') {
      player.mesh.rotation.y = cityData.playerSpawnYaw;
    }
    try {
      if (currentCityKey === 'carlos_paz') {
        player.mesh.rotation.y = (player.mesh.rotation.y || 0) + Math.PI;
      }
    } catch(_) {}
    
    try {
      const forwardDir = new THREE.Vector3(0,0,1).applyQuaternion(player.mesh.quaternion).normalize();
      const tryPos = (pos)=>{
        for (const b of cityData.buildings) {
          if (!b || !b.mesh) continue;
          const bx = b.mesh.position.x, bz = b.mesh.position.z;
          const hx = (b.halfSize && b.halfSize.x !== undefined) ? b.halfSize.x : b.halfSize;
          const hz = (b.halfSize && b.halfSize.y !== undefined) ? b.halfSize.y : b.halfSize;
          const overlapX = Math.abs(pos.x - bx) < (player.radius + hx);
          const overlapZ = Math.abs(pos.z - bz) < (player.radius + hz);
          if (overlapX && overlapZ) return true;
        }
        return false;
      };
      let attempts = 0;
      while (tryPos(player.mesh.position) && attempts < 8) {
        player.mesh.position.addScaledVector(forwardDir, 0.75);
        attempts++;
      }
      if (debugCollisions && attempts>0) console.warn('[spawn] adjusted forward to avoid initial overlap, steps=', attempts);
    } catch(e){  }
    
    try {
      const sizeFactor = Math.max(cityData.cols || 0, cityData.rows || 0);
      const longEntry = (cityOptions.entryLength || 0);
      if (sizeFactor >= 13 || longEntry >= 150) {
        player.maxSpeed = 16;
        player.accel = 26;
        player.decel = 14;
        player.turnSpeed = Math.PI * 1.1;
      }
    } catch (e) {  }
  player.userData = { ...playerMeta };
  
  try { ensureHeadlights(); } catch(_) {}
  try { ensureCabinLight(); } catch(_) {}
  
  try { ensurePlayerShadow(); } catch(e) { console.warn('No se pudo crear sombra de auto', e); }
    
    try {
      const p = player.mesh.position;
      camera.position.set(p.x + 30, 30, p.z + 30);
      camera.lookAt(p);
    } catch (e) {}
  } catch (err) {
    const fallback = new THREE.Mesh(new THREE.BoxGeometry(2,1,4), new THREE.MeshStandardMaterial({color:0xff5533}));
    scene.add(fallback);
    player = new Player(fallback);
    const spawnPos = (cityData.playerSpawn ? cityData.playerSpawn.clone() : new THREE.Vector3(0,0,0));
    spawnPos.y = 0.5; player.mesh.position.copy(spawnPos);
    if (typeof cityData.playerSpawnYaw === 'number') {
      player.mesh.rotation.y = cityData.playerSpawnYaw;
    }
    const fbBox = new THREE.Box3().setFromObject(fallback); const fsize = new THREE.Vector3(); fbBox.getSize(fsize);
    player.radius = (Math.max(fsize.x, fsize.z)/2) * 0.9;
    player.userData = { ...playerMeta };
  try { ensurePlayerShadow(); } catch(e) {}
    try {
      const p = player.mesh.position;
      camera.position.set(p.x + 30, 30, p.z + 30);
      camera.lookAt(p);
    } catch (e) {}
  }

  
  
  
  
  try { ui.updateCityName && ui.updateCityName(currentCityName); } catch(_) {}

  
  let initialDialogue = null;
  let dialogueKey = null;
  
  
  if (safeCity === 'cordoba_capital' || safeCity === 'cordoba') {
    dialogueKey = 'lm_0';
  } else if (safeCity === 'carlos_paz') {
    dialogueKey = 'lm_10';
  } else if (safeCity === 'punilla') {
    dialogueKey = 'lm_11';
  }
  
  if (dialogueKey) {
    const sequences = dialoguesMap[dialogueKey] || dialoguesMapLC[dialogueKey.toLowerCase()];
    if (sequences && sequences.length > 0) {
      initialDialogue = sequences[0];
    }
  }
  
  
  if (!initialDialogue || !initialDialogue.length) {
    initialDialogue = [
      { speaker: 'Padre', model: playerMeta.characterModel, text: 'Vamos a dar una vuelta por la ciudad. ¿Preparado?', side: 'left' },
      { speaker: 'Hijo', model: 'assets/models/hijo.glb', text: 'Sí, estoy listo.', side: 'right' },
      { speaker: 'Padre', model: playerMeta.characterModel, text: 'Entonces arrancamos.', side: 'left' }
    ];
  }
  
  dialogueActive = true;
  dialogue.start(initialDialogue, { onComplete: () => { dialogueActive = false; } });

  
  try { ui.updatePlayerIcons && ui.updatePlayerIcons({ character: playerMeta.character, pet: playerMeta.pet }); } catch(_) {}

  
  try { import('./audio.js').then(m => m.startPetSounds && m.startPetSounds(playerMeta.pet)); } catch(_) {}

  
  try { import('./audio.js').then(m => m.startMateSounds && m.startMateSounds()); } catch(_) {}

  clock = new THREE.Clock();
  if (!_animationStarted) {
    _animationStarted = true;
    animate();
  }
}

function onKeyDown(e){
  
  if (isPaused && e.code !== 'Escape') { return; }
  
  if (e.code === 'Escape') { return; }
  keys[e.code] = true;
  if (e.code === 'KeyF') {
    _singleFacadeMode = !_singleFacadeMode;
    showTempHUD(_singleFacadeMode ? 'Modo 1 fachada' : 'Modo 2 fachadas');
  } else if (e.code === 'KeyB') {
    try { import('./audio.js').then(m => m.startBocina && m.startBocina()); } catch(_) {}
  }
  if((e.code === 'Space' || e.code === 'Enter') && !dialogueActive && !isPaused) showNearbyInfo();
}
function onKeyUp(e){
  keys[e.code] = false;
  
  if (e.code === 'KeyB') {
    try { import('./audio.js').then(m => m.stopBocina && m.stopBocina()); } catch(_) {}
  }
}

let _hudTimer = null;
function showTempHUD(msg){
  if (!ui || !ui.updateHUD) return;
  ui.updateHUD(`${msg}  (Ciudad: ${currentCityName})`);
  if (_hudTimer) clearTimeout(_hudTimer);
  _hudTimer = setTimeout(() => ui && ui.updateHUD(`WASD / Flechas. Espacio = info. B = bocina. Personaje: ${playerMeta.character}, Mascota: ${playerMeta.pet}`), 1400);
}

function showNearbyInfo() {
  if (!player || !landmarks) return;
  if (!playerMeta || playerMeta.character !== 'padre') {
    console.warn('Personaje no válido:', playerMeta?.character);
    return;
  }
  
  
  if (cityData && cityData.buildings) {
    for (const b of cityData.buildings) {
      if (!b || !b.mesh) continue;
      const obj = b.mesh;
      if (obj.userData._playerOnMarker && obj.userData.id) {
        
        const lm = landmarks.find(l => l.userData && l.userData.id === obj.userData.id);
        if (lm) {
          if (lm.userData._dialoguePlaying) return;
          lm.userData._dialoguePlaying = true;
          enqueueDialogue(lm);
          setTimeout(() => { lm.userData._dialoguePlaying = false; }, 1000);
          return;
        }
      }
    }
  }
  
  
  const carPos = player.mesh.position;
  let nearest = null;
  let dmin = Infinity;
  for (const lm of landmarks) {
    const d = lm.position.distanceTo(carPos);
    if (d < dmin) { dmin = d; nearest = lm; }
  }
  if (nearest && dmin < 6) {
    if (nearest.userData._dialoguePlaying) return;
    nearest.userData._dialoguePlaying = true;
    
    if (playerMeta.character === 'padre') {
      enqueueDialogue(nearest);
    }
    setTimeout(() => { nearest.userData._dialoguePlaying = false; }, 1000);
  }
}

function currentCityIndex() {
  const k = localStorage.getItem(CITY_STORAGE_KEY) || 'cordoba_capital';
  const idx = cityOrder.indexOf(k);
  return Math.max(0, idx);
}

function incrementTourCountAndMaybeAdvance() {
  let count = parseInt(localStorage.getItem(TOUR_COUNT_KEY) || '0', 10) || 0;
  count += 1;
  try { localStorage.setItem(TOUR_COUNT_KEY, String(count)); } catch(_) {}
  
  
  const isPunilla = currentCityKey === 'punilla';
  const requiredPOIs = isPunilla ? 2 : 3;
  
  try { ui.updatePoiCount(count, requiredPOIs); } catch(_) {}

  
  if (isPunilla && count >= 2) {
    try { localStorage.setItem(TOUR_COUNT_KEY, '0'); } catch(_) {}
    triggerPunillaEnding();
    return;
  }

  
  if (count >= 3) {
    try { localStorage.setItem(TOUR_COUNT_KEY, '0'); } catch(_) {}
    const idx = currentCityIndex();
    if (idx < cityOrder.length - 1) {
      const nextKey = cityOrder[idx + 1];
      try { localStorage.setItem(CITY_STORAGE_KEY, nextKey); } catch(_) {}
  
      
      if (fader) {
        switchCity(nextKey);
      } else {
        setTimeout(() => location.reload(), 1200);
      }
    } else {
      
    }
  } else {
    
  }
}

async function triggerPunillaEnding() {
  if (!fader || !player) return;
  
  
  await fader.toBlack({ duration: 1200 });
  
  
  await new Promise(resolve => setTimeout(resolve, 300));
  
  
  player.mesh.position.set(-0.17, 0, 58.57);
  player.velocity = 0;
  
  
  if (camera) {
    camera.position.set(player.mesh.position.x + 30, 30, player.mesh.position.z + 30);
    camera.lookAt(player.mesh.position);
  }
  
  
  await new Promise(resolve => setTimeout(resolve, 300));
  
  
  await fader.fromBlack({ duration: 1200 });
  
  
  await new Promise(resolve => setTimeout(resolve, 800));
  
  
  let finalLandmark = landmarks.find(lm => lm.userData.dialogueKey === 'lm_9' || lm.userData.id === 'lm_9');
  
  if (!finalLandmark) {
    
    const dummyGeom = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    const dummyMat = new THREE.MeshBasicMaterial({ visible: false });
    finalLandmark = new THREE.Mesh(dummyGeom, dummyMat);
    finalLandmark.position.copy(player.mesh.position);
    finalLandmark.userData = {
      id: 'lm_9',
      dialogueKey: 'lm_9',
      visited: false,
      dialogIndex: 0,
      _counted: true
    };
    scene.add(finalLandmark);
    landmarks.push(finalLandmark);
  }
  
  
  enqueueDialogue(finalLandmark);
  
  
  
  const checkFinalDialogue = setInterval(() => {
    if (finalLandmark.userData.visited && !dialogueActive) {
      clearInterval(checkFinalDialogue);
      showEndingScreen();
    }
  }, 100);
}

async function showEndingScreen() {
  if (!fader) return;
  
  
  await fader.toBlack({ duration: 1000 });
  
  
  const endScreen = document.createElement('div');
  endScreen.style.position = 'fixed';
  endScreen.style.top = '0';
  endScreen.style.left = '0';
  endScreen.style.width = '100vw';
  endScreen.style.height = '100vh';
  endScreen.style.display = 'flex';
  endScreen.style.alignItems = 'center';
  endScreen.style.justifyContent = 'center';
  endScreen.style.backgroundColor = '#000';
  endScreen.style.zIndex = '99999';
  endScreen.style.fontFamily = 'Arial, sans-serif';
  endScreen.style.fontSize = '120px';
  endScreen.style.fontWeight = 'bold';
  endScreen.style.color = '#fff';
  endScreen.style.opacity = '0';
  endScreen.style.transition = 'opacity 2s ease-in';
  endScreen.textContent = 'FIN.';
  document.body.appendChild(endScreen);
  
  
  setTimeout(() => {
    endScreen.style.opacity = '1';
  }, 100);
  
  
  setTimeout(() => {
    window.location.reload();
  }, 5000);
}

 
async function switchCity(nextKey) {
  try {
    
    const center = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    if (player && player.mesh) {
      
      const v = player.mesh.position.clone();
      v.project(camera);
      center.x = (v.x * 0.5 + 0.5) * window.innerWidth;
      center.y = ( -v.y * 0.5 + 0.5) * window.innerHeight;
    }
    await fader.toBlack({ duration: 700, center });

    
    try {
      
      
      const toRemove = [];
      scene.traverse((obj) => { if (obj !== camera) toRemove.push(obj); });
      toRemove.forEach((o) => {
        if (o.parent) o.parent.remove(o);
        if (o.geometry) try { o.geometry.dispose(); } catch(_) {}
        const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        mats.forEach(m => {
          if (!m) return;
          try { m.dispose && m.dispose(); } catch(_) {}
          ['map','normalMap','roughnessMap','metalnessMap','alphaMap','aoMap','emissiveMap'].forEach(k => {
            if (m[k] && m[k].dispose) try { m[k].dispose(); } catch(_) {}
          });
        });
      });
      
      const removeOverlay = [];
      overlayScene.traverse((obj) => removeOverlay.push(obj));
      removeOverlay.forEach((o) => {
        if (o.parent) o.parent.remove(o);
        if (o.geometry) try { o.geometry.dispose(); } catch(_) {}
        const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        mats.forEach(m => {
          if (!m) return;
          try { m.dispose && m.dispose(); } catch(_) {}
          ['map','normalMap','roughnessMap','metalnessMap','alphaMap','aoMap','emissiveMap'].forEach(k => {
            if (m[k] && m[k].dispose) try { m[k].dispose(); } catch(_) {}
          });
        });
      });
      maskMesh = null;
      playerShadow = null;
      landmarks = [];
      occlusionMeshes = [];
      meshIdToBuilding = new Map();
      cellToBuildings = new Map();
    } catch (e) {
      console.warn('switchCity: cleanup error', e);
    }

    
    try {
      const currentKey = localStorage.getItem(CITY_STORAGE_KEY) || 'cordoba_capital';
      let addKm = 0;
      if (currentKey === 'cordoba_capital' && nextKey === 'carlos_paz') addKm = 36.5;
      if (currentKey === 'carlos_paz' && nextKey === 'punilla') addKm = 14.9;
      if (addKm > 0) {
        const meters = parseFloat(localStorage.getItem(DIST_TOTAL_KEY) || '0') || 0;
        const newMeters = meters + addKm * 1000;
        localStorage.setItem(DIST_TOTAL_KEY, String(newMeters));
        ui.updateKm(newMeters);
      }
    } catch(_) {}

    
    selectedCityKey = nextKey;
  await initGame();
  try { ui.updateCityName && ui.updateCityName(currentCityName); } catch(_) {}

    
    await fader.fromBlack({ duration: 700 });
  } catch (e) {
    console.warn('switchCity failed, falling back to reload', e);
    setTimeout(() => location.reload(), 300);
  }
}
function onResize(){
  const w = innerWidth; const h = innerHeight; const aspect = w/h; const frustum = 40;
  camera.left = -frustum*aspect/2; camera.right = frustum*aspect/2; camera.top = frustum/2; camera.bottom = -frustum/2;
  camera.updateProjectionMatrix();
  renderer.setSize(w,h);
}

function animate(){
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  
  if (debugRenderPass) {
    const now = performance.now();
    if (now - _lastRenderLog > 1200) {
      let mainCount = 0, overlayCount = 0;
      scene.traverse(()=>{ mainCount++; });
      overlayScene.traverse(()=>{ overlayCount++; });
  
      _lastRenderLog = now;
    }
  }

  if (player && !dialogueActive && !isPaused){
    const input = {
      forward: keys['KeyW'] || keys['ArrowUp'],
      back: keys['KeyS'] || keys['ArrowDown'],
      left: keys['KeyA'] || keys['ArrowLeft'],
      right: keys['KeyD'] || keys['ArrowRight']
    };
    const prev = player.mesh.position.clone();
    player.update(dt, input);

    
    if (collisionsEnabled) {
      for (const b of cityData.buildings) {
        if (!b || !b.mesh) continue;
        const bx = b.mesh.position.x, bz = b.mesh.position.z;
        const hx = (b.halfSize && b.halfSize.x !== undefined) ? b.halfSize.x : b.halfSize;
        const hz = (b.halfSize && b.halfSize.y !== undefined) ? b.halfSize.y : b.halfSize;

        const dx = player.mesh.position.x - bx;
        const dz = player.mesh.position.z - bz;
        const penX = (player.radius + hx) - Math.abs(dx);
        const penZ = (player.radius + hz) - Math.abs(dz);
        if (penX > 0 && penZ > 0) {
          
          if (penX < penZ) {
            player.mesh.position.x += (dx < 0 ? -penX : penX);
          } else {
            player.mesh.position.z += (dz < 0 ? -penZ : penZ);
          }
          
          if (typeof player.velocity === 'number') player.velocity *= 0.35;
          
        }
      }
    }

    
    {
      const baseOffset = new THREE.Vector3(30, 30, 30);
      const desired = player.mesh.position.clone().add(baseOffset);
      camera.position.lerp(desired, 0.18);
      camera.lookAt(player.mesh.position);
    }

    
    try {
      const nowPos = player.mesh.position;
      const frameDist = nowPos.distanceTo(prev);
      if (frameDist > 0) {
        const current = parseFloat(localStorage.getItem(DIST_TOTAL_KEY) || '0') || 0;
        const nextVal = current + frameDist;
        localStorage.setItem(DIST_TOTAL_KEY, String(nextVal));
        ui.updateKm(nextVal);
      }
    } catch(_) {}

    
    try {
      if (typeof player.velocity === 'number') {
        const kmh = Math.max(0, player.velocity * 3.6);
        ui.updateSpeed && ui.updateSpeed(kmh);
      }
    } catch(_) {}

    

    
    try {
      if (headlightL && headlightR) {
        const base = player.mesh.position.clone();
        const forward = new THREE.Vector3(0,0,1).applyQuaternion(player.mesh.quaternion).normalize();
        const right = new THREE.Vector3(1,0,0).applyQuaternion(player.mesh.quaternion).normalize();
        const up = new THREE.Vector3(0,1,0);
        const offsetY = 1.1;
        const lateral = 0.7;
        headlightL.position.copy(base.clone().add(up.clone().multiplyScalar(offsetY)).add(right.clone().multiplyScalar(-lateral)).add(forward.clone().multiplyScalar(0.35)));
        headlightR.position.copy(base.clone().add(up.clone().multiplyScalar(offsetY)).add(right.clone().multiplyScalar(lateral)).add(forward.clone().multiplyScalar(0.35)));
        const targetPos = base.clone().add(forward.clone().multiplyScalar(4.5));
        targetPos.y = 0.05;
        headlightL.target.position.copy(targetPos);
        headlightR.target.position.copy(targetPos);
        headlightL.target.updateMatrixWorld();
        headlightR.target.updateMatrixWorld();
      }
    } catch(_) {}

  
  
  animate._lastOccCheck = animate._lastOccCheck || 0;
  const nowTS = performance.now();
  const doOcc = (nowTS - animate._lastOccCheck) > 66;
  const targetAlphaNow = doOcc ? getOcclusionProximity() : (_occlTarget ? 1.0 : 0.0);
  if (doOcc) animate._lastOccCheck = nowTS;
  _occlTarget = targetAlphaNow > 0.0;

    
  
  try { updateFacadesByCamera(nowTS); } catch(_) {}

    if (maskMesh) {
      const p = player.mesh.position;
      maskMesh.position.set(p.x, p.y + 0.5, p.z);
      
      maskMesh.quaternion.copy(camera.quaternion);
  
  const spd = (targetAlphaNow > _lensAlpha) ? LENS_FADE_SPEED_ON : LENS_FADE_SPEED_OFF;
  const k = Math.min(1, dt * spd);
    _lensAlpha += (targetAlphaNow - _lensAlpha) * k;
      maskMesh.visible = _lensAlpha > 0.02;
      const sx = maskRadius * lensScaleX * _lensAlpha;
      const sy = maskRadius * lensScaleY * _lensAlpha;
      maskMesh.scale.set(sx, sy, 1);
    }

    
    if (playerShadow && maskMesh) {
      const p = player.mesh.position;
      playerShadow.position.set(p.x, 0.011, p.z);
      
      const base = 1.2;
      const spd = typeof player.velocity === 'number' ? player.velocity : 0;
      const stretch = Math.min(1.6, 1.0 + (spd || 0) * 0.03);
      playerShadow.scale.set(base * stretch, base, 1);
      playerShadow.visible = _lensAlpha > 0.02;
    }

    
    try {
      if (cityData && cityData.buildings && player && player.mesh) {
        for (const b of cityData.buildings) {
          if (!b || !b.mesh) continue;
          const obj = b.mesh;
          const border = obj.userData && obj.userData._interactionBorder;
          const marker = obj.userData && obj.userData._interactionMarker;
          const markerRadius = obj.userData && obj.userData._markerRadius;
          const half = obj.userData && obj.userData._interactionHalf;
          const collider = obj.userData && obj.userData._interactionCollider;
          if (!border || !half || !collider) continue;
          
          const dx = Math.abs(player.mesh.position.x - collider.position.x);
          const dz = Math.abs(player.mesh.position.z - collider.position.z);
          const inside = dx <= (half.x + (player.radius || 0)) && dz <= (half.y + (player.radius || 0));
          if (border.visible !== !!inside) border.visible = !!inside;
          
          
          if (marker && markerRadius) {
            const markerDist = Math.sqrt(
              Math.pow(player.mesh.position.x - marker.position.x, 2) + 
              Math.pow(player.mesh.position.z - marker.position.z, 2)
            );
            const onMarker = markerDist <= (markerRadius + (player.radius || 0));
            
            
            if (onMarker) {
              const pulseSpeed = 3.0;
              const pulseAmount = 0.15;
              const pulse = 1.0 + Math.sin(Date.now() * 0.001 * pulseSpeed) * pulseAmount;
              marker.scale.set(pulse, pulse, 1);
              marker.material.opacity = 0.75 + Math.sin(Date.now() * 0.001 * pulseSpeed) * 0.15;
              
              
              obj.userData._playerOnMarker = true;
            } else {
              marker.scale.set(1, 1, 1);
              marker.material.opacity = 0.75;
              obj.userData._playerOnMarker = false;
            }
          }
        }
      }
    } catch(_) {}

    
    
  }

  
  
  renderer.autoClear = true;
  renderer.render(scene, camera);
  
  renderer.clearDepth();
  renderer.autoClear = false;
  
  renderer.render(overlayScene, camera);
  
  renderer.autoClear = true;
  
  try {
    const startMs = parseInt(localStorage.getItem(SESSION_START_KEY) || String(Date.now()), 10) || Date.now();
    const nowMs = Date.now();
    const pausedAcc = _timerPauseOffsetMs + (isPaused && _pauseStartedAtMs ? (nowMs - _pauseStartedAtMs) : 0);
    const seconds = Math.max(0, (nowMs - startMs - pausedAcc) / 1000);
    ui.updateTimer(seconds);
  } catch(_) {}

  
  try {
    animate._acc = (animate._acc || 0) + dt;
    animate._fps = (animate._fps || 0) * 0.9 + (1 / Math.max(0.0001, dt)) * 0.1;
    
    animate._posLogAcc = (animate._posLogAcc || 0) + dt;
    if (animate._posLogAcc > 0.8) {
      animate._posLogAcc = 0;
    }
    if (animate._acc > 0.5) {
      animate._acc = 0;
      const info = renderer.info;
      let memText = 'N/A';
      if (performance && performance.memory) {
        const used = performance.memory.usedJSHeapSize / (1024*1024);
        const total = performance.memory.totalJSHeapSize / (1024*1024);
        memText = `${used.toFixed(0)} / ${total.toFixed(0)} MB`;
      }
      ui.updateStats && ui.updateStats({
        fps: animate._fps,
        calls: info.render.calls,
        tris: info.render.triangles,
        geoms: info.memory.geometries,
        tex: info.memory.textures,
        mem: memText
      });
    }
  } catch(_) {}
}

 
function createGroundTexture(size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  
  ctx.fillStyle = '#8dc38d';
  ctx.fillRect(0,0,size,size);
  
  const dots = Math.floor(size * 0.9);
  for (let i = 0; i < dots; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = Math.random() * 2.6 + 0.5;
    const shade = Math.random();
    if (shade < 0.5) ctx.fillStyle = 'rgba(40,90,40,0.28)'; else ctx.fillStyle = 'rgba(190,235,190,0.22)';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI*2); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 2;
  tex.needsUpdate = true;
  return tex;
}

 

 
function ensureHeadlights(){
  const k = (currentCityKey || '').toLowerCase();
  const enable = k.includes('carlos') || k.includes('punilla');
  if (!enable) { removeHeadlights(); return; }
  if (headlightL && headlightR) return;
  const mk = (intensity, distance, angle) => {
    const s = new THREE.SpotLight(0xfff4d6, intensity, distance, angle, 0.4, 1.0);
    s.castShadow = false;
    s.userData._managed = true;
    s.target = new THREE.Object3D();
    scene.add(s.target);
    scene.add(s);
    return s;
  };
  const preset = presetForCity(currentCityKey);
  const isNight = preset === 'night';
  const intensity = isNight ? 3.0 : 2.2;
  const distance = isNight ? 34 : 24;
  const angle = Math.PI/9;
  headlightL = mk(intensity, distance, angle);
  headlightR = mk(intensity, distance, angle);
  headlightL.penumbra = 0.6; headlightR.penumbra = 0.6;
  headlightL.decay = 2.0; headlightR.decay = 2.0;
}
function removeHeadlights(){
  [headlightL, headlightR].forEach(l => { if (!l) return; try { scene.remove(l); l.target && scene.remove(l.target); } catch(_) {} });
  headlightL = headlightR = null;
}

 
function ensureCabinLight(){
  
  const preset = presetForCity(currentCityKey);
  const enable = (preset === 'dusk' || preset === 'night');
  if (!enable) { removeCabinLight(); return; }
  if (!player || !player.mesh) return;
  if (cabinLight) return;
  
  cabinLight = new THREE.PointLight(0xfff0cc, preset === 'night' ? 0.9 : 0.7, 3.2, 2.0);
  cabinLight.userData._managed = true;
  cabinLight.castShadow = false;
  
  try {
    cabinLight.position.set(0, 0.6, 0);
  } catch(_) {}
  
  player.mesh.add(cabinLight);
}
function removeCabinLight(){
  if (cabinLight) {
    try { cabinLight.parent && cabinLight.parent.remove(cabinLight); } catch(_) {}
  }
  cabinLight = null;
}

 
function createShadowTexture(size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size/2, size/2, size*0.15, size/2, size/2, size*0.5);
  g.addColorStop(0.0, 'rgba(0,0,0,0.45)');
  g.addColorStop(0.6, 'rgba(0,0,0,0.18)');
  g.addColorStop(1.0, 'rgba(0,0,0,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0,0,size,size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function ensurePlayerShadow(){
  if (playerShadow) return;
  const tex = createShadowTexture(256);
  const mat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 1.0, depthWrite: false, alphaMap: tex });
  
  mat.stencilWrite = true;
  mat.stencilRef = 1;
  mat.stencilFunc = THREE.EqualStencilFunc;
  mat.stencilMask = 0xff;
  mat.stencilFail = THREE.KeepStencilOp;
  mat.stencilZFail = THREE.KeepStencilOp;
  mat.stencilZPass = THREE.KeepStencilOp;

  const geo = new THREE.PlaneGeometry(1, 1);
  const shadow = new THREE.Mesh(geo, mat);
  shadow.rotation.x = -Math.PI/2;
  shadow.position.set(0, 0.011, 0);
  shadow.renderOrder = 10000;
  scene.add(shadow);
  playerShadow = shadow;
}

 
function isPlayerOccluded(){
  if (!player || !camera || !occlusionRaycaster || !occlusionMeshes || occlusionMeshes.length === 0) return false;
  const from = camera.position;
  const to = player.mesh.position.clone().add(new THREE.Vector3(0, 1.0, 0));
  const dir = to.clone().sub(from);
  const dist = dir.length();
  if (dist < 0.001) return false;
  dir.normalize();
  occlusionRaycaster.set(from, dir);
  occlusionRaycaster.near = 0.1;
  occlusionRaycaster.far = dist - 0.05;
  const hits = occlusionRaycaster.intersectObjects(occlusionMeshes, false);
  return hits && hits.length > 0;
}

 
function getOcclusionProximity(){
  if (!player || !camera || !occlusionRaycaster || !occlusionMeshes || occlusionMeshes.length === 0) return 0.0;

  const from = camera.position.clone();
  const baseTo = player.mesh.position.clone().add(new THREE.Vector3(0, 1.0, 0));

  
  const evalRay = (toPoint) => {
    const v = toPoint.clone().sub(from);
    const dist = v.length();
    if (dist < 0.001) return 0.0;
    const vHat = v.clone().normalize();
    occlusionRaycaster.set(from, vHat);
    occlusionRaycaster.near = 0.1;
    occlusionRaycaster.far = dist - 0.05;
    const hits = occlusionRaycaster.intersectObjects(occlusionMeshes, false);
    if (!hits || hits.length === 0) return 0.0;
    const hitDist = hits[0].distance;
    
    const distProjToPlayer = baseTo.clone().sub(from).dot(vHat);
    const g = distProjToPlayer - hitDist;
    const gEff = Math.max(0.0, g - OCCL_PROX_BONUS);
    const p = 1.0 - Math.min(1.0, Math.max(0.0, gEff / OCCL_PROX_MARGIN));
    return p;
  };

  
  {
    const v = baseTo.clone().sub(from);
    const dist = v.length();
    if (dist >= 0.001) {
      v.normalize();
      occlusionRaycaster.set(from, v);
      occlusionRaycaster.near = 0.1;
      occlusionRaycaster.far = dist - 0.05;
      const hits = occlusionRaycaster.intersectObjects(occlusionMeshes, false);
      if (hits && hits.length > 0) return 1.0;
    }
  }

  
  let proximity = 0.0;
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion).normalize();
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion).normalize();
  const sideRadius = Math.max(0.2, maskRadius * SIDE_RADIUS_FACTOR);
  for (let i = 0; i < OCCL_SIDE_SAMPLES; i++) {
    const ang = (i / OCCL_SIDE_SAMPLES) * Math.PI * 2.0;
    const offset = right.clone().multiplyScalar(Math.cos(ang) * sideRadius)
      .add(up.clone().multiplyScalar(Math.sin(ang) * sideRadius));
    const to = baseTo.clone().add(offset);
    proximity = Math.max(proximity, evalRay(to));
    if (proximity >= 1.0) break;
  }
  return proximity;
}

