let enabled = true;
try { const v = localStorage.getItem('opt_sound'); enabled = v === null ? true : v === '1'; } catch (_){ }

const music = new Audio('assets/audio/music/de_fondo.mp3');
music.loop = true;
music.preload = 'auto';

let musicVolume = 0.4;
let sfxVolume = 0.4;

try { const vMusic = parseFloat(localStorage.getItem('opt_music_volume') || '0.4'); if (!isNaN(vMusic)) musicVolume = Math.max(0, Math.min(1, vMusic)); } catch(_){ }
try { const vSfx = parseFloat(localStorage.getItem('opt_sfx_volume') || '0.4'); if (!isNaN(vSfx)) sfxVolume = Math.max(0, Math.min(1, vSfx)); } catch(_){ }

music.volume = musicVolume;
music.addEventListener('ended', () => { try { if (enabled) { music.currentTime = 0; music.play().catch(() => {}); } } catch(_){ } });

const click = new Audio('assets/audio/sfx/Click.wav');
click.preload = 'auto';
click.volume = Math.min(1, sfxVolume * 0.8);

const petGato = new Audio('assets/audio/sfx/sonido-gato.mp3');
petGato.preload = 'auto';
petGato.volume = Math.min(1, sfxVolume * 0.6);

const petPerro = new Audio('assets/audio/sfx/sonido-perro.mp3');
petPerro.preload = 'auto';
petPerro.volume = Math.min(1, sfxVolume * 0.6);

const ruidoMate = new Audio('assets/audio/sfx/ruido-mate.mp3');
ruidoMate.preload = 'auto';
ruidoMate.volume = Math.min(1, sfxVolume * 0.8);

const bocina = new Audio('assets/audio/sfx/Bocina.wav');
bocina.preload = 'auto';
bocina.loop = true;
bocina.volume = Math.min(1, sfxVolume * 0.15);

let musicReady = false;
let petSoundInterval = null;
let selectedPet = null;
let mateSoundInterval = null;

export function setEnabled(on) {
  enabled = !!on;
  try { localStorage.setItem('opt_sound', on ? '1' : '0'); } catch(_){ }
  if (!enabled) { try { music.pause(); } catch(_){ } }
}

export async function startMusic() {
  if (!enabled) return;
  try { await music.play(); musicReady = true; } catch (e) { musicReady = false; }
}

export function playClick() {
  if (!enabled) return;
  try { click.currentTime = 0; click.play(); } catch (_){ }
}

export function startBocina() {
  if (!enabled) return;
  try { if (bocina.paused) { bocina.currentTime = 0; bocina.play(); } } catch (_){ }
}

export function stopBocina() { try { bocina.pause(); } catch (_){ } }

export function setMusicVolume(v) {
  musicVolume = Math.max(0, Math.min(1, v || 0));
  try { localStorage.setItem('opt_music_volume', String(musicVolume)); } catch(_){ }
  music.volume = musicVolume;
}

export function setSfxVolume(v) {
  sfxVolume = Math.max(0, Math.min(1, v || 0));
  try { localStorage.setItem('opt_sfx_volume', String(sfxVolume)); } catch(_){ }
  click.volume = Math.min(1, sfxVolume * 0.8);
  petGato.volume = Math.min(1, sfxVolume * 0.6);
  petPerro.volume = Math.min(1, sfxVolume * 0.6);
  ruidoMate.volume = Math.min(1, sfxVolume * 0.8);
  bocina.volume = Math.min(1, sfxVolume * 0.15);
}

function playRandomPetSound() {
  if (!enabled || !selectedPet) return;
  try { const choice = (selectedPet === 'gato') ? petGato : petPerro; choice.currentTime = 0; choice.play().catch(() => {}); } catch(_){ }
}

function schedulePetSound() {
  if (petSoundInterval) clearTimeout(petSoundInterval);
  const delay = 20000 + Math.random() * 30000;
  petSoundInterval = setTimeout(() => { playRandomPetSound(); schedulePetSound(); }, delay);
}

export function startPetSounds(pet) { selectedPet = pet; schedulePetSound(); }

export function stopPetSounds() { if (petSoundInterval) { clearTimeout(petSoundInterval); petSoundInterval = null; } }

function playMateSound() {
  if (!enabled) return;
  try { ruidoMate.currentTime = 0; ruidoMate.play().catch(() => {}); } catch(_){ }
}

function scheduleMateSound() {
  if (mateSoundInterval) clearTimeout(mateSoundInterval);
  const delay = 30000 + Math.random() * 5000;
  mateSoundInterval = setTimeout(() => { playMateSound(); scheduleMateSound(); }, delay);
}

export function startMateSounds() { scheduleMateSound(); }
export function stopMateSounds() { if (mateSoundInterval) { clearTimeout(mateSoundInterval); mateSoundInterval = null; } }
// no default export; use named imports
