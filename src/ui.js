import * as THREE from 'three';
import { loadGLTF } from './loader.js';

const I18N = {
  es: {
    title_main: 'Cordoba en Familia',
    start_start: 'Comenzar',
    start_options: 'Opciones',
    options_title: 'Opciones',
    options_language: 'Idioma',
    options_sound_enabled: 'Sonido activado',
    options_music_volume: 'Volumen Música',
    options_sfx_volume: 'Volumen SFX',
    options_back: 'Volver',
    step_lang_title: 'Seleccionar Idioma',
    next: 'Siguiente',
    step1_title: 'Seleccionar Protagonista',
    char_padre: 'Padre',
    step2_title: 'Seleccionar Mascota',
    pet_perro: 'Perro',
    pet_gato: 'Gato',
    back: 'Volver',
    play: 'Jugar!',
    end_title: 'Fin',
    end_restart: 'Reiniciar',
    end_exit: 'Salir',
    pause_title: 'Pausa',
    controls_text: 'Controles: WASD / Flechas: mover · Espacio: info · Esc: Pausa · B: bocina',
    music_label: 'Música',
    sfx_label: 'Efectos',
    resume_button: 'Reanudar (Esc)',
    sound_on: 'Sonido: ON',
    sound_off: 'Sonido: OFF',
    speed_unit: 'km/h',
    km_unit: 'km'
  },
  en: {
    title_main: 'Cordoba with Family',
    start_start: 'Start',
    start_options: 'Options',
    options_title: 'Options',
    options_language: 'Language',
    options_sound_enabled: 'Sound enabled',
    options_music_volume: 'Music Volume',
    options_sfx_volume: 'SFX Volume',
    options_back: 'Back',
    step_lang_title: 'Select Language',
    next: 'Next',
    step1_title: 'Select Character',
    char_padre: 'Father',
    step2_title: 'Select Pet',
    pet_perro: 'Dog',
    pet_gato: 'Cat',
    back: 'Back',
    play: 'Play!',
    end_title: 'End',
    end_restart: 'Restart',
    end_exit: 'Exit',
    pause_title: 'Pause',
    controls_text: 'Controls: WASD/Arrows: move · Space: info · Esc: Pause · B: horn',
    music_label: 'Music',
    sfx_label: 'Effects',
    resume_button: 'Resume (Esc)',
    sound_on: 'Sound: ON',
    sound_off: 'Sound: OFF',
    speed_unit: 'km/h',
    km_unit: 'km'
  },
  'pt-br': {
    title_main: 'Córdoba em Família',
    start_start: 'Começar',
    start_options: 'Opções',
    options_title: 'Opções',
    options_language: 'Idioma',
    options_sound_enabled: 'Som ativado',
    options_music_volume: 'Volume da Música',
    options_sfx_volume: 'Volume de Efeitos',
    options_back: 'Voltar',
    step_lang_title: 'Selecionar Idioma',
    next: 'Avançar',
    step1_title: 'Selecionar Personagem',
    char_padre: 'Pai',
    step2_title: 'Selecionar Mascote',
    pet_perro: 'Cachorro',
    pet_gato: 'Gato',
    back: 'Voltar',
    play: 'Jogar!',
    end_title: 'Fim',
    end_restart: 'Reiniciar',
    end_exit: 'Sair',
    pause_title: 'Pausa',
    controls_text: 'Controles: WASD/Setas: mover · Espaço: info · Esc: Pausa · B: buzina',
    music_label: 'Música',
    sfx_label: 'Efeitos',
    resume_button: 'Retomar (Esc)',
    sound_on: 'Som: ON',
    sound_off: 'Som: OFF',
    speed_unit: 'km/h',
    km_unit: 'km'
  }
};

function normalizeLang(raw){
  const v = String(raw||'es').trim().toLowerCase();
  if (v.startsWith('en')) return 'en';
  if (v.startsWith('pt')) return 'pt-br';
  return 'es';
}
function currentLang(){
  try { return normalizeLang(localStorage.getItem('opt_lang')||'es'); } catch(_) { return 'es'; }
}
function t(key){
  const lang = currentLang();
  const dict = I18N[lang] || I18N.es;
  return (dict && dict[key]) || (I18N.es && I18N.es[key]) || key;
}
function applyI18n(){
  try {
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const k = el.getAttribute('data-i18n');
      if (!k) return;
      el.textContent = t(k);
    });
  } catch(_) {}
}

