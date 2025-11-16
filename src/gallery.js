let state = {
  el: null,
  frame: null,
  imgA: null,
  imgB: null,
  active: 0,
  timer: null,
  photos: [],
  idx: 0,
};

function ensureEl() {
  if (state.el) return state.el;
  const el = document.createElement('div');
  el.id = 'photo-carousel';
  el.style.position = 'fixed';
  el.style.left = '50%';
  el.style.top = '50%';
  el.style.transform = 'translate(-50%, -50%)';
  el.style.display = 'none';
  el.style.alignItems = 'center';
  el.style.justifyContent = 'center';
  el.style.padding = '10px';
  el.style.borderRadius = '12px';
  el.style.background = 'linear-gradient(180deg, rgba(18,18,28,0.85), rgba(18,18,28,0.65))';
  el.style.backdropFilter = 'blur(4px)';
  el.style.boxShadow = '0 10px 30px rgba(0,0,0,0.35)';
  el.style.zIndex = '20050';
  el.style.pointerEvents = 'none';
  el.style.opacity = '0';
  el.style.transition = 'opacity 250ms ease';

  
  const frame = document.createElement('div');
  frame.style.width = '48vw';
  frame.style.maxWidth = '640px';
  frame.style.height = '28vh';
  frame.style.maxHeight = '320px';
  frame.style.minWidth = '360px';
  frame.style.minHeight = '200px';
  frame.style.overflow = 'hidden';
  frame.style.borderRadius = '10px';
  frame.style.border = '1px solid rgba(255,255,255,0.15)';
  frame.style.boxShadow = '0 10px 28px rgba(0,0,0,0.45)';
  frame.style.position = 'relative';

  const mkImg = () => {
    const img = document.createElement('img');
    img.style.position = 'absolute';
    img.style.left = '0';
    img.style.top = '0';
    img.style.width = '100%';
    img.style.height = '100%';
    img.style.objectFit = 'cover';
    img.style.opacity = '0';
    img.style.transition = 'opacity 450ms ease-in-out';
    img.alt = 'foto';
    return img;
  };
  const imgA = mkImg();
  const imgB = mkImg();
  frame.appendChild(imgA);
  frame.appendChild(imgB);
  el.appendChild(frame);

  document.body.appendChild(el);
  state.el = el; state.frame = frame; state.imgA = imgA; state.imgB = imgB; state.active = 0;
  return el;
}

function stopTimer() { if (state.timer) { clearInterval(state.timer); state.timer = null; } }

function showPhotos(photos) {
  ensureEl();
  stopTimer();
  const raw = Array.isArray(photos) ? photos.filter(p => typeof p === 'string' && p.trim()) : [];
  state.idx = 0;

  const numOf = (url) => {
    const m = String(url).match(/\/(\d+)\.(jpg|jpeg|png)$/i);
    return m ? parseInt(m[1], 10) : NaN;
  };
  const groups = new Map();
  raw.forEach(u => {
    const n = numOf(u);
    if (!isNaN(n)) {
      if (!groups.has(n)) groups.set(n, []);
      groups.get(n).push(u);
    }
  });

  const probe = (url) => new Promise((resolve) => {
    const tryExtensions = (baseUrl) => {
      const exts = ['png', 'jpg', 'jpeg'];
      const basePath = baseUrl.replace(/\.(jpg|jpeg|png)$/i, '');
      return exts.map(ext => `${basePath}.${ext}`);
    };
    
    const attemptLoad = async (urlList) => {
      for (const u of urlList) {
        const img = new Image();
        const result = await new Promise((res) => {
          let done = false;
          const finish = (ok) => { if (!done) { done = true; res(ok ? u : null); } };
          img.onload = () => finish(true);
          img.onerror = () => finish(false);
          setTimeout(() => finish(false), 2000);
          img.src = u;
        });
        if (result) return result;
      }
      return null;
    };
    
    attemptLoad(tryExtensions(url)).then(result => resolve(result || false));
  });

  (async () => {
    const resolved = [];
    const sortedNums = Array.from(groups.keys()).sort((a,b)=>a-b);
    for (const n of sortedNums) {
      const candidates = groups.get(n) || [];
      for (const u of candidates) {
        
        const result = await probe(u);
        if (result) { resolved.push(result); break; }
      }
      if (resolved.length >= 3) break;
    }

    state.photos = resolved;
    if (!state.photos.length) { hide(); return; }

    const crossfadeTo = (url) => {
      const probe2 = new Image();
      probe2.onload = () => {
        const showA = state.active === 1;
        const nextImg = showA ? state.imgA : state.imgB;
        const curImg = showA ? state.imgB : state.imgA;
        if (!nextImg || !curImg) return;
        nextImg.src = url;
        nextImg.style.opacity = '1';
        curImg.style.opacity = '0';
        state.active = showA ? 0 : 1;
      };
      probe2.onerror = () => {
        if (state.photos.length) {
          state.idx = (state.idx + 1) % state.photos.length;
          crossfadeTo(state.photos[state.idx]);
        } else {
          hide();
        }
      };
      probe2.src = url;
    };

    
    if (state.imgA && state.imgB) {
      state.imgA.style.opacity = '0';
      state.imgB.style.opacity = '0';
    }
    crossfadeTo(state.photos[state.idx]);
    if (state.el) {
      state.el.style.display = 'flex';
      requestAnimationFrame(() => { if (state.el) { state.el.style.opacity = '1'; } });
    }
    state.timer = setInterval(() => {
      if (!state.photos.length) { hide(); return; }
      state.idx = (state.idx + 1) % state.photos.length;
      crossfadeTo(state.photos[state.idx]);
    }, 3000);
  })();
}

function hide() {
  stopTimer();
  if (state.el) {
    state.el.style.opacity = '0';
    setTimeout(() => { if (state.el) state.el.style.display = 'none'; }, 260);
  }
  state.photos = []; state.idx = 0;
  if (state.imgA) state.imgA.removeAttribute('src');
  if (state.imgB) state.imgB.removeAttribute('src');
}

export { showPhotos, hide };
