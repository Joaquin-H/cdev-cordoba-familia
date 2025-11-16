import * as THREE from 'three';
import { loadGLTF } from './loader.js';

function disposeObject(obj) {
  obj.traverse((c) => {
    if (c.isMesh) {
      if (c.geometry) c.geometry.dispose();
      const mats = Array.isArray(c.material) ? c.material : [c.material];
      mats.forEach((m) => {
        if (!m) return;
        if (m.map) m.map.dispose();
        if (m.normalMap) m.normalMap.dispose();
        if (m.roughnessMap) m.roughnessMap.dispose();
        if (m.metalnessMap) m.metalnessMap.dispose();
        try { m.dispose(); } catch (e) {}
      });
    }
  });
}

export class Dialogue {
  constructor({ parent = document.body } = {}) {
    this.container = document.createElement('div');
    this.container.id = 'vn-dialogue';
    this.container.style.pointerEvents = 'auto';
    this.container.style.position = 'fixed';
    this.container.style.left = '0';
    this.container.style.top = '0';
    this.container.style.width = '100%';
    this.container.style.zIndex = '10000';
    this.container.style.justifyContent = 'center';
    this.container.style.alignItems = 'flex-end';
    this.container.style.padding = '12px';
    this.container.innerHTML = `
  <div id="vn-box" class="chalkboard chalk-font" style="max-width: 980px; width: 100%;">
        <div id="vn-left" class="vn-side"><img id="vn-img-left" style="width:200px;height:125px;object-fit:cover;border-radius:10px;background:rgba(0,0,0,0.2);border:2px solid rgba(255,255,255,0.08);box-shadow:0 4px 12px rgba(0,0,0,0.25);transition:opacity 0.3s ease;" /><div class="vn-name" id="vn-name-left" style="transition:opacity 0.3s ease;"></div></div>
        <div id="vn-center">
          <div id="vn-gallery" style="display:none; margin-bottom:8px; display:flex; justify-content:center;">
            <img id="vn-gallery-img" style="max-width:100%; max-height:220px; border-radius:8px; box-shadow: 0 4px 16px rgba(0,0,0,0.25);"/>
          </div>
          <div id="vn-text" class="chalk-font"></div>
          <div id="vn-controls"><button id="vn-next" aria-label="continuar"></button></div>
        </div>
        <div id="vn-right" class="vn-side"><img id="vn-img-right" style="width:200px;height:125px;object-fit:cover;border-radius:10px;background:rgba(0,0,0,0.2);border:2px solid rgba(255,255,255,0.08);box-shadow:0 4px 12px rgba(0,0,0,0.25);transition:opacity 0.3s ease;" /><div class="vn-name" id="vn-name-right" style="transition:opacity 0.3s ease;"></div></div>
      </div>
    `;
    parent.querySelector('#ui-overlays')?.appendChild(this.container);

    this.textEl = this.container.querySelector('#vn-text');
    this.nextBtn = this.container.querySelector('#vn-next');
    this.nameLeft = this.container.querySelector('#vn-name-left');
    this.nameRight = this.container.querySelector('#vn-name-right');
    this.imgLeft = this.container.querySelector('#vn-img-left');
    this.imgRight = this.container.querySelector('#vn-img-right');
  this.galleryEl = this.container.querySelector('#vn-gallery');
  this.galleryImg = this.container.querySelector('#vn-gallery-img');

    this.left = { img: this.imgLeft };
    this.right = { img: this.imgRight };

  this.animId = null;
    this.clock = new THREE.Clock();

    this.seq = [];
    this.index = 0;
    this.onComplete = null;
    this.active = false;
  this._photos = [];
  this._photoIdx = 0;
  this._galleryTimer = null;

    this.nextBtn.addEventListener('click', async () => { try { const a = await import('./audio.js'); a.playClick && a.playClick(); } catch(_) {}; this.next(); });
    this.keyHandler = (e) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        try { import('./audio.js').then(a => a.playClick && a.playClick()); } catch(_) {}
        this.next();
      }
      if (e.code === 'BracketLeft' || e.code === 'BracketRight') {
        e.preventDefault();
        const stepY = 0.05;
        const stepD = 0.05;
        if (e.shiftKey) {
          const s = (e.code === 'BracketRight') ? stepD : -stepD;
          this._camAdjust.distMul = Math.max(0.5, Math.min(2.0, (this._camAdjust.distMul || 1) + s));
        } else {
          const s = (e.code === 'BracketRight') ? stepY : -stepY;
          this._camAdjust.yOffset = Math.max(-0.6, Math.min(0.8, (this._camAdjust.yOffset || 0) + s));
        }
        try { localStorage.setItem('portrait_y', String(this._camAdjust.yOffset || 0)); } catch(_) {}
        try { localStorage.setItem('portrait_dist', String(this._camAdjust.distMul || 1)); } catch(_) {}
        this._applyAdjustToSides();
        this._showCamDebug();
      }
    };


    this._camAdjust = { yOffset: 0, distMul: 1, xOffset: 0, zOffset: 0, yawDeg: 0, pitchDeg: 0, rollDeg: 0, scaleMul: 1 };
    this._profileKeyLeft = 'padre';
    this._profileKeyRight = 'hijo';
    this._debugLabel = null;
  }

  async _createRendererForCanvas(canvas) {
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    const w = canvas.width || canvas.clientWidth || 200;
    const h = canvas.height || canvas.clientHeight || 125;
    renderer.setSize(w, h, false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, w / h, 0.01, 100);
    camera.position.set(0, 1.6, 3.2);
    camera.lookAt(0, 1, 0);
    const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1.0); scene.add(hemi);
    const dir = new THREE.DirectionalLight(0xffffff, 0.8); dir.position.set(5, 10, 5); scene.add(dir);
    return { renderer, scene, camera };
  }

  async _initRenderers() {
    const left = await this._createRendererForCanvas(this.canvasLeft);
    const right = await this._createRendererForCanvas(this.canvasRight);
    this.left.renderer = left.renderer; this.left.scene = left.scene; this.left.camera = left.camera;
    this.right.renderer = right.renderer; this.right.scene = right.scene; this.right.camera = right.camera;
  }

  async _loadIntoSide(sideObj, modelPath, { targetSize = 1, rotationY = Math.PI, elevation = 0.25, baseColor = 0xbdbdbd } = {}) {
    if (!modelPath) return;

    if (sideObj.node) {
      sideObj.scene.remove(sideObj.node);
      try { disposeObject(sideObj.node); } catch (e) {}
      sideObj.node = null;
    }

    try {
      const node = await loadGLTF(modelPath, { targetSize, rotationY });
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
            if (hasMap || hasDistinctColor) return mat;
            return new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.5, metalness: 0.05 });
          });
          c.material = newMats.length === 1 ? newMats[0] : newMats;
          c.castShadow = true; c.receiveShadow = true;
        }
      });

  try { node.rotation.set(0, rotationY || 0, 0); } catch(_) {}
  sideObj.node = node;
  sideObj._baseScale = node.scale.clone();
      sideObj.scene.add(node);

      const getProfileKey = (p) => {
        const s = String(p||'').toLowerCase();
        if (s.includes('padre')) return 'padre';
        if (s.includes('madre')) return 'madre';
        if (s.includes('perro')) return 'perro';
        if (s.includes('gato')) return 'gato';
        if (s.includes('hijo')) return 'hijo';
        return 'padre';
      };
      sideObj._profileKey = getProfileKey(modelPath);

      const loadAdj = (k) => {
        const rd = (n, def) => parseFloat(localStorage.getItem(`${n}_${k}`) || String(def)) || def;
        return {
          yOffset: rd('portrait_y', 0), distMul: rd('portrait_dist', 1), xOffset: rd('portrait_x', 0), zOffset: rd('portrait_z', 0),
          yawDeg: rd('portrait_yaw_deg', 0), pitchDeg: rd('portrait_pitch_deg', 0), rollDeg: rd('portrait_roll_deg', 0), scaleMul: rd('portrait_scale', 1)
        };
      };
      const adj = loadAdj(sideObj._profileKey);
      try {
        const yawRad = (adj.yawDeg || 0) * Math.PI / 180;
        const pitchRad = (adj.pitchDeg || 0) * Math.PI / 180;
        const rollRad = (adj.rollDeg || 0) * Math.PI / 180;
        node.rotation.set(pitchRad, yawRad, rollRad);
        if (sideObj._baseScale) node.scale.copy(sideObj._baseScale.clone().multiplyScalar(Math.max(0.2, Math.min(3, adj.scaleMul || 1))));
      } catch(_) {}
      const bbox = new THREE.Box3().setFromObject(node);
      const size = new THREE.Vector3(); bbox.getSize(size);
      const center2 = new THREE.Vector3(); bbox.getCenter(center2);
      const lookY = bbox.max.y - size.y * -1.5 + (adj.yOffset || 0);
      const lookAtTarget = new THREE.Vector3(center2.x + (adj.xOffset||0), lookY, center2.z + (adj.zOffset||0));
      const desiredSpan = size.y * 1;
      const fovRad = (sideObj.camera.fov || 40) * Math.PI / 180;
      const dist = Math.max(0.25, (desiredSpan * 0.5) / Math.tan(fovRad / 2)) * Math.max(0.5, Math.min(2.5, (adj.distMul || 1)));
      const camPos = new THREE.Vector3(center2.x, lookY, center2.z + dist);

      sideObj.startPos = sideObj.camera.position.clone();
      sideObj.targetPos = camPos;
      sideObj.lookAtTarget = lookAtTarget.clone();
    } catch (err) {
      console.warn('Dialogue preview load failed', modelPath, err);
    }
  }

  async start(sequence = [], { onComplete = null, photos: photosOpt = null } = {}) {
    if (!Array.isArray(sequence) || !sequence.length) {
      onComplete && onComplete(); return;
    }
    this.seq = sequence;
    this.index = 0;
    this.onComplete = onComplete;
    this.active = true;
    this.container.style.display = 'flex';
    document.addEventListener('keydown', this.keyHandler);
    this._portraitEvtHandler = (e) => {
      const d = (e && e.detail) || {};
      if (typeof d.yOffset === 'number') this._camAdjust.yOffset = d.yOffset;
      if (typeof d.distMul === 'number') this._camAdjust.distMul = d.distMul;
      if (typeof d.xOffset === 'number') this._camAdjust.xOffset = d.xOffset;
      if (typeof d.zOffset === 'number') this._camAdjust.zOffset = d.zOffset;
      if (typeof d.yawDeg === 'number') this._camAdjust.yawDeg = d.yawDeg;
      if (typeof d.pitchDeg === 'number') this._camAdjust.pitchDeg = d.pitchDeg;
      if (typeof d.rollDeg === 'number') this._camAdjust.rollDeg = d.rollDeg;
      if (typeof d.scaleMul === 'number') this._camAdjust.scaleMul = d.scaleMul;
      this._applyAdjustToSides();
      this._showCamDebug();
    };
    document.addEventListener('portraitAdjustChanged', this._portraitEvtHandler);

    
  
  const first = this.seq[0] || {};
  const photos = Array.isArray(photosOpt) ? photosOpt : (Array.isArray(first.photos) ? first.photos : (Array.isArray(sequence.photos) ? sequence.photos : []));
    this._setupGallery(photos);

    this._startLoop();
    await this._showIndex();
  }

  async _showIndex() {
    const entry = this.seq[this.index];
    if (!entry) return this.finish();

    const side = entry.side || (entry.speaker && entry.speaker.toLowerCase().includes('hijo') ? 'right' : 'left');
    
    this.textEl.innerText = entry.text || '';

    if (entry.model) {
      const imageMap = {
        'assets/models/padre.glb': 'assets/textures/ui/imagen-padre.png',
        'assets/models/hijo.glb': 'assets/textures/ui/imagen-hijo.png',
        'assets/models/perro.glb': 'assets/textures/ui/imagen-perro.png',
        'assets/models/gato.glb': 'assets/textures/ui/imagen-gato.png'
      };
      
      const imagePath = imageMap[entry.model] || entry.model;
      if (side === 'left') {
        this.imgRight.style.opacity = '0';
        this.nameRight.style.opacity = '0';
        setTimeout(() => {
          this.imgRight.style.display = 'none';
          this.nameRight.innerText = '';
          this.imgLeft.src = imagePath;
          this.imgLeft.style.display = 'block';
          this.nameLeft.innerText = entry.speaker || '';
          setTimeout(() => {
            this.imgLeft.style.opacity = '1';
            this.nameLeft.style.opacity = '1';
          }, 10);
        }, 300);
      } else {
        this.imgLeft.style.opacity = '0';
        this.nameLeft.style.opacity = '0';
        setTimeout(() => {
          this.imgLeft.style.display = 'none';
          this.nameLeft.innerText = '';
          this.imgRight.src = imagePath;
          this.imgRight.style.display = 'block';
          this.nameRight.innerText = entry.speaker || '';
          setTimeout(() => {
            this.imgRight.style.opacity = '1';
            this.nameRight.style.opacity = '1';
          }, 10);
        }, 300);
      }
    } else {
      this.imgLeft.style.opacity = '0';
      this.imgRight.style.opacity = '0';
      this.nameLeft.style.opacity = '0';
      this.nameRight.style.opacity = '0';
      setTimeout(() => {
        this.imgLeft.style.display = 'none';
        this.imgRight.style.display = 'none';
        this.nameLeft.innerText = '';
        this.nameRight.innerText = '';
      }, 300);
    }
  }

  _startLoop() {
    
  }

  next() {
    if (!this.active) return;
    this.index++;
    if (this.index >= this.seq.length) return this.finish();
    this._showIndex();
  }

  finish() {
    this.active = false;
    this.container.style.display = 'none';
    document.removeEventListener('keydown', this.keyHandler);
  if (this._portraitEvtHandler) document.removeEventListener('portraitAdjustChanged', this._portraitEvtHandler);
    if (this.animId) cancelAnimationFrame(this.animId);
    this._stopGallery();

    if (this.left.node) { this.left.scene.remove(this.left.node); try { disposeObject(this.left.node); } catch (e) {} this.left.node = null; }
    if (this.right.node) { this.right.scene.remove(this.right.node); try { disposeObject(this.right.node); } catch (e) {} this.right.node = null; }

    if (this.left.camera) this.left.camera.position.set(0,1.6,3.2);
    if (this.right.camera) this.right.camera.position.set(0,1.6,3.2);

    this.seq = []; this.index = 0;
    if (this.onComplete) this.onComplete();
  }

  _applyAdjustToSides() {
    const sides = [this.left, this.right];
    sides.forEach((s) => {
      if (!s || !s.node || !s.camera) return;
      try {
        const k = s._profileKey || 'padre';
        const rd = (n, def) => parseFloat(localStorage.getItem(`${n}_${k}`) || String(def)) || def;
        const adj = {
          yOffset: rd('portrait_y', 0), distMul: rd('portrait_dist', 1), xOffset: rd('portrait_x', 0), zOffset: rd('portrait_z', 0),
          yawDeg: rd('portrait_yaw_deg', 0), pitchDeg: rd('portrait_pitch_deg', 0), rollDeg: rd('portrait_roll_deg', 0), scaleMul: rd('portrait_scale', 1)
        };
        try {
          const yawRad = (adj.yawDeg || 0) * Math.PI / 180;
          const pitchRad = (adj.pitchDeg || 0) * Math.PI / 180;
          const rollRad = (adj.rollDeg || 0) * Math.PI / 180;
          s.node.rotation.set(pitchRad, yawRad, rollRad);
          if (s._baseScale) s.node.scale.copy(s._baseScale.clone().multiplyScalar(Math.max(0.2, Math.min(3, adj.scaleMul || 1))));
        } catch(_) {}
        const bbox = new THREE.Box3().setFromObject(s.node);
        const size = new THREE.Vector3(); bbox.getSize(size);
        const center2 = new THREE.Vector3(); bbox.getCenter(center2);
        const lookY = bbox.max.y - size.y * 0.12 + (adj.yOffset || 0);
        const lookAtTarget = new THREE.Vector3(center2.x + (adj.xOffset||0), lookY, center2.z + (adj.zOffset||0));
        const desiredSpan = size.y * 0.55;
        const fovRad = (s.camera.fov || 40) * Math.PI / 180;
        const dist = Math.max(0.25, (desiredSpan * 0.5) / Math.tan(fovRad / 2)) * Math.max(0.5, Math.min(2.5, (adj.distMul || 1)));
        const camPos = new THREE.Vector3(center2.x, lookY, center2.z + dist);
        s.startPos = s.camera.position.clone();
        s.targetPos = camPos;
        s.lookAtTarget = lookAtTarget.clone();
      } catch(_) {}
    });
  }

  _showCamDebug(){
    try {
      if (!this._debugLabel) {
        const el = document.createElement('div');
        el.style.position = 'absolute';
        el.style.left = '50%';
        el.style.transform = 'translateX(-50%)';
        el.style.bottom = '8px';
        el.style.padding = '4px 8px';
        el.style.borderRadius = '6px';
        el.style.background = 'rgba(0,0,0,0.5)';
        el.style.color = '#fff';
        el.style.font = '12px system-ui, sans-serif';
        el.style.pointerEvents = 'none';
        this.container.appendChild(el);
        this._debugLabel = el;
      }
      this._debugLabel.textContent = `Retrato: y=${(this._camAdjust.yOffset||0).toFixed(2)} · zoom=${(this._camAdjust.distMul||1).toFixed(2)}  (Shift+[ ] = zoom, [ ] = altura)`;
      clearTimeout(this._debugHideT);
      this._debugHideT = setTimeout(()=>{ if (this._debugLabel) this._debugLabel.textContent=''; }, 1400);
    } catch(_) {}
  }

  _setupGallery(photos) {
    this._photos = Array.isArray(photos) ? photos.filter(p => typeof p === 'string' && p.trim()) : [];
    this._photoIdx = 0;
    if (this._photos.length > 3) this._photos = this._photos.slice(0, 3);

    if (this._photos.length === 0) {
      if (this.galleryEl) this.galleryEl.style.display = 'none';
      return;
    }
    if (this.galleryEl) this.galleryEl.style.display = 'flex';
    this._showCurrentPhoto();
    this._startGalleryTimer();
  }

  _showCurrentPhoto() {
    if (!this.galleryImg || this._photos.length === 0) return;
    const url = this._photos[this._photoIdx % this._photos.length];
    const img = new Image();
  img.onload = () => { if (this.galleryImg) this.galleryImg.src = url; };
    img.onerror = () => {
      
      this._photos.splice(this._photoIdx % this._photos.length, 1);
      if (this._photos.length === 0) { if (this.galleryEl) this.galleryEl.style.display = 'none'; return; }
      this._photoIdx = this._photoIdx % this._photos.length;
      this._showCurrentPhoto();
    };
    img.src = url;
  }

  _startGalleryTimer() {
    this._stopGallery();
    if (this._photos.length <= 1) return;
    this._galleryTimer = setInterval(() => {
      this._photoIdx = (this._photoIdx + 1) % this._photos.length;
      this._showCurrentPhoto();
    }, 3000);
  }

  _stopGallery() {
    if (this._galleryTimer) { clearInterval(this._galleryTimer); this._galleryTimer = null; }
    this._photos = [];
    this._photoIdx = 0;
    if (this.galleryEl) this.galleryEl.style.display = 'none';
    if (this.galleryImg) this.galleryImg.removeAttribute('src');
  }
}