const _PORTRAIT_KEYS = { y: 'portrait_y', d: 'portrait_dist', x: 'portrait_x', z: 'portrait_z', yaw: 'portrait_yaw_deg', pitch: 'portrait_pitch_deg', roll: 'portrait_roll_deg', scale: 'portrait_scale' };
let _activePortraitProfile = 'padre';
function _storageKey(base, profile){ return profile ? `${base}_${profile}` : base; }
function _getPortraitAdjust(){
  const p = _activePortraitProfile || '';
  const y = parseFloat(localStorage.getItem(_storageKey(_PORTRAIT_KEYS.y, p)) || '0') || 0;
  const d = parseFloat(localStorage.getItem(_storageKey(_PORTRAIT_KEYS.d, p)) || '1') || 1;
  const x = parseFloat(localStorage.getItem(_storageKey(_PORTRAIT_KEYS.x, p)) || '0') || 0;
  const z = parseFloat(localStorage.getItem(_storageKey(_PORTRAIT_KEYS.z, p)) || '0') || 0;
  const yawDeg = parseFloat(localStorage.getItem(_storageKey(_PORTRAIT_KEYS.yaw, p)) || '0') || 0;
  const pitchDeg = parseFloat(localStorage.getItem(_storageKey(_PORTRAIT_KEYS.pitch, p)) || '0') || 0;
  const rollDeg = parseFloat(localStorage.getItem(_storageKey(_PORTRAIT_KEYS.roll, p)) || '0') || 0;
  const scale = parseFloat(localStorage.getItem(_storageKey(_PORTRAIT_KEYS.scale, p)) || '1') || 1;
  return { yOffset: y, distMul: d, xOffset: x, zOffset: z, yawDeg, pitchDeg, rollDeg, scaleMul: scale };
}
function _setPortraitAdjust(yOffset, distMul, xOffset, zOffset, yawDeg, scaleMul, pitchDeg, rollDeg){
  const p = _activePortraitProfile || '';
  try { localStorage.setItem(_storageKey(_PORTRAIT_KEYS.y, p), String(yOffset)); } catch(_) {}
  try { localStorage.setItem(_storageKey(_PORTRAIT_KEYS.d, p), String(distMul)); } catch(_) {}
  try { localStorage.setItem(_storageKey(_PORTRAIT_KEYS.x, p), String(xOffset)); } catch(_) {}
  try { localStorage.setItem(_storageKey(_PORTRAIT_KEYS.z, p), String(zOffset)); } catch(_) {}
  try { localStorage.setItem(_storageKey(_PORTRAIT_KEYS.yaw, p), String(yawDeg)); } catch(_) {}
  try { localStorage.setItem(_storageKey(_PORTRAIT_KEYS.pitch, p), String(pitchDeg||0)); } catch(_) {}
  try { localStorage.setItem(_storageKey(_PORTRAIT_KEYS.roll, p), String(rollDeg||0)); } catch(_) {}
  try { localStorage.setItem(_storageKey(_PORTRAIT_KEYS.scale, p), String(scaleMul)); } catch(_) {}
}
function _setActiveProfile(p){ _activePortraitProfile = p || ''; }
function _seedPortraitDefaults(){
  const setIfMissing = (profile, vals) => {
    const hasAny = localStorage.getItem(_storageKey(_PORTRAIT_KEYS.scale, profile));
    if (hasAny !== null) return;
    const prev = _activePortraitProfile; _activePortraitProfile = profile;
    _setPortraitAdjust(vals.y, vals.d, vals.x, vals.z, vals.yaw, vals.s, vals.pitch||0, vals.roll||0);
    _activePortraitProfile = prev;
  };
  setIfMissing('padre', { y: 0.80, d: 1.21, x: -0.01, z: 0.16, yaw: 5, s: 0.55 });
  setIfMissing('perro', { y: -0.01, d: 2.01, x: -0.15, z: -0.50, yaw: -18, s: 0.54 });
  setIfMissing('gato',  { y: -0.01, d: 2.01, x: -0.15, z: -0.50, yaw: -18, s: 0.54 });
}


const _activePreviews = new Set();

function createPreviewRenderer(canvas, modelPath, { targetSize = 1.5, rotationY = 0, elevation = 0.25, baseColor = 0x999999, profileKey = '' } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const w = canvas.width || canvas.clientWidth || 240;
  const h = canvas.height || canvas.clientHeight || 160;
  renderer.setSize(w, h, false);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.domElement.style.display = 'block';

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, w / h, 0.01, 100);
  camera.position.set(0, 1.6, 5);
  camera.lookAt(0, 1, 0);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1.0);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xffffff, 0.7);
  dir.position.set(5, 10, 5);
  scene.add(dir);

  let node = null;
  let animId = null;
  const clock = new THREE.Clock();
  let disposed = false;
  const state = { node: null, camera, baseScale: null, profileKey: profileKey || '' };

  loadGLTF(modelPath, { targetSize, rotationY }).then((g) => {
    if (disposed) return;
    node = g; state.node = node;

    const box = new THREE.Box3().setFromObject(node);
    const center = new THREE.Vector3(); box.getCenter(center);
    node.position.sub(center);
    box.setFromObject(node);
    const minY = box.min.y;
    node.position.y -= minY;
    node.position.y += elevation;

    node.traverse((c) => {
    if (c.isMesh) {
      const mats = Array.isArray(c.material) ? c.material : [c.material];
      const newMats = mats.map((mat) => {
        if (!mat) return new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.5, metalness: 0.05 });

        const hasMap = !!mat.map;
        const hasDistinctColor = !!mat.color && (mat.color.r !== 1 || mat.color.g !== 1 || mat.color.b !== 1);

        if (hasMap || hasDistinctColor) {
          return mat;
        } else {
          return new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.5, metalness: 0.05 });
        }
      });

      c.material = newMats.length === 1 ? newMats[0] : newMats;
      c.castShadow = true;
      c.receiveShadow = true;
    }
    });

  try { node.rotation.set(0, rotationY || 0, 0); } catch(_) {}
    
    try { node.rotation.set(0, rotationY || 0, 0); } catch(_) {}
    
    state.baseScale = node.scale.clone();
    
    try {
      const prevProfile = _activePortraitProfile; if (state.profileKey) _setActiveProfile(state.profileKey);
      const adj0 = _getPortraitAdjust();
      const yawRad = (adj0.yawDeg || 0) * Math.PI / 180;
      const pitchRad = (adj0.pitchDeg || 0) * Math.PI / 180;
      const rollRad = (adj0.rollDeg || 0) * Math.PI / 180;
      node.rotation.set(pitchRad, yawRad, rollRad);
      node.scale.copy(state.baseScale.clone().multiplyScalar(Math.max(0.2, Math.min(3, adj0.scaleMul || 1))));
      if (state.profileKey) _setActiveProfile(prevProfile);
    } catch(_) {}
    scene.add(node);

    try {
  const prevProfile = _activePortraitProfile; if (state.profileKey) _setActiveProfile(state.profileKey);
  const bbox = new THREE.Box3().setFromObject(node);
      const size = new THREE.Vector3(); bbox.getSize(size);
      const center2 = new THREE.Vector3(); bbox.getCenter(center2);
      const adj = _getPortraitAdjust();
      const lookY = bbox.max.y - size.y * 0.12 + adj.yOffset;
      const lookAt = new THREE.Vector3(center2.x + (adj.xOffset||0), lookY, center2.z + (adj.zOffset||0));
      const desiredSpan = size.y * 0.55;
      const fovRad = (camera.fov || 45) * Math.PI / 180;
      const dist = Math.max(0.25, (desiredSpan * 0.5) / Math.tan(fovRad / 2)) * Math.max(0.5, Math.min(2.5, adj.distMul));
      camera.position.set(center2.x, lookY, center2.z + dist);
      camera.lookAt(lookAt);
      if (state.profileKey) _setActiveProfile(prevProfile);
    } catch(_) {}
  }).catch((err) => {
    console.warn('Preview load error', modelPath, err);
  });

  const render = () => {
    if (disposed) return;
    const dt = clock.getDelta();
    renderer.render(scene, camera);
    animId = requestAnimationFrame(render);
  };
  animId = requestAnimationFrame(render);

  function dispose() {
    disposed = true;
    if (animId) cancelAnimationFrame(animId);
    try { renderer.forceContextLoss(); } catch (e) {}
    _activePreviews.delete(state);
  }

  _activePreviews.add(state);

  return { dispose };
}

export function setupUI(onRestart, onStart) {
  const get = id => document.getElementById(id);

  const menu = get('menu');
  
  try {
    const startMenu = get('startMenu');
    const optionsMenu = get('optionsMenu');
    startMenu?.classList.add('chalkboard','chalk-font');
    optionsMenu?.classList.add('chalkboard','chalk-font');
    menu?.classList.add('chalkboard','chalk-font');
  } catch(_) {}

  const styleChalkButton = (btn, active=false) => {
    if (!btn) return;
    btn.classList.add('chalk-font');
    btn.style.padding = '8px 12px';
    btn.style.borderRadius = '10px';
    btn.style.border = '2px solid rgba(255,255,255,0.22)';
    btn.style.cursor = 'pointer';
    btn.style.fontSize = '16px';
    btn.style.color = '#f8f8f8';
    btn.style.background = active ? '#2d6e3ce6' : 'rgba(38,38,48,0.75)';
    btn.onmouseenter = () => { btn.style.filter = 'brightness(1.08)'; };
    btn.onmouseleave = () => { btn.style.filter = 'none'; };
  };
  const styleOptionControls = () => {
    const optSound = get('opt-sound');
    if (optSound) {
      try { optSound.style.accentColor = '#eaffea'; } catch(_) {}
      optSound.style.transform = 'scale(1.2)';
      optSound.style.marginRight = '4px';
    }
    const optMusicVolume = get('opt-music-volume');
    if (optMusicVolume) {
      try { optMusicVolume.style.accentColor = '#eaffea'; } catch(_) {}
      optMusicVolume.style.height = '6px';
    }
    const optSfxVolume = get('opt-sfx-volume');
    if (optSfxVolume) {
      try { optSfxVolume.style.accentColor = '#eaffea'; } catch(_) {}
      optSfxVolume.style.height = '6px';
    }
  };
  
  try { _seedPortraitDefaults(); } catch(_) {}
  const startMenu = get('startMenu');
  const optionsMenu = get('optionsMenu');
  const btnStartGame = get('btnStartGame');
  const btnOptions = get('btnOptions');
  const btnOptionsBack = get('btnOptionsBack');
  const optSound = get('opt-sound');
  const optLang = get('opt-lang');
  const langCards = Array.from(document.querySelectorAll('#langCards [data-lang], #langCardsMain [data-lang]'));
  const optMusicVolume = get('opt-music-volume');
  const optSfxVolume = get('opt-sfx-volume');
  const stepLang = get('stepLang');
  const stepCity = get('stepCity');
  const step1 = get('step1');
  const step2 = get('step2');
  const restartBtns = [get('restartBtn'), get('restartBtn2')];
  const playBtn = get('playBtn');
  const nextToPetsBtn = get('nextToPetsBtn');
  const nextToCharsCityBtn = get('nextToCharsCityBtn');
  const backToCharsBtn = get('backToCharsBtn');
  const nextToCityFromLangBtn = get('nextToCityFromLangBtn');

  try {
    styleChalkButton(btnStartGame, true);
    styleChalkButton(btnOptions);
    styleChalkButton(btnOptionsBack);
    styleChalkButton(nextToCityFromLangBtn);
    styleChalkButton(nextToCharsCityBtn);
    styleChalkButton(nextToPetsBtn);
    styleChalkButton(backToCharsBtn);
    styleChalkButton(playBtn, true);
    if (Array.isArray(restartBtns)) restartBtns.forEach(b => styleChalkButton(b));
    styleOptionControls();
  } catch(_) {}

  // initial i18n pass and bind to language changes
  try {
    applyI18n();
    document.addEventListener('cef-lang-changed', () => applyI18n());
  } catch(_) {}

  const cityCards = Array.from(menu.querySelectorAll('[data-city]'));
  const charCards = Array.from(menu.querySelectorAll('[data-char]'));
  const petCards = Array.from(menu.querySelectorAll('[data-pet]'));

  const charModels = {
    padre: 'assets/models/padre.glb'
  };
  const petModels = {
    perro: 'assets/models/perro.glb',
    gato: 'assets/models/gato.glb'
  };

  let selectedChar = 'padre';
  let selectedPet = null;
  let selectedCity = 'cordoba_capital';

  if (btnStartGame) btnStartGame.addEventListener('click', () => {
    try { import('./audio.js').then(m => m.playClick && m.playClick()); } catch(_) {}
    startMenu?.classList.add('hidden');
    menu?.classList.remove('hidden');
    
    stepLang?.classList.remove('hidden');
    stepCity?.classList.add('hidden');
    step1?.classList.add('hidden');
    step2?.classList.add('hidden');
  });

  if (btnOptions) btnOptions.addEventListener('click', () => {
    try { import('./audio.js').then(m => m.playClick && m.playClick()); } catch(_) {}
    optionsMenu?.classList.remove('hidden');
    startMenu?.classList.add('hidden');
  });
  if (btnOptionsBack) btnOptionsBack.addEventListener('click', () => {
    try { import('./audio.js').then(m => m.playClick && m.playClick()); } catch(_) {}
    optionsMenu?.classList.add('hidden');
    startMenu?.classList.remove('hidden');
  });

  
  try {
    const SOUND_KEY = 'opt_sound';
    const LANG_KEY = 'opt_lang';
    if (optSound) {
      const saved = localStorage.getItem(SOUND_KEY);
      optSound.checked = saved === null ? true : saved === '1';
      optSound.addEventListener('change', async () => {
        localStorage.setItem(SOUND_KEY, optSound.checked ? '1' : '0');
        try {
          const a = await import('./audio.js');
          a.setEnabled && a.setEnabled(!!optSound.checked);
          if (optSound.checked) a.startMusic && a.startMusic();
        } catch (_) {}
      });
    }
    if (optLang) {
      const savedL = localStorage.getItem(LANG_KEY) || 'es';
      optLang.value = savedL;
      optLang.addEventListener('change', () => {
        localStorage.setItem(LANG_KEY, optLang.value);
        try { document.dispatchEvent(new CustomEvent('cef-lang-changed', { detail: { lang: optLang.value } })); } catch(_) {}
      });
    }
    if (langCards && langCards.length) {
      const savedL = (localStorage.getItem(LANG_KEY) || 'es');
      const setActive = (code) => {
        langCards.forEach(c => c.classList.toggle('active', c.dataset.lang === code));
        if (nextToCityFromLangBtn) nextToCityFromLangBtn.disabled = false;
      };
      setActive(savedL);
      langCards.forEach(card => {
        card.addEventListener('click', () => {
          const code = card.dataset.lang;
          localStorage.setItem(LANG_KEY, code);
          setActive(code);
          try { document.dispatchEvent(new CustomEvent('cef-lang-changed', { detail: { lang: code } })); } catch(_) {}
          try { import('./audio.js').then(m => m.playClick && m.playClick()); } catch(_) {}
        });
      });
    }
    if (optMusicVolume) {
      const VOL_MUSIC_KEY = 'opt_music_volume';
      const savedMusicV = parseFloat(localStorage.getItem(VOL_MUSIC_KEY) || '0.4');
      optMusicVolume.value = String(Math.round(Math.max(0, Math.min(1, savedMusicV)) * 100));
      const applyMusic = async () => {
        const v = Math.max(0, Math.min(100, parseInt(optMusicVolume.value || '40', 10) || 0)) / 100;
        localStorage.setItem(VOL_MUSIC_KEY, String(v));
        try {
          const a = await import('./audio.js');
          a.setMusicVolume && a.setMusicVolume(v);
        } catch (_) {}
      };
      optMusicVolume.addEventListener('input', applyMusic);
      optMusicVolume.addEventListener('change', applyMusic);
      
      applyMusic();
    }
    if (optSfxVolume) {
      const VOL_SFX_KEY = 'opt_sfx_volume';
      const savedSfxV = parseFloat(localStorage.getItem(VOL_SFX_KEY) || '0.4');
      optSfxVolume.value = String(Math.round(Math.max(0, Math.min(1, savedSfxV)) * 100));
      const applySfx = async () => {
        const v = Math.max(0, Math.min(100, parseInt(optSfxVolume.value || '40', 10) || 0)) / 100;
        localStorage.setItem(VOL_SFX_KEY, String(v));
        try {
          const a = await import('./audio.js');
          a.setSfxVolume && a.setSfxVolume(v);
        } catch (_) {}
      };
      optSfxVolume.addEventListener('input', applySfx);
      optSfxVolume.addEventListener('change', applySfx);
      
      applySfx();
    }
    
  } catch (_) {}

  const previews = [];
  const canvasMap = {
    padre: get('preview-char-padre')
  };

  
  const colorMap = {
    padre: 0xbdbdbd,
    perro: 0x8b5a2b,
    gato: 0x7f8fa6
  };

  if (canvasMap.padre) previews.push(createPreviewRenderer(canvasMap.padre, charModels.padre, { targetSize: 0.5, rotationY: Math.PI, elevation: -0.2, baseColor: colorMap.padre, profileKey: 'padre' }));
  
  
  const _menuKeyHandler = (e) => {
    if (e.code === 'BracketLeft' || e.code === 'BracketRight') {
      e.preventDefault();
      const adj = _getPortraitAdjust();
      const stepY = 0.05;
      const stepD = 0.05;
      if (e.shiftKey) {
        
        const s = (e.code === 'BracketRight') ? stepD : -stepD;
        adj.distMul = Math.max(0.5, Math.min(2.0, adj.distMul + s));
      } else {
        
        const s = (e.code === 'BracketRight') ? stepY : -stepY;
        adj.yOffset = Math.max(-0.6, Math.min(0.8, adj.yOffset + s));
      }
      _setPortraitAdjust(adj.yOffset, adj.distMul);
      
      _activePreviews.forEach(({ node, camera, baseScale, profileKey }) => {
        if (!node || !camera) return;
        try {
          const prevProfile = _activePortraitProfile; if (profileKey) _setActiveProfile(profileKey);
          const yawRad = (adj.yawDeg || 0) * Math.PI / 180;
          const pitchRad = (adj.pitchDeg || 0) * Math.PI / 180;
          const rollRad = (adj.rollDeg || 0) * Math.PI / 180;
          node.rotation.set(pitchRad, yawRad, rollRad);
          if (baseScale) node.scale.copy(baseScale.clone().multiplyScalar(Math.max(0.2, Math.min(3, adj.scaleMul||1))));
          
          const bbox = new THREE.Box3().setFromObject(node);
          const size = new THREE.Vector3(); bbox.getSize(size);
          const center2 = new THREE.Vector3(); bbox.getCenter(center2);
          const lookY = bbox.max.y - size.y * 0.12 + adj.yOffset;
          const lookAt = new THREE.Vector3(center2.x + (adj.xOffset||0), lookY, center2.z + (adj.zOffset||0));
          const desiredSpan = size.y * 0.55;
          const fovRad = (camera.fov || 45) * Math.PI / 180;
          const dist = Math.max(0.25, (desiredSpan * 0.5) / Math.tan(fovRad / 2)) * Math.max(0.5, Math.min(2.5, adj.distMul));
          camera.position.set(center2.x, lookY, center2.z + dist);
          camera.lookAt(lookAt);
          if (profileKey) _setActiveProfile(prevProfile);
        } catch(_) {}
      });
      
      try {
        const hud = document.getElementById('hud') || (() => { const d=document.createElement('div'); d.id='hud'; d.className='hud'; document.body.appendChild(d); return d; })();
        hud.innerText = `Retrato(${_activePortraitProfile}): x=${adj.xOffset.toFixed(2)} y=${adj.yOffset.toFixed(2)} z=${adj.zOffset.toFixed(2)} · zoom=${adj.distMul.toFixed(2)} · yaw=${(adj.yawDeg||0).toFixed(0)}° · pitch=${(adj.pitchDeg||0).toFixed(0)}° · roll=${(adj.rollDeg||0).toFixed(0)}° · escala=${adj.scaleMul.toFixed(2)}`;
        setTimeout(() => { if (hud && hud.innerText.startsWith('Retrato:')) hud.innerText=''; }, 1400);
      } catch(_) {}
    }
  };
  document.addEventListener('keydown', _menuKeyHandler);

  function clearActive(list) { list.forEach(el => el.classList.remove('active')); }

  nextToCityFromLangBtn?.addEventListener('click', () => {
    try { import('./audio.js').then(m => m.playClick && m.playClick()); } catch(_) {}
    stepLang?.classList.add('hidden');
    
    step2?.classList.remove('hidden');
    
    if (playBtn) playBtn.disabled = !selectedPet;
  });

  petCards.forEach(card => {
    card.addEventListener('click', () => {
      try { import('./audio.js').then(m => m.playClick && m.playClick()); } catch(_) {}
      clearActive(petCards);
      card.classList.add('active');
      selectedPet = card.dataset.pet;
      _setActiveProfile(selectedPet);
      
      if (playBtn) playBtn.disabled = !selectedPet;
    });
  });

  nextToPetsBtn?.addEventListener('click', () => {
    try { import('./audio.js').then(m => m.playClick && m.playClick()); } catch(_) {}
    if (!selectedChar) return;
    step1.classList.add('hidden');
    step2.classList.remove('hidden');
  });

  backToCharsBtn?.addEventListener('click', () => {
    try { import('./audio.js').then(m => m.playClick && m.playClick()); } catch(_) {}
    step2.classList.add('hidden');
    stepLang.classList.remove('hidden');
  });

  playBtn?.addEventListener('click', () => {
    try { import('./audio.js').then(m => { m.playClick && m.playClick(); m.startMusic && m.startMusic(); }); } catch(_) {}
    if (!selectedChar || !selectedPet) return;
    
    const uiOverlays = get('ui-overlays');
    if (uiOverlays) uiOverlays.style.backgroundImage = 'none';
    const tituloImg = get('titulo-img');
    if (tituloImg) tituloImg.style.display = 'none';
    previews.forEach(p => p.dispose && p.dispose());
    const payload = {
      cityKey: selectedCity,
      character: selectedChar,
      pet: selectedPet,
      characterModel: charModels[selectedChar],
      petModel: petModels[selectedPet]
    };
    menu.classList.add('hidden');
    if (onStart) onStart(payload);
  });

  restartBtns.forEach(btn => btn?.addEventListener('click', () => {
    try { import('./audio.js').then(m => m.playClick && m.playClick()); } catch(_) {}
    if (onRestart) onRestart(); else location.reload();
  }));

  return {
    toggleMenu: () => menu?.classList.toggle('hidden'),
    showEnd: () => get('end')?.classList.remove('hidden'),
    updateHUD: (text) => {
      let hud = get('hud');
      if (!hud) {
        hud = document.createElement('div');
        hud.id = 'hud';
        hud.className = 'hud';
        document.body.appendChild(hud);
      }
      hud.innerText = text;
    },
    ensurePauseOverlay: () => {
      let ov = document.getElementById('pause-overlay');
      if (ov) return;
      ov = document.createElement('div');
      ov.id = 'pause-overlay';
      ov.style.position = 'fixed';
      ov.style.inset = '0';
      ov.style.background = 'rgba(0,0,0,0.45)';
      ov.style.display = 'none';
      ov.style.alignItems = 'center';
      ov.style.justifyContent = 'center';
      ov.style.zIndex = '10050';
      const panel = document.createElement('div');
      panel.className = 'chalkboard chalk-font';
      panel.style.minWidth = '340px';
      panel.style.maxWidth = '420px';
      panel.style.padding = '16px 18px';
      panel.style.borderRadius = '14px';
      panel.style.color = '#f8f8f8';
      const title = document.createElement('div'); title.textContent = t('pause_title'); title.style.fontSize = '22px'; title.style.fontWeight = '800'; title.style.marginBottom = '8px';
      const controls = document.createElement('div'); controls.style.margin = '8px 0 12px'; controls.style.opacity = '0.9';
      controls.textContent = t('controls_text');
      const volWrap = document.createElement('div'); volWrap.style.display = 'flex'; volWrap.style.flexDirection = 'column'; volWrap.style.gap = '8px'; volWrap.style.margin = '6px 0 12px';
      
      
      const musicRow = document.createElement('div'); musicRow.style.display = 'flex'; musicRow.style.alignItems = 'center'; musicRow.style.gap = '10px';
      const musicLabel = document.createElement('label'); musicLabel.textContent = t('music_label'); musicLabel.style.minWidth = '70px';
      const musicInput = document.createElement('input'); musicInput.type = 'range'; musicInput.min = '0'; musicInput.max = '100'; musicInput.step = '1'; musicInput.id = 'pause-music-volume'; musicInput.style.flex = '1';
      const MUSIC_KEY = 'opt_music_volume';
      const savedMusic = parseFloat(localStorage.getItem(MUSIC_KEY) || '0.4');
      musicInput.value = String(Math.round(Math.max(0, Math.min(1, savedMusic)) * 100));
      const applyMusicVol = async () => {
        const v = Math.max(0, Math.min(100, parseInt(musicInput.value || '40', 10) || 0)) / 100;
        localStorage.setItem(MUSIC_KEY, String(v));
        try { const a = await import('./audio.js'); a.setMusicVolume && a.setMusicVolume(v); } catch(_) {}
      };
      musicInput.addEventListener('input', applyMusicVol);
      musicInput.addEventListener('change', applyMusicVol);
      try { musicInput.style.accentColor = '#eaffea'; musicInput.style.height = '6px'; } catch(_) {}
      musicRow.appendChild(musicLabel); musicRow.appendChild(musicInput);
      
      
      const sfxRow = document.createElement('div'); sfxRow.style.display = 'flex'; sfxRow.style.alignItems = 'center'; sfxRow.style.gap = '10px';
      const sfxLabel = document.createElement('label'); sfxLabel.textContent = t('sfx_label'); sfxLabel.style.minWidth = '70px';
      const sfxInput = document.createElement('input'); sfxInput.type = 'range'; sfxInput.min = '0'; sfxInput.max = '100'; sfxInput.step = '1'; sfxInput.id = 'pause-sfx-volume'; sfxInput.style.flex = '1';
      const SFX_KEY = 'opt_sfx_volume';
      const savedSfx = parseFloat(localStorage.getItem(SFX_KEY) || '0.4');
      sfxInput.value = String(Math.round(Math.max(0, Math.min(1, savedSfx)) * 100));
      const applySfxVol = async () => {
        const v = Math.max(0, Math.min(100, parseInt(sfxInput.value || '40', 10) || 0)) / 100;
        localStorage.setItem(SFX_KEY, String(v));
        try { const a = await import('./audio.js'); a.setSfxVolume && a.setSfxVolume(v); } catch(_) {}
      };
      sfxInput.addEventListener('input', applySfxVol);
      sfxInput.addEventListener('change', applySfxVol);
      try { sfxInput.style.accentColor = '#eaffea'; sfxInput.style.height = '6px'; } catch(_) {}
      sfxRow.appendChild(sfxLabel); sfxRow.appendChild(sfxInput);
      
      volWrap.appendChild(musicRow);
      volWrap.appendChild(sfxRow);

      const row = document.createElement('div'); row.style.display = 'flex'; row.style.gap = '10px';
      const styleButton = (btn, active=false) => {
        btn.className = 'chalk-font';
        btn.style.padding = '8px 12px';
        btn.style.borderRadius = '10px';
        btn.style.border = '2px solid rgba(255,255,255,0.22)';
        btn.style.cursor = 'pointer';
        btn.style.fontSize = '16px';
        btn.style.color = '#f8f8f8';
        btn.style.background = active ? 'rgba(45,110,60,0.9)' : 'rgba(38,38,48,0.75)';
        btn.onmouseenter = () => { btn.style.filter = 'brightness(1.08)'; };
        btn.onmouseleave = () => { btn.style.filter = 'none'; };
      };
      const btnResume = document.createElement('button'); btnResume.textContent = t('resume_button'); btnResume.onclick = () => {
        ov.style.display = 'none';
        try { document.dispatchEvent(new CustomEvent('cef-pause-changed', { detail: { paused: false } })); } catch(_) {}
      };
      styleButton(btnResume, true);
      const btnMute = document.createElement('button');
      const SOUND_KEY = 'opt_sound';
      const isMuted = () => (localStorage.getItem(SOUND_KEY) === '0');
      const setMuted = (muted) => { localStorage.setItem(SOUND_KEY, muted ? '0' : '1'); import('./audio.js').then(a => { a.setEnabled && a.setEnabled(!muted); if (!muted) a.startMusic && a.startMusic(); }); };
      const refreshMute = () => { const muted = isMuted(); btnMute.textContent = muted ? t('sound_off') : t('sound_on'); styleButton(btnMute, !muted); };
      btnMute.onclick = () => { setMuted(!isMuted()); setTimeout(refreshMute, 50); };
      refreshMute();
      row.appendChild(btnResume); row.appendChild(btnMute);
      panel.appendChild(title); panel.appendChild(controls); panel.appendChild(volWrap); panel.appendChild(row);
      ov.appendChild(panel);
      document.body.appendChild(ov);
      
      document.addEventListener('keydown', (e) => {
        if (e.code === 'Escape') {
          const visible = ov.style.display !== 'none';
          ov.style.display = visible ? 'none' : 'flex';
          try { document.dispatchEvent(new CustomEvent('cef-pause-changed', { detail: { paused: !visible } })); } catch(_) {}
        }
      });
    },
    ensureGameBars: () => {
      
    },
    ensureRightPanel: () => {
      let panel = document.getElementById('game-rightpanel');
      if (!panel) {
  panel = document.createElement('div');
        panel.id = 'game-rightpanel';
        panel.style.position = 'fixed';
        panel.style.top = '12px';
        panel.style.right = '12px';
        panel.style.minWidth = '260px';
        panel.style.display = 'flex';
        panel.style.flexDirection = 'column';
        panel.style.gap = '10px';
  panel.style.padding = '10px 14px';
  panel.style.borderRadius = '12px';
  panel.style.fontFamily = 'Chalkboard SE, Chalkboard, Patrick Hand, Comic Sans MS, cursive, system-ui, Segoe UI, Arial, sans-serif';
  panel.style.fontSize = '18px';
  panel.style.color = '#f8f8f8';
  try { panel.classList.add('chalkboard','chalk-font'); } catch(_) {}
        panel.style.zIndex = '999';

  
  const grid = document.createElement('div');
  grid.style.display = 'grid';
  grid.style.gridTemplateColumns = '1fr';
  grid.style.gap = '10px 12px';

        
        const leftCol = document.createElement('div');
        leftCol.style.display = 'grid';
        leftCol.style.gridTemplateRows = 'auto auto';
        leftCol.style.gap = '8px';

  const iconsRow = document.createElement('div');
  iconsRow.style.display = 'flex';
  iconsRow.style.gap = '8px';
  iconsRow.style.alignItems = 'center';
  iconsRow.style.padding = '6px 10px';
  iconsRow.style.borderRadius = '8px';
  
  iconsRow.style.background = 'transparent';
  iconsRow.style.color = '#ffe5e5';
  const charImg = document.createElement('img'); charImg.id = 'icon-character'; charImg.width = 28; charImg.height = 28; charImg.alt = 'personaje';
  const petImg = document.createElement('img'); petImg.id = 'icon-pet'; petImg.width = 28; petImg.height = 28; petImg.alt = 'mascota';
        iconsRow.appendChild(charImg); iconsRow.appendChild(petImg);

  const poiRow = document.createElement('div');
        poiRow.id = 'stat-poi';
        poiRow.style.display = 'flex';
        poiRow.style.alignItems = 'center';
        poiRow.style.gap = '8px';
        poiRow.style.padding = '6px 10px';
        poiRow.style.borderRadius = '8px';
  
  poiRow.style.background = 'transparent';
  const poiImg = document.createElement('img'); poiImg.alt = 'POI'; poiImg.width = 22; poiImg.height = 22; poiImg.src = 'assets/textures/ui/foto-icon.png';
        const poiTxt = document.createElement('span'); poiTxt.id = 'stat-poi-text'; poiTxt.style.fontWeight = '700'; poiTxt.style.color = '#eaffea';
        poiRow.appendChild(poiImg); poiRow.appendChild(poiTxt);

  

    
  const rightCol = document.createElement('div');
    rightCol.style.display = 'grid';
    rightCol.style.gridTemplateColumns = '1fr 1fr';
    rightCol.style.gridAutoRows = 'auto';
    rightCol.style.gap = '8px';

    const cityRow = document.createElement('div');
        cityRow.id = 'stat-city';
        cityRow.style.display = 'flex';
        cityRow.style.alignItems = 'center';
        cityRow.style.gap = '8px';
        cityRow.style.padding = '6px 10px';
        cityRow.style.borderRadius = '8px';
  
  cityRow.style.background = 'transparent';
  const cityImg = document.createElement('img'); cityImg.alt = 'Ciudad'; cityImg.width = 24; cityImg.height = 24; cityImg.src = 'assets/textures/ui/ciudad-icon.png';
        const cityTxt = document.createElement('span'); cityTxt.id = 'stat-city-text';
        cityRow.appendChild(cityImg); cityRow.appendChild(cityTxt);

  

        const kmRow = document.createElement('div');
        kmRow.id = 'stat-km';
        kmRow.style.display = 'flex'; kmRow.style.alignItems = 'center'; kmRow.style.gap = '8px';
    kmRow.style.padding = '6px 10px'; kmRow.style.borderRadius = '8px'; kmRow.style.background = 'transparent'; kmRow.style.color = '#f8f8f8';
  const kmImg = document.createElement('img'); kmImg.alt = 'KM'; kmImg.width = 36; kmImg.height = 36; kmImg.src = 'assets/textures/ui/km-icon.png';
    const kmTxt = document.createElement('span'); kmTxt.id = 'stat-km-text'; kmTxt.style.fontFamily = 'Courier New, Consolas, monospace'; kmTxt.style.minWidth = '70px'; kmTxt.style.display = 'inline-block';
        kmRow.appendChild(kmImg); kmRow.appendChild(kmTxt);

    const timeRow = document.createElement('div');
        timeRow.id = 'stat-timer';
        timeRow.style.display = 'flex'; timeRow.style.alignItems = 'center'; timeRow.style.gap = '8px';
    timeRow.style.padding = '6px 10px'; timeRow.style.borderRadius = '8px'; timeRow.style.background = 'transparent'; timeRow.style.color = '#f8f8f8';
  const timeImg = document.createElement('img'); timeImg.alt = 'Tiempo'; timeImg.width = 24; timeImg.height = 24; timeImg.src = 'assets/textures/ui/tiempo-icon.png';
        const timeTxt = document.createElement('span'); timeTxt.id = 'stat-timer-text'; timeTxt.style.fontFamily = 'Courier New, Consolas, monospace'; timeTxt.style.minWidth = '56px'; timeTxt.style.display='inline-block';
        timeRow.appendChild(timeImg); timeRow.appendChild(timeTxt);
  
  iconsRow.style.gridColumn = '1 / 2';
  poiRow.style.gridColumn = '2 / 3';
  cityRow.style.gridColumn = '1 / 3';
  kmRow.style.gridColumn = '1 / 2';
  timeRow.style.gridColumn = '2 / 3';

  

  
  rightCol.appendChild(cityRow);
  rightCol.appendChild(iconsRow);
  rightCol.appendChild(poiRow);
  rightCol.appendChild(kmRow);
  rightCol.appendChild(timeRow);

  

  
  grid.appendChild(rightCol);

        panel.appendChild(grid);
        document.body.appendChild(panel);

        
        let hudStack = document.getElementById('hud-stack');
        if (!hudStack) {
          hudStack = document.createElement('div');
          hudStack.id = 'hud-stack';
          hudStack.style.position = 'fixed';
          hudStack.style.right = '12px';
          hudStack.style.bottom = '12px';
          hudStack.style.display = 'flex';
          hudStack.style.flexDirection = 'column';
          hudStack.style.gap = '10px';
          hudStack.style.zIndex = '999';
          document.body.appendChild(hudStack);
        }
        
        let speedPanel = document.getElementById('speed-panel');
        if (!speedPanel) {
          speedPanel = document.createElement('div');
          speedPanel.id = 'speed-panel';
          speedPanel.style.display = 'flex';
          speedPanel.style.alignItems = 'center';
          speedPanel.style.gap = '8px';
          speedPanel.style.justifyContent = 'space-between';
          speedPanel.style.padding = '12px 16px';
          speedPanel.style.borderRadius = '12px';
          try { speedPanel.classList.add('chalkboard','chalk-font'); } catch(_) {}
          speedPanel.style.color = '#f8f8f8';
          speedPanel.style.fontFamily = 'Chalkboard SE, Chalkboard, Patrick Hand, Comic Sans MS, cursive, system-ui, Segoe UI, Arial, sans-serif';
          speedPanel.style.fontSize = '22px';
          speedPanel.style.width = '200px';
          const speedImg2 = document.createElement('img'); speedImg2.alt = 'Velocidad'; speedImg2.width = 28; speedImg2.height = 28; speedImg2.src = 'assets/textures/ui/vm-icon.png';
          const speedTxt2 = document.createElement('span'); speedTxt2.id = 'stat-speed-text'; speedTxt2.textContent = '0 km/h';
          speedTxt2.style.fontSize = '16px';
          speedPanel.appendChild(speedImg2);
          speedPanel.appendChild(speedTxt2);
          hudStack.appendChild(speedPanel);
        }
      }
    },
    updatePlayerIcons: ({ character, pet }) => {
      const charImg = document.getElementById('icon-character');
      const petImg = document.getElementById('icon-pet');
      if (charImg) {
        const map = { padre: 'assets/textures/ui/padre-icon.png' };
        charImg.src = map[character] || '';
        charImg.style.display = charImg.src ? 'inline-block' : 'none';
      }
      if (petImg) {
        const map = { perro: 'assets/textures/ui/perro-icon.png', gato: 'assets/textures/ui/gato-icon.png' };
        petImg.src = map[pet] || '';
        petImg.style.display = petImg.src ? 'inline-block' : 'none';
      }
    },
    updateStats: (stats) => {
      
    },
  updateSpeed: (kmh) => { const el = document.getElementById('stat-speed-text'); if (el && typeof kmh === 'number') el.textContent = `${Math.round(kmh)} km/h`; },
    updateCityName: (name) => {
      const el = get('stat-city-text');
      if (el) el.textContent = name || '';
    },
    updateKm: (() => {
      let lastShown = -1;
      return (meters) => {
        const el = get('stat-km-text');
        if (!el) return;
        const km = meters / 1000;
        
        const quant = Math.floor(km * 10) / 10;
        if (quant !== lastShown) {
          el.textContent = `${quant.toFixed(1)} km`;
          lastShown = quant;
        }
      };
    })(),
    updateTimer: (seconds) => {
      const el = get('stat-timer-text');
      if (el) {
        const m = Math.floor(seconds/60);
        const s = Math.floor(seconds%60);
        el.textContent = `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
      }
    },
    updatePoiCount: (count, total=3) => {
      const el = get('stat-poi-text');
      if (el) el.textContent = `${count}/${total}`;
    }
  };
}

 
export function createFader() {
  
  let canvas = document.getElementById('fadeCanvas');
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.id = 'fadeCanvas';
    canvas.style.position = 'fixed';
    canvas.style.left = '0';
    canvas.style.top = '0';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.zIndex = '9999';
    canvas.style.pointerEvents = 'none';
    canvas.style.opacity = '1';
    document.body.appendChild(canvas);
  }
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(window.innerWidth * dpr);
    const h = Math.floor(window.innerHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w; canvas.height = h;
    }
  }
  const ensureVisible = () => { canvas.style.display = 'block'; };
  const hide = () => { canvas.style.display = 'none'; };

  let animId = null;
  function animateCircle({ startR, endR, cx, cy, duration = 800 }) {
    return new Promise((resolve) => {
      resize();
      ensureVisible();
      const start = performance.now();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const draw = (t) => {
        const p = Math.min(1, (t - start) / duration);
        const r = startR + (endR - startR) * p;
        
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,1)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath();
        ctx.arc(cx * dpr, cy * dpr, Math.max(0, r * dpr), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        if (p < 1) {
          animId = requestAnimationFrame(draw);
        } else {
          resolve(undefined);
        }
      };
      animId = requestAnimationFrame(draw);
    });
  }

  function maxRadiusFrom(cx, cy) {
    
    const dx = Math.max(cx, window.innerWidth - cx);
    const dy = Math.max(cy, window.innerHeight - cy);
    return Math.sqrt(dx * dx + dy * dy) + 8;
  }

  async function toBlack({ duration = 800, center = { x: window.innerWidth / 2, y: window.innerHeight / 2 } } = {}) {
    const maxR = maxRadiusFrom(center.x, center.y);
    await animateCircle({ startR: maxR, endR: 0, cx: center.x, cy: center.y, duration });
  }

  async function fromBlack({ duration = 800, center = { x: window.innerWidth / 2, y: window.innerHeight / 2 } } = {}) {
    const maxR = maxRadiusFrom(center.x, center.y);
    await animateCircle({ startR: 0, endR: maxR, cx: center.x, cy: center.y, duration });
    
    hide();
  }

  window.addEventListener('resize', resize);
  hide();
  return { toBlack, fromBlack };
}
