(function () {
  'use strict';

  function showFatalError(msg) {
    const banner = document.getElementById('errorBanner');
    if (banner) {
      banner.textContent = msg;
      banner.classList.remove('hidden');
    }
    console.error('[R.E.A.R.]', msg);
  }

  window.addEventListener('error', (ev) => {
    showFatalError('Runtime Error: ' + (ev.message || 'Unknown script error'));
  });
  window.addEventListener('unhandledrejection', (ev) => {
    showFatalError('Promise Error: ' + (ev.reason?.message || ev.reason || 'Unknown error'));
  });

  const THREE = window.THREE;
  if (!THREE) {
    showFatalError('Three.js library failed to load (Demo/vendor/three.global.min.js).');
    return;
  }

// ===========================================================================
// 1. AUTH SYSTEM & PER-USER SAVE SYSTEM (Mirrors AuthSystem.cs & SaveSystem.cs)
// ===========================================================================
const SAVE_KEY = 'master_parking_rear_save_v2';
const ACCOUNTS_KEY = 'master_parking_rear_accounts_v2';
const SESSION_KEY = 'master_parking_rear_session_v2';
const SETTINGS_KEY = 'master_parking_rear_settings_v1';

const DEFAULT_SETTINGS = {
  bgmVolume: 0.42,
  sfxVolume: 0.45,
  reverseBeep: true,
  steerSensitivity: 1.0,
  controlLayout: 'left',
  speedUnit: 'kmh',
  autoRecenterCam: true,
  graphicsQuality: 'high',
  showFps: true,
  showTelemetry: true,
};

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const p = JSON.parse(raw);
    return {
      bgmVolume: Number.isFinite(p.bgmVolume) ? Math.max(0, Math.min(1, p.bgmVolume)) : DEFAULT_SETTINGS.bgmVolume,
      sfxVolume: Number.isFinite(p.sfxVolume) ? Math.max(0, Math.min(1, p.sfxVolume)) : DEFAULT_SETTINGS.sfxVolume,
      reverseBeep: typeof p.reverseBeep === 'boolean' ? p.reverseBeep : DEFAULT_SETTINGS.reverseBeep,
      steerSensitivity: Number.isFinite(p.steerSensitivity) ? Math.max(0.5, Math.min(1.8, p.steerSensitivity)) : DEFAULT_SETTINGS.steerSensitivity,
      controlLayout: p.controlLayout === 'right' ? 'right' : 'left',
      speedUnit: p.speedUnit === 'mph' ? 'mph' : 'kmh',
      autoRecenterCam: typeof p.autoRecenterCam === 'boolean' ? p.autoRecenterCam : DEFAULT_SETTINGS.autoRecenterCam,
      graphicsQuality: (p.graphicsQuality === 'low' || p.graphicsQuality === 'medium') ? p.graphicsQuality : 'high',
      showFps: typeof p.showFps === 'boolean' ? p.showFps : DEFAULT_SETTINGS.showFps,
      showTelemetry: typeof p.showTelemetry === 'boolean' ? p.showTelemetry : DEFAULT_SETTINGS.showTelemetry,
    };
  } catch (_) {
    return { ...DEFAULT_SETTINGS };
  }
}

let settings = loadSettings();
function persistSettings() {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (_) {}
}

function getTargetPixelRatio() {
  const dpr = window.devicePixelRatio || 1;
  if (settings.graphicsQuality === 'low') return 1.0;
  if (settings.graphicsQuality === 'medium') return Math.min(dpr, 1.35);
  return Math.min(dpr, 2.0);
}

const CARS = [
  // 1. Classic Sports Coupe (Free Starter)
  {
    id: 'car_crimson_gt',
    name: 'Crimson GT Coupe',
    category: 'SPORTS CAR',
    bodyType: 'sports',
    specs: '4.46m × 1.94m · TWIN-TURBO RWD',
    cost: 0,
    color: 0x9e0b16,
    accentColor: 0x16191f,
    caliperColor: 0xe61c24,
    rimColor: 0x1e222a,
    rimLipColor: 0xcfd6e2,
    metalness: 0.85,
    roughness: 0.17,
    clearcoat: 1.0,
    width: 1.94, length: 4.46, wheelbase: 2.72, track: 1.72, wheelRadius: 0.34,
    maxFwdKmh: 26, maxRevKmh: 13, accel: 4.8, maxSteerDeg: 36,
    camDist: 6.4, camPitch: 18, seatY: 1.18, seatZ: -0.05, hoodY: 1.32, hoodZ: 0.42,
    enginePitch: 1.05, ttDist: 5.6, ttY: 1.85, ttLookY: 0.58,
  },
  // 2. Japan Street Legend JDM Tuner (Free Starter)
  {
    id: 'car_sakura_r34',
    name: 'Sakura R34 Turbo',
    category: 'JAPAN CAR',
    bodyType: 'jdm_tuner',
    specs: '4.54m × 1.90m · JDM AWD TURBO',
    cost: 0,
    color: 0x1149b8,
    accentColor: 0x141821,
    caliperColor: 0xf59e0b,
    rimColor: 0xb0863a,
    rimLipColor: 0xe8d08e,
    metalness: 0.86,
    roughness: 0.16,
    clearcoat: 1.0,
    width: 1.90, length: 4.54, wheelbase: 2.74, track: 1.68, wheelRadius: 0.34,
    maxFwdKmh: 26, maxRevKmh: 13, accel: 4.9, maxSteerDeg: 37,
    camDist: 6.5, camPitch: 18, seatY: 1.22, seatZ: -0.06, hoodY: 1.35, hoodZ: 0.45,
    enginePitch: 1.12, ttDist: 5.7, ttY: 1.88, ttLookY: 0.62,
  },
  // 3. Modern 4x4 SUV (Free Starter)
  {
    id: 'car_apex_suv',
    name: 'Apex Trail 4x4 SUV',
    category: 'SUV',
    bodyType: 'suv',
    specs: '4.68m × 2.04m · 4x4 HIGH RIDE',
    cost: 0,
    color: 0x1b4332,
    accentColor: 0x1f2630,
    caliperColor: 0xef4444,
    rimColor: 0x202630,
    rimLipColor: 0xd0d9e4,
    metalness: 0.80,
    roughness: 0.18,
    clearcoat: 0.96,
    width: 2.04, length: 4.68, wheelbase: 2.84, track: 1.78, wheelRadius: 0.40,
    maxFwdKmh: 24, maxRevKmh: 12, accel: 4.3, maxSteerDeg: 35,
    camDist: 6.9, camPitch: 20, seatY: 1.56, seatZ: 0.12, hoodY: 1.64, hoodZ: 0.62,
    enginePitch: 0.88, ttDist: 6.2, ttY: 2.05, ttLookY: 0.82,
  },
  // 4. Asian Utility Vehicle — AUV (Free Starter)
  {
    id: 'car_manila_auv',
    name: 'Manila Cruiser AUV',
    category: 'AUV',
    bodyType: 'auv',
    specs: '4.72m × 1.90m · 8-SEAT UTILITY',
    cost: 0,
    color: 0xb8c0cc,
    accentColor: 0x262d38,
    caliperColor: 0x64748b,
    rimColor: 0x333c4a,
    rimLipColor: 0xe2e8f0,
    metalness: 0.78,
    roughness: 0.18,
    clearcoat: 0.96,
    width: 1.90, length: 4.72, wheelbase: 2.86, track: 1.66, wheelRadius: 0.36,
    maxFwdKmh: 24, maxRevKmh: 12, accel: 4.1, maxSteerDeg: 36,
    camDist: 6.9, camPitch: 20, seatY: 1.50, seatZ: 0.28, hoodY: 1.58, hoodZ: 0.78,
    enginePitch: 0.86, ttDist: 6.2, ttY: 2.02, ttLookY: 0.80,
  },
  // 5. Cab-Over Mini Dump Truck (Free Starter)
  {
    id: 'car_kuro_minidump',
    name: 'Kuro Mini Dump 350',
    category: 'MINI DUMP',
    bodyType: 'mini_dump',
    specs: '4.95m × 2.12m · DIESEL TIPPER',
    cost: 0,
    color: 0xeab308,
    accentColor: 0x272c35,
    caliperColor: 0x475569,
    rimColor: 0x4b5563,
    rimLipColor: 0x9ca3af,
    metalness: 0.46,
    roughness: 0.22,
    clearcoat: 0.86,
    width: 2.12, length: 4.95, wheelbase: 3.04, track: 1.78, wheelRadius: 0.41,
    maxFwdKmh: 21, maxRevKmh: 10, accel: 3.6, maxSteerDeg: 38,
    camDist: 7.4, camPitch: 22, seatY: 1.88, seatZ: 1.25, hoodY: 1.96, hoodZ: 1.82,
    enginePitch: 0.72, ttDist: 6.8, ttY: 2.25, ttLookY: 1.02,
  },
  // 6. Heavy 6-Wheeler Big Cargo Truck (Free Starter)
  {
    id: 'car_titan_bigtruck',
    name: 'Titan 6W Cargo Hauler',
    category: 'BIG TRUCK',
    bodyType: 'big_truck',
    specs: '5.45m × 2.28m · HEAVY BOX HAULER',
    cost: 0,
    color: 0x1d3557,
    accentColor: 0xf1f5f9,
    caliperColor: 0x64748b,
    rimColor: 0x94a3b8,
    rimLipColor: 0xe2e8f0,
    metalness: 0.62,
    roughness: 0.19,
    clearcoat: 0.92,
    width: 2.28, length: 5.45, wheelbase: 3.40, track: 1.92, wheelRadius: 0.45,
    maxFwdKmh: 19, maxRevKmh: 9, accel: 3.2, maxSteerDeg: 38,
    camDist: 8.2, camPitch: 24, seatY: 2.02, seatZ: 1.48, hoodY: 2.10, hoodZ: 2.08,
    enginePitch: 0.64, ttDist: 7.5, ttY: 2.55, ttLookY: 1.24,
  },
  // 7. Japan Kei Micro-Van (Compact Tight-Space Master)
  {
    id: 'car_tokyo_kei',
    name: 'Tokyo Kei Mini Van',
    category: 'JAPAN KEI',
    bodyType: 'jdm_kei',
    specs: '3.55m × 1.56m · ULTRA-COMPACT',
    cost: 150,
    color: 0x74c69d,
    accentColor: 0xf1f5f9,
    caliperColor: 0x38bdf8,
    rimColor: 0xcbd5e1,
    rimLipColor: 0xffffff,
    metalness: 0.56,
    roughness: 0.17,
    clearcoat: 0.96,
    width: 1.56, length: 3.55, wheelbase: 2.24, track: 1.36, wheelRadius: 0.29,
    maxFwdKmh: 23, maxRevKmh: 12, accel: 4.5, maxSteerDeg: 42,
    camDist: 5.8, camPitch: 19, seatY: 1.44, seatZ: 0.72, hoodY: 1.48, hoodZ: 1.22,
    enginePitch: 1.26, ttDist: 5.2, ttY: 1.85, ttLookY: 0.78,
  },
  // 8. Wide-Body Mid-Engine Supercar
  {
    id: 'car_obsidian_rs',
    name: 'Obsidian Track Supercar',
    category: 'SUPERCAR',
    bodyType: 'supercar',
    specs: '4.52m × 2.02m · MID-ENGINE V10',
    cost: 250,
    color: 0x1b222e,
    accentColor: 0x0ea5e9,
    caliperColor: 0x22d3ee,
    rimColor: 0x141820,
    rimLipColor: 0x8ea3bd,
    metalness: 0.88,
    roughness: 0.14,
    clearcoat: 1.0,
    width: 2.02, length: 4.52, wheelbase: 2.70, track: 1.80, wheelRadius: 0.35,
    maxFwdKmh: 28, maxRevKmh: 13, accel: 5.2, maxSteerDeg: 35,
    camDist: 6.4, camPitch: 18, seatY: 1.12, seatZ: 0.05, hoodY: 1.24, hoodZ: 0.50,
    enginePitch: 1.18, ttDist: 5.6, ttY: 1.80, ttLookY: 0.54,
  },
  // 9. Double-Cab 4x4 Pickup Truck
  {
    id: 'car_raptor_pickup',
    name: 'Raptor Drift Pickup 4x4',
    category: 'PICKUP 4x4',
    bodyType: 'pickup',
    specs: '5.02m × 2.08m · DOUBLE-CAB 4x4',
    cost: 350,
    color: 0xd9480f,
    accentColor: 0x181c24,
    caliperColor: 0xf97316,
    rimColor: 0x1c2028,
    rimLipColor: 0xcbd5e1,
    metalness: 0.78,
    roughness: 0.18,
    clearcoat: 0.95,
    width: 2.08, length: 5.02, wheelbase: 3.12, track: 1.80, wheelRadius: 0.42,
    maxFwdKmh: 24, maxRevKmh: 12, accel: 4.4, maxSteerDeg: 35,
    camDist: 7.2, camPitch: 20, seatY: 1.62, seatZ: 0.22, hoodY: 1.68, hoodZ: 0.78,
    enginePitch: 0.82, ttDist: 6.5, ttY: 2.15, ttLookY: 0.88,
  },
  // 10. Japanese VIP Executive Sedan
  {
    id: 'car_apex_pearl',
    name: 'Apex Pearl Luxury VIP',
    category: 'JAPAN VIP',
    bodyType: 'vip_sedan',
    specs: '4.82m × 1.94m · JDM EXECUTIVE',
    cost: 450,
    color: 0xe6edf5,
    accentColor: 0x1f2937,
    caliperColor: 0xd91e2b,
    rimColor: 0x2b323e,
    rimLipColor: 0xffffff,
    metalness: 0.68,
    roughness: 0.13,
    clearcoat: 1.0,
    width: 1.94, length: 4.82, wheelbase: 2.94, track: 1.72, wheelRadius: 0.35,
    maxFwdKmh: 25, maxRevKmh: 12, accel: 4.6, maxSteerDeg: 36,
    camDist: 6.7, camPitch: 18, seatY: 1.24, seatZ: -0.04, hoodY: 1.36, hoodZ: 0.48,
    enginePitch: 0.96, ttDist: 5.9, ttY: 1.88, ttLookY: 0.62,
  },
];

const FREE_CAR_IDS = CARS.filter((c) => c.cost <= 0).map((c) => c.id);

// Arena dimensions: X in [-14..14], Z in [-15..15] (Three.js: +Z forward, -X right)
const GARAGE_HALF_W = 14.0;
const GARAGE_HALF_L = 15.0;
const GARAGE_HEIGHT = 4.4;
const INITIAL_UNLOCKED_LEVEL = 6; // All 6 venues & core parking styles unlocked right away

const VEHICLE_DIMS = {
  coupe: { w: 1.94, l: 4.46 },
  sports: { w: 1.94, l: 4.46 },
  supercar: { w: 2.02, l: 4.52 },
  jdm_tuner: { w: 1.90, l: 4.54 },
  jdm_kei: { w: 1.56, l: 3.55 },
  vip_sedan: { w: 1.94, l: 4.82 },
  suv: { w: 2.04, l: 4.68 },
  auv: { w: 1.90, l: 4.72 },
  pickup: { w: 2.08, l: 5.02 },
  mini_dump: { w: 2.12, l: 4.95 },
  big_truck: { w: 2.28, l: 5.45 },
  ambulance: { w: 2.18, l: 5.40 },
  bus: { w: 2.38, l: 7.40 },
};

function getVehicleDims(type) {
  return VEHICLE_DIMS[type] || VEHICLE_DIMS.coupe;
}

const VENUE_META = {
  garage:       { tag: 'GARAGE',   filter: 'garage',   name: 'Underground Garage', indoor: true  },
  mall:         { tag: 'MALL',     filter: 'mall',     name: 'Mega Mall Plaza',    indoor: false },
  school:       { tag: 'SCHOOL',   filter: 'school',   name: 'Academy School',     indoor: false },
  street:       { tag: 'STREET',   filter: 'street',   name: 'Downtown Ave',       indoor: false },
  street_night: { tag: 'STREET',   filter: 'street',   name: 'Downtown Night',     indoor: false },
  hospital:     { tag: 'HOSPITAL', filter: 'hospital', name: 'Medical Center',     indoor: false },
  airport:      { tag: 'AIRPORT',  filter: 'airport',  name: 'Airport Rooftop',    indoor: false },
};

const LEVELS = [
  // 01 — Underground Garage · Perpendicular Starter
  {
    number: 1,
    venue: 'garage',
    style: 'PERPENDICULAR 90°',
    title: 'Underground · Starter Bay',
    shortRule: 'GARAGE · 90° ANY',
    direction: 'any',
    requireReverse: false,
    start: { x: 2.2, z: -5.8, yaw: -0.14 },
    bay: { x: 0.0, z: 7.4, yaw: 0, w: 3.3, l: 5.8, label: '01' },
    pillars: [
      { x: 8.6, z: -3.5, w: 1.05, l: 1.05 },
      { x: -8.6, z: -3.5, w: 1.05, l: 1.05 },
      { x: 8.6, z: 5.4, w: 1.05, l: 1.05 },
      { x: -8.6, z: 5.4, w: 1.05, l: 1.05 },
    ],
    obstacles: [],
    decorStalls: [
      { x: 4.2, z: 7.4, yaw: 0, w: 3.3, l: 5.8 },
      { x: -4.2, z: 7.4, yaw: 0, w: 3.3, l: 5.8 },
    ],
    parkedCars: [
      { x: 4.2, z: 7.4, yaw: 0, color: 0x243044, type: 'coupe' },
      { x: -4.2, z: 7.4, yaw: Math.PI, color: 0x3b424d, type: 'suv' },
      { x: -7.8, z: -9.2, yaw: Math.PI / 2, color: 0x1d2b36, type: 'coupe' },
    ],
  },
  // 02 — Mega Mall · 45° Angled Row (Nose-In)
  {
    number: 2,
    venue: 'mall',
    style: 'ANGLED 45°',
    title: 'Mega Mall · 45° Angled Row',
    shortRule: 'MALL · 45° NOSE-IN',
    direction: 'forward',
    requireReverse: false,
    start: { x: -9.0, z: -1.8, yaw: Math.PI * 0.48 },
    bay: { x: -1.6, z: 6.0, yaw: Math.PI / 4, w: 3.35, l: 5.8, label: 'M1' },
    pillars: [],
    obstacles: [
      { x: 0.0, z: 12.6, yaw: 0, w: 28.0, l: 2.8, kind: 'sidewalk' },
      { x: -10.8, z: 6.2, yaw: 0, w: 2.0, l: 4.6, kind: 'planter' },
      { x: 11.2, z: -2.0, yaw: 0, w: 2.2, l: 4.4, kind: 'cart_corral' },
      { x: -0.5, z: -9.0, yaw: 0, w: 2.2, l: 4.2, kind: 'planter' },
    ],
    decorStalls: [
      { x: -6.2, z: 6.0, yaw: Math.PI / 4, w: 3.35, l: 5.8 },
      { x: 3.0, z: 6.0, yaw: Math.PI / 4, w: 3.35, l: 5.8 },
      { x: 7.6, z: 6.0, yaw: Math.PI / 4, w: 3.35, l: 5.8 },
      { x: -5.5, z: -8.6, yaw: -Math.PI * 0.75, w: 3.35, l: 5.8 },
      { x: 4.5, z: -8.6, yaw: -Math.PI * 0.75, w: 3.35, l: 5.8 },
    ],
    parkedCars: [
      { x: -6.2, z: 6.0, yaw: Math.PI / 4, color: 0x26466d, type: 'suv' },
      { x: 3.0, z: 6.0, yaw: Math.PI / 4, color: 0xb8c0cc, type: 'auv' },
      { x: 7.6, z: 6.0, yaw: Math.PI / 4, color: 0x1149b8, type: 'jdm_tuner' },
      { x: -5.5, z: -8.6, yaw: -Math.PI * 0.75, color: 0x3b4d3f, type: 'suv' },
      { x: 4.5, z: -8.6, yaw: -Math.PI * 0.75, color: 0x74c69d, type: 'jdm_kei' },
    ],
  },
  // 03 — Academy School · Curb Drop-Off Lane (with Yellow School Bus)
  {
    number: 3,
    venue: 'school',
    style: 'CURB DROP-OFF',
    title: 'Academy School · Drop-Off',
    shortRule: 'SCHOOL · CURB NOSE-IN',
    direction: 'forward',
    requireReverse: false,
    start: { x: -8.2, z: -1.8, yaw: Math.PI * 0.45 },
    bay: { x: -0.6, z: 7.9, yaw: Math.PI / 2, w: 3.1, l: 6.1, label: 'SC' },
    pillars: [],
    obstacles: [
      { x: 0.0, z: 11.4, yaw: 0, w: 28.0, l: 2.6, kind: 'sidewalk' },
      { x: -4.2, z: 3.2, yaw: 0, w: 0.55, l: 0.55, kind: 'cone' },
      { x: 3.6, z: 3.2, yaw: 0, w: 0.55, l: 0.55, kind: 'cone' },
      { x: 9.8, z: 2.6, yaw: 0, w: 0.55, l: 0.55, kind: 'cone' },
      { x: -11.4, z: -8.6, yaw: 0, w: 2.0, l: 4.2, kind: 'planter' },
    ],
    decorStalls: [
      { x: -5.0, z: -8.6, yaw: 0, w: 3.2, l: 5.6 },
      { x: 0.0, z: -8.6, yaw: 0, w: 3.2, l: 5.6 },
      { x: 5.0, z: -8.6, yaw: 0, w: 3.2, l: 5.6 },
    ],
    parkedCars: [
      { x: 7.6, z: 7.9, yaw: Math.PI / 2, color: 0xf5b301, type: 'bus' },
      { x: -7.6, z: 7.9, yaw: Math.PI / 2, color: 0xb8c0cc, type: 'auv' },
      { x: -5.0, z: -8.6, yaw: 0, color: 0x74c69d, type: 'jdm_kei' },
      { x: 0.0, z: -8.6, yaw: 0, color: 0x265c4b, type: 'suv' },
      { x: 5.0, z: -8.6, yaw: 0, color: 0x6b2d3b, type: 'auv' },
    ],
  },
  // 04 — Downtown Ave · Parallel Street Curb (Sunset)
  {
    number: 4,
    venue: 'street',
    style: 'PARALLEL CURB',
    title: 'Downtown Ave · Parallel Curb',
    shortRule: 'STREET · PARALLEL',
    direction: 'any',
    requireReverse: false,
    start: { x: 3.2, z: -7.2, yaw: 0 },
    bay: { x: 8.2, z: 0.8, yaw: 0, w: 3.0, l: 6.3, label: 'P1' },
    pillars: [],
    obstacles: [
      { x: 11.9, z: 0.0, yaw: 0, w: 3.8, l: 30.0, kind: 'sidewalk' },
      { x: -12.2, z: 0.0, yaw: 0, w: 3.2, l: 30.0, kind: 'sidewalk' },
    ],
    decorStalls: [
      { x: 8.2, z: 7.5, yaw: 0, w: 3.0, l: 5.8 },
      { x: 8.2, z: -6.1, yaw: 0, w: 3.0, l: 5.8 },
      { x: -8.6, z: 6.2, yaw: Math.PI, w: 3.0, l: 5.8 },
      { x: -8.6, z: -0.8, yaw: Math.PI, w: 3.0, l: 5.8 },
      { x: -8.6, z: -8.0, yaw: Math.PI, w: 3.0, l: 5.8 },
    ],
    parkedCars: [
      { x: 8.2, z: 7.5, yaw: 0, color: 0x1149b8, type: 'jdm_tuner' },
      { x: 8.2, z: -6.1, yaw: 0, color: 0x5c362c, type: 'suv' },
      { x: -8.6, z: 6.2, yaw: Math.PI, color: 0x74c69d, type: 'jdm_kei' },
      { x: -8.6, z: -0.8, yaw: Math.PI, color: 0xb8c0cc, type: 'auv' },
      { x: -8.6, z: -8.0, yaw: Math.PI, color: 0xe6edf5, type: 'vip_sedan' },
    ],
  },
  // 05 — Medical Center · Priority Reverse Bay (with Ambulance)
  {
    number: 5,
    venue: 'hospital',
    style: 'PRIORITY REVERSE',
    title: 'Medical Center · Priority Bay',
    shortRule: 'HOSPITAL · REVERSE 90°',
    direction: 'reverse',
    requireReverse: true,
    start: { x: -7.6, z: -1.8, yaw: Math.PI * 0.44 },
    bay: { x: -2.2, z: 7.2, yaw: 0, w: 3.3, l: 5.8, label: 'H+' },
    pillars: [],
    obstacles: [
      { x: 0.0, z: 12.2, yaw: 0, w: 28.0, l: 3.0, kind: 'sidewalk' },
      { x: -10.4, z: 7.2, yaw: 0, w: 1.8, l: 4.4, kind: 'planter' },
      { x: 0.0, z: -3.2, yaw: 0, w: 0.6, l: 0.6, kind: 'bollard' },
      { x: 4.5, z: -3.2, yaw: 0, w: 0.6, l: 0.6, kind: 'bollard' },
    ],
    decorStalls: [
      { x: -6.5, z: 7.2, yaw: 0, w: 3.3, l: 5.8 },
      { x: 2.0, z: 7.2, yaw: 0, w: 3.3, l: 5.8 },
      { x: 6.6, z: 6.8, yaw: 0, w: 3.6, l: 6.4 },
      { x: -7.2, z: -9.0, yaw: 0, w: 3.3, l: 5.8 },
      { x: 6.8, z: -9.0, yaw: 0, w: 3.3, l: 5.8 },
    ],
    parkedCars: [
      { x: 6.6, z: 6.8, yaw: Math.PI, color: 0xf4f7fb, type: 'ambulance' },
      { x: 2.0, z: 7.2, yaw: Math.PI, color: 0x2d4a5e, type: 'coupe' },
      { x: -6.5, z: 7.2, yaw: Math.PI, color: 0x3f4c5e, type: 'suv' },
      { x: -7.2, z: -9.0, yaw: 0, color: 0x274046, type: 'coupe' },
      { x: 6.8, z: -9.0, yaw: 0, color: 0x4c3740, type: 'suv' },
    ],
  },
  // 06 — Airport Rooftop · Angled 60° Express Reverse
  {
    number: 6,
    venue: 'airport',
    style: 'ANGLED 60°',
    title: 'Airport Rooftop · Express 60°',
    shortRule: 'AIRPORT · 60° REVERSE',
    direction: 'reverse',
    requireReverse: true,
    start: { x: 7.4, z: -2.4, yaw: -Math.PI * 0.52 },
    bay: { x: -0.6, z: 6.4, yaw: Math.PI / 6, w: 3.3, l: 5.8, label: 'A6' },
    pillars: [],
    obstacles: [
      { x: 0.0, z: 12.6, yaw: 0, w: 28.0, l: 2.4, kind: 'sidewalk' },
      { x: -10.4, z: 1.5, yaw: 0, w: 2.4, l: 0.9, kind: 'barrier' },
      { x: 10.4, z: 1.5, yaw: 0, w: 2.4, l: 0.9, kind: 'barrier' },
      { x: -5.5, z: -4.2, yaw: 0, w: 0.55, l: 0.55, kind: 'cone' },
      { x: 2.0, z: -4.2, yaw: 0, w: 0.55, l: 0.55, kind: 'cone' },
    ],
    decorStalls: [
      { x: -5.2, z: 6.4, yaw: Math.PI / 6, w: 3.3, l: 5.8 },
      { x: 4.0, z: 6.4, yaw: Math.PI / 6, w: 3.3, l: 5.8 },
      { x: 8.6, z: 6.4, yaw: Math.PI / 6, w: 3.3, l: 5.8 },
    ],
    parkedCars: [
      { x: -5.2, z: 6.4, yaw: Math.PI / 6 + Math.PI, color: 0xd9480f, type: 'pickup' },
      { x: 4.0, z: 6.4, yaw: Math.PI / 6 + Math.PI, color: 0xe6edf5, type: 'vip_sedan' },
      { x: 8.6, z: 6.4, yaw: Math.PI / 6 + Math.PI, color: 0x543832, type: 'suv' },
      { x: -6.4, z: -9.8, yaw: Math.PI / 2, color: 0xeab308, type: 'mini_dump' },
      { x: 5.6, z: -9.8, yaw: -Math.PI / 2, color: 0xb8c0cc, type: 'auv' },
    ],
  },
  // 07 — Mega Mall Plaza · Pull-Through Double Row
  {
    number: 7,
    venue: 'mall',
    style: 'PULL-THROUGH',
    title: 'Mega Mall · Pull-Through Row',
    shortRule: 'MALL · PULL-THROUGH',
    direction: 'forward',
    requireReverse: false,
    start: { x: -7.5, z: -9.6, yaw: Math.PI * 0.42 },
    bay: { x: 0.0, z: 4.2, yaw: 0, w: 3.25, l: 5.75, label: 'M2' },
    pillars: [],
    obstacles: [
      { x: 0.0, z: 12.6, yaw: 0, w: 28.0, l: 2.8, kind: 'sidewalk' },
      { x: -11.4, z: 1.4, yaw: 0, w: 2.0, l: 6.2, kind: 'planter' },
      { x: 11.4, z: 1.4, yaw: 0, w: 2.2, l: 5.2, kind: 'cart_corral' },
    ],
    decorStalls: [
      { x: 0.0, z: -1.7, yaw: 0, w: 3.25, l: 5.75 },
      { x: -4.2, z: 4.2, yaw: 0, w: 3.25, l: 5.75 },
      { x: 4.2, z: 4.2, yaw: 0, w: 3.25, l: 5.75 },
      { x: -4.2, z: -1.7, yaw: 0, w: 3.25, l: 5.75 },
      { x: 4.2, z: -1.7, yaw: 0, w: 3.25, l: 5.75 },
      { x: -8.4, z: 4.2, yaw: 0, w: 3.25, l: 5.75 },
      { x: 8.4, z: 4.2, yaw: 0, w: 3.25, l: 5.75 },
    ],
    parkedCars: [
      { x: -4.2, z: 4.2, yaw: 0, color: 0x2b4162, type: 'suv' },
      { x: 4.2, z: 4.2, yaw: 0, color: 0x6b2737, type: 'coupe' },
      { x: -4.2, z: -1.7, yaw: Math.PI, color: 0x374151, type: 'coupe' },
      { x: 4.2, z: -1.7, yaw: Math.PI, color: 0x1f4e45, type: 'suv' },
      { x: -8.4, z: 4.2, yaw: 0, color: 0x4b5563, type: 'coupe' },
      { x: 8.4, z: 4.2, yaw: 0, color: 0x7c3a1d, type: 'suv' },
    ],
  },
  // 08 — Academy School · Faculty 45° Reverse Lot
  {
    number: 8,
    venue: 'school',
    style: 'ANGLED 45° REV',
    title: 'School Lot · Faculty 45° Rev',
    shortRule: 'SCHOOL · 45° REVERSE',
    direction: 'reverse',
    requireReverse: true,
    start: { x: -7.6, z: -1.5, yaw: Math.PI * 0.50 },
    bay: { x: 2.4, z: 6.2, yaw: -Math.PI / 4, w: 3.25, l: 5.75, label: 'F4' },
    pillars: [],
    obstacles: [
      { x: 0.0, z: 11.4, yaw: 0, w: 28.0, l: 2.6, kind: 'sidewalk' },
      { x: -11.2, z: 5.8, yaw: 0, w: 2.0, l: 4.4, kind: 'planter' },
      { x: -1.2, z: -3.2, yaw: 0, w: 0.55, l: 0.55, kind: 'cone' },
      { x: 5.4, z: -3.2, yaw: 0, w: 0.55, l: 0.55, kind: 'cone' },
    ],
    decorStalls: [
      { x: -2.4, z: 6.2, yaw: -Math.PI / 4, w: 3.25, l: 5.75 },
      { x: -7.2, z: 6.2, yaw: -Math.PI / 4, w: 3.25, l: 5.75 },
      { x: 7.2, z: 6.2, yaw: -Math.PI / 4, w: 3.25, l: 5.75 },
    ],
    parkedCars: [
      { x: -2.4, z: 6.2, yaw: -Math.PI / 4 + Math.PI, color: 0x334e68, type: 'suv' },
      { x: -7.2, z: 6.2, yaw: -Math.PI / 4 + Math.PI, color: 0x4a5568, type: 'coupe' },
      { x: 7.2, z: 6.2, yaw: -Math.PI / 4 + Math.PI, color: 0x285e61, type: 'suv' },
      { x: -3.5, z: -9.5, yaw: Math.PI / 2, color: 0xf5b301, type: 'bus' },
    ],
  },
  // 09 — Downtown Night · Tight Parallel Street Curb (Forward Facing Traffic)
  {
    number: 9,
    venue: 'street_night',
    style: 'TIGHT PARALLEL',
    title: 'Downtown Night · Tight Curb',
    shortRule: 'STREET · TIGHT PARALLEL',
    direction: 'forward',
    requireReverse: false,
    start: { x: 3.0, z: -7.8, yaw: 0 },
    bay: { x: 8.2, z: 0.6, yaw: 0, w: 2.9, l: 6.0, label: 'N9' },
    pillars: [],
    obstacles: [
      { x: 11.9, z: 0.0, yaw: 0, w: 3.8, l: 30.0, kind: 'sidewalk' },
      { x: -12.2, z: 0.0, yaw: 0, w: 3.2, l: 30.0, kind: 'sidewalk' },
    ],
    decorStalls: [
      { x: 8.2, z: 7.0, yaw: 0, w: 2.9, l: 5.6 },
      { x: 8.2, z: -5.8, yaw: 0, w: 2.9, l: 5.6 },
      { x: -8.6, z: 5.8, yaw: Math.PI, w: 2.9, l: 5.6 },
      { x: -8.6, z: -1.4, yaw: Math.PI, w: 2.9, l: 5.6 },
      { x: -8.6, z: -8.6, yaw: Math.PI, w: 2.9, l: 5.6 },
    ],
    parkedCars: [
      { x: 8.2, z: 7.0, yaw: 0, color: 0x1e293b, type: 'coupe' },
      { x: 8.2, z: -5.8, yaw: 0, color: 0x4c1d24, type: 'suv' },
      { x: -8.6, z: 5.8, yaw: Math.PI, color: 0x1f3a52, type: 'suv' },
      { x: -8.6, z: -1.4, yaw: Math.PI, color: 0x374151, type: 'coupe' },
      { x: -8.6, z: -8.6, yaw: Math.PI, color: 0x2d4a3e, type: 'coupe' },
    ],
  },
  // 10 — Underground Garage · Elite Pillar Slalom Reverse
  {
    number: 10,
    venue: 'garage',
    style: 'ELITE REVERSE',
    title: 'Underground · Elite Reverse',
    shortRule: 'GARAGE · ELITE REV',
    direction: 'reverse',
    requireReverse: true,
    start: { x: -7.8, z: -10.0, yaw: 0.35 },
    bay: { x: 6.8, z: 7.8, yaw: 0, w: 3.15, l: 5.7, label: '10' },
    pillars: [
      { x: 1.6, z: 2.2, w: 1.15, l: 1.15 },
      { x: -4.5, z: 2.2, w: 1.15, l: 1.15 },
      { x: 1.6, z: -5.2, w: 1.15, l: 1.15 },
      { x: -4.5, z: -5.2, w: 1.15, l: 1.15 },
    ],
    obstacles: [],
    decorStalls: [
      { x: 10.5, z: 7.8, yaw: 0, w: 3.15, l: 5.7 },
      { x: 3.1, z: 7.8, yaw: 0, w: 3.15, l: 5.7 },
    ],
    parkedCars: [
      { x: 10.5, z: 7.8, yaw: Math.PI, color: 0x455062, type: 'coupe' },
      { x: 3.1, z: 7.8, yaw: Math.PI, color: 0x2e3b4e, type: 'suv' },
      { x: -9.2, z: 7.4, yaw: Math.PI, color: 0x4a312d, type: 'coupe' },
      { x: 7.2, z: -9.8, yaw: -Math.PI / 2, color: 0x242a34, type: 'coupe' },
    ],
  },
];

// Pure-JS SHA-256 so salted password hashing works identically offline across
// HTTPS WebView, LAN HTTP, file://, and headless tests without WebCrypto restrictions.
function sha256Hex(ascii) {
  const rightRotate = (v, amt) => (v >>> amt) | (v << (32 - amt));
  const maxWord = Math.pow(2, 32);
  let result = '';
  const words = [];
  const utf8 = unescape(encodeURIComponent(ascii));
  const asciiBitLength = utf8.length * 8;
  const hash = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ];
  const k = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const padded = utf8 + '\x80';
  let msg = padded;
  while (msg.length % 64 - 56) msg += '\x00';
  for (let i = 0; i < msg.length; i++) {
    const j = msg.charCodeAt(i);
    words[i >> 2] |= j << ((3 - i) % 4) * 8;
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;

  for (let j = 0; j < words.length;) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15], w2 = w[i - 2];
      const a = hash[0], e = hash[4];
      const temp1 =
        hash[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) +
        k[i] +
        (w[i] =
          i < 16
            ? w[i]
            : (w[i - 16] +
                (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
              0);
      const temp2 =
        (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash.unshift((temp1 + temp2) | 0);
      hash[4] = (hash[4] + temp1) | 0;
      hash.pop();
    }
    for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
  }
  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? '0' : '') + b.toString(16);
    }
  }
  return result;
}

function hashPassword(normalizedEmail, password) {
  let digest = `rear_auth_v2::${normalizedEmail}::${password}`;
  for (let i = 0; i < 16; i++) digest = sha256Hex(digest);
  return digest;
}

function normalizeEmail(raw) {
  return String(raw || '').trim().toLowerCase();
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function validateCharacterName(raw) {
  const value = String(raw || '').trim();
  if (value.length < 3 || value.length > 20) {
    return { ok: false, value, error: 'Character name must be 3 to 20 characters.' };
  }
  if (!/^[a-zA-Z0-9 _-]+$/.test(value)) {
    return { ok: false, value, error: 'Character name can only use letters, numbers, spaces, - and _.' };
  }
  return { ok: true, value, error: '' };
}

function makePlayerId(normalizedEmail, provider) {
  const prefix = provider === 'google_play' ? 'GP-' : 'EM-';
  return prefix + sha256Hex(`rear_pid_v1::${normalizedEmail}`).slice(0, 10).toUpperCase();
}

function getDriverInitials(name) {
  const clean = String(name || '').trim();
  if (!clean) return 'DR';
  const parts = clean.split(/[\s_-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

function loadAccountsStore() {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && parsed.users && typeof parsed.users === 'object') {
        return parsed;
      }
    }
  } catch (_) { /* ignore */ }
  return { users: {} };
}

function persistAccountsStore(store) {
  try { localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(store)); } catch (_) {}
}

function readStoredSession() {
  try {
    const raw =
      (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(SESSION_KEY)) ||
      localStorage.getItem(SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && parsed.email && parsed.characterName) {
        return parsed;
      }
    }
  } catch (_) { /* ignore */ }
  return null;
}

function writeStoredSession(session, remember) {
  try {
    localStorage.removeItem(SESSION_KEY);
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(SESSION_KEY);
    if (!session) return;
    const payload = JSON.stringify(session);
    if (remember) {
      localStorage.setItem(SESSION_KEY, payload);
    } else if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(SESSION_KEY, payload);
    }
  } catch (_) { /* ignore */ }
}

const authState = {
  user: null, // { playerId, email, characterName, authProvider, remember }
  tab: 'gplay', // 'gplay' | 'signin' | 'signup'
};

function getSaveKeyForUser(user) {
  if (user && user.playerId) {
    return `${SAVE_KEY}::player::${user.playerId}`;
  }
  return SAVE_KEY;
}

function getActiveSaveKey() {
  return getSaveKeyForUser(authState.user);
}

function createDefaultSave(user) {
  return {
    playerId: user ? user.playerId : '',
    characterName: user ? user.characterName : '',
    email: user ? user.email : '',
    authProvider: user ? user.authProvider : 'google_play',
    lastUpdatedUtc: new Date().toISOString(),
    cloudSyncPending: true,
    coins: 0,
    highestUnlockedLevel: INITIAL_UNLOCKED_LEVEL,
    levelStars: {},
    unlockedCarIds: FREE_CAR_IDS.slice(),
    selectedCarId: CARS[0].id,
  };
}

function loadSaveForKey(key, user) {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const p = JSON.parse(raw);
      if (p && typeof p === 'object') {
        return {
          playerId: (user && user.playerId) || p.playerId || '',
          characterName: (user && user.characterName) || p.characterName || '',
          email: (user && user.email) || p.email || '',
          authProvider: (user && user.authProvider) || p.authProvider || 'google_play',
          lastUpdatedUtc: p.lastUpdatedUtc || new Date().toISOString(),
          cloudSyncPending: p.cloudSyncPending !== false,
          coins: Math.max(0, p.coins | 0),
          highestUnlockedLevel: Math.max(INITIAL_UNLOCKED_LEVEL, p.highestUnlockedLevel | 0),
          levelStars: p.levelStars && typeof p.levelStars === 'object' ? p.levelStars : {},
          unlockedCarIds: Array.from(new Set([
            ...FREE_CAR_IDS,
            ...(Array.isArray(p.unlockedCarIds) ? p.unlockedCarIds : []),
          ])),
          selectedCarId: p.selectedCarId || CARS[0].id,
        };
      }
    }
  } catch (_) { /* ignore */ }
  return createDefaultSave(user);
}

function hasAnyProgress(data) {
  if (!data) return false;
  return (
    (data.coins | 0) > 0 ||
    (data.highestUnlockedLevel | 0) > 1 ||
    Object.keys(data.levelStars || {}).length > 0 ||
    (Array.isArray(data.unlockedCarIds) && data.unlockedCarIds.length > 1)
  );
}

function loadSave() {
  return loadSaveForKey(getActiveSaveKey(), authState.user);
}

let saveData = loadSave();
function persistSave() {
  if (authState.user) {
    saveData.playerId = authState.user.playerId;
    saveData.characterName = authState.user.characterName;
    saveData.email = authState.user.email;
    saveData.authProvider = authState.user.authProvider;
  }
  saveData.lastUpdatedUtc = new Date().toISOString();
  saveData.cloudSyncPending = true;
  try { localStorage.setItem(getActiveSaveKey(), JSON.stringify(saveData)); } catch (_) {}
}
function recordLevelComplete(levelNumber, stars, coins) {
  const prev = saveData.levelStars[levelNumber] || 0;
  if (stars > prev) saveData.levelStars[levelNumber] = stars;
  if (levelNumber + 1 > saveData.highestUnlockedLevel) {
    saveData.highestUnlockedLevel = Math.min(LEVELS.length, levelNumber + 1);
  }
  saveData.coins += coins;
  persistSave();
}
function getSelectedCar() {
  return CARS.find((c) => c.id === saveData.selectedCarId) || CARS[0];
}

// ===========================================================================
// 2. AUDIO ENGINE (VehicleAudioController + Dual-Deck Crossfading BGM Playlist)
// ===========================================================================
const BGM_PLAYLIST = [
  { short: 'BAY 01', title: 'Underground Bay', src: 'audio/BGM_01_Underground_Bay.mp3', fallbackSrc: '../Assets/MasterParking/Audio/BGM_01_Underground_Bay.wav' },
  { short: 'REVERSE', title: 'Precision Reverse', src: 'audio/BGM_02_Precision_Reverse.mp3', fallbackSrc: '../Assets/MasterParking/Audio/BGM_02_Precision_Reverse.wav' },
  { short: 'SHOWROOM', title: 'Apex Showroom', src: 'audio/BGM_03_Apex_Showroom.mp3', fallbackSrc: '../Assets/MasterParking/Audio/BGM_03_Apex_Showroom.wav' },
];

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem('MasterParking_BGM_Muted') === '1';
    this.bgmVolume = settings.bgmVolume;
    this.sfxVolume = settings.sfxVolume;
    this.reverseBeepEnabled = settings.reverseBeep;
    this.crossfadeDuration = 1.5;
    this.masterGain = null;
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.bgmGain = null;
    this.bgmTimer = 0;
    this.bgmStep = 0;
    this.reverseBeepTimer = 0;

    // Dual-deck HTML5 Audio mirrors Unity BackgroundMusicManager.cs
    this.bgmUnlocked = false;
    this.bgmFallbackSynth = typeof Audio === 'undefined';
    this.bgmTrackIndex = 0;
    this.deckA = null;
    this.deckB = null;
    this.activeDeck = null;
    this.inactiveDeck = null;
    this.fadeElapsed = 0;
    this.isCrossfading = false;
    this.fadeStartOutVol = 0;
  }

  initBgmDecks() {
    if (this.deckA || this.bgmFallbackSynth) return;
    try {
      this.deckA = new Audio();
      this.deckB = new Audio();
      [this.deckA, this.deckB].forEach((d) => {
        d.preload = 'auto';
        d.loop = false;
        d.volume = 0;
        d.muted = this.muted;
        d.addEventListener('error', () => {
          const tr = this.getCurrentTrack();
          if (tr && tr.fallbackSrc && !d.dataset.triedFallback) {
            d.dataset.triedFallback = '1';
            d.src = tr.fallbackSrc;
            const p = d.play();
            if (p && typeof p.catch === 'function') p.catch(() => {});
          } else {
            this.bgmFallbackSynth = true;
          }
        });
      });
      this.activeDeck = this.deckA;
      this.inactiveDeck = this.deckB;
    } catch (_) {
      this.bgmFallbackSynth = true;
    }
  }

  getCurrentTrack() {
    return BGM_PLAYLIST[this.bgmTrackIndex] || BGM_PLAYLIST[0];
  }

  playBgmTrack(index) {
    this.bgmTrackIndex = ((index % BGM_PLAYLIST.length) + BGM_PLAYLIST.length) % BGM_PLAYLIST.length;
    if (this.bgmFallbackSynth) return;
    this.initBgmDecks();
    if (!this.activeDeck || !this.inactiveDeck) return;

    const track = this.getCurrentTrack();
    const outgoing = this.activeDeck;
    const incoming = this.inactiveDeck;

    try {
      incoming.pause();
      if (incoming.dataset) delete incoming.dataset.triedFallback;
      incoming.src = track.src;
      incoming.currentTime = 0;
      incoming.volume = 0;
      incoming.muted = this.muted;
      const playPromise = incoming.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => { /* Autoplay blocked until gesture */ });
      }
      this.fadeStartOutVol = outgoing.paused ? 0 : outgoing.volume;
      this.fadeElapsed = 0;
      this.isCrossfading = true;
      this.activeDeck = incoming;
      this.inactiveDeck = outgoing;
    } catch (_) {
      this.bgmFallbackSynth = true;
    }
  }

  nextBgmTrack() {
    this.playBgmTrack(this.bgmTrackIndex + 1);
  }

  unlock() {
    if (!this.bgmUnlocked) {
      this.bgmUnlocked = true;
      if (!this.bgmFallbackSynth) {
        this.playBgmTrack(this.bgmTrackIndex);
      }
    } else if (this.activeDeck && this.activeDeck.paused && !this.bgmFallbackSynth) {
      const p = this.activeDeck.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }

    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.sfxVolume;
    this.masterGain.connect(this.ctx.destination);

    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 175;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.08;

    this.engineOsc1 = this.ctx.createOscillator();
    this.engineOsc1.type = 'sawtooth';
    this.engineOsc1.frequency.value = 46;

    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = 'triangle';
    this.engineOsc2.frequency.value = 92;

    this.engineOsc1.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);
    this.engineOsc1.start();
    this.engineOsc2.start();

    this.bgmGain = this.ctx.createGain();
    this.bgmGain.gain.value = 0.05;
    this.bgmGain.connect(this.masterGain);
  }

  setMuted(m) {
    this.muted = m;
    localStorage.setItem('MasterParking_BGM_Muted', m ? '1' : '0');
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : this.sfxVolume, this.ctx.currentTime, 0.04);
    }
    if (this.deckA) this.deckA.muted = m;
    if (this.deckB) this.deckB.muted = m;
    if (!this.isCrossfading && this.activeDeck) {
      this.activeDeck.volume = m ? 0 : this.bgmVolume;
    }
  }

  setBgmVolume(vol) {
    this.bgmVolume = Math.max(0, Math.min(1, vol));
    if (!this.isCrossfading && this.activeDeck) {
      this.activeDeck.volume = this.muted ? 0 : this.bgmVolume;
    }
  }

  setSfxVolume(vol) {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.sfxVolume, this.ctx.currentTime, 0.04);
    }
  }

  update(dt, speedNorm, throttleLoad, isReverse, locked, enginePitch = 1.0) {
    // Update dual-deck WAV BGM crossfade & seamless auto-advance
    if (this.bgmUnlocked && !this.bgmFallbackSynth && this.activeDeck) {
      const targetVol = this.muted ? 0 : this.bgmVolume;
      if (this.isCrossfading) {
        this.fadeElapsed += dt;
        const t = Math.min(1, this.fadeElapsed / this.crossfadeDuration);
        this.activeDeck.volume = targetVol * t;
        if (this.inactiveDeck && !this.inactiveDeck.paused) {
          this.inactiveDeck.volume = this.fadeStartOutVol * (1 - t);
        }
        if (t >= 1) {
          this.activeDeck.volume = targetVol;
          if (this.inactiveDeck) {
            this.inactiveDeck.volume = 0;
            this.inactiveDeck.pause();
          }
          this.isCrossfading = false;
        }
      } else {
        const dur = this.activeDeck.duration;
        if (Number.isFinite(dur) && dur > 3) {
          const lead = Math.min(this.crossfadeDuration, dur * 0.45);
          if (this.activeDeck.currentTime >= dur - lead || this.activeDeck.ended) {
            this.nextBgmTrack();
            if (typeof syncHUDStatic === 'function') syncHUDStatic();
          }
        }
      }
    }

    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const baseFreq = (45 + speedNorm * 68 + throttleLoad * 18) * (enginePitch || 1.0);
    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.06);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 2.01, now, 0.06);
    this.engineFilter.frequency.setTargetAtTime(160 + speedNorm * 320 + throttleLoad * 140, now, 0.06);
    const targetEngineGain = locked ? 0.015 : (0.065 + speedNorm * 0.075 + throttleLoad * 0.04);
    this.engineGain.gain.setTargetAtTime(targetEngineGain, now, 0.06);

    if (isReverse && !locked && this.reverseBeepEnabled) {
      this.reverseBeepTimer -= dt;
      if (this.reverseBeepTimer <= 0) {
        this.playBeep(980, 0.09, 0.14);
        this.reverseBeepTimer = 0.65;
      }
    } else {
      this.reverseBeepTimer = 0.1;
    }

    // Fallback procedural ambient pulse only if WAV soundtrack cannot load
    if (this.bgmFallbackSynth) {
      this.bgmTimer -= dt;
      if (this.bgmTimer <= 0) {
        const notes = [55, 55, 65.41, 49.0, 55, 55, 73.42, 65.41];
        this.playAmbientPulse(notes[this.bgmStep % notes.length], 0.72);
        this.bgmStep++;
        this.bgmTimer = 0.85;
      }
    }
  }

  playAmbientPulse(freq, dur) {
    if (!this.ctx || !this.bgmGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    filter.type = 'lowpass';
    filter.frequency.value = 210;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.45, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.bgmGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playGearClick() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.playBeep(260, 0.045, 0.18, 'square', 130);
  }

  playCollision(intensity = 0.7) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.22);
    g.gain.setValueAtTime(0.28 * Math.min(1, Math.max(0.35, intensity)), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  playWin() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      setTimeout(() => this.playBeep(f, 0.22, 0.16, 'triangle'), idx * 95);
    });
  }

  playBeep(freq, dur, vol, type = 'sine', endFreq = null) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }
}

const sound = new SoundEngine();

// ===========================================================================
// 3. PROCEDURAL HIGH-RES PBR TEXTURES & STUDIO GARAGE ENVIRONMENT MAP
// ===========================================================================
function createAsphaltTextures(maxAniso) {
  const size = 512;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  // Base dark wet-sheen garage asphalt
  aCtx.fillStyle = '#252930';
  aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#707070';
  rCtx.fillRect(0, 0, size, size);

  // Subtle concrete-asphalt mottled tone pools (damp sheen reflections)
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 45 + Math.random() * 140;
    const g1 = aCtx.createRadialGradient(x, y, 4, x, y, r);
    const v = 28 + Math.floor(Math.random() * 20);
    g1.addColorStop(0, `rgba(${v},${v + 2},${v + 5},0.22)`);
    g1.addColorStop(1, 'rgba(37,41,48,0)');
    aCtx.fillStyle = g1;
    aCtx.fillRect(x - r, y - r, r * 2, r * 2);

    const g2 = rCtx.createRadialGradient(x, y, 4, x, y, r);
    const rv = 48 + Math.floor(Math.random() * 115);
    g2.addColorStop(0, `rgba(${rv},${rv},${rv},0.42)`);
    g2.addColorStop(1, 'rgba(112,112,112,0)');
    rCtx.fillStyle = g2;
    rCtx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Fine mineral asphalt speckle grain
  const imgA = aCtx.getImageData(0, 0, size, size);
  const dA = imgA.data;
  for (let i = 0; i < dA.length; i += 4) {
    const n = (Math.random() - 0.5) * 24;
    dA[i] = Math.min(255, Math.max(0, dA[i] + n));
    dA[i + 1] = Math.min(255, Math.max(0, dA[i + 1] + n));
    dA[i + 2] = Math.min(255, Math.max(0, dA[i + 2] + n));
  }
  aCtx.putImageData(imgA, 0, 0);

  // Subtle expansion joints
  aCtx.strokeStyle = 'rgba(12, 14, 18, 0.55)';
  aCtx.lineWidth = 3;
  aCtx.strokeRect(1.5, 1.5, size - 3, size - 3);
  aCtx.beginPath();
  aCtx.moveTo(0, size * 0.5);
  aCtx.lineTo(size, size * 0.5);
  aCtx.moveTo(size * 0.5, 0);
  aCtx.lineTo(size * 0.5, size);
  aCtx.stroke();

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(7, 8);
  map.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(7, 8);
  roughnessMap.anisotropy = maxAniso;

  return { map, roughnessMap };
}

function createConcreteTexture(maxAniso, withHazardBand = false) {
  const w = 512, h = 512;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');

  g.fillStyle = '#4f5560';
  g.fillRect(0, 0, w, h);

  // Concrete formwork panel seams
  g.strokeStyle = 'rgba(20, 23, 28, 0.38)';
  g.lineWidth = 2;
  for (let y = 64; y < h; y += 128) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(w, y);
    g.stroke();
  }

  // Subtle grime gradient near floor
  const grime = g.createLinearGradient(0, h * 0.65, 0, h);
  grime.addColorStop(0, 'rgba(15,18,22,0)');
  grime.addColorStop(1, 'rgba(12,14,18,0.58)');
  g.fillStyle = grime;
  g.fillRect(0, 0, w, h);

  // Mineral concrete grain
  const id = g.getImageData(0, 0, w, h);
  for (let i = 0; i < id.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 20;
    id.data[i] = Math.min(255, Math.max(0, id.data[i] + n));
    id.data[i + 1] = Math.min(255, Math.max(0, id.data[i + 1] + n));
    id.data[i + 2] = Math.min(255, Math.max(0, id.data[i + 2] + n));
  }
  g.putImageData(id, 0, 0);

  if (withHazardBand) {
    // Yellow & black diagonal safety chevron band matching R.E.A.R. garage pillars
    const yTop = Math.floor(h * 0.64);
    const bandH = Math.floor(h * 0.14);
    g.fillStyle = '#eab308';
    g.fillRect(0, yTop, w, bandH);

    g.save();
    g.beginPath();
    g.rect(0, yTop, w, bandH);
    g.clip();
    g.fillStyle = '#14171c';
    for (let x = -bandH; x < w + bandH; x += 52) {
      g.beginPath();
      g.moveTo(x, yTop + bandH);
      g.lineTo(x + 24, yTop + bandH);
      g.lineTo(x + 24 + bandH * 0.65, yTop);
      g.lineTo(x + bandH * 0.65, yTop);
      g.closePath();
      g.fill();
    }
    g.restore();

    // Crisp black border trim above/below hazard band
    g.fillStyle = '#12151a';
    g.fillRect(0, yTop - 4, w, 4);
    g.fillRect(0, yTop + bandH, w, 4);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createBayDecalTexture(label, direction, styleLabel, venue) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 896;
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);

  const isParallel = (styleLabel || '').includes('PARALLEL') || (styleLabel || '').includes('DROP-OFF');
  const isHospital = venue === 'hospital';
  const isSchool = venue === 'school';
  const borderColor = isHospital
    ? 'rgba(56, 210, 245, 0.92)'
    : isSchool
      ? 'rgba(255, 212, 54, 0.92)'
      : 'rgba(235, 240, 248, 0.88)';

  // Painted parking stall outline (dashed roadside line for parallel/curb parking)
  g.strokeStyle = borderColor;
  g.lineWidth = 18;
  if (isParallel) g.setLineDash([42, 22]);
  g.strokeRect(18, 18, c.width - 36, c.height - 36);
  g.setLineDash([]);

  // Inner corner alignment guides
  g.strokeStyle = isHospital ? 'rgba(90, 240, 220, 0.85)' : 'rgba(255, 200, 60, 0.85)';
  g.lineWidth = 10;
  g.setLineDash([28, 18]);
  g.strokeRect(42, 42, c.width - 84, c.height - 84);
  g.setLineDash([]);

  // Painted bay stencil label
  g.fillStyle = isHospital ? 'rgba(130, 245, 255, 0.88)' : 'rgba(255, 255, 255, 0.78)';
  g.font = '900 120px "Segoe UI", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(label, c.width * 0.5, c.height * 0.23);

  // Direction chevron (with tex.rotation = Math.PI: canvas top = +Z forward, bottom = -Z reverse)
  const isRev = direction === 'reverse';
  const isFwd = direction === 'forward';
  const dir = isRev ? 1 : -1;
  const cy = c.height * 0.57;
  g.strokeStyle = isRev ? '#38e8ff' : isFwd ? '#3bf59f' : '#ffd147';
  g.lineWidth = 18;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(c.width * 0.5, cy - 105);
  g.lineTo(c.width * 0.5, cy + 105);
  if (isRev || isFwd) {
    g.moveTo(c.width * 0.5 - 62, cy + dir * 40);
    g.lineTo(c.width * 0.5, cy + dir * 105);
    g.lineTo(c.width * 0.5 + 62, cy + dir * 40);
  } else {
    // Double-headed arrow for ANY direction
    g.moveTo(c.width * 0.5 - 52, cy - 48);
    g.lineTo(c.width * 0.5, cy - 105);
    g.lineTo(c.width * 0.5 + 52, cy - 48);
    g.moveTo(c.width * 0.5 - 52, cy + 48);
    g.lineTo(c.width * 0.5, cy + 105);
    g.lineTo(c.width * 0.5 + 52, cy + 48);
  }
  g.stroke();

  g.fillStyle = isRev ? '#6ef0ff' : isFwd ? '#7affbe' : '#ffe078';
  g.font = '800 34px "Segoe UI", sans-serif';
  const footerText = isRev ? 'REVERSE IN' : isFwd ? 'NOSE IN' : 'PARK HERE';
  g.fillText(footerText, c.width * 0.5, c.height * 0.80);

  if (styleLabel) {
    g.fillStyle = 'rgba(255, 255, 255, 0.65)';
    g.font = '700 24px "Segoe UI", sans-serif';
    g.fillText(styleLabel, c.width * 0.5, c.height * 0.88);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.center.set(0.5, 0.5);
  tex.rotation = Math.PI;
  return tex;
}

function createDecorStallTexture(color = 'rgba(235, 240, 248, 0.52)') {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 448;
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  g.strokeStyle = color;
  g.lineWidth = 10;
  g.beginPath();
  g.moveTo(10, c.height - 10);
  g.lineTo(10, 10);
  g.lineTo(c.width - 10, 10);
  g.lineTo(c.width - 10, c.height - 10);
  g.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.center.set(0.5, 0.5);
  tex.rotation = Math.PI;
  return tex;
}

function createSignTexture(title, subtitle, bgColor, accentColor, textColor = '#ffffff') {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = bgColor;
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = accentColor;
  g.fillRect(0, 0, c.width, 20);
  g.fillRect(0, c.height - 20, c.width, 20);
  g.fillStyle = textColor;
  g.font = '900 84px "Segoe UI", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(title, c.width * 0.5, subtitle ? 104 : 128);
  if (subtitle) {
    g.fillStyle = accentColor;
    g.font = '800 36px "Segoe UI", sans-serif';
    g.fillText(subtitle, c.width * 0.5, 186);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLicensePlateTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#f2f5fa';
  g.fillRect(0, 0, 256, 64);
  g.fillStyle = '#1b47b8';
  g.fillRect(0, 0, 28, 64);
  g.strokeStyle = '#111827';
  g.lineWidth = 4;
  g.strokeRect(2, 2, 252, 60);
  g.fillStyle = '#111827';
  g.font = '900 34px "Segoe UI", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('R.E.A.R.', 142, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGlowSpriteTexture(innerColor, outerColor) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.35, outerColor);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildGarageEnvMap(renderer) {
  // Procedural HDR-like reflection environment with cool white & warm amber ceiling tubes
  // Mirrors MasterParkingURPSetup's Baked Box-Projected ReflectionProbe!
  try {
    const prevAutoClear = renderer.autoClear;
    renderer.autoClear = true;
    const pmrem = new THREE.PMREMGenerator(renderer);

    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x0d1118);

    const roomMat = new THREE.MeshBasicMaterial({ color: 0x1a202b, side: THREE.BackSide });
    const room = new THREE.Mesh(new THREE.BoxGeometry(24, 9, 28), roomMat);
    room.position.y = 3.5;
    envScene.add(room);

    const floorBounce = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 28),
      new THREE.MeshBasicMaterial({ color: 0x222834 })
    );
    floorBounce.rotation.x = -Math.PI / 2;
    floorBounce.position.y = -0.8;
    envScene.add(floorBounce);

    const whiteTubeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 5.2, 6.2) });
    const amberTubeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(6.0, 3.6, 1.3) });
    const softStripMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.7, 3.2) });

    for (let z = -10; z <= 10; z += 5) {
      const leftTube = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 3.4), whiteTubeMat);
      leftTube.position.set(5.5, 7.2, z);
      envScene.add(leftTube);

      const rightTube = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 3.4), amberTubeMat);
      rightTube.position.set(-5.5, 7.2, z);
      envScene.add(rightTube);
    }

    const leftRim = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.45, 22), softStripMat);
    leftRim.position.set(11.6, 2.2, 0);
    envScene.add(leftRim);

    const rightRim = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.45, 22), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.8, 0.9) }));
    rightRim.position.set(-11.6, 2.2, 0);
    envScene.add(rightRim);

    const envRT = pmrem.fromScene(envScene, 0.035);
    pmrem.dispose();
    renderer.autoClear = prevAutoClear;
    return envRT.texture;
  } catch (err) {
    console.warn('[R.E.A.R.] PMREM envMap skipped:', err);
    return null;
  }
}

// ===========================================================================
// 4. REAL SCULPTED 3D SPORTS COUPE BUILDER (Lofted Curves + Multi-Spoke Rims)
// ===========================================================================
function buildLoftedHull(stations, profileFn) {
  const rings = stations.map((st) => profileFn(st));
  const ringLen = rings[0].length;
  const positions = [];
  const indices = [];

  for (let i = 0; i < rings.length; i++) {
    for (let j = 0; j < ringLen; j++) {
      const p = rings[i][j];
      positions.push(p[0], p[1], p[2]);
    }
  }

  // Side surface quads (verified outward CCW winding)
  for (let i = 0; i < rings.length - 1; i++) {
    const r0 = i * ringLen;
    const r1 = (i + 1) * ringLen;
    for (let j = 0; j < ringLen; j++) {
      const jn = (j + 1) % ringLen;
      const a = r0 + j;
      const b = r0 + jn;
      const c = r1 + jn;
      const d = r1 + j;
      indices.push(a, c, b, a, d, c);
    }
  }

  // Rear end-cap (faces -Z)
  const rearCenterIdx = positions.length / 3;
  const rFirst = rings[0];
  let rcx = 0;
  let rcy = 0;
  for (const p of rFirst) { rcx += p[0]; rcy += p[1]; }
  positions.push(rcx / ringLen, rcy / ringLen, rFirst[0][2]);
  for (let j = 0; j < ringLen; j++) {
    const jn = (j + 1) % ringLen;
    indices.push(rearCenterIdx, j, jn);
  }

  // Front end-cap (faces +Z)
  const frontCenterIdx = positions.length / 3;
  const rLast = rings[rings.length - 1];
  const lastBase = (rings.length - 1) * ringLen;
  let fcx = 0;
  let fcy = 0;
  for (const p of rLast) { fcx += p[0]; fcy += p[1]; }
  positions.push(fcx / ringLen, fcy / ringLen, rLast[0][2]);
  for (let j = 0; j < ringLen; j++) {
    const jn = (j + 1) % ringLen;
    indices.push(frontCenterIdx, lastBase + jn, lastBase + j);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

function buildCoupeLowerBodyGeometry() {
  // Smooth BMW M4 / GT coupe sculpted lower body with flared wheel haunches & sloped hood
  // z: -2.24 (rear bumper) to +2.24 (front splitter)
  const stations = [
    { z: -2.24, hw: 0.72, yBot: 0.26, yMid: 0.56, yTop: 0.78, crown: 0.03, bulge: 0.03 },
    { z: -2.14, hw: 0.87, yBot: 0.23, yMid: 0.58, yTop: 0.89, crown: 0.04, bulge: 0.05 },
    { z: -1.85, hw: 0.96, yBot: 0.21, yMid: 0.58, yTop: 0.93, crown: 0.05, bulge: 0.07 },
    { z: -1.36, hw: 0.99, yBot: 0.20, yMid: 0.60, yTop: 0.94, crown: 0.05, bulge: 0.09 }, // Rear haunch flare
    { z: -0.82, hw: 0.95, yBot: 0.19, yMid: 0.58, yTop: 0.91, crown: 0.04, bulge: 0.06 },
    { z:  0.00, hw: 0.93, yBot: 0.19, yMid: 0.56, yTop: 0.89, crown: 0.04, bulge: 0.05 }, // Door waist tuck
    { z:  0.76, hw: 0.95, yBot: 0.19, yMid: 0.56, yTop: 0.88, crown: 0.05, bulge: 0.06 }, // Windshield cowl
    { z:  1.36, hw: 0.98, yBot: 0.19, yMid: 0.55, yTop: 0.82, crown: 0.06, bulge: 0.08 }, // Front fender flare
    { z:  1.86, hw: 0.92, yBot: 0.18, yMid: 0.50, yTop: 0.72, crown: 0.05, bulge: 0.06 }, // Nose taper
    { z:  2.14, hw: 0.81, yBot: 0.18, yMid: 0.45, yTop: 0.61, crown: 0.04, bulge: 0.04 }, // Front fascia
    { z:  2.24, hw: 0.64, yBot: 0.20, yMid: 0.36, yTop: 0.49, crown: 0.03, bulge: 0.02 }, // Front tip
  ];

  return buildLoftedHull(stations, (s) => {
    const { z, hw, yBot, yMid, yTop, crown, bulge } = s;
    const wBot = hw * 0.80;
    const wShoulder = hw * 0.94;
    const wDeck = hw * 0.78;
    // 14-point smooth cross-section CCW when viewed from +Z:
    // bottom-center -> right (-X) up -> top-center -> left (+X) down
    return [
      [0,                   yBot + 0.04,                   z],
      [-wBot * 0.55,        yBot + 0.04,                   z],
      [-wBot,               yBot + 0.10,                   z],
      [-(hw + bulge * 0.6), yMid,                          z],
      [-wShoulder,          yTop - 0.11,                   z],
      [-wDeck,              yTop,                          z],
      [-wDeck * 0.45,       yTop + crown * 0.85,           z],
      [0,                   yTop + crown,                  z],
      [wDeck * 0.45,        yTop + crown * 0.85,           z],
      [wDeck,               yTop,                          z],
      [wShoulder,           yTop - 0.11,                   z],
      [hw + bulge * 0.6,    yMid,                          z],
      [wBot,                yBot + 0.10,                   z],
      [wBot * 0.55,         yBot + 0.04,                   z],
    ];
  });
}

function buildCoupeGreenhouseGeometry() {
  // Aerodynamic fastback cabin canopy (tapered tumblehome glass & sweeping roofline)
  const stations = [
    { z: -1.58, wBot: 0.76, wTop: 0.58, yBot: 0.89, yTop: 0.94, crown: 0.02 },
    { z: -1.16, wBot: 0.80, wTop: 0.62, yBot: 0.90, yTop: 1.22, crown: 0.05 }, // Fastback rear glass
    { z: -0.66, wBot: 0.80, wTop: 0.63, yBot: 0.89, yTop: 1.33, crown: 0.06 }, // Roof apex
    { z:  0.14, wBot: 0.79, wTop: 0.62, yBot: 0.88, yTop: 1.31, crown: 0.06 }, // Front A-pillar top
    { z:  0.84, wBot: 0.78, wTop: 0.64, yBot: 0.85, yTop: 0.92, crown: 0.03 }, // Sloped windshield base
  ];

  return buildLoftedHull(stations, (s) => {
    const { z, wBot, wTop, yBot, yTop, crown } = s;
    const yMid = (yBot + yTop) * 0.55;
    const wMid = (wBot + wTop) * 0.52;
    return [
      [0,             yBot,                z],
      [-wBot * 0.6,   yBot,                z],
      [-wBot,         yBot + 0.02,         z],
      [-wMid,         yMid,                z],
      [-wTop,         yTop,                z],
      [-wTop * 0.45,  yTop + crown * 0.85, z],
      [0,             yTop + crown,        z],
      [wTop * 0.45,   yTop + crown * 0.85, z],
      [wTop,          yTop,                z],
      [wMid,          yMid,                z],
      [wBot,          yBot + 0.02,         z],
      [wBot * 0.6,    yBot,                z],
    ];
  });
}

function buildCoupeRoofCapGeometry() {
  // Painted clearcoat roof skin & C-pillar arch sitting cleanly over the glass canopy
  const stations = [
    { z: -1.42, w: 0.58, y: 1.07, crown: 0.035 },
    { z: -1.04, w: 0.62, y: 1.27, crown: 0.055 },
    { z: -0.64, w: 0.63, y: 1.35, crown: 0.065 },
    { z:  0.14, w: 0.61, y: 1.33, crown: 0.060 },
    { z:  0.32, w: 0.58, y: 1.26, crown: 0.045 },
  ];

  return buildLoftedHull(stations, (s) => {
    const { z, w, y, crown } = s;
    return [
      [0,         y - 0.04,          z],
      [-w * 0.6,  y - 0.03,          z],
      [-w,        y - 0.01,          z],
      [-w * 0.96, y + 0.02,          z],
      [-w * 0.48, y + crown * 0.85,  z],
      [0,         y + crown,         z],
      [w * 0.48,  y + crown * 0.85,  z],
      [w * 0.96,  y + 0.02,          z],
      [w,         y - 0.01,          z],
      [w * 0.6,   y - 0.03,          z],
    ];
  });
}

// Shared static geometries & textures created once for ultra-fast performance
let sharedGeoms = null;
let plateTex = null;
let redGlowTex = null;
let whiteGlowTex = null;

function ensureSharedCarAssets() {
  if (sharedGeoms) return;
  sharedGeoms = {
    body: buildCoupeLowerBodyGeometry(),
    glass: buildCoupeGreenhouseGeometry(),
    roof: buildCoupeRoofCapGeometry(),
    tireOuter: new THREE.CylinderGeometry(0.34, 0.34, 0.27, 28, 1, false),
    tireShoulder: new THREE.TorusGeometry(0.285, 0.055, 10, 28),
    rimBarrel: new THREE.CylinderGeometry(0.245, 0.245, 0.28, 24),
    rimLip: new THREE.TorusGeometry(0.242, 0.016, 8, 28),
    rotor: new THREE.CylinderGeometry(0.19, 0.19, 0.035, 22),
    hubCap: new THREE.CylinderGeometry(0.055, 0.055, 0.29, 14),
    spoke: new THREE.BoxGeometry(0.022, 0.22, 0.028),
    caliper: new THREE.BoxGeometry(0.075, 0.14, 0.10),
    wheelArch: new THREE.TorusGeometry(0.39, 0.048, 10, 22, Math.PI),
    wheelWell: new THREE.CylinderGeometry(0.38, 0.38, 0.33, 18, 1, false, 0, Math.PI),
  };
  sharedGeoms.tireOuter.rotateZ(Math.PI / 2);
  sharedGeoms.tireShoulder.rotateY(Math.PI / 2);
  sharedGeoms.rimBarrel.rotateZ(Math.PI / 2);
  sharedGeoms.rimLip.rotateY(Math.PI / 2);
  sharedGeoms.rotor.rotateZ(Math.PI / 2);
  sharedGeoms.hubCap.rotateZ(Math.PI / 2);
  sharedGeoms.wheelArch.rotateY(Math.PI / 2);
  sharedGeoms.wheelWell.rotateZ(Math.PI / 2);

  plateTex = createLicensePlateTexture();
  redGlowTex = createGlowSpriteTexture('rgba(255,60,70,0.9)', 'rgba(220,15,28,0.35)');
  whiteGlowTex = createGlowSpriteTexture('rgba(255,252,240,0.9)', 'rgba(210,235,255,0.28)');
}

function createSportsCarModel(carSpec, isPlayer = false) {
  ensureSharedCarAssets();

  const root = new THREE.Group();

  // RR3 Clearcoat Metallic Car Paint (Matches M_CarPaint_RR3_Crimson)
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: carSpec.color,
    metalness: carSpec.metalness ?? 0.85,
    roughness: carSpec.roughness ?? 0.17,
    clearcoat: carSpec.clearcoat ?? 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.65,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b121c,
    metalness: 0.22,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.8,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x14171d,
    metalness: 0.35,
    roughness: 0.32,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdce4f0,
    metalness: 0.95,
    roughness: 0.12,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x15171c,
    roughness: 0.82,
    metalness: 0.05,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: carSpec.rimColor ?? 0x1f242c,
    metalness: 0.9,
    roughness: 0.22,
  });

  const rimLipMat = new THREE.MeshStandardMaterial({
    color: carSpec.rimLipColor ?? 0xd4dce8,
    metalness: 0.95,
    roughness: 0.15,
  });

  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0x7b8391,
    metalness: 0.88,
    roughness: 0.32,
  });

  const caliperMat = new THREE.MeshStandardMaterial({
    color: carSpec.caliperColor ?? 0xd91e2b,
    metalness: 0.4,
    roughness: 0.28,
  });

  // 1. Sculpted Lower Body, Glass Greenhouse & Clearcoat Roof
  const bodyMesh = new THREE.Mesh(sharedGeoms.body, paintMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  root.add(bodyMesh);

  const glassMesh = new THREE.Mesh(sharedGeoms.glass, glassMat);
  glassMesh.castShadow = true;
  root.add(glassMesh);

  const roofMesh = new THREE.Mesh(sharedGeoms.roof, paintMat);
  roofMesh.castShadow = true;
  root.add(roofMesh);

  // Sculpted A-Pillars & Fastback C-Pillars framing the tinted coupe greenhouse
  const aPillarGeom = new THREE.BoxGeometry(0.065, 0.58, 0.085);
  const cPillarGeom = new THREE.BoxGeometry(0.085, 0.52, 0.24);
  for (const side of [-1, 1]) {
    const aPil = new THREE.Mesh(aPillarGeom, paintMat);
    aPil.position.set(side * 0.67, 1.11, 0.48);
    aPil.rotation.x = 0.88;
    aPil.rotation.z = side * 0.25;
    root.add(aPil);

    const cPil = new THREE.Mesh(cPillarGeom, paintMat);
    cPil.position.set(side * 0.69, 1.10, -1.16);
    cPil.rotation.x = -0.96;
    cPil.rotation.z = side * 0.26;
    root.add(cPil);
  }

  // Hood sculpted power-dome vent & side fender air breathers
  const hoodBulge = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.032, 0.96), paintMat);
  hoodBulge.position.set(0, 0.86, 1.38);
  hoodBulge.rotation.x = 0.12;
  root.add(hoodBulge);

  for (const side of [-1, 1]) {
    const gill = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.24), carbonMat);
    gill.position.set(side * 0.96, 0.56, 0.82);
    root.add(gill);
  }

  // Shark-fin roof antenna
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.14, 4), paintMat);
  fin.position.set(0, 1.40, -0.82);
  fin.rotation.x = -0.55;
  fin.scale.set(0.45, 1, 1.8);
  root.add(fin);

  // Side aerodynamic skirts & front carbon chin splitter & rear aero diffuser
  const frontSplitter = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.045, 0.42), carbonMat);
  frontSplitter.position.set(0, 0.18, 2.08);
  root.add(frontSplitter);

  const rearDiffuser = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.19, 0.28), carbonMat);
  rearDiffuser.position.set(0, 0.26, -2.14);
  root.add(rearDiffuser);

  // Diffuser vertical fins
  for (const fx of [-0.46, -0.18, 0.18, 0.46]) {
    const df = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.16, 0.26), carbonMat);
    df.position.set(fx, 0.24, -2.18);
    root.add(df);
  }

  // Quad polished chrome exhaust tips
  const exhaustGeom = new THREE.CylinderGeometry(0.046, 0.046, 0.22, 14);
  exhaustGeom.rotateX(Math.PI / 2);
  for (const ex of [-0.62, -0.50, 0.50, 0.62]) {
    const tip = new THREE.Mesh(exhaustGeom, chromeMat);
    tip.position.set(ex, 0.24, -2.23);
    root.add(tip);
  }

  // Carbon Trunk Lip Spoiler (signature M4 coupe rear)
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.045, 0.18), carbonMat);
  spoiler.position.set(0, 0.935, -2.02);
  spoiler.rotation.x = 0.22;
  spoiler.castShadow = true;
  root.add(spoiler);

  // Side Wing Mirrors
  for (const side of [-1, 1]) {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.07), carbonMat);
    stalk.position.set(side * 0.88, 0.93, 0.52);
    root.add(stalk);

    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.10, 0.14), paintMat);
    housing.position.set(side * 0.96, 0.97, 0.49);
    housing.rotation.y = side * -0.18;
    root.add(housing);
  }

  // Front Twin Sport Kidney Grilles + Lower Air Intake
  for (const gx of [-0.24, 0.24]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.21, 0.08), chromeMat);
    frame.position.set(gx, 0.46, 2.21);
    root.add(frame);

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.17, 0.09), carbonMat);
    mesh.position.set(gx, 0.46, 2.22);
    root.add(mesh);
  }
  const lowerIntake = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.14, 0.10), carbonMat);
  lowerIntake.position.set(0, 0.28, 2.20);
  root.add(lowerIntake);

  // Rear Illuminated License Plate
  const plateMat = new THREE.MeshStandardMaterial({
    map: plateTex,
    emissive: 0xdce6f5,
    emissiveIntensity: isPlayer ? 0.55 : 0.08,
    roughness: 0.35,
  });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.115), plateMat);
  plate.position.set(0, 0.60, -2.23);
  plate.rotation.y = Math.PI;
  root.add(plate);

  // 2. Headlights, Taillights (BMW L-bar), Reverse & Blinking Turn Signals
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff8e6,
    emissiveIntensity: isPlayer ? 3.2 : 0.25,
    roughness: 0.1,
  });

  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0x6b0b12,
    emissive: 0xff1928,
    emissiveIntensity: isPlayer ? 1.8 : 0.35,
    roughness: 0.15,
  });

  const reverseMat = new THREE.MeshStandardMaterial({
    color: 0xd8e0eb,
    emissive: 0xffffff,
    emissiveIntensity: 0.0,
    roughness: 0.15,
  });

  const leftSigMat = new THREE.MeshStandardMaterial({
    color: 0x5c3608,
    emissive: 0xffa614,
    emissiveIntensity: 0.0,
    roughness: 0.2,
  });

  const rightSigMat = new THREE.MeshStandardMaterial({
    color: 0x5c3608,
    emissive: 0xffa614,
    emissiveIntensity: 0.0,
    roughness: 0.2,
  });

  const glowSprites = { head: [], tail: [] };

  // Front Headlight Housings + LED Blades + Glow Sprites
  for (const side of [-1, 1]) {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.14, 0.16), carbonMat);
    housing.position.set(side * 0.62, 0.56, 2.10);
    housing.rotation.y = side * 0.18;
    root.add(housing);

    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.055, 0.06), headMat);
    drl.position.set(side * 0.62, 0.56, 2.18);
    drl.rotation.y = side * 0.18;
    root.add(drl);

    const fSig = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.045, 0.06), side === 1 ? leftSigMat : rightSigMat);
    fSig.position.set(side * 0.80, 0.54, 2.09);
    fSig.rotation.y = side * 0.32;
    root.add(fSig);

    if (isPlayer) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: whiteGlowTex, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.72,
      }));
      sp.position.set(side * 0.64, 0.56, 2.24);
      sp.scale.set(0.85, 0.52, 1);
      root.add(sp);
      glowSprites.head.push(sp);
    }
  }

  // Rear L-Bar Taillights + Reverse Lights + Turn Signals + Red Glow Halo
  for (const side of [-1, 1]) {
    const tailHousing = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.18, 0.12), carbonMat);
    tailHousing.position.set(side * 0.60, 0.68, -2.14);
    tailHousing.rotation.y = side * -0.14;
    root.add(tailHousing);

    // Upper & lower glowing LED bars
    const barTop = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.042, 0.05), brakeMat);
    barTop.position.set(side * 0.60, 0.72, -2.19);
    barTop.rotation.y = side * -0.14;
    root.add(barTop);

    const barBot = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.042, 0.05), brakeMat);
    barBot.position.set(side * 0.62, 0.63, -2.19);
    barBot.rotation.y = side * -0.14;
    root.add(barBot);

    // Reverse white LED strip
    const revBar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.042, 0.05), reverseMat);
    revBar.position.set(side * 0.38, 0.65, -2.20);
    root.add(revBar);

    // Rear Amber Turn Signal (Three.js +X is LEFT, -X is RIGHT)
    const rSig = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.055, 0.05), side === 1 ? leftSigMat : rightSigMat);
    rSig.position.set(side * 0.80, 0.67, -2.14);
    rSig.rotation.y = side * -0.25;
    root.add(rSig);

    if (isPlayer) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: redGlowTex, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.65,
      }));
      sp.position.set(side * 0.62, 0.68, -2.24);
      sp.scale.set(0.95, 0.55, 1);
      root.add(sp);
      glowSprites.tail.push(sp);
    }
  }

  // 3. Real 3D Multi-Spoke Wheels, Tires, Rotors, Brake Calipers & Fender Wells
  const wheelCoords = [
    { name: 'FL', x:  0.91, z:  1.36, isFront: true },  // +X = Left
    { name: 'FR', x: -0.91, z:  1.36, isFront: true },  // -X = Right
    { name: 'RL', x:  0.91, z: -1.36, isFront: false },
    { name: 'RR', x: -0.91, z: -1.36, isFront: false },
  ];

  const wheelSteerPivots = [];
  const wheelSpinMeshes = [];

  for (const wc of wheelCoords) {
    // Dark recessed wheel well + sculpted fender lip flare
    const well = new THREE.Mesh(sharedGeoms.wheelWell, carbonMat);
    well.position.set(wc.x * 0.92, 0.36, wc.z);
    root.add(well);

    const arch = new THREE.Mesh(sharedGeoms.wheelArch, paintMat);
    arch.position.set(wc.x * 1.07, 0.37, wc.z);
    root.add(arch);

    const steerPivot = new THREE.Group();
    steerPivot.position.set(wc.x, 0.34, wc.z);
    root.add(steerPivot);
    if (wc.isFront) wheelSteerPivots.push(steerPivot);

    // Non-spinning brake caliper mounted to knuckle
    const caliper = new THREE.Mesh(sharedGeoms.caliper, caliperMat);
    const sideSign = Math.sign(wc.x);
    caliper.position.set(sideSign * 0.04, 0.04, wc.isFront ? -0.14 : 0.14);
    steerPivot.add(caliper);

    // Spinning wheel assembly
    const spinGroup = new THREE.Group();
    steerPivot.add(spinGroup);
    wheelSpinMeshes.push(spinGroup);

    const tire = new THREE.Mesh(sharedGeoms.tireOuter, tireMat);
    tire.castShadow = true;
    spinGroup.add(tire);

    // Curved sidewall beads
    for (const sOff of [-0.085, 0.085]) {
      const sh = new THREE.Mesh(sharedGeoms.tireShoulder, tireMat);
      sh.position.x = sOff;
      spinGroup.add(sh);
    }

    const barrel = new THREE.Mesh(sharedGeoms.rimBarrel, rimMat);
    spinGroup.add(barrel);

    const outerLip = new THREE.Mesh(sharedGeoms.rimLip, rimLipMat);
    outerLip.position.x = sideSign * 0.132;
    spinGroup.add(outerLip);

    const rotor = new THREE.Mesh(sharedGeoms.rotor, rotorMat);
    rotor.position.x = sideSign * 0.04;
    spinGroup.add(rotor);

    const hub = new THREE.Mesh(sharedGeoms.hubCap, rimLipMat);
    spinGroup.add(hub);

    // 10 Y-split machined alloy spokes
    for (let s = 0; s < 10; s++) {
      const ang = (s / 10) * Math.PI * 2;
      const spk = new THREE.Mesh(sharedGeoms.spoke, s % 2 === 0 ? rimLipMat : rimMat);
      spk.position.set(
        sideSign * 0.125,
        Math.cos(ang) * 0.125,
        Math.sin(ang) * 0.125
      );
      spk.rotation.x = ang;
      spinGroup.add(spk);
    }
  }

  // 4. Player-only Real Spotlights, Brake Ground Pool & Cockpit Interior
  let headlightSpots = [];
  let brakePointLight = null;
  let cockpitWheelMesh = null;

  if (isPlayer) {
    for (const side of [-1, 1]) {
      const spot = new THREE.SpotLight(0xf3f8ff, 34, 24, Math.PI * 0.24, 0.62, 1.35);
      spot.position.set(side * 0.62, 0.60, 2.22);
      const target = new THREE.Object3D();
      target.position.set(side * 0.85, 0.0, 12.5);
      root.add(target);
      spot.target = target;
      root.add(spot);
      headlightSpots.push(spot);
    }

    // Crimson asphalt glow cast behind the rear bumper (signature R.E.A.R. look)
    brakePointLight = new THREE.PointLight(0xff1e2d, 5.5, 7.5, 1.6);
    brakePointLight.position.set(0, 0.65, -2.55);
    root.add(brakePointLight);

    // Interior Cockpit Dashboard & Animated 3D Steering Wheel (visible in Cockpit Mode)
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.28, 0.42), carbonMat);
    dash.position.set(0, 0.90, 0.56);
    root.add(dash);

    const gaugeGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, 0.10),
      new THREE.MeshBasicMaterial({ color: 0xe63946 })
    );
    gaugeGlow.position.set(0.34, 0.99, 0.34);
    gaugeGlow.rotation.y = Math.PI;
    root.add(gaugeGlow);

    cockpitWheelMesh = new THREE.Group();
    cockpitWheelMesh.position.set(0.34, 0.95, 0.26);
    cockpitWheelMesh.rotation.x = 0.25;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.02, 10, 24), carbonMat);
    const topBand = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 0.045), caliperMat);
    topBand.position.y = 0.16;
    const spokeH = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.028, 0.025), rimLipMat);
    const spokeV = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.025), rimLipMat);
    spokeV.position.y = -0.07;
    cockpitWheelMesh.add(rim, topBand, spokeH, spokeV);
    root.add(cockpitWheelMesh);
  }

  return {
    root,
    paintMat,
    wheelSteerPivots,
    wheelSpinMeshes,
    cockpitWheelMesh,
    lights: {
      headMat,
      brakeMat,
      reverseMat,
      leftSigMat,
      rightSigMat,
      headlightSpots,
      brakePointLight,
      glowSprites,
    },
  };
}

// ===========================================================================
// 4B. SMOOTH LOFTED MULTI-CLASS AUTOMOTIVE SCULPTING TOOLKIT (ALL 9 CLASSES)
// ===========================================================================
function smoothLoftStations(stations, subdivisions = 2) {
  if (!stations || stations.length < 2 || subdivisions <= 1) return stations;
  const n = stations.length;
  const keys = Object.keys(stations[0]).filter((k) => typeof stations[0][k] === 'number');
  const tangents = {};

  // Fritsch-Carlson monotone Hermite tangents: buttery smooth curvature with zero overshoot
  for (const k of keys) {
    const vals = stations.map((s) => s[k]);
    const d = new Array(n - 1);
    for (let i = 0; i < n - 1; i++) d[i] = vals[i + 1] - vals[i];
    const m = new Array(n);
    m[0] = d[0] * 0.65;
    m[n - 1] = d[n - 2] * 0.65;
    for (let i = 1; i < n - 1; i++) {
      if (stations[i].sharp || d[i - 1] * d[i] <= 0) {
        m[i] = 0;
      } else {
        m[i] = (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
      }
    }
    tangents[k] = m;
  }

  const out = [];
  for (let i = 0; i < n - 1; i++) {
    out.push(stations[i]);
    const isEndCapSpan = (i === 0 || i === n - 2);
    const steps = isEndCapSpan ? Math.min(subdivisions, 2) : subdivisions;
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      const h00 = 2 * t3 - 3 * t2 + 1;
      const h10 = t3 - 2 * t2 + t;
      const h01 = -2 * t3 + 3 * t2;
      const h11 = t3 - t2;
      const pt = {};
      for (const k of keys) {
        const p0 = stations[i][k];
        const p1 = stations[i + 1][k];
        const m0 = tangents[k][i];
        const m1 = tangents[k][i + 1];
        pt[k] = h00 * p0 + h10 * m0 + h01 * p1 + h11 * m1;
      }
      out.push(pt);
    }
  }
  out.push(stations[n - 1]);
  return out;
}

function automotiveBodyProfile(s) {
  // 20-point smooth sculpted car/SUV/AUV/VIP lower body cross-section (CCW viewed from +Z)
  const z = s.z;
  const hw = s.hw;
  const yBot = s.yBot;
  const yMid = s.yMid;
  const yTop = s.yTop;
  const crown = s.crown ?? 0.04;
  const bulge = s.bulge ?? 0.05;
  const rTuck = s.rockerTuck ?? 0.84;
  const dTuck = s.deckTuck ?? 0.80;
  const sDrop = s.shoulderDrop ?? 0.11;

  const wBot = hw * rTuck;
  const wLow = hw * Math.min(1.02, rTuck + (1 - rTuck) * 0.65) + bulge * 0.25;
  const wMid = hw + bulge * 0.72;
  const wUp = hw * (0.97 + bulge * 0.28);
  const wSh = hw * (dTuck + (1 - dTuck) * 0.66);
  const wFil = hw * (dTuck + (1 - dTuck) * 0.26);
  const wDeck = hw * dTuck;

  const ySill = yBot + (yMid - yBot) * 0.16;
  const yLow = yBot + (yMid - yBot) * 0.54;
  const yUp = yMid + (yTop - yMid) * 0.48;
  const ySh = yTop - sDrop;
  const yFil = yTop - sDrop * 0.28;

  return [
    [0,             yBot,                   z],
    [-wBot * 0.58,  yBot,                   z],
    [-wBot,         ySill,                  z],
    [-wLow,         yLow,                   z],
    [-wMid,         yMid,                   z],
    [-wUp,          yUp,                    z],
    [-wSh,          ySh,                    z],
    [-wFil,         yFil,                   z],
    [-wDeck,        yTop,                   z],
    [-wDeck * 0.48, yTop + crown * 0.84,    z],
    [0,             yTop + crown,           z],
    [wDeck * 0.48,  yTop + crown * 0.84,    z],
    [wDeck,         yTop,                   z],
    [wFil,          yFil,                   z],
    [wSh,           ySh,                    z],
    [wUp,           yUp,                    z],
    [wMid,          yMid,                   z],
    [wLow,          yLow,                   z],
    [wBot,          ySill,                  z],
    [wBot * 0.58,   yBot,                   z],
  ];
}

function greenhouseProfile(s) {
  // 14-point smooth curved automotive tumblehome glass canopy (CCW viewed from +Z)
  const z = s.z;
  const wBot = s.wBot;
  const wTop = s.wTop;
  const yBot = s.yBot;
  const yTop = s.yTop;
  const crown = s.crown ?? 0.05;
  const bow = s.bow ?? 0.025;
  const h = Math.max(0.02, yTop - yBot);
  const wLow = wBot * 0.72 + wTop * 0.28 + bow * 0.85;
  const wHi = wBot * 0.26 + wTop * 0.74 + bow * 0.65;
  const yLow = yBot + h * 0.34;
  const yHi = yBot + h * 0.72;
  const wFil = wTop * 0.94;
  return [
    [0,             yBot,                   z],
    [-wBot * 0.62,  yBot,                   z],
    [-wBot,         yBot + h * 0.04,        z],
    [-wLow,         yLow,                   z],
    [-wHi,          yHi,                    z],
    [-wFil,         yTop - h * 0.03,        z],
    [-wTop * 0.48,  yTop + crown * 0.85,    z],
    [0,             yTop + crown,           z],
    [wTop * 0.48,   yTop + crown * 0.85,    z],
    [wFil,          yTop - h * 0.03,        z],
    [wHi,           yHi,                    z],
    [wLow,          yLow,                   z],
    [wBot,          yBot + h * 0.04,        z],
    [wBot * 0.62,   yBot,                   z],
  ];
}

function roofCapProfile(s) {
  // 12-point clearcoat crowned roof skin (CCW viewed from +Z)
  const z = s.z;
  const w = s.w;
  const y = s.y;
  const crown = s.crown ?? 0.055;
  const thick = s.thick ?? 0.042;
  return [
    [0,         y - thick,              z],
    [-w * 0.65, y - thick * 0.75,       z],
    [-w,        y - thick * 0.25,       z],
    [-w * 0.97, y + thick * 0.30,       z],
    [-w * 0.76, y + crown * 0.56,       z],
    [-w * 0.40, y + crown * 0.88,       z],
    [0,         y + crown,              z],
    [w * 0.40,  y + crown * 0.88,       z],
    [w * 0.76,  y + crown * 0.56,       z],
    [w * 0.97,  y + thick * 0.30,       z],
    [w,         y - thick * 0.25,       z],
    [w * 0.65,  y - thick * 0.75,       z],
  ];
}

function roundedRectProfile(s) {
  // 20-point quarter-circle filleted hull ring (CCW viewed from +Z) — ideal for vans, cab-over trucks, cargo boxes
  const z = s.z;
  const hw = s.hw;
  const yBot = s.yBot;
  const yTop = s.yTop;
  const crown = s.crown ?? 0.04;
  const topTuck = s.topTuck ?? 0.04;
  const bulge = s.bulge ?? 0.02;
  const h = Math.max(0.06, yTop - yBot);
  const hwBot = hw;
  const hwTop = hw * (1 - topTuck);
  const rBot = Math.min(s.rBot ?? 0.12, hwBot * 0.42, h * 0.42);
  const rTop = Math.min(s.rTop ?? 0.14, hwTop * 0.42, h * 0.42);
  const k = 1 - Math.SQRT1_2; // 0.2929 for 45° circular fillet midpoint
  const hwMid = (hwBot + hwTop) * 0.5 + bulge;
  const yMid = (yBot + yTop) * 0.5;
  const flatTop = Math.max(0.02, hwTop - rTop);

  return [
    [0,                     yBot,               z],
    [-(hwBot - rBot),       yBot,               z],
    [-(hwBot - rBot * k),   yBot + rBot * k,    z],
    [-hwBot,                yBot + rBot,        z],
    [-hwMid,                yMid,               z],
    [-hwTop,                yTop - rTop,        z],
    [-(hwTop - rTop * k),   yTop - rTop * k,    z],
    [-(hwTop - rTop),       yTop,               z],
    [-flatTop * 0.48,       yTop + crown * 0.84, z],
    [0,                     yTop + crown,       z],
    [flatTop * 0.48,        yTop + crown * 0.84, z],
    [hwTop - rTop,          yTop,               z],
    [hwTop - rTop * k,      yTop - rTop * k,    z],
    [hwTop,                 yTop - rTop,        z],
    [hwMid,                 yMid,               z],
    [hwBot,                 yBot + rBot,        z],
    [hwBot - rBot * k,      yBot + rBot * k,    z],
    [hwBot - rBot,          yBot,               z],
  ];
}

function buildFlaredBedSideGeometry(sideSign, stations) {
  // Smooth lofted asymmetric pickup quarter panel (flat inner bed wall + flared curved outer fender)
  // sideSign = +1 (left +X) or -1 (right -X); ring strictly CCW when viewed from +Z
  return buildLoftedHull(smoothLoftStations(stations, 2), (s) => {
    const z = s.z;
    const xIn = s.xIn;
    const xOut = s.xOut;
    const yBot = s.yBot;
    const yTop = s.yTop;
    const bulge = s.bulge ?? 0.05;
    const xMidOut = xOut + bulge;
    const h = Math.max(0.06, yTop - yBot);
    const y1 = yBot + h * 0.18;
    const y2 = yBot + h * 0.54;
    const y3 = yTop - h * 0.14;
    if (sideSign > 0) {
      // Left wall (+X): right face is xIn (inner), left face is xOut (outer)
      const xRailIn = xIn + 0.025;
      const xRailOut = xOut - 0.035;
      return [
        [(xIn + xOut) * 0.5, yBot,      z],
        [xIn,                yBot + 0.02, z],
        [xIn,                y2,        z],
        [xIn,                yTop - 0.03, z],
        [xRailIn,            yTop + 0.02, z],
        [(xRailIn + xRailOut) * 0.5, yTop + 0.035, z],
        [xRailOut,           yTop + 0.02, z],
        [xOut - 0.01,        y3,        z],
        [xMidOut,            y2,        z],
        [xOut - 0.04,        y1,        z],
        [xOut - 0.08,        yBot,      z],
      ];
    }
    // Right wall (-X): right face is -xOut (outer), left face is -xIn (inner)
    const xRailIn = -(xIn + 0.025);
    const xRailOut = -(xOut - 0.035);
    return [
      [-(xIn + xOut) * 0.5, yBot,      z],
      [-(xOut - 0.08),      yBot,      z],
      [-(xOut - 0.04),      y1,        z],
      [-xMidOut,            y2,        z],
      [-(xOut - 0.01),      y3,        z],
      [xRailOut,            yTop + 0.02, z],
      [(xRailIn + xRailOut) * 0.5, yTop + 0.035, z],
      [xRailIn,             yTop + 0.02, z],
      [-xIn,                yTop - 0.03, z],
      [-xIn,                y2,        z],
      [-xIn,                yBot + 0.02, z],
    ];
  });
}

function buildAeroWingGeometry(span, chord, thick = 0.038, camber = 0.022) {
  // Smooth curved NACA-inspired airfoil wing spanning X in [-span/2..+span/2]
  const hs = span * 0.5;
  const st = [
    { z: -hs,         ch: chord * 0.76, th: thick * 0.65, drop: -0.012 },
    { z: -hs * 0.86,  ch: chord * 0.96, th: thick * 0.95, drop: -0.002 },
    { z: -hs * 0.45,  ch: chord,        th: thick,        drop:  0.004 },
    { z:  0,          ch: chord * 1.03, th: thick * 1.04, drop:  0.006 },
    { z:  hs * 0.45,  ch: chord,        th: thick,        drop:  0.004 },
    { z:  hs * 0.86,  ch: chord * 0.96, th: thick * 0.95, drop: -0.002 },
    { z:  hs,         ch: chord * 0.76, th: thick * 0.65, drop: -0.012 },
  ];
  const g = buildLoftedHull(st, (s) => {
    const hc = s.ch * 0.5;
    const t = s.th;
    const d = s.drop;
    // Cross-section in XY (X = chord, Y = thickness), rotated +90° around Y so span lies along X
    return [
      [0,          d - t * 0.30, s.z],
      [-hc * 0.68, d - t * 0.14, s.z],
      [-hc,        d + camber * 0.55, s.z],
      [-hc * 0.62, d + t * 0.65 + camber, s.z],
      [0,          d + t * 0.85 + camber * 0.7, s.z],
      [hc * 0.62,  d + t * 0.48, s.z],
      [hc,         d - t * 0.05, s.z],
      [hc * 0.58,  d - t * 0.25, s.z],
    ];
  });
  g.rotateY(Math.PI / 2);
  return g;
}

let cachedMirrorGeom = null;
function getTeardropMirrorGeom() {
  if (cachedMirrorGeom) return cachedMirrorGeom;
  const st = [
    { z: -0.072, hw: 0.088, yBot: -0.044, yTop: 0.046, rBot: 0.022, rTop: 0.026, crown: 0.008, topTuck: 0.08, bulge: 0.008 },
    { z: -0.020, hw: 0.094, yBot: -0.046, yTop: 0.050, rBot: 0.026, rTop: 0.032, crown: 0.010, topTuck: 0.10, bulge: 0.010 },
    { z:  0.038, hw: 0.076, yBot: -0.036, yTop: 0.038, rBot: 0.024, rTop: 0.028, crown: 0.008, topTuck: 0.14, bulge: 0.008 },
    { z:  0.074, hw: 0.042, yBot: -0.020, yTop: 0.020, rBot: 0.014, rTop: 0.014, crown: 0.004, topTuck: 0.15, bulge: 0.004 },
  ];
  cachedMirrorGeom = buildLoftedHull(smoothLoftStations(st, 2), roundedRectProfile);
  return cachedMirrorGeom;
}

const wheelGeomCache = new Map();
function getCachedWheelGeoms(WR, wheelW) {
  const key = `${WR.toFixed(3)}_${wheelW.toFixed(3)}`;
  if (wheelGeomCache.has(key)) return wheelGeomCache.get(key);
  const shTube = Math.min(wheelW * 0.19, WR * 0.17);
  const shRad = WR - shTube;
  const shOff = wheelW * 0.5 - shTube;
  const g = {
    shOff,
    tireOuter: new THREE.CylinderGeometry(WR, WR, Math.max(0.06, wheelW - shTube * 1.8), 28, 1, false),
    tireShoulder: new THREE.TorusGeometry(shRad, shTube, 12, 28),
    rimBarrel: new THREE.CylinderGeometry(WR * 0.70, WR * 0.70, wheelW * 0.90, 24),
    rimLip: new THREE.TorusGeometry(WR * 0.69, Math.max(0.013, WR * 0.044), 10, 28),
    rotor: new THREE.CylinderGeometry(WR * 0.54, WR * 0.54, 0.034, 22),
    hubCap: new THREE.CylinderGeometry(WR * 0.17, WR * 0.17, wheelW * 0.96, 16),
    spoke: new THREE.BoxGeometry(0.022, WR * 0.62, Math.max(0.024, WR * 0.078)),
    caliper: new THREE.BoxGeometry(0.075, WR * 0.40, WR * 0.28),
    wheelArch: new THREE.TorusGeometry(WR + 0.056, Math.max(0.042, WR * 0.13), 12, 26, Math.PI),
    wheelWell: new THREE.CylinderGeometry(WR + 0.044, WR + 0.044, wheelW + 0.10, 20, 1, false, 0, Math.PI),
    truckDish: new THREE.CylinderGeometry(WR * 0.42, WR * 0.66, wheelW * 0.34, 22),
    lugBolt: new THREE.CylinderGeometry(0.015, 0.015, 0.045, 8),
  };
  g.tireOuter.rotateZ(Math.PI / 2);
  g.tireShoulder.rotateY(Math.PI / 2);
  g.rimBarrel.rotateZ(Math.PI / 2);
  g.rimLip.rotateY(Math.PI / 2);
  g.rotor.rotateZ(Math.PI / 2);
  g.hubCap.rotateZ(Math.PI / 2);
  g.wheelArch.rotateY(Math.PI / 2);
  g.wheelWell.rotateZ(Math.PI / 2);
  g.truckDish.rotateZ(Math.PI / 2);
  g.lugBolt.rotateZ(Math.PI / 2);
  wheelGeomCache.set(key, g);
  return g;
}

const classGeomCache = new Map();
function getSculptedClassGeoms(type) {
  if (classGeomCache.has(type)) return classGeomCache.get(type);
  let bundle = {};

  if (type === 'jdm_tuner') {
    // Sakura R34 Turbo (4.54m × 1.90m, WB 2.74 -> axles ±1.37)
    const bodySt = smoothLoftStations([
      { z: -2.27, hw: 0.72, yBot: 0.23, yMid: 0.56, yTop: 0.78, crown: 0.028, bulge: 0.02, rockerTuck: 0.84, deckTuck: 0.80, shoulderDrop: 0.09 },
      { z: -2.17, hw: 0.88, yBot: 0.21, yMid: 0.58, yTop: 0.89, crown: 0.038, bulge: 0.04, rockerTuck: 0.86, deckTuck: 0.82, shoulderDrop: 0.09 },
      { z: -1.88, hw: 0.94, yBot: 0.19, yMid: 0.59, yTop: 0.92, crown: 0.042, bulge: 0.06, rockerTuck: 0.88, deckTuck: 0.84, shoulderDrop: 0.09 },
      { z: -1.37, hw: 0.97, yBot: 0.19, yMid: 0.60, yTop: 0.93, crown: 0.045, bulge: 0.085, rockerTuck: 0.88, deckTuck: 0.84, shoulderDrop: 0.09 }, // Wide GT-R rear fender flare
      { z: -0.78, hw: 0.93, yBot: 0.18, yMid: 0.58, yTop: 0.91, crown: 0.042, bulge: 0.05, rockerTuck: 0.88, deckTuck: 0.84, shoulderDrop: 0.09 },
      { z:  0.04, hw: 0.92, yBot: 0.18, yMid: 0.56, yTop: 0.89, crown: 0.042, bulge: 0.045, rockerTuck: 0.88, deckTuck: 0.84, shoulderDrop: 0.09 },
      { z:  0.84, hw: 0.94, yBot: 0.18, yMid: 0.57, yTop: 0.89, crown: 0.060, bulge: 0.055, rockerTuck: 0.88, deckTuck: 0.84, shoulderDrop: 0.09, sharp: true },
      { z:  1.37, hw: 0.96, yBot: 0.18, yMid: 0.56, yTop: 0.84, crown: 0.072, bulge: 0.08, rockerTuck: 0.88, deckTuck: 0.83, shoulderDrop: 0.09 }, // Flared front fenders + hood dome
      { z:  1.92, hw: 0.91, yBot: 0.18, yMid: 0.51, yTop: 0.74, crown: 0.052, bulge: 0.05, rockerTuck: 0.87, deckTuck: 0.82, shoulderDrop: 0.09 },
      { z:  2.18, hw: 0.83, yBot: 0.18, yMid: 0.45, yTop: 0.63, crown: 0.036, bulge: 0.03, rockerTuck: 0.85, deckTuck: 0.80, shoulderDrop: 0.08 },
      { z:  2.27, hw: 0.68, yBot: 0.20, yMid: 0.38, yTop: 0.53, crown: 0.025, bulge: 0.015, rockerTuck: 0.83, deckTuck: 0.78, shoulderDrop: 0.07 },
    ], 2);
    const glassSt = smoothLoftStations([
      { z: -1.50, wBot: 0.77, wTop: 0.62, yBot: 0.89, yTop: 0.96, crown: 0.022, bow: 0.018 },
      { z: -1.12, wBot: 0.80, wTop: 0.65, yBot: 0.90, yTop: 1.30, crown: 0.048, bow: 0.028 },
      { z: -0.62, wBot: 0.80, wTop: 0.66, yBot: 0.89, yTop: 1.35, crown: 0.054, bow: 0.030 },
      { z:  0.24, wBot: 0.79, wTop: 0.65, yBot: 0.88, yTop: 1.33, crown: 0.052, bow: 0.028 },
      { z:  0.94, wBot: 0.78, wTop: 0.66, yBot: 0.86, yTop: 0.93, crown: 0.028, bow: 0.016 },
    ], 2);
    const roofSt = smoothLoftStations([
      { z: -1.24, w: 0.63, y: 1.24, crown: 0.044, thick: 0.040 },
      { z: -0.88, w: 0.66, y: 1.35, crown: 0.056, thick: 0.042 },
      { z: -0.30, w: 0.66, y: 1.37, crown: 0.058, thick: 0.042 },
      { z:  0.24, w: 0.64, y: 1.35, crown: 0.054, thick: 0.040 },
      { z:  0.40, w: 0.60, y: 1.28, crown: 0.042, thick: 0.036 },
    ], 2);
    bundle = {
      body: buildLoftedHull(bodySt, automotiveBodyProfile),
      glass: buildLoftedHull(glassSt, greenhouseProfile),
      roof: buildLoftedHull(roofSt, roofCapProfile),
      wing: buildAeroWingGeometry(1.78, 0.30, 0.038, 0.024),
    };
  } else if (type === 'supercar') {
    // Obsidian Track Supercar (4.52m × 2.02m, WB 2.70 -> axles ±1.35)
    const bodySt = smoothLoftStations([
      { z: -2.26, hw: 0.78, yBot: 0.22, yMid: 0.52, yTop: 0.76, crown: 0.026, bulge: 0.03, rockerTuck: 0.82, deckTuck: 0.80, shoulderDrop: 0.08 },
      { z: -2.14, hw: 0.95, yBot: 0.19, yMid: 0.55, yTop: 0.84, crown: 0.036, bulge: 0.06, rockerTuck: 0.84, deckTuck: 0.80, shoulderDrop: 0.09 },
      { z: -1.82, hw: 1.01, yBot: 0.17, yMid: 0.56, yTop: 0.86, crown: 0.040, bulge: 0.09, rockerTuck: 0.86, deckTuck: 0.81, shoulderDrop: 0.09 },
      { z: -1.35, hw: 1.03, yBot: 0.16, yMid: 0.56, yTop: 0.86, crown: 0.040, bulge: 0.11, rockerTuck: 0.86, deckTuck: 0.80, shoulderDrop: 0.09 }, // Massive mid-engine haunch
      { z: -0.72, hw: 0.95, yBot: 0.16, yMid: 0.50, yTop: 0.81, crown: 0.034, bulge: 0.05, rockerTuck: 0.84, deckTuck: 0.78, shoulderDrop: 0.09 }, // Dramatic pinched side-pod waist
      { z:  0.08, hw: 0.94, yBot: 0.16, yMid: 0.48, yTop: 0.79, crown: 0.036, bulge: 0.05, rockerTuck: 0.84, deckTuck: 0.78, shoulderDrop: 0.09 },
      { z:  0.82, hw: 0.98, yBot: 0.16, yMid: 0.48, yTop: 0.76, crown: 0.042, bulge: 0.075, rockerTuck: 0.84, deckTuck: 0.78, shoulderDrop: 0.09 },
      { z:  1.35, hw: 1.01, yBot: 0.16, yMid: 0.46, yTop: 0.69, crown: 0.040, bulge: 0.09, rockerTuck: 0.83, deckTuck: 0.78, shoulderDrop: 0.08 }, // Sculpted front fender peak
      { z:  1.88, hw: 0.93, yBot: 0.15, yMid: 0.40, yTop: 0.56, crown: 0.032, bulge: 0.055, rockerTuck: 0.81, deckTuck: 0.77, shoulderDrop: 0.07 },
      { z:  2.16, hw: 0.80, yBot: 0.15, yMid: 0.34, yTop: 0.45, crown: 0.024, bulge: 0.03, rockerTuck: 0.78, deckTuck: 0.75, shoulderDrop: 0.06 },
      { z:  2.26, hw: 0.60, yBot: 0.16, yMid: 0.28, yTop: 0.37, crown: 0.018, bulge: 0.01, rockerTuck: 0.75, deckTuck: 0.72, shoulderDrop: 0.05 },
    ], 2);
    const glassSt = smoothLoftStations([
      { z: -1.42, wBot: 0.66, wTop: 0.44, yBot: 0.81, yTop: 0.87, crown: 0.020, bow: 0.020 },
      { z: -0.92, wBot: 0.74, wTop: 0.54, yBot: 0.80, yTop: 1.13, crown: 0.044, bow: 0.032 },
      { z: -0.34, wBot: 0.77, wTop: 0.58, yBot: 0.78, yTop: 1.21, crown: 0.054, bow: 0.036 }, // Teardrop fighter apex
      { z:  0.34, wBot: 0.75, wTop: 0.56, yBot: 0.76, yTop: 1.18, crown: 0.050, bow: 0.034 },
      { z:  1.08, wBot: 0.70, wTop: 0.54, yBot: 0.72, yTop: 0.80, crown: 0.024, bow: 0.018 },
    ], 2);
    const roofSt = smoothLoftStations([
      { z: -1.10, w: 0.48, y: 1.08, crown: 0.038, thick: 0.036 },
      { z: -0.62, w: 0.56, y: 1.21, crown: 0.054, thick: 0.038 },
      { z: -0.10, w: 0.58, y: 1.23, crown: 0.058, thick: 0.038 },
      { z:  0.30, w: 0.55, y: 1.20, crown: 0.050, thick: 0.036 },
      { z:  0.48, w: 0.50, y: 1.12, crown: 0.038, thick: 0.032 },
    ], 2);
    bundle = {
      body: buildLoftedHull(bodySt, automotiveBodyProfile),
      glass: buildLoftedHull(glassSt, greenhouseProfile),
      roof: buildLoftedHull(roofSt, roofCapProfile),
      wing: buildAeroWingGeometry(1.94, 0.34, 0.040, 0.028),
    };
  } else if (type === 'vip_sedan') {
    // Apex Pearl Luxury VIP (4.82m × 1.94m, WB 2.94 -> axles ±1.47)
    const bodySt = smoothLoftStations([
      { z: -2.41, hw: 0.74, yBot: 0.24, yMid: 0.58, yTop: 0.82, crown: 0.032, bulge: 0.025, rockerTuck: 0.84, deckTuck: 0.82, shoulderDrop: 0.09 },
      { z: -2.30, hw: 0.90, yBot: 0.21, yMid: 0.60, yTop: 0.92, crown: 0.044, bulge: 0.045, rockerTuck: 0.87, deckTuck: 0.84, shoulderDrop: 0.09 },
      { z: -2.00, hw: 0.96, yBot: 0.20, yMid: 0.61, yTop: 0.94, crown: 0.048, bulge: 0.06, rockerTuck: 0.88, deckTuck: 0.85, shoulderDrop: 0.09 },
      { z: -1.47, hw: 0.98, yBot: 0.20, yMid: 0.61, yTop: 0.94, crown: 0.048, bulge: 0.07, rockerTuck: 0.88, deckTuck: 0.85, shoulderDrop: 0.09 },
      { z: -0.88, hw: 0.96, yBot: 0.19, yMid: 0.60, yTop: 0.93, crown: 0.046, bulge: 0.055, rockerTuck: 0.89, deckTuck: 0.85, shoulderDrop: 0.09 },
      { z:  0.04, hw: 0.95, yBot: 0.19, yMid: 0.59, yTop: 0.92, crown: 0.046, bulge: 0.05, rockerTuck: 0.89, deckTuck: 0.85, shoulderDrop: 0.09 },
      { z:  0.96, hw: 0.96, yBot: 0.19, yMid: 0.59, yTop: 0.92, crown: 0.055, bulge: 0.055, rockerTuck: 0.89, deckTuck: 0.85, shoulderDrop: 0.09, sharp: true },
      { z:  1.47, hw: 0.97, yBot: 0.19, yMid: 0.58, yTop: 0.89, crown: 0.062, bulge: 0.068, rockerTuck: 0.88, deckTuck: 0.84, shoulderDrop: 0.09 },
      { z:  2.04, hw: 0.93, yBot: 0.19, yMid: 0.54, yTop: 0.81, crown: 0.050, bulge: 0.048, rockerTuck: 0.87, deckTuck: 0.83, shoulderDrop: 0.09 },
      { z:  2.31, hw: 0.84, yBot: 0.20, yMid: 0.49, yTop: 0.72, crown: 0.038, bulge: 0.03, rockerTuck: 0.85, deckTuck: 0.81, shoulderDrop: 0.08 },
      { z:  2.41, hw: 0.68, yBot: 0.22, yMid: 0.43, yTop: 0.62, crown: 0.028, bulge: 0.015, rockerTuck: 0.83, deckTuck: 0.79, shoulderDrop: 0.07 },
    ], 2);
    const glassSt = smoothLoftStations([
      { z: -1.62, wBot: 0.81, wTop: 0.65, yBot: 0.91, yTop: 0.98, crown: 0.025, bow: 0.020 },
      { z: -1.24, wBot: 0.83, wTop: 0.68, yBot: 0.92, yTop: 1.35, crown: 0.052, bow: 0.028 },
      { z: -0.70, wBot: 0.83, wTop: 0.69, yBot: 0.91, yTop: 1.40, crown: 0.058, bow: 0.030 },
      { z:  0.38, wBot: 0.82, wTop: 0.68, yBot: 0.90, yTop: 1.39, crown: 0.056, bow: 0.028 },
      { z:  1.12, wBot: 0.80, wTop: 0.68, yBot: 0.88, yTop: 0.96, crown: 0.030, bow: 0.016 },
    ], 2);
    const roofSt = smoothLoftStations([
      { z: -1.36, w: 0.66, y: 1.29, crown: 0.048, thick: 0.042 },
      { z: -1.00, w: 0.69, y: 1.40, crown: 0.060, thick: 0.044 },
      { z: -0.20, w: 0.69, y: 1.42, crown: 0.062, thick: 0.044 },
      { z:  0.38, w: 0.67, y: 1.40, crown: 0.058, thick: 0.042 },
      { z:  0.56, w: 0.63, y: 1.33, crown: 0.046, thick: 0.038 },
    ], 2);
    bundle = {
      body: buildLoftedHull(bodySt, automotiveBodyProfile),
      glass: buildLoftedHull(glassSt, greenhouseProfile),
      roof: buildLoftedHull(roofSt, roofCapProfile),
    };
  } else if (type === 'suv') {
    // Apex Trail 4x4 SUV (4.68m × 2.04m, WB 2.84 -> axles ±1.42)
    const bodySt = smoothLoftStations([
      { z: -2.34, hw: 0.82, yBot: 0.38, yMid: 0.72, yTop: 0.98, crown: 0.030, bulge: 0.02, rockerTuck: 0.88, deckTuck: 0.88, shoulderDrop: 0.10 },
      { z: -2.23, hw: 0.96, yBot: 0.34, yMid: 0.73, yTop: 1.07, crown: 0.038, bulge: 0.045, rockerTuck: 0.90, deckTuck: 0.90, shoulderDrop: 0.10 },
      { z: -1.94, hw: 1.01, yBot: 0.32, yMid: 0.74, yTop: 1.08, crown: 0.040, bulge: 0.06, rockerTuck: 0.91, deckTuck: 0.90, shoulderDrop: 0.10 },
      { z: -1.42, hw: 1.03, yBot: 0.32, yMid: 0.74, yTop: 1.08, crown: 0.042, bulge: 0.08, rockerTuck: 0.91, deckTuck: 0.90, shoulderDrop: 0.10 },
      { z: -0.74, hw: 1.00, yBot: 0.32, yMid: 0.73, yTop: 1.07, crown: 0.040, bulge: 0.055, rockerTuck: 0.91, deckTuck: 0.90, shoulderDrop: 0.10 },
      { z:  0.08, hw: 0.99, yBot: 0.32, yMid: 0.73, yTop: 1.06, crown: 0.042, bulge: 0.05, rockerTuck: 0.91, deckTuck: 0.90, shoulderDrop: 0.10 },
      { z:  0.88, hw: 1.01, yBot: 0.32, yMid: 0.73, yTop: 1.06, crown: 0.056, bulge: 0.06, rockerTuck: 0.91, deckTuck: 0.89, shoulderDrop: 0.10, sharp: true },
      { z:  1.42, hw: 1.02, yBot: 0.32, yMid: 0.72, yTop: 1.04, crown: 0.064, bulge: 0.08, rockerTuck: 0.90, deckTuck: 0.88, shoulderDrop: 0.10 },
      { z:  1.98, hw: 0.97, yBot: 0.33, yMid: 0.69, yTop: 0.98, crown: 0.052, bulge: 0.05, rockerTuck: 0.89, deckTuck: 0.87, shoulderDrop: 0.09 },
      { z:  2.24, hw: 0.88, yBot: 0.35, yMid: 0.65, yTop: 0.90, crown: 0.038, bulge: 0.03, rockerTuck: 0.87, deckTuck: 0.85, shoulderDrop: 0.08 },
      { z:  2.34, hw: 0.74, yBot: 0.38, yMid: 0.58, yTop: 0.79, crown: 0.026, bulge: 0.015, rockerTuck: 0.85, deckTuck: 0.83, shoulderDrop: 0.07 },
    ], 2);
    const glassSt = smoothLoftStations([
      { z: -2.20, wBot: 0.88, wTop: 0.74, yBot: 1.05, yTop: 1.24, crown: 0.032, bow: 0.020 },
      { z: -1.96, wBot: 0.90, wTop: 0.78, yBot: 1.05, yTop: 1.69, crown: 0.054, bow: 0.028 },
      { z: -1.10, wBot: 0.90, wTop: 0.79, yBot: 1.04, yTop: 1.72, crown: 0.058, bow: 0.030 },
      { z:  0.34, wBot: 0.89, wTop: 0.78, yBot: 1.03, yTop: 1.70, crown: 0.056, bow: 0.028 },
      { z:  0.98, wBot: 0.88, wTop: 0.78, yBot: 1.02, yTop: 1.12, crown: 0.030, bow: 0.018 },
    ], 2);
    const roofSt = smoothLoftStations([
      { z: -2.08, w: 0.76, y: 1.68, crown: 0.050, thick: 0.048 },
      { z: -1.80, w: 0.79, y: 1.73, crown: 0.060, thick: 0.050 },
      { z: -0.70, w: 0.80, y: 1.75, crown: 0.064, thick: 0.050 },
      { z:  0.34, w: 0.78, y: 1.73, crown: 0.060, thick: 0.048 },
      { z:  0.50, w: 0.74, y: 1.66, crown: 0.048, thick: 0.042 },
    ], 2);
    bundle = {
      body: buildLoftedHull(bodySt, automotiveBodyProfile),
      glass: buildLoftedHull(glassSt, greenhouseProfile),
      roof: buildLoftedHull(roofSt, roofCapProfile),
      spoiler: buildAeroWingGeometry(1.48, 0.22, 0.036, 0.014),
    };
  } else if (type === 'auv') {
    // Manila Cruiser AUV — Sleek 3-Row MPV (4.72m × 1.90m, WB 2.86 -> axles ±1.43)
    const bodySt = smoothLoftStations([
      { z: -2.36, hw: 0.76, yBot: 0.30, yMid: 0.64, yTop: 0.90, crown: 0.030, bulge: 0.02, rockerTuck: 0.88, deckTuck: 0.87, shoulderDrop: 0.09 },
      { z: -2.25, hw: 0.90, yBot: 0.28, yMid: 0.66, yTop: 0.99, crown: 0.040, bulge: 0.04, rockerTuck: 0.90, deckTuck: 0.89, shoulderDrop: 0.09 },
      { z: -1.94, hw: 0.94, yBot: 0.27, yMid: 0.67, yTop: 1.00, crown: 0.042, bulge: 0.05, rockerTuck: 0.91, deckTuck: 0.89, shoulderDrop: 0.09 },
      { z: -1.43, hw: 0.95, yBot: 0.27, yMid: 0.67, yTop: 1.00, crown: 0.042, bulge: 0.065, rockerTuck: 0.91, deckTuck: 0.89, shoulderDrop: 0.09 },
      { z: -0.74, hw: 0.93, yBot: 0.26, yMid: 0.66, yTop: 0.99, crown: 0.042, bulge: 0.048, rockerTuck: 0.91, deckTuck: 0.89, shoulderDrop: 0.09 },
      { z:  0.14, hw: 0.93, yBot: 0.26, yMid: 0.65, yTop: 0.99, crown: 0.044, bulge: 0.048, rockerTuck: 0.91, deckTuck: 0.89, shoulderDrop: 0.09 },
      { z:  1.06, hw: 0.94, yBot: 0.26, yMid: 0.64, yTop: 0.98, crown: 0.052, bulge: 0.055, rockerTuck: 0.90, deckTuck: 0.88, shoulderDrop: 0.09, sharp: true },
      { z:  1.43, hw: 0.95, yBot: 0.26, yMid: 0.62, yTop: 0.93, crown: 0.056, bulge: 0.065, rockerTuck: 0.90, deckTuck: 0.87, shoulderDrop: 0.09 },
      { z:  1.98, hw: 0.90, yBot: 0.27, yMid: 0.58, yTop: 0.83, crown: 0.048, bulge: 0.045, rockerTuck: 0.88, deckTuck: 0.85, shoulderDrop: 0.08 },
      { z:  2.26, hw: 0.81, yBot: 0.28, yMid: 0.53, yTop: 0.74, crown: 0.036, bulge: 0.025, rockerTuck: 0.86, deckTuck: 0.83, shoulderDrop: 0.08 },
      { z:  2.36, hw: 0.66, yBot: 0.30, yMid: 0.46, yTop: 0.64, crown: 0.026, bulge: 0.012, rockerTuck: 0.84, deckTuck: 0.80, shoulderDrop: 0.07 },
    ], 2);
    const glassSt = smoothLoftStations([
      { z: -2.24, wBot: 0.83, wTop: 0.70, yBot: 0.98, yTop: 1.18, crown: 0.032, bow: 0.020 },
      { z: -2.02, wBot: 0.85, wTop: 0.73, yBot: 0.98, yTop: 1.61, crown: 0.052, bow: 0.026 },
      { z: -1.16, wBot: 0.85, wTop: 0.74, yBot: 0.97, yTop: 1.64, crown: 0.058, bow: 0.028 },
      { z:  0.48, wBot: 0.84, wTop: 0.73, yBot: 0.96, yTop: 1.63, crown: 0.056, bow: 0.026 },
      { z:  1.24, wBot: 0.82, wTop: 0.72, yBot: 0.93, yTop: 1.03, crown: 0.030, bow: 0.016 },
    ], 2);
    const roofSt = smoothLoftStations([
      { z: -2.14, w: 0.71, y: 1.60, crown: 0.048, thick: 0.044 },
      { z: -1.86, w: 0.74, y: 1.65, crown: 0.058, thick: 0.046 },
      { z: -0.72, w: 0.75, y: 1.67, crown: 0.062, thick: 0.046 },
      { z:  0.48, w: 0.73, y: 1.65, crown: 0.058, thick: 0.044 },
      { z:  0.66, w: 0.69, y: 1.58, crown: 0.044, thick: 0.038 },
    ], 2);
    bundle = {
      body: buildLoftedHull(bodySt, automotiveBodyProfile),
      glass: buildLoftedHull(glassSt, greenhouseProfile),
      roof: buildLoftedHull(roofSt, roofCapProfile),
      spoiler: buildAeroWingGeometry(1.38, 0.22, 0.035, 0.014),
    };
  } else if (type === 'jdm_kei') {
    // Tokyo Kei Mini Van — Ultra-Smooth Rounded Japanese Micro-Van (3.55m × 1.56m, WB 2.24 -> ±1.12)
    const bodySt = smoothLoftStations([
      { z: -1.77, hw: 0.66, yBot: 0.28, yTop: 0.84, rBot: 0.14, rTop: 0.12, crown: 0.02, topTuck: 0.04, bulge: 0.015 },
      { z: -1.68, hw: 0.76, yBot: 0.25, yTop: 0.90, rBot: 0.14, rTop: 0.10, crown: 0.025, topTuck: 0.03, bulge: 0.028 },
      { z: -1.12, hw: 0.78, yBot: 0.24, yTop: 0.91, rBot: 0.13, rTop: 0.10, crown: 0.026, topTuck: 0.03, bulge: 0.036 },
      { z:  0.00, hw: 0.77, yBot: 0.24, yTop: 0.91, rBot: 0.13, rTop: 0.10, crown: 0.026, topTuck: 0.03, bulge: 0.030 },
      { z:  1.12, hw: 0.78, yBot: 0.24, yTop: 0.90, rBot: 0.13, rTop: 0.10, crown: 0.028, topTuck: 0.03, bulge: 0.036 },
      { z:  1.52, hw: 0.76, yBot: 0.25, yTop: 0.88, rBot: 0.14, rTop: 0.12, crown: 0.032, topTuck: 0.05, bulge: 0.028 },
      { z:  1.70, hw: 0.70, yBot: 0.27, yTop: 0.79, rBot: 0.14, rTop: 0.14, crown: 0.028, topTuck: 0.08, bulge: 0.018 },
      { z:  1.77, hw: 0.56, yBot: 0.30, yTop: 0.68, rBot: 0.12, rTop: 0.12, crown: 0.020, topTuck: 0.10, bulge: 0.010 },
    ], 2);
    const glassSt = smoothLoftStations([
      { z: -1.70, wBot: 0.72, wTop: 0.64, yBot: 0.88, yTop: 1.50, crown: 0.042, bow: 0.022 },
      { z: -1.56, wBot: 0.74, wTop: 0.67, yBot: 0.88, yTop: 1.58, crown: 0.054, bow: 0.026 },
      { z: -0.45, wBot: 0.74, wTop: 0.67, yBot: 0.88, yTop: 1.60, crown: 0.058, bow: 0.028 },
      { z:  0.86, wBot: 0.74, wTop: 0.66, yBot: 0.88, yTop: 1.59, crown: 0.056, bow: 0.026 },
      { z:  1.38, wBot: 0.73, wTop: 0.65, yBot: 0.87, yTop: 1.55, crown: 0.048, bow: 0.022 },
      { z:  1.65, wBot: 0.70, wTop: 0.62, yBot: 0.85, yTop: 0.96, crown: 0.024, bow: 0.014 },
    ], 2);
    const roofSt = smoothLoftStations([
      { z: -1.66, w: 0.66, y: 1.56, crown: 0.050, thick: 0.052 },
      { z: -1.46, w: 0.68, y: 1.61, crown: 0.062, thick: 0.056 },
      { z: -0.10, w: 0.68, y: 1.62, crown: 0.064, thick: 0.056 },
      { z:  1.24, w: 0.67, y: 1.60, crown: 0.058, thick: 0.054 },
      { z:  1.42, w: 0.63, y: 1.54, crown: 0.044, thick: 0.046 },
    ], 2);
    bundle = {
      body: buildLoftedHull(bodySt, roundedRectProfile),
      glass: buildLoftedHull(glassSt, greenhouseProfile),
      roof: buildLoftedHull(roofSt, roofCapProfile),
    };
  } else if (type === 'pickup') {
    // Raptor Drift Pickup 4x4 (5.02m × 2.08m, WB 3.12 -> axles ±1.56)
    const frontBodySt = smoothLoftStations([
      { z: -0.48, hw: 1.00, yBot: 0.36, yMid: 0.76, yTop: 1.11, crown: 0.036, bulge: 0.045, rockerTuck: 0.91, deckTuck: 0.91, shoulderDrop: 0.10 },
      { z: -0.36, hw: 1.02, yBot: 0.35, yMid: 0.76, yTop: 1.12, crown: 0.038, bulge: 0.055, rockerTuck: 0.91, deckTuck: 0.91, shoulderDrop: 0.10 },
      { z:  0.30, hw: 1.02, yBot: 0.35, yMid: 0.76, yTop: 1.12, crown: 0.040, bulge: 0.055, rockerTuck: 0.91, deckTuck: 0.91, shoulderDrop: 0.10 },
      { z:  1.06, hw: 1.03, yBot: 0.35, yMid: 0.76, yTop: 1.12, crown: 0.058, bulge: 0.065, rockerTuck: 0.91, deckTuck: 0.90, shoulderDrop: 0.10, sharp: true },
      { z:  1.56, hw: 1.05, yBot: 0.35, yMid: 0.76, yTop: 1.10, crown: 0.068, bulge: 0.09, rockerTuck: 0.90, deckTuck: 0.89, shoulderDrop: 0.10 }, // Wide Raptor front fenders
      { z:  2.14, hw: 1.00, yBot: 0.36, yMid: 0.73, yTop: 1.04, crown: 0.052, bulge: 0.055, rockerTuck: 0.89, deckTuck: 0.88, shoulderDrop: 0.09 },
      { z:  2.40, hw: 0.92, yBot: 0.38, yMid: 0.69, yTop: 0.96, crown: 0.038, bulge: 0.03, rockerTuck: 0.87, deckTuck: 0.86, shoulderDrop: 0.08 },
      { z:  2.50, hw: 0.78, yBot: 0.40, yMid: 0.62, yTop: 0.86, crown: 0.026, bulge: 0.015, rockerTuck: 0.85, deckTuck: 0.84, shoulderDrop: 0.07 },
    ], 2);
    const glassSt = smoothLoftStations([
      { z: -0.45, wBot: 0.90, wTop: 0.78, yBot: 1.10, yTop: 1.72, crown: 0.050, bow: 0.022 },
      { z: -0.32, wBot: 0.91, wTop: 0.80, yBot: 1.09, yTop: 1.76, crown: 0.056, bow: 0.028 },
      { z:  0.34, wBot: 0.91, wTop: 0.80, yBot: 1.09, yTop: 1.76, crown: 0.058, bow: 0.028 },
      { z:  0.92, wBot: 0.90, wTop: 0.79, yBot: 1.08, yTop: 1.74, crown: 0.054, bow: 0.026 },
      { z:  1.48, wBot: 0.89, wTop: 0.78, yBot: 1.06, yTop: 1.16, crown: 0.030, bow: 0.016 },
    ], 2);
    const roofSt = smoothLoftStations([
      { z: -0.42, w: 0.79, y: 1.73, crown: 0.050, thick: 0.048 },
      { z: -0.22, w: 0.81, y: 1.78, crown: 0.060, thick: 0.050 },
      { z:  0.42, w: 0.81, y: 1.78, crown: 0.062, thick: 0.050 },
      { z:  0.90, w: 0.79, y: 1.76, crown: 0.056, thick: 0.048 },
      { z:  1.05, w: 0.75, y: 1.69, crown: 0.044, thick: 0.040 },
    ], 2);
    const bedSideSt = [
      { z: -2.50, xIn: 0.83, xOut: 0.94, yBot: 0.46, yTop: 1.08, bulge: 0.02 },
      { z: -2.38, xIn: 0.83, xOut: 1.01, yBot: 0.44, yTop: 1.12, bulge: 0.045 },
      { z: -2.04, xIn: 0.83, xOut: 1.04, yBot: 0.43, yTop: 1.12, bulge: 0.07 },
      { z: -1.56, xIn: 0.83, xOut: 1.06, yBot: 0.43, yTop: 1.12, bulge: 0.09 }, // Flared rear pickup haunch
      { z: -1.04, xIn: 0.83, xOut: 1.03, yBot: 0.43, yTop: 1.12, bulge: 0.065 },
      { z: -0.50, xIn: 0.83, xOut: 1.01, yBot: 0.44, yTop: 1.12, bulge: 0.045 },
      { z: -0.42, xIn: 0.83, xOut: 0.98, yBot: 0.45, yTop: 1.11, bulge: 0.025 },
    ];
    const tailgateSt = smoothLoftStations([
      { z: -2.51, hw: 0.92, yBot: 0.48, yTop: 1.06, rBot: 0.07, rTop: 0.07, crown: 0.025, topTuck: 0.03, bulge: 0.01 },
      { z: -2.44, hw: 1.00, yBot: 0.45, yTop: 1.12, rBot: 0.08, rTop: 0.08, crown: 0.030, topTuck: 0.02, bulge: 0.015 },
      { z: -2.36, hw: 0.98, yBot: 0.45, yTop: 1.11, rBot: 0.07, rTop: 0.07, crown: 0.025, topTuck: 0.02, bulge: 0.01 },
    ], 2);
    bundle = {
      frontBody: buildLoftedHull(frontBodySt, automotiveBodyProfile),
      glass: buildLoftedHull(glassSt, greenhouseProfile),
      roof: buildLoftedHull(roofSt, roofCapProfile),
      bedLeft: buildFlaredBedSideGeometry(1, bedSideSt),
      bedRight: buildFlaredBedSideGeometry(-1, bedSideSt),
      tailgate: buildLoftedHull(tailgateSt, roundedRectProfile),
    };
  } else if (type === 'mini_dump') {
    // Kuro Mini Dump 350 — Smooth Modern Cab-Over Isuzu Elf / Canter Tipper (4.95m × 2.12m)
    const cabLowerSt = smoothLoftStations([
      { z: 0.86, hw: 0.94, yBot: 0.58, yTop: 1.36, rBot: 0.14, rTop: 0.12, crown: 0.025, topTuck: 0.02, bulge: 0.02 },
      { z: 0.96, hw: 0.99, yBot: 0.56, yTop: 1.40, rBot: 0.15, rTop: 0.12, crown: 0.030, topTuck: 0.02, bulge: 0.03 },
      { z: 1.56, hw: 1.00, yBot: 0.56, yTop: 1.40, rBot: 0.15, rTop: 0.12, crown: 0.032, topTuck: 0.02, bulge: 0.035 },
      { z: 2.12, hw: 0.98, yBot: 0.56, yTop: 1.38, rBot: 0.16, rTop: 0.14, crown: 0.035, topTuck: 0.03, bulge: 0.03 },
      { z: 2.36, hw: 0.92, yBot: 0.58, yTop: 1.32, rBot: 0.18, rTop: 0.16, crown: 0.030, topTuck: 0.05, bulge: 0.02 },
      { z: 2.45, hw: 0.78, yBot: 0.62, yTop: 1.22, rBot: 0.16, rTop: 0.16, crown: 0.020, topTuck: 0.06, bulge: 0.01 },
    ], 2);
    const cabGlassSt = smoothLoftStations([
      { z: 0.89, wBot: 0.95, wTop: 0.87, yBot: 1.35, yTop: 2.04, crown: 0.048, bow: 0.022 },
      { z: 1.04, wBot: 0.96, wTop: 0.88, yBot: 1.36, yTop: 2.09, crown: 0.056, bow: 0.026 },
      { z: 1.66, wBot: 0.96, wTop: 0.88, yBot: 1.36, yTop: 2.09, crown: 0.058, bow: 0.026 },
      { z: 2.20, wBot: 0.94, wTop: 0.86, yBot: 1.35, yTop: 2.05, crown: 0.052, bow: 0.022 },
      { z: 2.42, wBot: 0.90, wTop: 0.82, yBot: 1.30, yTop: 1.44, crown: 0.025, bow: 0.014 },
    ], 2);
    const cabRoofSt = smoothLoftStations([
      { z: 0.90, w: 0.87, y: 2.05, crown: 0.052, thick: 0.056 },
      { z: 1.08, w: 0.89, y: 2.10, crown: 0.064, thick: 0.058 },
      { z: 1.68, w: 0.89, y: 2.11, crown: 0.066, thick: 0.058 },
      { z: 2.12, w: 0.86, y: 2.08, crown: 0.058, thick: 0.054 },
      { z: 2.26, w: 0.81, y: 2.01, crown: 0.044, thick: 0.046 },
    ], 2);
    const bumperSt = smoothLoftStations([
      { z: 2.28, hw: 1.03, yBot: 0.36, yTop: 0.62, rBot: 0.06, rTop: 0.06, crown: 0.01, topTuck: 0.02, bulge: 0.015 },
      { z: 2.42, hw: 1.05, yBot: 0.36, yTop: 0.62, rBot: 0.07, rTop: 0.07, crown: 0.01, topTuck: 0.02, bulge: 0.015 },
      { z: 2.48, hw: 0.94, yBot: 0.38, yTop: 0.60, rBot: 0.06, rTop: 0.06, crown: 0.01, topTuck: 0.02, bulge: 0.008 },
    ], 2);
    // Beveled dump bed side walls & rear tailgate
    const dumpWallSt = [
      { z: -2.44, xIn: 0.91, xOut: 1.02, yBot: 0.78, yTop: 1.62, bulge: 0.02 },
      { z: -2.34, xIn: 0.91, xOut: 1.06, yBot: 0.76, yTop: 1.66, bulge: 0.025 },
      { z: -0.85, xIn: 0.91, xOut: 1.06, yBot: 0.76, yTop: 1.66, bulge: 0.025 },
      { z:  0.62, xIn: 0.91, xOut: 1.06, yBot: 0.76, yTop: 1.66, bulge: 0.025 },
      { z:  0.72, xIn: 0.91, xOut: 1.02, yBot: 0.78, yTop: 1.62, bulge: 0.015 },
    ];
    const dumpTailSt = smoothLoftStations([
      { z: -2.45, hw: 0.98, yBot: 0.80, yTop: 1.60, rBot: 0.06, rTop: 0.06, crown: 0.018, topTuck: 0.02, bulge: 0.01 },
      { z: -2.38, hw: 1.05, yBot: 0.77, yTop: 1.66, rBot: 0.07, rTop: 0.07, crown: 0.020, topTuck: 0.02, bulge: 0.012 },
      { z: -2.30, hw: 1.02, yBot: 0.77, yTop: 1.65, rBot: 0.06, rTop: 0.06, crown: 0.018, topTuck: 0.02, bulge: 0.01 },
    ], 2);
    // Smooth organically-mounded gravel heap
    const gravelGeom = new THREE.SphereGeometry(0.92, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52);
    const gPos = gravelGeom.attributes.position;
    for (let i = 0; i < gPos.count; i++) {
      const gx = gPos.getX(i);
      const gy = gPos.getY(i);
      const gz = gPos.getZ(i);
      const ripple = 1 + 0.06 * Math.sin(gx * 5.2 + gz * 3.8) * Math.cos(gz * 4.4);
      gPos.setXYZ(i, gx * 0.94 * ripple, gy * 0.62 * ripple, gz * 1.48);
    }
    gravelGeom.computeVertexNormals();
    const gNorm = gravelGeom.attributes.normal;
    for (let i = 0; i < gNorm.count; i++) {
      if (Math.hypot(gNorm.getX(i), gNorm.getY(i), gNorm.getZ(i)) < 0.5) gNorm.setXYZ(i, 0, 1, 0);
    }

    bundle = {
      cabLower: buildLoftedHull(cabLowerSt, roundedRectProfile),
      cabGlass: buildLoftedHull(cabGlassSt, greenhouseProfile),
      cabRoof: buildLoftedHull(cabRoofSt, roofCapProfile),
      bumper: buildLoftedHull(bumperSt, roundedRectProfile),
      dumpLeft: buildFlaredBedSideGeometry(1, dumpWallSt),
      dumpRight: buildFlaredBedSideGeometry(-1, dumpWallSt),
      dumpTail: buildLoftedHull(dumpTailSt, roundedRectProfile),
      gravel: gravelGeom,
    };
  } else {
    // Titan 6W Cargo Hauler — Modern Hino/Volvo Heavy Tractor + Beveled Aluminum Box (5.45m × 2.28m)
    const cabLowerSt = smoothLoftStations([
      { z: 1.04, hw: 1.02, yBot: 0.62, yTop: 1.50, rBot: 0.16, rTop: 0.14, crown: 0.030, topTuck: 0.02, bulge: 0.025 },
      { z: 1.15, hw: 1.08, yBot: 0.60, yTop: 1.54, rBot: 0.18, rTop: 0.14, crown: 0.035, topTuck: 0.02, bulge: 0.035 },
      { z: 1.82, hw: 1.09, yBot: 0.60, yTop: 1.54, rBot: 0.18, rTop: 0.14, crown: 0.036, topTuck: 0.02, bulge: 0.04 },
      { z: 2.38, hw: 1.06, yBot: 0.60, yTop: 1.52, rBot: 0.20, rTop: 0.16, crown: 0.036, topTuck: 0.03, bulge: 0.035 },
      { z: 2.61, hw: 0.99, yBot: 0.62, yTop: 1.46, rBot: 0.22, rTop: 0.18, crown: 0.030, topTuck: 0.05, bulge: 0.02 },
      { z: 2.71, hw: 0.84, yBot: 0.66, yTop: 1.36, rBot: 0.18, rTop: 0.18, crown: 0.022, topTuck: 0.06, bulge: 0.01 },
    ], 2);
    const cabGlassSt = smoothLoftStations([
      { z: 1.07, wBot: 1.04, wTop: 0.95, yBot: 1.49, yTop: 2.30, crown: 0.052, bow: 0.024 },
      { z: 1.24, wBot: 1.05, wTop: 0.97, yBot: 1.50, yTop: 2.35, crown: 0.062, bow: 0.028 },
      { z: 1.92, wBot: 1.05, wTop: 0.97, yBot: 1.50, yTop: 2.35, crown: 0.064, bow: 0.028 },
      { z: 2.46, wBot: 1.03, wTop: 0.94, yBot: 1.49, yTop: 2.31, crown: 0.056, bow: 0.024 },
      { z: 2.68, wBot: 0.98, wTop: 0.88, yBot: 1.44, yTop: 1.60, crown: 0.028, bow: 0.014 },
    ], 2);
    const cabRoofSt = smoothLoftStations([
      { z: 1.08, w: 0.96, y: 2.31, crown: 0.056, thick: 0.060 },
      { z: 1.28, w: 0.98, y: 2.36, crown: 0.068, thick: 0.064 },
      { z: 1.94, w: 0.98, y: 2.37, crown: 0.070, thick: 0.064 },
      { z: 2.38, w: 0.95, y: 2.34, crown: 0.062, thick: 0.058 },
      { z: 2.52, w: 0.90, y: 2.26, crown: 0.048, thick: 0.048 },
    ], 2);
    const fairingSt = smoothLoftStations([
      { z: 1.06, hw: 1.04, yBot: 2.32, yTop: 2.72, rBot: 0.08, rTop: 0.16, crown: 0.045, topTuck: 0.06, bulge: 0.02 },
      { z: 1.32, hw: 1.02, yBot: 2.33, yTop: 2.70, rBot: 0.08, rTop: 0.16, crown: 0.048, topTuck: 0.08, bulge: 0.02 },
      { z: 1.74, hw: 0.98, yBot: 2.34, yTop: 2.60, rBot: 0.08, rTop: 0.14, crown: 0.045, topTuck: 0.10, bulge: 0.015 },
      { z: 2.14, hw: 0.92, yBot: 2.34, yTop: 2.47, rBot: 0.06, rTop: 0.08, crown: 0.032, topTuck: 0.10, bulge: 0.01 },
      { z: 2.38, hw: 0.84, yBot: 2.34, yTop: 2.39, rBot: 0.03, rTop: 0.03, crown: 0.016, topTuck: 0.10, bulge: 0.005 },
    ], 2);
    const bumperSt = smoothLoftStations([
      { z: 2.52, hw: 1.11, yBot: 0.38, yTop: 0.66, rBot: 0.07, rTop: 0.07, crown: 0.012, topTuck: 0.02, bulge: 0.018 },
      { z: 2.66, hw: 1.13, yBot: 0.38, yTop: 0.66, rBot: 0.08, rTop: 0.08, crown: 0.012, topTuck: 0.02, bulge: 0.018 },
      { z: 2.73, hw: 1.01, yBot: 0.40, yTop: 0.64, rBot: 0.07, rTop: 0.07, crown: 0.010, topTuck: 0.02, bulge: 0.01 },
    ], 2);
    // Smoothly beveled aerodynamic aluminum cargo box (rounded roof & vertical corner extrusions!)
    const cargoBoxSt = smoothLoftStations([
      { z: -2.72, hw: 1.07, yBot: 0.86, yTop: 2.68, rBot: 0.10, rTop: 0.14, crown: 0.032, topTuck: 0.015, bulge: 0.008 },
      { z: -2.63, hw: 1.14, yBot: 0.82, yTop: 2.73, rBot: 0.10, rTop: 0.15, crown: 0.042, topTuck: 0.012, bulge: 0.012 },
      { z: -1.70, hw: 1.14, yBot: 0.82, yTop: 2.73, rBot: 0.10, rTop: 0.15, crown: 0.044, topTuck: 0.012, bulge: 0.014 },
      { z: -0.10, hw: 1.14, yBot: 0.82, yTop: 2.73, rBot: 0.10, rTop: 0.15, crown: 0.044, topTuck: 0.012, bulge: 0.014 },
      { z:  0.76, hw: 1.14, yBot: 0.82, yTop: 2.73, rBot: 0.10, rTop: 0.15, crown: 0.042, topTuck: 0.012, bulge: 0.012 },
      { z:  0.86, hw: 1.04, yBot: 0.86, yTop: 2.67, rBot: 0.12, rTop: 0.16, crown: 0.030, topTuck: 0.02, bulge: 0.008 },
    ], 2);

    bundle = {
      cabLower: buildLoftedHull(cabLowerSt, roundedRectProfile),
      cabGlass: buildLoftedHull(cabGlassSt, greenhouseProfile),
      cabRoof: buildLoftedHull(cabRoofSt, roofCapProfile),
      fairing: buildLoftedHull(fairingSt, roundedRectProfile),
      bumper: buildLoftedHull(bumperSt, roundedRectProfile),
      cargoBox: buildLoftedHull(cargoBoxSt, roundedRectProfile),
    };
  }

  classGeomCache.set(type, bundle);
  return bundle;
}

function createCustomClassVehicleModel(carSpec, isPlayer) {
  ensureSharedCarAssets();
  const root = new THREE.Group();
  const type = carSpec.bodyType || 'suv';
  const W = carSpec.width || 2.0;
  const L = carSpec.length || 4.6;
  const WB = carSpec.wheelbase || 2.8;
  const TR = carSpec.track || (W - 0.24);
  const WR = carSpec.wheelRadius || 0.36;
  const hW = W * 0.5;
  const hL = L * 0.5;
  const geoms = getSculptedClassGeoms(type);

  // RR3 Showroom-Grade Clearcoat Metallic Paint & Gloss Tinted Automotive Glass (Matches Car #1!)
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: carSpec.color,
    metalness: carSpec.metalness ?? 0.82,
    roughness: carSpec.roughness ?? 0.18,
    clearcoat: carSpec.clearcoat ?? 0.96,
    clearcoatRoughness: 0.055,
    envMapIntensity: 1.65,
  });
  const accentMat = new THREE.MeshPhysicalMaterial({
    color: carSpec.accentColor ?? 0x1b2029,
    metalness: 0.38,
    roughness: 0.36,
    clearcoat: type === 'jdm_kei' || type === 'big_truck' ? 0.88 : 0.35,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.4,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x181c24, metalness: 0.32, roughness: 0.52 });
  const carbonMat = new THREE.MeshStandardMaterial({ color: 0x14171d, metalness: 0.35, roughness: 0.32 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2eaf5, metalness: 0.95, roughness: 0.12 });
  const darkBoreMat = new THREE.MeshStandardMaterial({ color: 0x090b0f, roughness: 0.92, metalness: 0.1 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b121c,
    metalness: 0.22,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.85,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.82, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: carSpec.rimColor ?? 0x222832, metalness: 0.90, roughness: 0.20 });
  const rimLipMat = new THREE.MeshStandardMaterial({ color: carSpec.rimLipColor ?? 0xd8e0ec, metalness: 0.95, roughness: 0.14 });
  const rotorMat = new THREE.MeshStandardMaterial({ color: 0x7b8391, metalness: 0.88, roughness: 0.32 });
  const caliperMat = new THREE.MeshStandardMaterial({ color: carSpec.caliperColor ?? 0xe61c24, metalness: 0.42, roughness: 0.28 });

  // Interactive lighting materials matching stepSimulation() contract
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, emissive: 0xfff8e6, emissiveIntensity: isPlayer ? 3.2 : 0.25, roughness: 0.1,
  });
  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0x6b0b12, emissive: 0xff1928, emissiveIntensity: isPlayer ? 1.8 : 0.35, roughness: 0.15,
  });
  const reverseMat = new THREE.MeshStandardMaterial({
    color: 0xd8e0eb, emissive: 0xffffff, emissiveIntensity: 0.0, roughness: 0.15,
  });
  const leftSigMat = new THREE.MeshStandardMaterial({
    color: 0x5c3608, emissive: 0xffa614, emissiveIntensity: 0.0, roughness: 0.2,
  });
  const rightSigMat = new THREE.MeshStandardMaterial({
    color: 0x5c3608, emissive: 0xffa614, emissiveIntensity: 0.0, roughness: 0.2,
  });
  const amberMarkerMat = new THREE.MeshStandardMaterial({
    color: 0xffc038, emissive: 0xff9e00, emissiveIntensity: 1.6, roughness: 0.15,
  });

  const addMesh = (geom, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, shadow = true) => {
    const m = new THREE.Mesh(geom, mat);
    m.position.set(x, y, z);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    if (rz) m.rotation.z = rz;
    if (shadow) { m.castShadow = true; m.receiveShadow = true; }
    root.add(m);
    return m;
  };
  const addBox = (w, h, d, mat, x, y, z, rx = 0, ry = 0, shadow = true) =>
    addMesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, 0, shadow);

  const addHollowExhaust = (x, y, z, radius = 0.048, len = 0.22) => {
    const outer = new THREE.CylinderGeometry(radius, radius, len, 16);
    outer.rotateX(Math.PI / 2);
    addMesh(outer, chromeMat, x, y, z, 0, 0, 0, false);
    const inner = new THREE.CylinderGeometry(radius * 0.72, radius * 0.72, 0.03, 14);
    inner.rotateX(Math.PI / 2);
    addMesh(inner, darkBoreMat, x, y, z - len * 0.49, 0, 0, 0, false);
  };

  const addSharkFin = (y, z, mat = paintMat) => {
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.13, 5), mat);
    fin.position.set(0, y, z);
    fin.rotation.x = -0.55;
    fin.scale.set(0.45, 1, 1.85);
    root.add(fin);
  };

  let headY = 0.68;
  let headZ = hL - 0.05;
  let tailY = 0.72;
  let tailZ = -hL + 0.05;
  let isQuadRoundTail = false;
  let isLightbarTail = false;
  let isRoundHeadlight = false;
  let isDualRear = false;
  let isCommercialTruck = false;
  let archMat = paintMat;
  let mirrorY = (carSpec.seatY || 1.25) - 0.16;
  let mirrorZ = 0.56;
  let mirrorMat = paintMat;

  if (type === 'jdm_tuner') {
    // 1. SAKURA R34 TURBO — Sculpted Wide-Body JDM Legend
    headY = 0.59; headZ = 2.16; tailY = 0.70; tailZ = -2.18;
    isQuadRoundTail = true;
    mirrorY = 0.99; mirrorZ = 0.56;

    addMesh(geoms.body, paintMat);
    addMesh(geoms.glass, glassMat, 0, 0, 0, 0, 0, 0, true);
    addMesh(geoms.roof, paintMat);

    // Sculpted A-Pillars & Classic R34 C-Pillars
    for (const side of [-1, 1]) {
      addMesh(new THREE.BoxGeometry(0.062, 0.56, 0.085), paintMat, side * 0.69, 1.13, 0.56, 0.84, 0, side * 0.22, false);
      addMesh(new THREE.BoxGeometry(0.075, 0.50, 0.22), paintMat, side * 0.70, 1.13, -1.16, -0.78, 0, side * 0.22, false);
      addBox(0.03, 0.10, 0.24, carbonMat, side * 0.94, 0.57, 0.82, 0, 0, false); // Fender gill
      addBox(0.11, 0.06, 2.28, carbonMat, side * 0.89, 0.19, -0.02, 0, 0, false); // Aero side skirts
    }
    // Carbon front chin splitter + recessed wide JDM intercooler bay
    addBox(1.76, 0.045, 0.40, carbonMat, 0, 0.18, 2.08, 0, 0, false);
    addBox(1.16, 0.22, 0.14, darkBoreMat, 0, 0.34, 2.19, 0, 0, false);
    addBox(0.98, 0.17, 0.10, chromeMat, 0, 0.34, 2.22, 0, 0, false); // Front-Mount Aluminum Intercooler
    for (const fy of [0.29, 0.34, 0.39]) addBox(0.96, 0.015, 0.11, trimMat, 0, fy, 2.23, 0, 0, false);
    // Upper slim JDM grille slot
    addBox(0.84, 0.09, 0.09, carbonMat, 0, 0.58, 2.21, 0, 0, false);
    addBox(0.86, 0.02, 0.10, chromeMat, 0, 0.625, 2.21, 0, 0, false);
    // Smooth sculpted curved airfoil GT Wing + carbon stanchions + aero endplates
    for (const sx of [-0.58, 0.58]) addBox(0.045, 0.30, 0.18, carbonMat, sx, 1.02, -2.02, -0.18, 0);
    addMesh(geoms.wing, paintMat, 0, 1.18, -2.06, 0.09, 0, 0, true);
    for (const sx of [-0.89, 0.89]) addBox(0.032, 0.18, 0.36, carbonMat, sx, 1.18, -2.06, 0.04, 0, false);
    // Rear carbon diffuser + vertical strakes + dual titanium cannons
    addBox(1.58, 0.18, 0.26, carbonMat, 0, 0.25, -2.16, 0, 0, false);
    for (const fx of [-0.44, -0.16, 0.16, 0.44]) addBox(0.024, 0.15, 0.24, carbonMat, fx, 0.24, -2.20, 0, 0, false);
    addHollowExhaust(-0.52, 0.25, -2.25, 0.060, 0.24);
    addHollowExhaust(0.52, 0.25, -2.25, 0.060, 0.24);
    addSharkFin(1.42, -0.78);
  } else if (type === 'supercar') {
    // 2. OBSIDIAN TRACK SUPERCAR — Low-Slung Mid-Engine Exotic
    headY = 0.51; headZ = 2.13; tailY = 0.67; tailZ = -2.18;
    isLightbarTail = true;
    mirrorY = 0.89; mirrorZ = 0.62;

    addMesh(geoms.body, paintMat);
    addMesh(geoms.glass, glassMat);
    addMesh(geoms.roof, paintMat);

    const glowAccentMat = new THREE.MeshStandardMaterial({
      color: carSpec.accentColor, emissive: carSpec.accentColor, emissiveIntensity: 1.4, roughness: 0.2,
    });
    // Aggressive carbon aero splitter, side blades w/ cyan accent, rear track diffuser
    addBox(1.86, 0.042, 0.48, carbonMat, 0, 0.16, 2.04, 0, 0, false);
    addBox(1.66, 0.18, 0.32, carbonMat, 0, 0.23, -2.14, 0, 0, false);
    for (const fx of [-0.54, -0.26, 0, 0.26, 0.54]) addBox(0.026, 0.16, 0.30, carbonMat, fx, 0.22, -2.19, 0, 0, false);
    for (const side of [-1, 1]) {
      // Sculpted A-pillars & flying-buttress C-pillar aero sails
      addMesh(new THREE.BoxGeometry(0.055, 0.52, 0.08), paintMat, side * 0.62, 1.00, 0.64, 1.02, 0, side * 0.28, false);
      addMesh(new THREE.BoxGeometry(0.075, 0.44, 0.34), paintMat, side * 0.63, 0.99, -1.04, -1.06, 0, side * 0.30, false);
      // Deep side-pod intake scoops + glowing cyan aero blade
      addBox(0.08, 0.24, 0.96, darkBoreMat, side * 0.97, 0.48, -0.38, 0, side * 0.08, false);
      addBox(0.09, 0.036, 0.92, glowAccentMat, side * 0.99, 0.34, -0.36, 0, side * 0.06, false);
      addBox(0.11, 0.05, 2.15, carbonMat, side * 0.94, 0.17, -0.04, 0, 0, false);
    }
    // Front dark recessed aero duct + mid-engine glass louver deck
    addBox(1.38, 0.14, 0.14, darkBoreMat, 0, 0.28, 2.18, 0, 0, false);
    addBox(0.96, 0.05, 1.02, glassMat, 0, 0.85, -1.28, 0.06, 0, false);
    for (let lv = 0; lv < 4; lv++) {
      addBox(0.84 - lv * 0.04, 0.028, 0.14, carbonMat, 0, 0.89 - lv * 0.015, -0.94 - lv * 0.22, 0.16, 0, false);
    }
    // Curved Airfoil Swan-Neck Carbon Track Wing
    for (const sx of [-0.48, 0.48]) addBox(0.045, 0.34, 0.18, carbonMat, sx, 0.97, -1.98, -0.22, 0);
    addMesh(geoms.wing, carbonMat, 0, 1.12, -2.08, 0.10, 0, 0, true);
    for (const sx of [-0.96, 0.96]) {
      addBox(0.030, 0.18, 0.38, carbonMat, sx, 1.12, -2.08, 0.05, 0, false);
      addBox(0.034, 0.032, 0.34, glowAccentMat, sx, 1.06, -2.08, 0.05, 0, false);
    }
    // Center-exit twin titanium exhaust cannons
    addHollowExhaust(-0.14, 0.34, -2.23, 0.054, 0.20);
    addHollowExhaust(0.14, 0.34, -2.23, 0.054, 0.20);
  } else if (type === 'vip_sedan') {
    // 3. APEX PEARL LUXURY VIP — Sculpted Japanese Executive Flagship
    headY = 0.65; headZ = 2.30; tailY = 0.74; tailZ = -2.33;
    isLightbarTail = true;
    mirrorY = 1.03; mirrorZ = 0.64;

    addMesh(geoms.body, paintMat);
    addMesh(geoms.glass, glassMat);
    addMesh(geoms.roof, paintMat);

    // Sculpted A/B/C Pillars + Executive Chrome Window Beltline & Rocker Molding
    for (const side of [-1, 1]) {
      addMesh(new THREE.BoxGeometry(0.062, 0.56, 0.088), paintMat, side * 0.72, 1.17, 0.72, 0.82, 0, side * 0.21, false);
      addMesh(new THREE.BoxGeometry(0.085, 0.52, 0.26), paintMat, side * 0.73, 1.18, -1.26, -0.78, 0, side * 0.21, false);
      addBox(0.035, 0.44, 0.08, carbonMat, side * 0.80, 1.16, -0.18, 0, 0, false); // Gloss black B-pillar
      addBox(0.04, 0.045, 3.15, chromeMat, side * 0.96, 0.30, 0.0, 0, 0, false); // Chrome lower door spear
      addBox(0.035, 0.028, 2.35, chromeMat, side * 0.83, 0.94, -0.18, 0, 0, false); // Chrome window sill trim
    }
    // Prestigious Executive Chrome Vertical-Slat Grille
    addBox(0.84, 0.34, 0.12, chromeMat, 0, 0.57, 2.34, 0, 0, false);
    addBox(0.76, 0.29, 0.13, darkBoreMat, 0, 0.57, 2.35, 0, 0, false);
    for (let gx = -0.30; gx <= 0.30; gx += 0.10) addBox(0.022, 0.28, 0.14, chromeMat, gx, 0.57, 2.36, 0, 0, false);
    addBox(1.42, 0.11, 0.12, darkBoreMat, 0, 0.32, 2.33, 0, 0, false);
    // Subtle sculpted trunk ducktail lip + chrome rear garnish + dual integrated chrome finishers
    addBox(1.44, 0.042, 0.14, paintMat, 0, 0.95, -2.28, 0.18, 0);
    addBox(1.36, 0.028, 0.06, chromeMat, 0, 0.79, -2.35, 0, 0, false);
    addBox(1.52, 0.15, 0.20, trimMat, 0, 0.27, -2.31, 0, 0, false);
    for (const ex of [-0.56, 0.56]) {
      addBox(0.24, 0.082, 0.12, chromeMat, ex, 0.28, -2.38, 0, 0, false);
      addBox(0.19, 0.054, 0.04, darkBoreMat, ex, 0.28, -2.43, 0, 0, false);
    }
    addSharkFin(1.48, -0.92);
  } else if (type === 'suv') {
    // 4. APEX TRAIL 4x4 SUV — Sculpted Modern Adventure SUV
    headY = 0.83; headZ = 2.24; tailY = 0.92; tailZ = -2.26;
    isLightbarTail = true;
    archMat = trimMat;
    mirrorY = 1.24; mirrorZ = 0.64;

    addMesh(geoms.body, paintMat);
    addMesh(geoms.glass, glassMat);
    addMesh(geoms.roof, paintMat);

    // Sculpted A/B/C/D Pillars + Rugged Lower Cladding + Brushed-Silver Roof Rails
    for (const side of [-1, 1]) {
      addMesh(new THREE.BoxGeometry(0.068, 0.64, 0.095), paintMat, side * 0.82, 1.38, 0.64, 0.62, 0, side * 0.16, false);
      addMesh(new THREE.BoxGeometry(0.085, 0.62, 0.24), paintMat, side * 0.83, 1.39, -1.94, -0.24, 0, side * 0.16, false);
      addBox(0.04, 0.56, 0.11, trimMat, side * 0.88, 1.38, -0.26, 0, 0, false);
      addBox(0.04, 0.56, 0.12, trimMat, side * 0.88, 1.38, -1.16, 0, 0, false);
      // Lower charcoal side step cladding
      addBox(0.12, 0.14, 2.38, trimMat, side * 0.98, 0.34, 0.0, 0, 0, false);
      // Brushed-silver roof rails on raised pedestals
      const rail = new THREE.CylinderGeometry(0.028, 0.028, 2.18, 12);
      rail.rotateX(Math.PI / 2);
      addMesh(rail, chromeMat, side * 0.66, 1.82, -0.78, 0, 0, 0, false);
      for (const pz of [-1.72, -0.78, 0.18]) addBox(0.045, 0.09, 0.10, trimMat, side * 0.66, 1.77, pz, 0, 0, false);
    }
    // Front rugged adventure grille + silver front/rear skid plates + integrated roof spoiler
    addBox(1.16, 0.32, 0.14, darkBoreMat, 0, 0.78, 2.26, 0, 0, false);
    for (const gy of [0.71, 0.79, 0.87]) addBox(1.06, 0.032, 0.16, chromeMat, 0, gy, 2.28, 0, 0, false);
    addBox(1.36, 0.16, 0.18, chromeMat, 0, 0.42, 2.26, 0.22, 0, false); // Front skid plate
    addBox(1.36, 0.16, 0.18, chromeMat, 0, 0.42, -2.26, -0.22, 0, false); // Rear skid plate
    addMesh(geoms.spoiler, paintMat, 0, 1.73, -2.14, -0.05, 0, 0, true);
    addHollowExhaust(-0.62, 0.40, -2.31, 0.048, 0.18);
    addHollowExhaust(0.62, 0.40, -2.31, 0.048, 0.18);
    addSharkFin(1.82, -1.68);
  } else if (type === 'auv') {
    // 5. MANILA CRUISER AUV — Sculpted Modern 3-Row Family MPV
    headY = 0.74; headZ = 2.24; tailY = 0.85; tailZ = -2.28;
    mirrorY = 1.16; mirrorZ = 0.82;

    addMesh(geoms.body, paintMat);
    addMesh(geoms.glass, glassMat);
    addMesh(geoms.roof, paintMat);

    // Sleek A/B/C/D Pillars + Signature Brushed-Chrome AUV Running Boards + Roof Rails
    for (const side of [-1, 1]) {
      addMesh(new THREE.BoxGeometry(0.062, 0.64, 0.09), paintMat, side * 0.76, 1.32, 0.86, 0.72, 0, side * 0.16, false);
      addMesh(new THREE.BoxGeometry(0.080, 0.58, 0.22), paintMat, side * 0.78, 1.33, -2.02, -0.26, 0, side * 0.16, false);
      for (const pz of [0.16, -0.68, -1.46]) addBox(0.035, 0.54, 0.09, trimMat, side * 0.83, 1.31, pz, 0, 0, false);
      // Signature AUV contoured brushed-chrome side step boards
      addBox(0.14, 0.055, 2.34, chromeMat, side * 0.96, 0.27, -0.02, 0, 0, false);
      addBox(0.11, 0.025, 2.26, trimMat, side * 0.96, 0.30, -0.02, 0, 0, false);
      // Sleek aluminum roof rails
      const rail = new THREE.CylinderGeometry(0.024, 0.024, 2.28, 12);
      rail.rotateX(Math.PI / 2);
      addMesh(rail, chromeMat, side * 0.62, 1.73, -0.74, 0, 0, 0, false);
      for (const pz of [-1.76, -0.74, 0.28]) addBox(0.04, 0.075, 0.09, trimMat, side * 0.62, 1.69, pz, 0, 0, false);
    }
    // Signature 3-Bar Chrome Trapezoidal AUV Grille + Chrome Lower Accent
    addBox(1.08, 0.30, 0.14, darkBoreMat, 0, 0.67, 2.26, 0, 0, false);
    for (const gy of [0.59, 0.67, 0.75]) addBox(1.02, 0.034, 0.16, chromeMat, 0, gy, 2.28, 0, 0, false);
    addBox(1.26, 0.10, 0.14, darkBoreMat, 0, 0.40, 2.27, 0, 0, false);
    addMesh(geoms.spoiler, paintMat, 0, 1.66, -2.18, -0.06, 0, 0, true);
    addHollowExhaust(-0.56, 0.32, -2.32, 0.044, 0.16);
    addSharkFin(1.74, -1.70);
  } else if (type === 'jdm_kei') {
    // 6. TOKYO KEI MINI VAN — Smooth Two-Tone Rounded Japanese Micro-Van
    headY = 0.65; headZ = 1.69; tailY = 0.72; tailZ = -1.72;
    isRoundHeadlight = true;
    mirrorY = 1.06; mirrorZ = 1.32;
    mirrorMat = accentMat;

    addMesh(geoms.body, paintMat); // Mint clearcoat sculpted lower body
    addMesh(geoms.glass, glassMat);
    addMesh(geoms.roof, accentMat); // Glossy Pearl White two-tone curved roof

    // Smooth two-tone Pearl White A/B/C/D Pillars + Sliding-Door Tracks + Roof Crossbars
    for (const side of [-1, 1]) {
      addMesh(new THREE.BoxGeometry(0.060, 0.64, 0.085), accentMat, side * 0.68, 1.24, 1.46, 0.28, 0, side * 0.12, false);
      addMesh(new THREE.BoxGeometry(0.078, 0.64, 0.16), accentMat, side * 0.69, 1.24, -1.54, -0.10, 0, side * 0.12, false);
      addBox(0.032, 0.56, 0.08, accentMat, side * 0.73, 1.24, 0.42, 0, 0, false);
      addBox(0.032, 0.56, 0.09, accentMat, side * 0.73, 1.24, -0.58, 0, 0, false);
      // Recessed sliding-door guide track
      addBox(0.025, 0.032, 1.28, trimMat, side * 0.79, 0.85, -0.54, 0, 0, false);
    }
    // Cute smiling lower bumper grille + sleek roof utility crossbars
    addBox(0.92, 0.15, 0.10, darkBoreMat, 0, 0.48, 1.72, 0, 0, false);
    addBox(0.84, 0.028, 0.11, chromeMat, 0, 0.54, 1.73, 0, 0, false);
    for (const rz of [-0.90, 0.62]) {
      const bar = new THREE.CylinderGeometry(0.022, 0.022, 1.24, 12);
      bar.rotateZ(Math.PI / 2);
      addMesh(bar, trimMat, 0, 1.71, rz, 0, 0, 0, false);
      for (const sx of [-0.56, 0.56]) addBox(0.05, 0.09, 0.06, trimMat, sx, 1.66, rz, 0, 0, false);
    }
    addHollowExhaust(-0.42, 0.26, -1.74, 0.034, 0.14);
  } else if (type === 'pickup') {
    // 7. RAPTOR DRIFT PICKUP 4x4 — Sculpted Wide-Fender Double-Cab Pickup
    headY = 0.87; headZ = 2.38; tailY = 0.88; tailZ = -2.47;
    archMat = trimMat;
    mirrorY = 1.32; mirrorZ = 0.92;
    mirrorMat = trimMat;

    addMesh(geoms.frontBody, paintMat);
    addMesh(geoms.glass, glassMat);
    addMesh(geoms.roof, paintMat);
    addMesh(geoms.bedLeft, paintMat);
    addMesh(geoms.bedRight, paintMat);
    addMesh(geoms.tailgate, paintMat);

    // Genuinely Recessed Matte Bedliner Floor + Front Bed Bulkhead + Chrome Rear Step Bumper
    addBox(1.70, 0.14, 1.98, trimMat, 0, 0.52, -1.46, 0, 0, true);
    addBox(1.84, 0.64, 0.10, paintMat, 0, 0.82, -0.47, 0, 0, true);
    addBox(2.04, 0.16, 0.22, chromeMat, 0, 0.42, -2.50, 0, 0, false);
    addBox(1.52, 0.16, 0.20, chromeMat, 0, 0.44, 2.40, 0.24, 0, false); // Front skid plate
    // Bold Raptor Honeycomb Grille + 3 Iconic Amber Marker LEDs
    addBox(1.24, 0.34, 0.14, darkBoreMat, 0, 0.83, 2.42, 0, 0, false);
    for (const mx of [-0.24, 0, 0.24]) addBox(0.095, 0.042, 0.16, amberMarkerMat, mx, 0.96, 2.44, 0, 0, false);
    // Double-Cab Sculpted A/B/C Pillars + Roof Off-Road LED Light Bar
    for (const side of [-1, 1]) {
      addMesh(new THREE.BoxGeometry(0.068, 0.64, 0.095), paintMat, side * 0.83, 1.43, 1.16, 0.56, 0, side * 0.15, false);
      addMesh(new THREE.BoxGeometry(0.080, 0.64, 0.16), paintMat, side * 0.84, 1.43, -0.36, -0.06, 0, side * 0.15, false);
      addBox(0.04, 0.56, 0.10, trimMat, side * 0.89, 1.43, 0.32, 0, 0, false);
      addBox(0.14, 0.06, 1.96, trimMat, side * 1.00, 0.37, 0.36, 0, 0, false); // Off-road rock sliders
    }
    // Smooth Curved-Housing Roof LED Light Pod
    addBox(1.16, 0.09, 0.12, trimMat, 0, 1.85, 0.96, 0, 0, false);
    addBox(1.08, 0.055, 0.08, headMat, 0, 1.85, 1.00, 0, 0, false);
    // Smooth Tubular Matte-Black Sport Roll Bar (Cylinders + Spherical Elbow Joints!)
    const barR = 0.044;
    const topBar = new THREE.CylinderGeometry(barR, barR, 1.54, 14);
    topBar.rotateZ(Math.PI / 2);
    addMesh(topBar, trimMat, 0, 1.76, -0.60, 0, 0, 0, true);
    const legGeom = new THREE.CylinderGeometry(barR, barR, 0.66, 14);
    const kickGeom = new THREE.CylinderGeometry(barR, barR, 1.02, 14);
    const elbowGeom = new THREE.SphereGeometry(barR * 1.06, 12, 10);
    for (const sx of [-0.77, 0.77]) {
      addMesh(legGeom, trimMat, sx, 1.43, -0.60, 0, 0, 0, true);
      addMesh(elbowGeom, trimMat, sx, 1.76, -0.60, 0, 0, 0, false);
      addMesh(kickGeom, trimMat, sx, 1.44, -1.04, -0.84, 0, 0, true);
    }
    addHollowExhaust(-0.68, 0.42, -2.48, 0.052, 0.20);
    addHollowExhaust(0.68, 0.42, -2.48, 0.052, 0.20);
  } else if (type === 'mini_dump') {
    // 8. KURO MINI DUMP 350 — Sculpted Modern Cab-Over Tipper Truck
    headY = 0.72; headZ = 2.40; tailY = 0.68; tailZ = -2.42;
    isDualRear = true;
    isCommercialTruck = true;
    archMat = trimMat;
    mirrorY = 1.66; mirrorZ = 2.22;

    // Heavy twin C-channel dark steel frame rails + beveled commercial bumper + toolbox + air tank
    for (const fx of [-0.46, 0.46]) addBox(0.14, 0.24, 4.62, trimMat, fx, 0.58, -0.02, 0, 0, true);
    addMesh(geoms.bumper, trimMat);
    addBox(0.36, 0.34, 0.66, accentMat, 0.80, 0.58, 0.16, 0, 0, true); // Side steel toolbox
    const airTank = new THREE.CylinderGeometry(0.13, 0.13, 0.68, 16);
    airTank.rotateX(Math.PI / 2);
    addMesh(airTank, chromeMat, -0.78, 0.56, 0.16, 0, 0, 0, false);
    // Smooth Aerodynamic Yellow Forward-Control Cab + Panoramic Glass + Crowned Roof
    addMesh(geoms.cabLower, paintMat);
    addMesh(geoms.cabGlass, glassMat);
    addMesh(geoms.cabRoof, paintMat);
    addBox(1.88, 0.78, 0.10, paintMat, 0, 1.72, 0.90, 0, 0, true); // Rear cab steel bulkhead (behind seatZ=1.25)
    for (const side of [-1, 1]) {
      addMesh(new THREE.BoxGeometry(0.068, 0.72, 0.095), paintMat, side * 0.90, 1.72, 2.30, 0.28, 0, side * 0.12, false);
      addMesh(new THREE.BoxGeometry(0.075, 0.72, 0.14), paintMat, side * 0.91, 1.72, 0.98, 0, 0, side * 0.12, false);
    }
    // Modern Recessed Commercial Cab Grille w/ Chrome Bar
    addBox(1.26, 0.28, 0.10, darkBoreMat, 0, 1.04, 2.41, 0, 0, false);
    addBox(1.18, 0.045, 0.12, chromeMat, 0, 1.12, 2.43, 0, 0, false);
    // Smooth Glowing Amber Roof Safety Beacon Dome
    const bBase = new THREE.CylinderGeometry(0.14, 0.16, 0.07, 18);
    addMesh(bBase, trimMat, 0, 2.18, 1.62, 0, 0, 0, false);
    const bDome = new THREE.SphereGeometry(0.12, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.6);
    addMesh(bDome, amberMarkerMat, 0, 2.21, 1.62, 0, 0, 0, false);
    // Beveled Heavy Gunmetal Steel Dump Bed + Cab-Protector Canopy + Ribs + Smooth Gravel Heap + Hydraulic Ram
    const bedMat = new THREE.MeshPhysicalMaterial({
      color: 0x2c3544, metalness: 0.58, roughness: 0.38, clearcoat: 0.35, envMapIntensity: 1.35,
    });
    addBox(1.94, 0.16, 3.12, bedMat, 0, 0.80, -0.86, 0, 0, true); // Dump bed steel floor
    addMesh(geoms.dumpLeft, bedMat);
    addMesh(geoms.dumpRight, bedMat);
    addMesh(geoms.dumpTail, bedMat);
    addBox(2.06, 0.98, 0.12, bedMat, 0, 1.36, 0.68, 0, 0, true); // Front headboard
    addBox(2.04, 0.12, 0.52, bedMat, 0, 1.88, 0.90, 0.16, 0, true); // Angled cab-protector canopy
    for (const sx of [-1.05, 1.05]) {
      for (const rz of [-1.82, -0.86, 0.12]) addBox(0.06, 0.84, 0.09, trimMat, sx, 1.24, rz, 0, 0, false);
    }
    const gravelMat = new THREE.MeshStandardMaterial({ color: 0x9c8b70, roughness: 0.94, metalness: 0.04 });
    addMesh(geoms.gravel, gravelMat, 0, 1.22, -0.86, 0, 0, 0, true);
    // Chrome Telescoping Hydraulic Lift Cylinder
    const hydBase = new THREE.CylinderGeometry(0.09, 0.10, 0.44, 16);
    addMesh(hydBase, trimMat, 0, 0.62, 0.16, 0.22, 0, 0, false);
    const hydRod = new THREE.CylinderGeometry(0.058, 0.058, 0.52, 16);
    addMesh(hydRod, chromeMat, 0, 0.72, 0.12, 0.22, 0, 0, false);
  } else {
    // 9. TITAN 6W CARGO HAULER — Sculpted Heavy Tractor + Aero Fairing + Beveled Aluminum Box
    headY = 0.74; headZ = 2.66; tailY = 0.70; tailZ = -2.68;
    isDualRear = true;
    isCommercialTruck = true;
    archMat = trimMat;
    mirrorY = 1.86; mirrorZ = 2.48;

    // Twin Heavy Steel Frame Rails + Beveled Bumper + Twin Polished Cylindrical Aluminum Fuel Tanks
    for (const fx of [-0.50, 0.50]) addBox(0.16, 0.28, 5.14, trimMat, fx, 0.62, -0.02, 0, 0, true);
    addMesh(geoms.bumper, trimMat);
    const tankGeom = new THREE.CylinderGeometry(0.22, 0.22, 1.18, 22);
    tankGeom.rotateX(Math.PI / 2);
    const strapGeom = new THREE.CylinderGeometry(0.228, 0.228, 0.06, 22);
    strapGeom.rotateX(Math.PI / 2);
    for (const sx of [-0.90, 0.90]) {
      addMesh(tankGeom, chromeMat, sx, 0.56, 0.14, 0, 0, 0, true);
      for (const sz of [-0.22, 0.48]) addMesh(strapGeom, trimMat, sx, 0.56, sz, 0, 0, 0, false);
    }
    // Smooth Sculpted Navy Heavy Tractor Cab + Panoramic Glass + Crowned Roof + Smooth Aero Wind Fairing
    addMesh(geoms.cabLower, paintMat);
    addMesh(geoms.cabGlass, glassMat);
    addMesh(geoms.cabRoof, paintMat);
    addMesh(geoms.fairing, paintMat);
    addBox(2.04, 0.88, 0.10, paintMat, 0, 1.92, 1.08, 0, 0, true); // Rear cab bulkhead (behind seatZ=1.48)
    for (const side of [-1, 1]) {
      addMesh(new THREE.BoxGeometry(0.072, 0.80, 0.10), paintMat, side * 0.99, 1.92, 2.55, 0.26, 0, side * 0.11, false);
      addMesh(new THREE.BoxGeometry(0.080, 0.80, 0.16), paintMat, side * 1.00, 1.92, 1.18, 0, 0, side * 0.11, false);
    }
    // Sculpted Heavy Multi-Bar Chrome V-Grille + 3 Amber Clearance Marker Domes
    addBox(1.42, 0.46, 0.12, darkBoreMat, 0, 1.12, 2.66, 0, 0, false);
    for (const gy of [0.96, 1.08, 1.20, 1.32]) addBox(1.32, 0.042, 0.14, chromeMat, 0, gy, 2.68, 0, 0, false);
    for (const mx of [-0.46, 0, 0.46]) {
      const mk = new THREE.SphereGeometry(0.055, 12, 8);
      mk.scale(1.4, 0.75, 1.2);
      addMesh(mk, amberMarkerMat, mx, 2.43, 2.42, 0, 0, 0, false);
    }
    // Twin Tall Chrome Vertical Exhaust Stacks with Curved Top Tips!
    const stackGeom = new THREE.CylinderGeometry(0.062, 0.072, 2.10, 16);
    const tipBendGeom = new THREE.TorusGeometry(0.11, 0.058, 10, 16, Math.PI * 0.45);
    tipBendGeom.rotateY(Math.PI / 2);
    for (const sx of [-1.00, 1.00]) {
      addMesh(stackGeom, chromeMat, sx, 1.66, 0.96, 0, 0, 0, true);
      addMesh(tipBendGeom, chromeMat, sx, 2.71, 0.85, 0, 0, 0, false);
    }
    // Smoothly Beveled Aluminum Box Cargo Body + Glossy Navy Livery Band + Vertical Corrugation Ribs
    addMesh(geoms.cargoBox, accentMat);
    addBox(2.30, 0.22, 3.36, paintMat, 0, 1.62, -0.92, 0, 0, false); // Glossy navy stripe
    const ribMat = new THREE.MeshStandardMaterial({ color: 0xdce4ee, metalness: 0.42, roughness: 0.34 });
    for (let rz = -2.40; rz <= 0.56; rz += 0.37) {
      addBox(2.295, 1.62, 0.032, ribMat, 0, 1.78, rz, 0, 0, false);
    }
    // Rear Chrome Roll-Up Door Cam-Lock Bars + DOT Underride Safety Bar
    for (const lx of [-0.42, 0.42]) {
      const rod = new THREE.CylinderGeometry(0.020, 0.020, 1.66, 10);
      addMesh(rod, chromeMat, lx, 1.78, -2.72, 0, 0, 0, false);
    }
    addBox(2.14, 0.15, 0.14, new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.35 }), 0, 0.46, -2.70, 0, 0, false);
    addBox(0.72, 0.152, 0.145, accentMat, 0, 0.46, -2.70, 0, 0, false); // Red-White-Red DOT reflector
  }

  // Sculpted Side Mirrors (Smooth Teardrop for Passenger Vehicles; Tubular Dual-Arm for Heavy Commercial Trucks)
  const mirrorGeom = getTeardropMirrorGeom();
  for (const side of [-1, 1]) {
    if (isCommercialTruck) {
      const armX = side * (hW + 0.06);
      const armTop = new THREE.CylinderGeometry(0.016, 0.016, 0.26, 10);
      armTop.rotateZ(Math.PI / 2);
      addMesh(armTop, chromeMat, side * (hW - 0.02), mirrorY + 0.16, mirrorZ, 0, 0, 0, false);
      addMesh(armTop, chromeMat, side * (hW - 0.02), mirrorY - 0.16, mirrorZ, 0, 0, 0, false);
      const vPost = new THREE.CylinderGeometry(0.016, 0.016, 0.36, 10);
      addMesh(vPost, chromeMat, armX + side * 0.04, mirrorY, mirrorZ, 0, 0, 0, false);
      addBox(0.08, 0.34, 0.14, trimMat, armX + side * 0.06, mirrorY, mirrorZ - 0.02, 0, side * -0.14, false);
    } else {
      addBox(0.13, 0.032, 0.065, carbonMat, side * (hW - 0.07), mirrorY - 0.03, mirrorZ + 0.02, 0, 0, false);
      addMesh(mirrorGeom, mirrorMat, side * (hW + 0.02), mirrorY, mirrorZ, 0, side * -0.18, 0, false);
    }
  }

  // Rear Illuminated License Plate
  const plateMat = new THREE.MeshStandardMaterial({
    map: plateTex, emissive: 0xdce6f5, emissiveIntensity: isPlayer ? 0.55 : 0.08, roughness: 0.35,
  });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.115), plateMat);
  plate.position.set(0, Math.min(tailY - 0.10, 0.62), tailZ - 0.06);
  plate.rotation.y = Math.PI;
  root.add(plate);

  // Recessed Front Headlight Clusters, LED DRL Blades, Turn Signals & Glow Sprites
  const glowSprites = { head: [], tail: [] };
  for (const side of [-1, 1]) {
    const lx = side * (hW - (type === 'jdm_kei' ? 0.24 : 0.32));
    if (isRoundHeadlight) {
      // Cute Round Retro-Modern Halo LED Headlights (Kei Van)
      const bezel = new THREE.CylinderGeometry(0.115, 0.125, 0.09, 20);
      bezel.rotateX(Math.PI / 2);
      addMesh(bezel, chromeMat, lx, headY, headZ, 0, side * 0.14, 0, false);
      const lamp = new THREE.CylinderGeometry(0.092, 0.092, 0.095, 20);
      lamp.rotateX(Math.PI / 2);
      addMesh(lamp, headMat, lx, headY, headZ + 0.01, 0, side * 0.14, 0, false);
      addBox(0.08, 0.045, 0.06, side === 1 ? leftSigMat : rightSigMat, side * (hW - 0.09), headY - 0.02, headZ - 0.05, 0, side * 0.35, false);
    } else {
      const hWBox = type === 'supercar' ? 0.42 : 0.38;
      addBox(hWBox, 0.14, 0.14, carbonMat, lx, headY, headZ - 0.04, 0, side * 0.16, false);
      addBox(hWBox - 0.06, 0.055, 0.06, headMat, lx, headY + 0.01, headZ + 0.03, 0, side * 0.16, false);
      if (type === 'suv' || type === 'pickup') {
        // Modern C-clamp vertical DRL accent
        addBox(0.045, 0.13, 0.06, headMat, lx + side * 0.15, headY - 0.02, headZ + 0.01, 0, side * 0.22, false);
      }
      addBox(0.10, 0.048, 0.06, side === 1 ? leftSigMat : rightSigMat, side * (hW - 0.12), headY - 0.02, headZ - 0.02, 0, side * 0.30, false);
    }

    if (isPlayer) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: whiteGlowTex, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.72,
      }));
      sp.position.set(lx, headY, headZ + 0.10);
      sp.scale.set(0.85, 0.52, 1);
      root.add(sp);
      glowSprites.head.push(sp);
    }
  }

  // Sculpted Rear Taillights, Reverse Strips, Turn Signals & Glow Halos
  if (isLightbarTail) {
    addBox(W - 0.30, 0.15, 0.10, carbonMat, 0, tailY, tailZ + 0.02, 0, 0, false);
    addBox(W - 0.36, 0.052, 0.06, brakeMat, 0, tailY + 0.01, tailZ - 0.03, 0, 0, false);
  }
  for (const side of [-1, 1]) {
    const lx = side * (hW - (type === 'jdm_kei' ? 0.22 : 0.34));
    if (isQuadRoundTail) {
      // Iconic R34 Quad Round Recessed Taillights w/ Chrome Outer Rings & Glowing LED Cores!
      addBox(0.56, 0.21, 0.10, carbonMat, lx - side * 0.08, tailY, tailZ + 0.02, 0, side * -0.10, false);
      for (const off of [0, side * -0.22]) {
        const ring = new THREE.TorusGeometry(0.072, 0.016, 10, 22);
        addMesh(ring, brakeMat, lx + off, tailY, tailZ - 0.035, 0, 0, 0, false);
        const bezel = new THREE.TorusGeometry(0.086, 0.009, 8, 22);
        addMesh(bezel, chromeMat, lx + off, tailY, tailZ - 0.032, 0, 0, 0, false);
      }
    } else if (!isLightbarTail) {
      const isTallTail = (type === 'pickup' || type === 'jdm_kei' || type === 'auv');
      addBox(isTallTail ? 0.22 : 0.44, isTallTail ? 0.30 : 0.17, 0.10, carbonMat, lx, tailY, tailZ + 0.02, 0, side * -0.14, false);
      addBox(isTallTail ? 0.15 : 0.38, isTallTail ? 0.22 : 0.055, 0.06, brakeMat, lx, tailY + 0.02, tailZ - 0.03, 0, side * -0.14, false);
    }
    addBox(0.15, 0.045, 0.055, reverseMat, side * (hW - 0.52), tailY - 0.07, tailZ - 0.03, 0, 0, false);
    addBox(0.11, 0.055, 0.055, side === 1 ? leftSigMat : rightSigMat, side * (hW - 0.14), tailY - 0.01, tailZ - 0.02, 0, side * -0.24, false);

    if (isPlayer) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: redGlowTex, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.65,
      }));
      sp.position.set(lx, tailY, tailZ - 0.10);
      sp.scale.set(0.95, 0.55, 1);
      root.add(sp);
      glowSprites.tail.push(sp);
    }
  }

  // High-Detail Smooth Wheels, Curved Sidewall Tires, Brake Rotors, Calipers & Sculpted Fender Arches
  const wheelSteerPivots = [];
  const wheelSpinMeshes = [];
  const wheelW = WR >= 0.40 ? 0.27 : WR <= 0.30 ? 0.19 : 0.24;
  const wg = getCachedWheelGeoms(WR, wheelW);

  const halfT = TR * 0.5;
  const halfWB = WB * 0.5;
  const wheelCoords = [
    { x:  halfT, z:  halfWB, isFront: true },
    { x: -halfT, z:  halfWB, isFront: true },
    { x:  halfT, z: -halfWB, isFront: false },
    { x: -halfT, z: -halfWB, isFront: false },
  ];

  for (const wc of wheelCoords) {
    const sideSign = Math.sign(wc.x);
    const archX = sideSign * Math.min(hW + 0.012, halfT + wheelW * 0.46);
    const wellX = sideSign * (halfT - 0.02);

    // Recessed dark wheel well + sculpted 3D curved fender arch flare (matches Car #1!)
    const well = new THREE.Mesh(wg.wheelWell, carbonMat);
    well.position.set(wellX, WR + 0.02, wc.z);
    root.add(well);

    const arch = new THREE.Mesh(wg.wheelArch, (isCommercialTruck && !wc.isFront) ? trimMat : archMat);
    arch.position.set(archX, WR + 0.025, wc.z);
    root.add(arch);

    const steerPivot = new THREE.Group();
    steerPivot.position.set(wc.x, WR, wc.z);
    root.add(steerPivot);
    if (wc.isFront) wheelSteerPivots.push(steerPivot);

    // Non-spinning painted brake caliper mounted to knuckle
    const cal = new THREE.Mesh(wg.caliper, caliperMat);
    cal.position.set(sideSign * 0.04, 0.04, wc.isFront ? -WR * 0.38 : WR * 0.38);
    steerPivot.add(cal);

    const spinGroup = new THREE.Group();
    steerPivot.add(spinGroup);
    wheelSpinMeshes.push(spinGroup);

    const tire = new THREE.Mesh(wg.tireOuter, tireMat);
    tire.castShadow = true;
    spinGroup.add(tire);

    // Seamless curved toroidal rubber sidewalls (eliminates sharp cylinder edges!)
    for (const sOff of [-wg.shOff, wg.shOff]) {
      const sh = new THREE.Mesh(wg.tireShoulder, tireMat);
      sh.position.x = sOff;
      spinGroup.add(sh);
    }

    // Authentic Dual-Rear Curved-Shoulder Tires on Heavy Trucks & Mini Dump
    if (isDualRear && !wc.isFront) {
      const innerOff = -sideSign * (wheelW + 0.035);
      const innerTire = new THREE.Mesh(wg.tireOuter, tireMat);
      innerTire.position.x = innerOff;
      innerTire.castShadow = true;
      spinGroup.add(innerTire);
      for (const sOff of [-wg.shOff, wg.shOff]) {
        const sh = new THREE.Mesh(wg.tireShoulder, tireMat);
        sh.position.x = innerOff + sOff;
        spinGroup.add(sh);
      }
    }

    spinGroup.add(new THREE.Mesh(wg.rimBarrel, rimMat));

    const outerLip = new THREE.Mesh(wg.rimLip, rimLipMat);
    outerLip.position.x = sideSign * (wheelW * 0.44);
    spinGroup.add(outerLip);

    const rotor = new THREE.Mesh(wg.rotor, rotorMat);
    rotor.position.x = sideSign * 0.04;
    spinGroup.add(rotor);

    spinGroup.add(new THREE.Mesh(wg.hubCap, rimLipMat));

    if (isCommercialTruck) {
      // Deep-dish heavy commercial steel/alloy rim + 8 chrome lug bolts
      const dish = new THREE.Mesh(wg.truckDish, rimMat);
      dish.position.x = sideSign * (wheelW * 0.24);
      if (sideSign < 0) dish.rotation.z = Math.PI;
      spinGroup.add(dish);
      for (let b = 0; b < 8; b++) {
        const ang = (b / 8) * Math.PI * 2;
        const bolt = new THREE.Mesh(wg.lugBolt, chromeMat);
        bolt.position.set(sideSign * (wheelW * 0.44), Math.cos(ang) * WR * 0.34, Math.sin(ang) * WR * 0.34);
        spinGroup.add(bolt);
      }
    } else {
      // 10 Y-split machined alloy spokes matching Car #1
      for (let s = 0; s < 10; s++) {
        const ang = (s / 10) * Math.PI * 2;
        const spk = new THREE.Mesh(wg.spoke, s % 2 === 0 ? rimLipMat : rimMat);
        spk.position.set(
          sideSign * (wheelW * 0.42),
          Math.cos(ang) * WR * 0.36,
          Math.sin(ang) * WR * 0.36
        );
        spk.rotation.x = ang;
        spinGroup.add(spk);
      }
    }
  }

  // Player-Only Spotlights, Brake Ground Glow & Cockpit Interior
  const headlightSpots = [];
  let brakePointLight = null;
  let cockpitWheelMesh = null;

  if (isPlayer) {
    for (const side of [-1, 1]) {
      const spot = new THREE.SpotLight(0xf3f8ff, 34, 24, Math.PI * 0.24, 0.62, 1.35);
      spot.position.set(side * (hW - 0.32), headY, headZ + 0.08);
      const target = new THREE.Object3D();
      target.position.set(side * 0.85, 0.0, hL + 10.5);
      root.add(target);
      spot.target = target;
      root.add(spot);
      headlightSpots.push(spot);
    }

    brakePointLight = new THREE.PointLight(0xff1e2d, 5.5, 7.5, 1.6);
    brakePointLight.position.set(0, tailY, tailZ - 0.35);
    root.add(brakePointLight);

    const sY = (carSpec.seatY || 1.25) - 0.24;
    const sZ = (carSpec.seatZ || 0.0) + 0.42;
    const wheelX = Math.min(0.42, hW * 0.38);

    addBox(W * 0.72, 0.24, 0.36, carbonMat, 0, sY, sZ, 0, 0, false);
    const gauge = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.10), new THREE.MeshBasicMaterial({ color: 0xe63946 }));
    gauge.position.set(wheelX, sY + 0.09, sZ - 0.19);
    gauge.rotation.y = Math.PI;
    root.add(gauge);

    cockpitWheelMesh = new THREE.Group();
    cockpitWheelMesh.position.set(wheelX, sY + 0.04, sZ - 0.26);
    cockpitWheelMesh.rotation.x = isCommercialTruck ? 0.55 : 0.25;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.02, 10, 24), carbonMat);
    const topBand = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 0.045), caliperMat);
    topBand.position.y = 0.16;
    const spokeH = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.028, 0.025), rimLipMat);
    const spokeV = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.025), rimLipMat);
    spokeV.position.y = -0.07;
    cockpitWheelMesh.add(rim, topBand, spokeH, spokeV);
    root.add(cockpitWheelMesh);
  }

  return {
    root,
    paintMat,
    wheelSteerPivots,
    wheelSpinMeshes,
    cockpitWheelMesh,
    lights: {
      headMat,
      brakeMat,
      reverseMat,
      leftSigMat,
      rightSigMat,
      headlightSpots,
      brakePointLight,
      glowSprites,
    },
  };
}

function createVehicleChassisModel(carSpec, isPlayer) {
  if (!carSpec || !carSpec.bodyType || carSpec.bodyType === 'sports') {
    return createSportsCarModel(carSpec || CARS[0], isPlayer);
  }
  return createCustomClassVehicleModel(carSpec, isPlayer);
}

// ===========================================================================
// 5. MAIN THREE.JS WEBGL SCENE, RENDERER & GARAGE ARCHITECTURE
// ===========================================================================
const canvas = document.getElementById('gameCanvas');
let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
} catch (e1) {
  try {
    renderer = new THREE.WebGLRenderer({ canvas });
  } catch (e2) {
    showFatalError('WebGL is unavailable in this browser. Enable Hardware Acceleration / WebGL in browser settings and reload. (' + (e2?.message || e1?.message) + ')');
    return;
  }
}

renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth || 1280, window.innerHeight || 720, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.32;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 1);
const envMap = buildGarageEnvMap(renderer);
renderer.autoClear = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0f16);
scene.fog = new THREE.FogExp2(0x0d1118, 0.015);
if (envMap) scene.environment = envMap;

// Cameras
const mainCamera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.12, 95);

// 30 FPS Cockpit Mirror RenderTargets & Cameras (Mirrors MirrorCameraOptimizer.cs)
const mirrorLeftRT = new THREE.WebGLRenderTarget(256, 144, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
const mirrorCenterRT = new THREE.WebGLRenderTarget(320, 112, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
const mirrorRightRT = new THREE.WebGLRenderTarget(256, 144, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });

const mirrorLeftCam = new THREE.PerspectiveCamera(56, 256 / 144, 0.2, 60);
const mirrorCenterCam = new THREE.PerspectiveCamera(50, 320 / 112, 0.2, 65);
const mirrorRightCam = new THREE.PerspectiveCamera(56, 256 / 144, 0.2, 60);

// HUD-ortho scene used to blit the 3 mirror RenderTargets cleanly inside CSS bezel frames (zero GPU stalls!)
const mirrorBlitScene = new THREE.Scene();
const mirrorBlitCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const mirrorBlitMat = new THREE.MeshBasicMaterial({ map: mirrorCenterRT.texture });
const mirrorBlitGeom = new THREE.PlaneGeometry(2, 2);
// Flip UV.x horizontally for true mirror reflection
const uvAttr = mirrorBlitGeom.attributes.uv;
for (let i = 0; i < uvAttr.count; i++) {
  uvAttr.setX(i, 1 - uvAttr.getX(i));
}
const mirrorBlitQuad = new THREE.Mesh(mirrorBlitGeom, mirrorBlitMat);
mirrorBlitScene.add(mirrorBlitQuad);

// Dynamic Multi-Venue Environment Shell (Underground Garage, Mega Mall, School, Street, Hospital, Airport)
const asphaltTex = createAsphaltTextures(maxAniso);
const concreteWallTex = createConcreteTexture(maxAniso, false);
const concretePillarTex = createConcreteTexture(maxAniso, true);
const decorStallWhiteTex = createDecorStallTexture('rgba(235, 240, 248, 0.56)');
const decorStallYellowTex = createDecorStallTexture('rgba(255, 212, 54, 0.62)');

const venueGroup = new THREE.Group();
scene.add(venueGroup);
let activeVenueId = null;

function buildSharedFloorMesh(group, tintHex, roughness = 0.58) {
  const floorMat = new THREE.MeshStandardMaterial({
    color: tintHex,
    map: asphaltTex.map,
    roughnessMap: asphaltTex.roughnessMap,
    bumpMap: asphaltTex.roughnessMap,
    bumpScale: 0.016,
    metalness: 0.06,
    roughness,
    envMapIntensity: 0.9,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(GARAGE_HALF_W * 2, GARAGE_HALF_L * 2), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);
}

function addDirectionalSun(group, colorHex, intensity, pos, shadowDist = 18) {
  const dir = new THREE.DirectionalLight(colorHex, intensity);
  dir.position.set(pos[0], pos[1], pos[2]);
  dir.castShadow = true;
  dir.shadow.mapSize.set(2048, 2048);
  dir.shadow.camera.near = 2;
  dir.shadow.camera.far = 48;
  dir.shadow.camera.left = -shadowDist;
  dir.shadow.camera.right = shadowDist;
  dir.shadow.camera.top = shadowDist;
  dir.shadow.camera.bottom = -shadowDist;
  dir.shadow.bias = -0.0005;
  group.add(dir);
}

function addLampPost(group, x, z, isNight) {
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a313d, metalness: 0.7, roughness: 0.35 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 5.2, 8), poleMat);
  pole.position.set(x, 2.6, z);
  pole.castShadow = true;
  group.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.1, 0.14), poleMat);
  arm.position.set(x - Math.sign(x || 1) * 0.42, 5.15, z);
  group.add(arm);

  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.12, 0.24),
    new THREE.MeshBasicMaterial({ color: isNight ? 0xffe4a8 : 0xeef6ff })
  );
  head.position.set(x - Math.sign(x || 1) * 0.76, 5.08, z);
  group.add(head);
}

function addSimpleTree(group, x, z, scale = 1.0) {
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14 * scale, 0.18 * scale, 1.5 * scale, 7),
    new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.92 })
  );
  trunk.position.set(x, 0.75 * scale, z);
  trunk.castShadow = true;
  group.add(trunk);

  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.85 });
  const crown1 = new THREE.Mesh(new THREE.SphereGeometry(0.95 * scale, 10, 8), foliageMat);
  crown1.position.set(x, 2.05 * scale, z);
  crown1.castShadow = true;
  group.add(crown1);

  const crown2 = new THREE.Mesh(
    new THREE.SphereGeometry(0.68 * scale, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0x3b8662, roughness: 0.85 })
  );
  crown2.position.set(x + 0.35 * scale, 2.55 * scale, z - 0.2 * scale);
  group.add(crown2);
}

function addOutdoorPerimeterBorder(group, borderMat, height = 0.55) {
  const sides = [
    { w: GARAGE_HALF_W * 2 + 0.6, d: 0.4, x: 0, z: -GARAGE_HALF_L - 0.2 },
    { w: 0.4, d: GARAGE_HALF_L * 2 + 0.6, x: GARAGE_HALF_W + 0.2, z: 0 },
    { w: 0.4, d: GARAGE_HALF_L * 2 + 0.6, x: -GARAGE_HALF_W - 0.2, z: 0 },
  ];
  for (const s of sides) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(s.w, height, s.d), borderMat);
    m.position.set(s.x, height * 0.5, s.z);
    m.receiveShadow = true;
    group.add(m);
  }
}

function buildVenueEnvironment(venue) {
  if (activeVenueId === venue && venueGroup.children.length > 0) return;
  activeVenueId = venue;
  while (venueGroup.children.length > 0) venueGroup.remove(venueGroup.children[0]);

  if (venue === 'garage') {
    scene.background = new THREE.Color(0x0b0f16);
    scene.fog = new THREE.FogExp2(0x0d1118, 0.015);
    renderer.toneMappingExposure = 1.32;
    buildSharedFloorMesh(venueGroup, 0xffffff, 0.56);

    const paintLineMat = new THREE.MeshBasicMaterial({ color: 0xcbd3df, transparent: true, opacity: 0.42 });
    for (const xPos of [-6.0, 6.0]) {
      const laneLine = new THREE.Mesh(new THREE.PlaneGeometry(0.12, GARAGE_HALF_L * 1.85), paintLineMat);
      laneLine.rotation.x = -Math.PI / 2;
      laneLine.position.set(xPos, 0.008, 0);
      venueGroup.add(laneLine);
    }

    const wallMat = new THREE.MeshStandardMaterial({ map: concreteWallTex, roughness: 0.88, metalness: 0.04 });
    const wallSpecs = [
      { w: GARAGE_HALF_W * 2, x: 0, z: GARAGE_HALF_L, ry: Math.PI },
      { w: GARAGE_HALF_W * 2, x: 0, z: -GARAGE_HALF_L, ry: 0 },
      { w: GARAGE_HALF_L * 2, x: GARAGE_HALF_W, z: 0, ry: -Math.PI / 2 },
      { w: GARAGE_HALF_L * 2, x: -GARAGE_HALF_W, z: 0, ry: Math.PI / 2 },
    ];
    for (const ws of wallSpecs) {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(ws.w, GARAGE_HEIGHT), wallMat);
      wall.position.set(ws.x, GARAGE_HEIGHT * 0.5, ws.z);
      wall.rotation.y = ws.ry;
      wall.receiveShadow = true;
      venueGroup.add(wall);

      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(ws.w, 0.18), new THREE.MeshBasicMaterial({ color: 0xd9a21b }));
      stripe.position.set(ws.x + Math.sin(ws.ry) * 0.02, 1.05, ws.z + Math.cos(ws.ry) * 0.02);
      stripe.rotation.y = ws.ry;
      venueGroup.add(stripe);
    }

    const ceilMat = new THREE.MeshStandardMaterial({ color: 0x1b2028, roughness: 0.92 });
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(GARAGE_HALF_W * 2, GARAGE_HALF_L * 2), ceilMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = GARAGE_HEIGHT;
    venueGroup.add(ceiling);

    const girderMat = new THREE.MeshStandardMaterial({ color: 0x262c36, roughness: 0.85 });
    for (let z = -12; z <= 12; z += 6) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(GARAGE_HALF_W * 2, 0.36, 0.42), girderMat);
      beam.position.set(0, GARAGE_HEIGHT - 0.18, z);
      venueGroup.add(beam);
    }

    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xe6f6ff });
    const amberMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
    const fixtureMat = new THREE.MeshStandardMaterial({ color: 0x141820, metalness: 0.6, roughness: 0.4 });
    for (let z = -10.5; z <= 10.5; z += 7.0) {
      const lH = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 2.5), fixtureMat);
      lH.position.set(5.4, GARAGE_HEIGHT - 0.12, z);
      venueGroup.add(lH);
      const lT = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 2.35), whiteMat);
      lT.position.set(5.4, GARAGE_HEIGHT - 0.17, z);
      venueGroup.add(lT);

      const rH = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 2.5), fixtureMat);
      rH.position.set(-5.4, GARAGE_HEIGHT - 0.12, z);
      venueGroup.add(rH);
      const rT = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 2.35), amberMat);
      rT.position.set(-5.4, GARAGE_HEIGHT - 0.17, z);
      venueGroup.add(rT);
    }

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 1.3),
      new THREE.MeshBasicMaterial({ map: createSignTexture('LEVEL B2', 'UNDERGROUND GARAGE', '#141923', '#eab308') })
    );
    sign.position.set(0, 3.0, GARAGE_HALF_L - 0.06);
    sign.rotation.y = Math.PI;
    venueGroup.add(sign);

    venueGroup.add(new THREE.HemisphereLight(0xc2d8f8, 0x222834, 1.05));
    addDirectionalSun(venueGroup, 0xe4f0ff, 1.65, [8, 13, 6], 17);
    for (const lp of [[6, 3.8, 5.5, 0xd8efff, 16], [-6, 3.8, 5.5, 0xffa940, 15], [6, 3.8, -6.5, 0xd8efff, 14], [-6, 3.8, -6.5, 0xffa940, 13]]) {
      const pl = new THREE.PointLight(lp[3], lp[4], 24, 1.5);
      pl.position.set(lp[0], lp[1], lp[2]);
      venueGroup.add(pl);
    }
    return;
  }

  if (venue === 'mall') {
    scene.background = new THREE.Color(0x6ea8df);
    scene.fog = new THREE.FogExp2(0x7fb4e3, 0.0085);
    renderer.toneMappingExposure = 1.18;
    buildSharedFloorMesh(venueGroup, 0xd8dee6, 0.68);

    // Grand Shopping Mall Facade along +Z
    const facadeMat = new THREE.MeshStandardMaterial({ color: 0xe6e1d6, roughness: 0.72 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x5ca4d6, metalness: 0.25, roughness: 0.12, transparent: true, opacity: 0.72 });
    const mallBuilding = new THREE.Mesh(new THREE.BoxGeometry(30, 8.2, 3.0), facadeMat);
    mallBuilding.position.set(0, 4.1, GARAGE_HALF_L + 1.2);
    mallBuilding.receiveShadow = true;
    venueGroup.add(mallBuilding);

    const glassWall = new THREE.Mesh(new THREE.PlaneGeometry(24, 3.6), glassMat);
    glassWall.position.set(0, 2.2, GARAGE_HALF_L - 0.32);
    glassWall.rotation.y = Math.PI;
    venueGroup.add(glassWall);

    // Entrance Canopy + Glowing MEGA MALL Marquee
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.35, 2.8), new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.4 }));
    canopy.position.set(0, 3.9, GARAGE_HALF_L - 1.3);
    canopy.castShadow = true;
    venueGroup.add(canopy);

    const marquee = new THREE.Mesh(
      new THREE.PlaneGeometry(8.8, 2.1),
      new THREE.MeshBasicMaterial({ map: createSignTexture('MEGA MALL', 'PLAZA PARKING · ENTRANCE', '#111827', '#38bdf8') })
    );
    marquee.position.set(0, 6.2, GARAGE_HALF_L - 0.35);
    marquee.rotation.y = Math.PI;
    venueGroup.add(marquee);

    // Sunlit crosswalk leading to mall doors
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf4f7fb, transparent: true, opacity: 0.82 });
    for (let x = -3.0; x <= 3.0; x += 0.85) {
      const zBar = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 2.0), stripeMat);
      zBar.rotation.x = -Math.PI / 2;
      zBar.position.set(x, 0.012, 10.1);
      venueGroup.add(zBar);
    }

    addOutdoorPerimeterBorder(venueGroup, new THREE.MeshStandardMaterial({ color: 0x9aa4b2, roughness: 0.85 }), 0.45);
    addLampPost(venueGroup, -12.6, 0.5, false);
    addLampPost(venueGroup, 12.6, 0.5, false);
    addSimpleTree(venueGroup, -12.5, 11.8, 1.15);
    addSimpleTree(venueGroup, 12.5, 11.8, 1.15);

    venueGroup.add(new THREE.HemisphereLight(0xd9eeff, 0x5c6470, 1.35));
    addDirectionalSun(venueGroup, 0xfff6e5, 2.1, [12, 20, -10], 19);
    return;
  }

  if (venue === 'school') {
    scene.background = new THREE.Color(0x84c2ed);
    scene.fog = new THREE.FogExp2(0x95cbe9, 0.008);
    renderer.toneMappingExposure = 1.15;
    buildSharedFloorMesh(venueGroup, 0xd4dae2, 0.7);

    // Warm Brick School Building along +Z
    const brickMat = new THREE.MeshStandardMaterial({ color: 0x9c4635, roughness: 0.85 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xede6d8, roughness: 0.72 });
    const schoolWall = new THREE.Mesh(new THREE.BoxGeometry(30, 7.2, 3.2), brickMat);
    schoolWall.position.set(0, 3.6, GARAGE_HALF_L + 1.3);
    venueGroup.add(schoolWall);

    const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(30.4, 0.55, 3.5), trimMat);
    roofTrim.position.set(0, 7.2, GARAGE_HALF_L + 1.2);
    venueGroup.add(roofTrim);

    // Classroom windows
    const winMat = new THREE.MeshStandardMaterial({ color: 0x76b2d8, roughness: 0.18, metalness: 0.35 });
    for (let wx = -10.5; wx <= 10.5; wx += 3.5) {
      if (Math.abs(wx) < 2.2) continue;
      for (const wy of [2.4, 4.8]) {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.3), winMat);
        win.position.set(wx, wy, GARAGE_HALF_L - 0.32);
        win.rotation.y = Math.PI;
        venueGroup.add(win);
      }
    }

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(8.4, 1.95),
      new THREE.MeshBasicMaterial({ map: createSignTexture('ACADEMY SCHOOL', 'STUDENT DROP-OFF & CAMPUS LOT', '#1b2b42', '#facc15') })
    );
    sign.position.set(0, 5.4, GARAGE_HALF_L - 0.34);
    sign.rotation.y = Math.PI;
    venueGroup.add(sign);

    // Bright Yellow SCHOOL ZONE Zebra Crosswalk across the drive lane
    const yellowStripe = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.88 });
    for (let x = -4.0; x <= 4.0; x += 0.95) {
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 2.4), yellowStripe);
      bar.rotation.x = -Math.PI / 2;
      bar.position.set(x, 0.012, 4.6);
      venueGroup.add(bar);
    }

    // Yellow curb paint along sidewalk edge
    const curbPaint = new THREE.Mesh(new THREE.PlaneGeometry(28, 0.25), yellowStripe);
    curbPaint.rotation.x = -Math.PI / 2;
    curbPaint.position.set(0, 0.013, 10.0);
    venueGroup.add(curbPaint);

    addOutdoorPerimeterBorder(venueGroup, new THREE.MeshStandardMaterial({ color: 0x7c8a99, roughness: 0.88 }), 0.45);
    addSimpleTree(venueGroup, -12.6, 11.2, 1.2);
    addSimpleTree(venueGroup, 12.6, 11.2, 1.2);
    addSimpleTree(venueGroup, 12.6, -11.5, 1.05);

    venueGroup.add(new THREE.HemisphereLight(0xe0f2ff, 0x626b5c, 1.38));
    addDirectionalSun(venueGroup, 0xfff7df, 2.15, [-10, 21, -8], 19);
    return;
  }

  if (venue === 'street' || venue === 'street_night') {
    const isNight = venue === 'street_night';
    scene.background = new THREE.Color(isNight ? 0x0d1526 : 0xdc8c58);
    scene.fog = new THREE.FogExp2(isNight ? 0x0f182b : 0xd88e5e, isNight ? 0.014 : 0.010);
    renderer.toneMappingExposure = isNight ? 1.28 : 1.18;
    buildSharedFloorMesh(venueGroup, isNight ? 0x9aa4b5 : 0xc6cdd6, isNight ? 0.48 : 0.64);

    // Dashed Yellow Center Road Line along Z
    const centerMat = new THREE.MeshBasicMaterial({ color: 0xf5b726, transparent: true, opacity: 0.9 });
    for (let z = -13.2; z <= 13.2; z += 3.0) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 1.6), centerMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(0, 0.012, z);
      venueGroup.add(dash);
    }

    // Storefront buildings along East (+X) and West (-X) sidewalks
    const shopColors = [0x8b4a3c, 0x455a6e, 0x7c674f, 0x52465e];
    const awningColors = [0xc92a2a, 0x1971c2, 0x2b8a3e, 0xd9480f];
    const winMat = new THREE.MeshBasicMaterial({ color: isNight ? 0xffd782 : 0x8ec5e8 });
    for (let i = 0; i < 4; i++) {
      const zPos = -10.5 + i * 7.0;
      const bH = 6.2 + (i % 2) * 1.8;
      // Right/East sidewalk storefronts (+X)
      const bEast = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, bH, 6.6),
        new THREE.MeshStandardMaterial({ color: shopColors[i], roughness: 0.85 })
      );
      bEast.position.set(GARAGE_HALF_W + 1.1, bH * 0.5, zPos);
      venueGroup.add(bEast);

      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.28, 4.6),
        new THREE.MeshStandardMaterial({ color: awningColors[i], roughness: 0.65 })
      );
      awning.position.set(GARAGE_HALF_W - 0.9, 2.8, zPos);
      venueGroup.add(awning);

      const shopWin = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.7), winMat);
      shopWin.position.set(GARAGE_HALF_W - 0.52, 1.6, zPos);
      shopWin.rotation.y = -Math.PI / 2;
      venueGroup.add(shopWin);

      // Opposite/West buildings (-X)
      const bWest = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, bH + 0.8, 6.6),
        new THREE.MeshStandardMaterial({ color: shopColors[(i + 2) % 4], roughness: 0.85 })
      );
      bWest.position.set(-GARAGE_HALF_W - 1.1, (bH + 0.8) * 0.5, zPos);
      venueGroup.add(bWest);
    }

    // Downtown Street Banner Sign across north end
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(9.2, 1.9),
      new THREE.MeshBasicMaterial({
        map: createSignTexture(
          isNight ? 'DOWNTOWN NIGHT' : 'DOWNTOWN AVE',
          'PARALLEL CURB PARKING · ONE WAY',
          isNight ? '#0e172a' : '#261e1c',
          isNight ? '#38bdf8' : '#f59e0b'
        ),
      })
    );
    banner.position.set(0, 5.2, GARAGE_HALF_L - 0.1);
    banner.rotation.y = Math.PI;
    venueGroup.add(banner);

    // Streetlamps & Parking Meters on East sidewalk
    for (const lz of [-9.5, 0.5, 10.2]) {
      addLampPost(venueGroup, 11.2, lz, isNight);
      addLampPost(venueGroup, -11.4, lz, isNight);
    }

    if (isNight) {
      venueGroup.add(new THREE.HemisphereLight(0x5272a8, 0x161c28, 0.95));
      addDirectionalSun(venueGroup, 0x99b8ff, 0.85, [-8, 16, -6], 18);
      for (const lz of [-8.0, 1.0, 9.5]) {
        const sl = new THREE.PointLight(0xffb85c, 18, 20, 1.5);
        sl.position.set(9.4, 4.6, lz);
        venueGroup.add(sl);
      }
    } else {
      venueGroup.add(new THREE.HemisphereLight(0xffd4a8, 0x4b4248, 1.25));
      addDirectionalSun(venueGroup, 0xffbe78, 2.05, [-14, 15, 8], 19);
    }
    return;
  }

  if (venue === 'hospital') {
    scene.background = new THREE.Color(0x9ac6e2);
    scene.fog = new THREE.FogExp2(0xa9cfe6, 0.008);
    renderer.toneMappingExposure = 1.15;
    buildSharedFloorMesh(venueGroup, 0xdbe2ea, 0.66);

    // Sleek White & Teal Hospital Facade
    const whiteWall = new THREE.Mesh(
      new THREE.BoxGeometry(30, 8.4, 3.2),
      new THREE.MeshStandardMaterial({ color: 0xeef3f8, roughness: 0.62 })
    );
    whiteWall.position.set(0, 4.2, GARAGE_HALF_L + 1.3);
    venueGroup.add(whiteWall);

    const tealBand = new THREE.Mesh(
      new THREE.BoxGeometry(30.1, 0.75, 0.15),
      new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.45 })
    );
    tealBand.position.set(0, 4.3, GARAGE_HALF_L - 0.3);
    venueGroup.add(tealBand);

    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(11.0, 0.35, 3.0),
      new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.5 })
    );
    awning.position.set(0, 3.8, GARAGE_HALF_L - 1.4);
    venueGroup.add(awning);

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(8.8, 2.0),
      new THREE.MeshBasicMaterial({ map: createSignTexture('+ MEDICAL CENTER', 'EMERGENCY & PRIORITY PARKING', '#ffffff', '#dc2626', '#0f172a') })
    );
    sign.position.set(0, 6.2, GARAGE_HALF_L - 0.34);
    sign.rotation.y = Math.PI;
    venueGroup.add(sign);

    // Blue priority aisle stripe
    const blueBar = new THREE.Mesh(new THREE.PlaneGeometry(26, 0.24), new THREE.MeshBasicMaterial({ color: 0x0ea5e9 }));
    blueBar.rotation.x = -Math.PI / 2;
    blueBar.position.set(0, 0.012, 10.6);
    venueGroup.add(blueBar);

    addOutdoorPerimeterBorder(venueGroup, new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.8 }), 0.45);
    addLampPost(venueGroup, -12.6, -2.0, false);
    addLampPost(venueGroup, 12.6, -2.0, false);
    addSimpleTree(venueGroup, 12.5, 11.4, 1.1);

    venueGroup.add(new THREE.HemisphereLight(0xeaf6ff, 0x62707c, 1.38));
    addDirectionalSun(venueGroup, 0xffffff, 2.0, [10, 22, -9], 19);
    return;
  }

  // AIRPORT EXPRESS ROOFTOP DECK (Twilight Skyline)
  scene.background = new THREE.Color(0x131f38);
  scene.fog = new THREE.FogExp2(0x16223c, 0.011);
  renderer.toneMappingExposure = 1.28;
  buildSharedFloorMesh(venueGroup, 0xc4ccd6, 0.54);

  // Open-air concrete parapet wall + metallic safety rail around rooftop
  const parapetMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.85 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.75, roughness: 0.3 });
  const walls = [
    { w: GARAGE_HALF_W * 2, d: 0.45, x: 0, z: GARAGE_HALF_L },
    { w: GARAGE_HALF_W * 2, d: 0.45, x: 0, z: -GARAGE_HALF_L },
    { w: 0.45, d: GARAGE_HALF_L * 2, x: GARAGE_HALF_W, z: 0 },
    { w: 0.45, d: GARAGE_HALF_L * 2, x: -GARAGE_HALF_W, z: 0 },
  ];
  for (const w of walls) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(w.w, 1.15, w.d), parapetMat);
    p.position.set(w.x, 0.575, w.z);
    venueGroup.add(p);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(w.w, 0.09, w.d * 0.4), railMat);
    rail.position.set(w.x, 1.55, w.z);
    venueGroup.add(rail);
  }

  // Illuminated Airport Terminal Sky-Bridge Gantry along +Z
  const gantryPillarMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.35 });
  for (const gx of [-6.8, 6.8]) {
    const gp = new THREE.Mesh(new THREE.BoxGeometry(0.65, 5.2, 0.65), gantryPillarMat);
    gp.position.set(gx, 2.6, GARAGE_HALF_L - 1.1);
    venueGroup.add(gp);
  }
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(13.2, 2.1),
    new THREE.MeshBasicMaterial({ map: createSignTexture('TERMINAL · DEPARTURES', 'AIRPORT EXPRESS ROOFTOP · 60° BAYS', '#0f172a', '#38bdf8') })
  );
  sign.position.set(0, 4.4, GARAGE_HALF_L - 1.1);
  sign.rotation.y = Math.PI;
  venueGroup.add(sign);

  // Distant Glowing City Skyline Silhouettes beyond Rooftop
  const towerMat = new THREE.MeshStandardMaterial({ color: 0x1b2740, roughness: 0.85 });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  for (let i = -3; i <= 3; i++) {
    const th = 10 + ((i * 7 + 19) % 11);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(4.2, th, 4.2), towerMat);
    tower.position.set(i * 7.2, th * 0.5 - 3, GARAGE_HALF_L + 11.5);
    venueGroup.add(tower);
    if (i % 2 === 0) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), beaconMat);
      b.position.set(i * 7.2, th - 2.8, GARAGE_HALF_L + 11.5);
      venueGroup.add(b);
    }
  }

  addLampPost(venueGroup, -12.6, -6.5, true);
  addLampPost(venueGroup, 12.6, -6.5, true);
  addLampPost(venueGroup, -12.6, 5.5, true);
  addLampPost(venueGroup, 12.6, 5.5, true);

  venueGroup.add(new THREE.HemisphereLight(0x88b4ef, 0x1e2536, 1.12));
  addDirectionalSun(venueGroup, 0xc7dfff, 1.35, [10, 18, -8], 19);
  for (const lp of [[-9, 4.8, 4, 0x9bd4ff, 18], [9, 4.8, 4, 0xffc66e, 18], [0, 4.8, -7, 0xd0e8ff, 15]]) {
    const pl = new THREE.PointLight(lp[3], lp[4], 26, 1.45);
    pl.position.set(lp[0], lp[1], lp[2]);
    venueGroup.add(pl);
  }
}

function createObstacleVehicleModel(pc) {
  const type = pc.type || 'coupe';
  if (type === 'coupe' || type === 'sports') {
    return createSportsCarModel({
      color: pc.color,
      caliperColor: 0x555e6e,
      rimColor: 0x20252e,
      rimLipColor: 0x9aa4b2,
      metalness: 0.78,
      roughness: 0.22,
      clearcoat: 0.85,
    }, false).root;
  }

  // Reuse our rich sculpted class models for JDM, AUV, SUV, Pickup, Mini Dump, Big Truck & VIP traffic!
  if (type !== 'bus' && type !== 'ambulance') {
    const template = CARS.find((c) => c.bodyType === type) || CARS[2];
    return createVehicleChassisModel({
      ...template,
      bodyType: type,
      color: pc.color ?? template.color,
    }, false).root;
  }

  const root = new THREE.Group();
  const dims = getVehicleDims(type);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.82, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xb8c4d4, metalness: 0.85, roughness: 0.22 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x0b121c, metalness: 0.22, roughness: 0.05, clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 1.8 });
  const bumperMat = new THREE.MeshStandardMaterial({ color: 0x1a1f28, roughness: 0.55 });
  const hw = dims.w * 0.5;
  const hl = dims.l * 0.5;

  if (type === 'bus') {
    // Smooth Rounded Classic Yellow School Bus
    const busMat = new THREE.MeshPhysicalMaterial({ color: 0xf5b301, metalness: 0.32, roughness: 0.24, clearcoat: 0.85, envMapIntensity: 1.4 });
    const busBodyGeom = buildLoftedHull(smoothLoftStations([
      { z: -hl,        hw: hw * 0.90, yBot: 0.54, yTop: 2.38, rBot: 0.14, rTop: 0.22, crown: 0.06, topTuck: 0.05, bulge: 0.02 },
      { z: -hl + 0.16, hw: hw,        yBot: 0.50, yTop: 2.48, rBot: 0.14, rTop: 0.24, crown: 0.09, topTuck: 0.04, bulge: 0.03 },
      { z:  hl - 1.32, hw: hw,        yBot: 0.50, yTop: 2.48, rBot: 0.14, rTop: 0.24, crown: 0.09, topTuck: 0.04, bulge: 0.03 },
      { z:  hl - 1.12, hw: hw * 0.94, yBot: 0.50, yTop: 2.38, rBot: 0.14, rTop: 0.22, crown: 0.06, topTuck: 0.05, bulge: 0.02 },
    ], 2), roundedRectProfile);
    const body = new THREE.Mesh(busBodyGeom, busMat);
    body.castShadow = true;
    body.receiveShadow = true;
    root.add(body);

    const busNoseGeom = buildLoftedHull(smoothLoftStations([
      { z: hl - 1.24, hw: hw * 0.90, yBot: 0.48, yTop: 1.54, rBot: 0.12, rTop: 0.18, crown: 0.06, topTuck: 0.08, bulge: 0.03 },
      { z: hl - 0.52, hw: hw * 0.86, yBot: 0.48, yTop: 1.46, rBot: 0.14, rTop: 0.18, crown: 0.06, topTuck: 0.10, bulge: 0.02 },
      { z: hl - 0.10, hw: hw * 0.80, yBot: 0.50, yTop: 1.30, rBot: 0.16, rTop: 0.18, crown: 0.04, topTuck: 0.12, bulge: 0.01 },
      { z: hl,        hw: hw * 0.68, yBot: 0.52, yTop: 1.18, rBot: 0.14, rTop: 0.16, crown: 0.03, topTuck: 0.12, bulge: 0.01 },
    ], 2), roundedRectProfile);
    const nose = new THREE.Mesh(busNoseGeom, busMat);
    nose.castShadow = true;
    root.add(nose);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(dims.w + 0.04, 0.14, dims.l - 1.25), bumperMat);
    stripe.position.set(0, 1.22, -0.58);
    root.add(stripe);

    const winBand = new THREE.Mesh(new THREE.BoxGeometry(dims.w + 0.02, 0.58, dims.l - 1.72), glassMat);
    winBand.position.set(0, 1.84, -0.60);
    root.add(winBand);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(dims.w - 0.34, 0.64, 0.12), glassMat);
    windshield.position.set(0, 1.84, hl - 1.14);
    windshield.rotation.x = -0.14;
    root.add(windshield);
  } else {
    // Smooth Rounded White & Red Medical Ambulance Van
    const whiteMat = new THREE.MeshPhysicalMaterial({ color: 0xf4f7fb, metalness: 0.28, roughness: 0.20, clearcoat: 0.90, envMapIntensity: 1.45 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.30, metalness: 0.25 });
    const ambBoxGeom = buildLoftedHull(smoothLoftStations([
      { z: -hl,        hw: hw * 0.93, yBot: 0.52, yTop: 2.22, rBot: 0.10, rTop: 0.16, crown: 0.04, topTuck: 0.02, bulge: 0.01 },
      { z: -hl + 0.14, hw: hw,        yBot: 0.48, yTop: 2.28, rBot: 0.10, rTop: 0.18, crown: 0.06, topTuck: 0.02, bulge: 0.015 },
      { z:  hl - 1.34, hw: hw,        yBot: 0.48, yTop: 2.28, rBot: 0.10, rTop: 0.18, crown: 0.06, topTuck: 0.02, bulge: 0.015 },
      { z:  hl - 1.18, hw: hw * 0.94, yBot: 0.50, yTop: 2.20, rBot: 0.10, rTop: 0.16, crown: 0.04, topTuck: 0.03, bulge: 0.01 },
    ], 2), roundedRectProfile);
    const box = new THREE.Mesh(ambBoxGeom, whiteMat);
    box.castShadow = true;
    box.receiveShadow = true;
    root.add(box);

    const ambCabGeom = buildLoftedHull(smoothLoftStations([
      { z: hl - 1.32, hw: hw * 0.95, yBot: 0.44, yTop: 1.84, rBot: 0.14, rTop: 0.20, crown: 0.06, topTuck: 0.12, bulge: 0.03 },
      { z: hl - 0.72, hw: hw * 0.93, yBot: 0.44, yTop: 1.76, rBot: 0.14, rTop: 0.20, crown: 0.05, topTuck: 0.14, bulge: 0.03 },
      { z: hl - 0.18, hw: hw * 0.86, yBot: 0.44, yTop: 1.12, rBot: 0.14, rTop: 0.14, crown: 0.04, topTuck: 0.10, bulge: 0.02 },
      { z: hl,        hw: hw * 0.72, yBot: 0.46, yTop: 0.96, rBot: 0.12, rTop: 0.12, crown: 0.03, topTuck: 0.10, bulge: 0.01 },
    ], 2), roundedRectProfile);
    const cab = new THREE.Mesh(ambCabGeom, whiteMat);
    cab.castShadow = true;
    root.add(cab);

    const redStripe = new THREE.Mesh(new THREE.BoxGeometry(dims.w + 0.03, 0.20, dims.l - 0.36), redMat);
    redStripe.position.set(0, 1.02, -0.08);
    root.add(redStripe);

    const barRed = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.22), new THREE.MeshBasicMaterial({ color: 0xff2a38 }));
    barRed.position.set(0.32, 2.38, hl - 1.24);
    root.add(barRed);
    const barBlue = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.22), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    barBlue.position.set(-0.32, 2.38, hl - 1.24);
    root.add(barBlue);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(dims.w - 0.36, 0.56, 0.12), glassMat);
    windshield.position.set(0, 1.48, hl - 0.46);
    windshield.rotation.x = -0.44;
    root.add(windshield);
  }

  // Headlights & Taillights
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff8e1 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xe11d48 });
  for (const side of [-1, 1]) {
    const hlMesh = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.14, 0.06), headMat);
    hlMesh.position.set(side * (dims.w * 0.32), 0.74, hl - 0.02);
    root.add(hlMesh);
    const tlMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.06), tailMat);
    tlMesh.position.set(side * (dims.w * 0.34), 0.80, -hl + 0.02);
    root.add(tlMesh);
  }

  // Smooth Curved-Shoulder Wheels + Sculpted Fender Arches
  const wheelR = type === 'bus' ? 0.44 : 0.36;
  const wg = getCachedWheelGeoms(wheelR, 0.25);
  const wx = dims.w * 0.46;
  const wz = dims.l * 0.32;
  for (const [x, z] of [[wx, wz], [-wx, wz], [wx, -wz], [-wx, -wz]]) {
    const arch = new THREE.Mesh(wg.wheelArch, bumperMat);
    arch.position.set(Math.sign(x) * (hw - 0.01), wheelR + 0.02, z);
    root.add(arch);
    const w = new THREE.Mesh(wg.tireOuter, wheelMat);
    w.position.set(x, wheelR, z);
    w.castShadow = true;
    root.add(w);
    for (const sOff of [-wg.shOff, wg.shOff]) {
      const sh = new THREE.Mesh(wg.tireShoulder, wheelMat);
      sh.position.set(x + sOff, wheelR, z);
      root.add(sh);
    }
    const r = new THREE.Mesh(wg.rimBarrel, rimMat);
    r.position.set(x, wheelR, z);
    root.add(r);
  }

  return root;
}

function createVenueObstacleMesh(obs) {
  const g = new THREE.Group();
  g.position.set(obs.x, 0, obs.z);
  g.rotation.y = obs.yaw || 0;

  if (obs.kind === 'sidewalk') {
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(obs.w, 0.24, obs.l),
      new THREE.MeshStandardMaterial({ color: 0xb8c0cb, roughness: 0.88 })
    );
    slab.position.y = 0.12;
    slab.receiveShadow = true;
    g.add(slab);
    return g;
  }

  if (obs.kind === 'planter') {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(obs.w, 0.48, obs.l),
      new THREE.MeshStandardMaterial({ color: 0x8d95a0, roughness: 0.9 })
    );
    box.position.y = 0.24;
    box.castShadow = true;
    box.receiveShadow = true;
    g.add(box);

    const soil = new THREE.Mesh(
      new THREE.BoxGeometry(obs.w - 0.24, 0.08, obs.l - 0.24),
      new THREE.MeshStandardMaterial({ color: 0x3b2c20, roughness: 0.95 })
    );
    soil.position.y = 0.47;
    g.add(soil);

    const bushMat = new THREE.MeshStandardMaterial({ color: 0x2f7a4f, roughness: 0.85 });
    const count = Math.max(2, Math.round(obs.l / 1.5));
    for (let i = 0; i < count; i++) {
      const bz = -obs.l * 0.34 + (i / Math.max(1, count - 1)) * obs.l * 0.68;
      const bush = new THREE.Mesh(new THREE.SphereGeometry(Math.min(obs.w * 0.42, 0.72), 9, 7), bushMat);
      bush.position.set(0, 0.82, count === 1 ? 0 : bz);
      bush.castShadow = true;
      g.add(bush);
    }
    addSimpleTree(g, 0, 0, 0.88);
    return g;
  }

  if (obs.kind === 'cart_corral') {
    const railMat = new THREE.MeshStandardMaterial({ color: 0xd9383a, metalness: 0.65, roughness: 0.3 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(obs.w, 0.1, obs.l), new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.8 }));
    base.position.y = 0.05;
    g.add(base);
    for (const sx of [-obs.w * 0.46, obs.w * 0.46]) {
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, obs.l), railMat);
      topRail.position.set(sx, 0.92, 0);
      g.add(topRail);
      for (const sz of [-obs.l * 0.45, 0, obs.l * 0.45]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.95, 0.08), railMat);
        post.position.set(sx, 0.48, sz);
        g.add(post);
      }
    }
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(obs.w * 0.9, 0.42, 0.08),
      new THREE.MeshBasicMaterial({ map: createSignTexture('CARTS', '', '#1e293b', '#facc15') })
    );
    signBoard.position.set(0, 1.35, obs.l * 0.46);
    g.add(signBoard);
    return g;
  }

  if (obs.kind === 'cone') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.46), new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.85 }));
    base.position.y = 0.03;
    g.add(base);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.20, 0.72, 12), new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 }));
    cone.position.y = 0.40;
    cone.castShadow = true;
    g.add(cone);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.15, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    band.position.y = 0.46;
    g.add(band);
    return g;
  }

  if (obs.kind === 'bollard') {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.95, 12), new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.4, roughness: 0.35 }));
    post.position.y = 0.48;
    post.castShadow = true;
    g.add(post);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.14, 12), new THREE.MeshBasicMaterial({ color: 0x0ea5e9 }));
    ring.position.y = 0.78;
    g.add(ring);
    return g;
  }

  // Default: concrete jersey barrier
  const barrier = new THREE.Mesh(
    new THREE.BoxGeometry(obs.w, 0.82, obs.l),
    new THREE.MeshStandardMaterial({ map: concretePillarTex, roughness: 0.85 })
  );
  barrier.position.y = 0.41;
  barrier.castShadow = true;
  g.add(barrier);
  return g;
}

// Dynamic Level Group (rebuilt per bay)
const levelGroup = new THREE.Group();
scene.add(levelGroup);

let bayFrameMat = null;
let wheelIndicatorMeshes = [];
let playerCarObj = null;

function applyCarSpecsToState(spec) {
  const s = spec || CARS[0];
  state.car.width = s.width || 1.94;
  state.car.length = s.length || 4.46;
  state.car.wheelbase = s.wheelbase || 2.72;
  state.car.track = s.track || 1.72;
  state.car.wheelRadius = s.wheelRadius || 0.34;
  state.car.maxFwdKmh = s.maxFwdKmh || 25;
  state.car.maxRevKmh = s.maxRevKmh || 12;
  state.car.accel = s.accel || 4.6;
  state.car.maxSteerDeg = s.maxSteerDeg || 36;
  state.car.camDist = s.camDist || 6.4;
  state.car.seatY = s.seatY || 1.18;
  state.car.seatZ = s.seatZ ?? -0.05;
  state.car.hoodY = s.hoodY || 1.32;
  state.car.hoodZ = s.hoodZ ?? 0.42;
  state.car.enginePitch = s.enginePitch || 1.0;
  state.camera.defaultPitch = s.camPitch || 18;
}

function rebuildPlayerCarMesh() {
  const spec = getSelectedCar();
  applyCarSpecsToState(spec);
  if (playerCarObj) scene.remove(playerCarObj.root);
  playerCarObj = createVehicleChassisModel(spec, true);
  scene.add(playerCarObj.root);
  snapChaseCamera();
}

function buildLevelGeometry(lvl) {
  buildVenueEnvironment(lvl.venue || 'garage');

  while (levelGroup.children.length > 0) {
    levelGroup.remove(levelGroup.children[0]);
  }
  wheelIndicatorMeshes = [];

  // Concrete Hazard Pillars
  const pillarMat = new THREE.MeshStandardMaterial({
    map: concretePillarTex,
    roughness: 0.85,
    metalness: 0.05,
  });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x343a44, roughness: 0.9 });

  for (const p of lvl.pillars || []) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(p.w, GARAGE_HEIGHT, p.l), pillarMat);
    col.position.set(p.x, GARAGE_HEIGHT * 0.5, p.z);
    col.castShadow = true;
    col.receiveShadow = true;
    levelGroup.add(col);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(p.w + 0.14, 0.22, p.l + 0.14), curbMat);
    plinth.position.set(p.x, 0.11, p.z);
    plinth.receiveShadow = true;
    levelGroup.add(plinth);
  }

  // Painted Neighbor Parking Stalls (authentic Mall/School/Street/Hospital/Airport rows)
  const stallTex = lvl.venue === 'school' ? decorStallYellowTex : decorStallWhiteTex;
  for (const st of lvl.decorStalls || []) {
    const stMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(st.w, st.l),
      new THREE.MeshBasicMaterial({ map: stallTex, transparent: true, depthWrite: false })
    );
    stMesh.rotation.x = -Math.PI / 2;
    stMesh.rotation.z = st.yaw || 0;
    stMesh.position.set(st.x, 0.011, st.z);
    levelGroup.add(stMesh);
  }

  // Venue Props & Collidable Obstacles (Sidewalks, Planters, Cart Corrals, Cones, Bollards, Barriers)
  for (const obs of lvl.obstacles || []) {
    levelGroup.add(createVenueObstacleMesh(obs));
  }

  // Sculpted 3D Parked Obstacle Vehicles (Coupes, SUVs, School Bus, Medical Ambulance)
  for (const pc of lvl.parkedCars || []) {
    const vehRoot = createObstacleVehicleModel(pc);
    vehRoot.position.set(pc.x, 0, pc.z);
    vehRoot.rotation.y = pc.yaw;
    levelGroup.add(vehRoot);
  }

  // Painted Target Parking Bay Decal + Live Reactive Glowing Frame
  const bay = lvl.bay;
  const bayGroup = new THREE.Group();
  bayGroup.position.set(bay.x, 0.016, bay.z);
  bayGroup.rotation.y = bay.yaw;

  const dirMode = lvl.direction || (lvl.requireReverse ? 'reverse' : 'any');
  const decalTex = createBayDecalTexture(bay.label, dirMode, lvl.style, lvl.venue);
  const decal = new THREE.Mesh(
    new THREE.PlaneGeometry(bay.w, bay.l),
    new THREE.MeshBasicMaterial({ map: decalTex, transparent: true, depthWrite: false })
  );
  decal.rotation.x = -Math.PI / 2;
  bayGroup.add(decal);

  bayFrameMat = new THREE.MeshBasicMaterial({
    color: 0xf5be36,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
  });
  const bayFill = new THREE.Mesh(new THREE.PlaneGeometry(bay.w - 0.12, bay.l - 0.12), bayFrameMat);
  bayFill.rotation.x = -Math.PI / 2;
  bayFill.position.y = 0.005;
  bayGroup.add(bayFill);
  levelGroup.add(bayGroup);

  // Live 4-wheel indicator dots (visible in Top-Down Assist mode!)
  for (let i = 0; i < 4; i++) {
    const dot = new THREE.Mesh(
      new THREE.RingGeometry(0.12, 0.22, 16),
      new THREE.MeshBasicMaterial({ color: 0xff4d5a, side: THREE.DoubleSide })
    );
    dot.rotation.x = -Math.PI / 2;
    dot.position.y = 0.04;
    dot.visible = false;
    levelGroup.add(dot);
    wheelIndicatorMeshes.push(dot);
  }
}

// ===========================================================================
// 6. GARAGE SHOWROOM 3D TURNTABLE RENDERER (Lazy-Init on Modal Open)
// ===========================================================================
const turntableCanvas = document.getElementById('turntableCanvas');
let ttRenderer = null;
let ttScene = null;
let ttCam = null;
let turntableGroup = null;
let ttCarObj = null;
let ttInitFailed = false;

function ensureTurntableInitialized() {
  if (ttRenderer || ttInitFailed || !turntableCanvas) return;
  try {
    ttRenderer = new THREE.WebGLRenderer({ canvas: turntableCanvas, antialias: true, alpha: true });
    ttRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    ttRenderer.setSize(turntableCanvas.width || 380, turntableCanvas.height || 230, false);
    ttRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    ttRenderer.toneMappingExposure = 1.3;
    ttRenderer.outputColorSpace = THREE.SRGBColorSpace;

    ttScene = new THREE.Scene();
    const ttEnv = buildGarageEnvMap(ttRenderer);
    if (ttEnv) ttScene.environment = ttEnv;
    ttCam = new THREE.PerspectiveCamera(36, (turntableCanvas.width || 380) / (turntableCanvas.height || 230), 0.1, 40);
    ttCam.position.set(0, 1.85, -5.6);
    ttCam.lookAt(0, 0.58, 0);

    ttScene.add(new THREE.HemisphereLight(0xe4f0ff, 0x1f2633, 1.25));
    const ttKey = new THREE.DirectionalLight(0xffffff, 2.35);
    ttKey.position.set(4.2, 6.2, -4.2);
    ttScene.add(ttKey);
    const ttFill = new THREE.DirectionalLight(0xcbe2ff, 1.15);
    ttFill.position.set(-4.5, 3.8, -3.5);
    ttScene.add(ttFill);
    const ttRim = new THREE.PointLight(0xff3848, 12, 16);
    ttRim.position.set(-3.8, 2.3, 3.4);
    ttScene.add(ttRim);

    turntableGroup = new THREE.Group();
    ttScene.add(turntableGroup);

    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(3.05, 3.18, 0.12, 56),
      new THREE.MeshStandardMaterial({ color: 0x1b202a, metalness: 0.76, roughness: 0.24 })
    );
    disc.position.y = -0.06;
    turntableGroup.add(disc);

    const discRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.06, 0.032, 12, 72),
      new THREE.MeshBasicMaterial({ color: 0xd91e2b })
    );
    discRing.rotation.x = Math.PI / 2;
    discRing.position.y = 0.01;
    turntableGroup.add(discRing);
  } catch (err) {
    ttInitFailed = true;
    console.warn('[R.E.A.R.] Showroom turntable WebGL unavailable:', err);
  }
}

function setTurntableCar(carSpec) {
  ensureTurntableInitialized();
  if (!turntableGroup) return;
  if (ttCarObj) turntableGroup.remove(ttCarObj.root);
  ttCarObj = createVehicleChassisModel(carSpec, true);
  turntableGroup.add(ttCarObj.root);
  if (ttCam) {
    ttCam.position.set(0, carSpec.ttY || 1.85, -(carSpec.ttDist || 5.6));
    ttCam.lookAt(0, carSpec.ttLookY || 0.58, 0);
  }
}

// ===========================================================================
// 7. SIMULATION STATE & DOM REFERENCES
// ===========================================================================
const CAMERA_MODES = ['CHASE', 'HOOD', 'COCKPIT', 'TOP-DOWN'];

const state = {
  levelIndex: 0,
  levelState: 'PLAYING',
  maxAllowedCollisions: 3,
  collisions: 0,
  lastCollisionTime: -10,
  shakeMag: 0,

  car: {
    x: 0,
    z: 0,
    yaw: 0, // Three.js rotation.y: 0 = +Z forward, decreasing yaw turns RIGHT (-X)
    speedMs: 0,
    steerAngleDeg: 0, // + = steer RIGHT
    wheelSpinRad: 0,
    gear: 'D',
    length: 4.46,
    width: 1.94,
    wheelbase: 2.72,
    track: 1.72,
    wheelRadius: 0.34,
    maxFwdKmh: 26,
    maxRevKmh: 13,
    accel: 4.8,
    maxSteerDeg: 36,
    camDist: 6.4,
    seatY: 1.18,
    seatZ: -0.05,
    hoodY: 1.32,
    hoodZ: 0.42,
    enginePitch: 1.05,
    brakeActive: false,
    throttleInput: 0,
    brakeInput: 0,
    steerInput: 0,
  },

  lights: {
    headlights: true,
    leftSignal: false,
    rightSignal: false,
    hazards: false,
    blinkTimer: 0,
    blinkOn: false,
    wasSteeringIntoSignal: false,
  },

  parking: {
    wheelsInside: 0,
    angleErrorDeg: 99,
    aligned: false,
    stopped: false,
    holdTimer: 0,
    holdProgress: 0,
  },

  camera: {
    modeIndex: 0,
    orbitYaw: 0,
    orbitPitch: 18,
    defaultPitch: 18,
    lastOrbitTime: -10,
    isDraggingOrbit: false,
    lastDragX: 0,
    lastDragY: 0,
    smoothX: 0,
    smoothY: 3.2,
    smoothZ: -15,
    frameCount: 0,
    forceMirrorRender: true,
  },

  keys: Object.create(null),
  uiGasPressed: false,
  uiBrakePressed: false,
  wheelHeld: false,
  wheelAngleDeg: 0,
  wheelPrevPointerAngle: 0,

  garageOpen: false,
  garageCarBrowseIndex: 0,
  garageVenueFilter: 'all',
  authOpen: true,
  accountOpen: false,
  helpOpen: false,
  settingsOpen: false,
  homePaused: false,
};

const els = {
  cockpitOverlay: document.getElementById('cockpitOverlay'),
  mirrorLeftBox: document.getElementById('mirrorLeftBox'),
  mirrorCenterBox: document.getElementById('mirrorCenterBox'),
  mirrorRightBox: document.getElementById('mirrorRightBox'),
  levelBadge: document.getElementById('levelBadge'),
  hitsText: document.getElementById('hitsText'),
  coinsHudText: document.getElementById('coinsHudText'),
  telemetryStrip: document.getElementById('telemetryStrip'),
  hudBottom: document.getElementById('hudBottom'),
  chipWheels: document.getElementById('chipWheels'),
  chipAngle: document.getElementById('chipAngle'),
  chipStop: document.getElementById('chipStop'),
  chipMirror: document.getElementById('chipMirror'),
  cameraModeText: document.getElementById('cameraModeText'),
  holdContainer: document.getElementById('holdContainer'),
  holdArc: document.getElementById('holdArc'),
  holdPercent: document.getElementById('holdPercent'),
  holdStatus: document.getElementById('holdStatus'),
  steeringWheel: document.getElementById('steeringWheel'),
  steerDegText: document.getElementById('steerDegText'),
  gearBadge: document.getElementById('gearBadge'),
  speedText: document.getElementById('speedText'),
  speedUnit: document.getElementById('speedUnit'),
  fpsText: document.getElementById('fpsText'),
  bayRuleHint: document.getElementById('bayRuleHint'),
  btnGearP: document.getElementById('btnGearP'),
  btnGearR: document.getElementById('btnGearR'),
  btnGearD: document.getElementById('btnGearD'),
  btnGas: document.getElementById('btnGas'),
  btnBrake: document.getElementById('btnBrake'),
  btnCamera: document.getElementById('btnCamera'),
  btnBgmNext: document.getElementById('btnBgmNext'),
  bgmTrackText: document.getElementById('bgmTrackText'),
  btnMute: document.getElementById('btnMute'),
  btnFullscreen: document.getElementById('btnFullscreen'),
  btnRestartTop: document.getElementById('btnRestartTop'),
  btnHome: document.getElementById('btnHome'),
  btnOpenGarage: document.getElementById('btnOpenGarage'),
  btnSettings: document.getElementById('btnSettings'),
  btnHelp: document.getElementById('btnHelp'),
  btnAccount: document.getElementById('btnAccount'),
  hudAvatar: document.getElementById('hudAvatar'),
  hudDriverName: document.getElementById('hudDriverName'),
  btnHeadlights: document.getElementById('btnHeadlights'),
  btnLeftSig: document.getElementById('btnLeftSig'),
  btnRightSig: document.getElementById('btnRightSig'),
  btnHazards: document.getElementById('btnHazards'),
  winModal: document.getElementById('winModal'),
  winTitle: document.getElementById('winTitle'),
  winStars: document.getElementById('winStars'),
  winReward: document.getElementById('winReward'),
  winStats: document.getElementById('winStats'),
  btnWinNext: document.getElementById('btnWinNext'),
  btnWinRestart: document.getElementById('btnWinRestart'),
  btnWinGarage: document.getElementById('btnWinGarage'),
  btnWinHome: document.getElementById('btnWinHome'),
  failModal: document.getElementById('failModal'),
  failReason: document.getElementById('failReason'),
  btnFailRestart: document.getElementById('btnFailRestart'),
  btnFailGarage: document.getElementById('btnFailGarage'),
  btnFailHome: document.getElementById('btnFailHome'),
  garageModal: document.getElementById('garageModal'),
  garageDriverBadge: document.getElementById('garageDriverBadge'),
  garageCoins: document.getElementById('garageCoins'),
  btnGarageAccount: document.getElementById('btnGarageAccount'),
  carCategoryBadge: document.getElementById('carCategoryBadge'),
  carIndexCounter: document.getElementById('carIndexCounter'),
  carDisplayName: document.getElementById('carDisplayName'),
  carSpecsLabel: document.getElementById('carSpecsLabel'),
  carStatusLabel: document.getElementById('carStatusLabel'),
  btnPrevCar: document.getElementById('btnPrevCar'),
  btnNextCar: document.getElementById('btnNextCar'),
  btnBuySelectCar: document.getElementById('btnBuySelectCar'),
  btnCloseGarage: document.getElementById('btnCloseGarage'),
  btnResetSave: document.getElementById('btnResetSave'),
  venueFilterBar: document.getElementById('venueFilterBar'),
  levelGrid: document.getElementById('levelGrid'),
  helpModal: document.getElementById('helpModal'),
  btnCloseHelp: document.getElementById('btnCloseHelp'),
  homeModal: document.getElementById('homeModal'),
  homeModalTag: document.getElementById('homeModalTag'),
  homeDriverSubtitle: document.getElementById('homeDriverSubtitle'),
  homeLevelName: document.getElementById('homeLevelName'),
  homeVehicleName: document.getElementById('homeVehicleName'),
  homeStatHits: document.getElementById('homeStatHits'),
  homeStatCoins: document.getElementById('homeStatCoins'),
  homeStatStars: document.getElementById('homeStatStars'),
  homeStatDrive: document.getElementById('homeStatDrive'),
  btnCloseHomeTop: document.getElementById('btnCloseHomeTop'),
  btnHomeResume: document.getElementById('btnHomeResume'),
  btnHomeRestart: document.getElementById('btnHomeRestart'),
  btnHomeGarage: document.getElementById('btnHomeGarage'),
  btnHomeSettings: document.getElementById('btnHomeSettings'),
  btnHomeAccount: document.getElementById('btnHomeAccount'),
  btnHomeHelp: document.getElementById('btnHomeHelp'),
  btnHomeMute: document.getElementById('btnHomeMute'),
  btnHomeLogout: document.getElementById('btnHomeLogout'),
  settingsModal: document.getElementById('settingsModal'),
  btnCloseSettingsTop: document.getElementById('btnCloseSettingsTop'),
  btnCloseSettings: document.getElementById('btnCloseSettings'),
  btnSettingsReset: document.getElementById('btnSettingsReset'),
  btnSettingsControls: document.getElementById('btnSettingsControls'),
  setMasterMuteBtn: document.getElementById('setMasterMuteBtn'),
  setBgmVol: document.getElementById('setBgmVol'),
  setBgmVolVal: document.getElementById('setBgmVolVal'),
  setSfxVol: document.getElementById('setSfxVol'),
  setSfxVolVal: document.getElementById('setSfxVolVal'),
  setReverseBeepBtn: document.getElementById('setReverseBeepBtn'),
  setSteerSens: document.getElementById('setSteerSens'),
  setSteerSensVal: document.getElementById('setSteerSensVal'),
  setControlLayoutGroup: document.getElementById('setControlLayoutGroup'),
  setSpeedUnitGroup: document.getElementById('setSpeedUnitGroup'),
  setAutoRecenterBtn: document.getElementById('setAutoRecenterBtn'),
  setGraphicsGroup: document.getElementById('setGraphicsGroup'),
  setShowFpsBtn: document.getElementById('setShowFpsBtn'),
  setShowTelemetryBtn: document.getElementById('setShowTelemetryBtn'),
  authModal: document.getElementById('authModal'),
  btnAuthCancel: document.getElementById('btnAuthCancel'),
  tabGooglePlay: document.getElementById('tabGooglePlay'),
  tabSignIn: document.getElementById('tabSignIn'),
  tabSignUp: document.getElementById('tabSignUp'),
  authMessage: document.getElementById('authMessage'),
  savedAccountsBox: document.getElementById('savedAccountsBox'),
  savedAccountsList: document.getElementById('savedAccountsList'),
  authForm: document.getElementById('authForm'),
  characterNameGroup: document.getElementById('characterNameGroup'),
  authCharacterName: document.getElementById('authCharacterName'),
  emailFieldLabel: document.getElementById('emailFieldLabel'),
  authEmail: document.getElementById('authEmail'),
  passwordGroup: document.getElementById('passwordGroup'),
  authPassword: document.getElementById('authPassword'),
  btnTogglePass: document.getElementById('btnTogglePass'),
  confirmPassGroup: document.getElementById('confirmPassGroup'),
  authConfirmPassword: document.getElementById('authConfirmPassword'),
  authRemember: document.getElementById('authRemember'),
  carryLegacyGroup: document.getElementById('carryLegacyGroup'),
  authCarryLegacy: document.getElementById('authCarryLegacy'),
  btnAuthSubmit: document.getElementById('btnAuthSubmit'),
  authFooterNote: document.getElementById('authFooterNote'),
  accountModal: document.getElementById('accountModal'),
  accountAvatar: document.getElementById('accountAvatar'),
  accountTypeBadge: document.getElementById('accountTypeBadge'),
  accountName: document.getElementById('accountName'),
  accountMeta: document.getElementById('accountMeta'),
  accountSyncStatus: document.getElementById('accountSyncStatus'),
  btnRenameToggle: document.getElementById('btnRenameToggle'),
  renameCharacterForm: document.getElementById('renameCharacterForm'),
  renameCharacterInput: document.getElementById('renameCharacterInput'),
  btnRenameSave: document.getElementById('btnRenameSave'),
  btnRenameCancel: document.getElementById('btnRenameCancel'),
  renameMessage: document.getElementById('renameMessage'),
  accStatCoins: document.getElementById('accStatCoins'),
  accStatStars: document.getElementById('accStatStars'),
  accStatCars: document.getElementById('accStatCars'),
  accStatBays: document.getElementById('accStatBays'),
  btnAccountGarage: document.getElementById('btnAccountGarage'),
  btnAccountResume: document.getElementById('btnAccountResume'),
  btnAccountSwitch: document.getElementById('btnAccountSwitch'),
  btnLogout: document.getElementById('btnLogout'),
};

function getCurrentLevel() {
  return LEVELS[state.levelIndex] || LEVELS[0];
}

function isSimulationPaused() {
  return !!(state.homePaused || state.garageOpen || state.authOpen || state.accountOpen || state.helpOpen || state.settingsOpen);
}

// ===========================================================================
// 8. LEVEL CONTROL, COLLISION SAT & PARKING VALIDATION
// ===========================================================================
function loadLevel(index) {
  state.levelIndex = ((index % LEVELS.length) + LEVELS.length) % LEVELS.length;
  const lvl = getCurrentLevel();

  state.levelState = 'PLAYING';
  state.collisions = 0;
  state.lastCollisionTime = -10;
  state.shakeMag = 0;

  state.car.x = lvl.start.x;
  state.car.z = lvl.start.z;
  state.car.yaw = lvl.start.yaw;
  state.car.speedMs = 0;
  state.car.steerAngleDeg = 0;
  state.car.gear = 'D';
  state.car.brakeActive = false;
  state.wheelAngleDeg = 0;

  state.parking.wheelsInside = 0;
  state.parking.holdTimer = 0;
  state.parking.holdProgress = 0;

  state.camera.orbitYaw = 0;
  state.camera.orbitPitch = state.camera.defaultPitch;
  state.camera.forceMirrorRender = true;

  buildLevelGeometry(lvl);
  rebuildPlayerCarMesh();
  snapChaseCamera();

  els.winModal.classList.add('hidden');
  els.failModal.classList.add('hidden');
  els.holdContainer.classList.add('hidden');
  closeHomeMenu(false);

  const numStr = String(lvl.number).padStart(2, '0');
  const dirMode = lvl.direction || (lvl.requireReverse ? 'reverse' : 'any');
  els.levelBadge.textContent = `${numStr} · ${lvl.shortRule}`;
  els.bayRuleHint.textContent = dirMode === 'reverse'
    ? `${lvl.style} · REVERSE · ±10° · ≤0.5 KM/H`
    : dirMode === 'forward'
      ? `${lvl.style} · NOSE-IN · ±10° · ≤0.5 KM/H`
      : `${lvl.style} · ±10° · ≤0.5 KM/H · 1.5s`;

  syncGearUI();
  syncHUDStatic();
}

function clampCameraInsideGarage(x, y, z) {
  const lvl = getCurrentLevel();
  const meta = VENUE_META[lvl.venue] || VENUE_META.garage;
  const maxY = meta.indoor ? GARAGE_HEIGHT - 0.45 : 11.5;
  return {
    x: Math.max(-(GARAGE_HALF_W - 0.8), Math.min(GARAGE_HALF_W - 0.8, x)),
    y: Math.max(0.85, Math.min(maxY, y)),
    z: Math.max(-(GARAGE_HALF_L - 0.8), Math.min(GARAGE_HALF_L - 0.8, z)),
  };
}

function snapChaseCamera() {
  const c = state.car;
  const dist = c.camDist || 6.4;
  const pitchRad = (state.camera.orbitPitch * Math.PI) / 180;
  const yaw = c.yaw - (state.camera.orbitYaw * Math.PI) / 180;
  const horiz = Math.cos(pitchRad) * dist;
  const clamped = clampCameraInsideGarage(
    c.x - Math.sin(yaw) * horiz,
    1.15 + Math.sin(pitchRad) * dist,
    c.z - Math.cos(yaw) * horiz
  );
  state.camera.smoothX = clamped.x;
  state.camera.smoothY = clamped.y;
  state.camera.smoothZ = clamped.z;
}

function setGear(g) {
  if (state.levelState !== 'PLAYING' || isSimulationPaused() || state.car.gear === g) return;
  state.car.gear = g;
  sound.playGearClick();
  syncGearUI();
}

function syncGearUI() {
  const g = state.car.gear;
  els.gearBadge.textContent = g;
  els.btnGearP.classList.toggle('active', g === 'P');
  els.btnGearR.classList.toggle('active', g === 'R');
  els.btnGearD.classList.toggle('active', g === 'D');
}

function setCameraMode(idx) {
  state.camera.modeIndex = ((idx % CAMERA_MODES.length) + CAMERA_MODES.length) % CAMERA_MODES.length;
  const mode = CAMERA_MODES[state.camera.modeIndex];
  els.cameraModeText.textContent = mode;

  const isCockpit = mode === 'COCKPIT';
  els.cockpitOverlay.classList.toggle('hidden', !isCockpit);
  els.chipMirror.textContent = isCockpit ? 'MIRRORS: 30 FPS' : 'MIRRORS: OFF';
  els.chipMirror.classList.toggle('active', isCockpit);

  if (isCockpit) {
    state.camera.forceMirrorRender = true;
    state.camera.frameCount = 0;
  }
  if (mode === 'CHASE') {
    state.camera.orbitYaw = 0;
    state.camera.orbitPitch = state.camera.defaultPitch;
  }
}

function syncHUDStatic() {
  els.hitsText.textContent = `${state.collisions} / ${state.maxAllowedCollisions}`;
  els.hitsText.classList.toggle('warn', state.collisions >= 2);
  els.coinsHudText.textContent = String(saveData.coins);
  els.btnMute.textContent = sound.muted ? '🔇' : '🔊';
  if (els.bgmTrackText) {
    const tr = sound.getCurrentTrack();
    els.bgmTrackText.textContent = tr.short;
    if (els.btnBgmNext) els.btnBgmNext.title = `BGM: ${tr.title} — Click or press N for next track`;
  }
  els.btnHeadlights.classList.toggle('active', state.lights.headlights);
  syncAccountUI();
  syncSettingsUI();
  syncHomeUI();
}

// Local-to-world transform matching Three.js Object3D.rotation.y = yaw:
// local +X (left)  -> (cos(yaw), -sin(yaw))
// local +Z (front) -> (sin(yaw),  cos(yaw))
function localToWorldXZ(cx, cz, yaw, lx, lz) {
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  return {
    x: cx + lx * cos + lz * sin,
    z: cz - lx * sin + lz * cos,
  };
}

function getBoxCorners(x, z, yaw, w, l) {
  const hw = w * 0.5;
  const hl = l * 0.5;
  return [
    localToWorldXZ(x, z, yaw, -hw,  hl),
    localToWorldXZ(x, z, yaw,  hw,  hl),
    localToWorldXZ(x, z, yaw,  hw, -hl),
    localToWorldXZ(x, z, yaw, -hw, -hl),
  ];
}

function getCarWheelWorldPositions() {
  const c = state.car;
  const hx = c.track * 0.5;
  const hz = c.wheelbase * 0.5;
  return [
    localToWorldXZ(c.x, c.z, c.yaw,  hx,  hz), // FL
    localToWorldXZ(c.x, c.z, c.yaw, -hx,  hz), // FR
    localToWorldXZ(c.x, c.z, c.yaw,  hx, -hz), // RL
    localToWorldXZ(c.x, c.z, c.yaw, -hx, -hz), // RR
  ];
}

function satOverlap(polyA, polyB) {
  let minOverlap = Infinity;
  let bestAxis = null;
  const polys = [polyA, polyB];

  for (let p = 0; p < 2; p++) {
    const poly = polys[p];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      let ax = -(b.z - a.z);
      let az = b.x - a.x;
      const len = Math.hypot(ax, az);
      if (len < 1e-6) continue;
      ax /= len; az /= len;

      let minA = Infinity, maxA = -Infinity;
      for (const pt of polyA) {
        const proj = pt.x * ax + pt.z * az;
        if (proj < minA) minA = proj;
        if (proj > maxA) maxA = proj;
      }
      let minB = Infinity, maxB = -Infinity;
      for (const pt of polyB) {
        const proj = pt.x * ax + pt.z * az;
        if (proj < minB) minB = proj;
        if (proj > maxB) maxB = proj;
      }

      const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
      if (overlap <= 0) return null;
      if (overlap < minOverlap) {
        minOverlap = overlap;
        bestAxis = { x: ax, z: az };
      }
    }
  }

  const cA = { x: (polyA[0].x + polyA[2].x) * 0.5, z: (polyA[0].z + polyA[2].z) * 0.5 };
  const cB = { x: (polyB[0].x + polyB[2].x) * 0.5, z: (polyB[0].z + polyB[2].z) * 0.5 };
  if ((cA.x - cB.x) * bestAxis.x + (cA.z - cB.z) * bestAxis.z < 0) {
    bestAxis.x = -bestAxis.x;
    bestAxis.z = -bestAxis.z;
  }
  return { x: bestAxis.x * minOverlap, z: bestAxis.z * minOverlap };
}

function recordCollision(nowSec, impactSpeedMs) {
  if (state.levelState !== 'PLAYING') return;
  if (nowSec - state.lastCollisionTime < 0.75) return;

  state.lastCollisionTime = nowSec;
  state.collisions++;
  state.shakeMag = Math.min(0.28, 0.08 + impactSpeedMs * 0.04);
  sound.playCollision(impactSpeedMs / 5.5);
  syncHUDStatic();

  if (state.collisions >= state.maxAllowedCollisions) {
    state.levelState = 'FAILED';
    state.car.speedMs = 0;
    els.failReason.textContent = `Too many collisions (${state.collisions} / ${state.maxAllowedCollisions})`;
    els.failModal.classList.remove('hidden');
  }
}

function normalizeAngleDeg(deg) {
  return ((deg + 180) % 360 + 360) % 360 - 180;
}

function evaluateParkingZone(dt) {
  const lvl = getCurrentLevel();
  const bay = lvl.bay;
  const wheels = getCarWheelWorldPositions();
  const sin = Math.sin(bay.yaw);
  const cos = Math.cos(bay.yaw);
  const hw = bay.w * 0.5;
  const hl = bay.l * 0.5;

  const isTopDown = CAMERA_MODES[state.camera.modeIndex] === 'TOP-DOWN';
  let inside = 0;

  wheels.forEach((w, idx) => {
    const dx = w.x - bay.x;
    const dz = w.z - bay.z;
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    const ok = Math.abs(lx) <= hw && Math.abs(lz) <= hl;
    if (ok) inside++;

    const dot = wheelIndicatorMeshes[idx];
    if (dot) {
      dot.visible = isTopDown;
      dot.position.set(w.x, 0.05, w.z);
      dot.material.color.setHex(ok ? 0x22f59a : 0xff4554);
    }
  });

  const carYawDeg = (state.car.yaw * 180) / Math.PI;
  const bayYawDeg = (bay.yaw * 180) / Math.PI;
  const fwdErr = Math.abs(normalizeAngleDeg(carYawDeg - bayYawDeg));
  const revErr = Math.abs(normalizeAngleDeg(carYawDeg - (bayYawDeg + 180)));

  const dirMode = lvl.direction || (lvl.requireReverse ? 'reverse' : 'any');
  const angleErr = dirMode === 'reverse'
    ? revErr
    : dirMode === 'forward'
      ? fwdErr
      : Math.min(fwdErr, revErr);
  const speedKmh = Math.abs(state.car.speedMs) * 3.6;

  const allWheels = inside === 4;
  const aligned = angleErr <= 10.0;
  const stopped = speedKmh <= 0.5;

  state.parking.wheelsInside = inside;
  state.parking.angleErrorDeg = angleErr;
  state.parking.aligned = aligned;
  state.parking.stopped = stopped;

  if (state.levelState === 'PLAYING') {
    if (allWheels && aligned && stopped) {
      state.parking.holdTimer += dt;
      state.parking.holdProgress = Math.min(1, state.parking.holdTimer / 1.5);
      if (state.parking.holdTimer >= 1.5) completeParking();
    } else {
      state.parking.holdTimer = Math.max(0, state.parking.holdTimer - dt * 2.0);
      state.parking.holdProgress = Math.min(1, state.parking.holdTimer / 1.5);
    }
  }

  // Update bay floor reactive highlight
  if (bayFrameMat) {
    if (state.levelState === 'WON') {
      bayFrameMat.color.setHex(0x14ebb0);
      bayFrameMat.opacity = 0.34;
    } else if (state.parking.holdProgress > 0.01) {
      bayFrameMat.color.setHex(0x22e388);
      bayFrameMat.opacity = 0.28;
    } else {
      bayFrameMat.color.setHex(0xf5be36);
      bayFrameMat.opacity = 0.14;
    }
  }

  // Update HUD Telemetry & Radial 360 Progress Ring
  els.chipWheels.textContent = `WHEELS ${inside}/4`;
  els.chipWheels.classList.toggle('ok', allWheels);
  els.chipAngle.textContent = `ANGLE ${angleErr.toFixed(1)}°`;
  els.chipAngle.classList.toggle('ok', aligned);
  const displaySpeed = settings.speedUnit === 'mph' ? speedKmh * 0.621371 : speedKmh;
  els.chipStop.textContent = `SPEED ${displaySpeed.toFixed(1)}`;
  els.chipStop.classList.toggle('ok', stopped);

  const p = state.parking.holdProgress;
  if (p > 0.005 && state.levelState === 'PLAYING') {
    els.holdContainer.classList.remove('hidden');
    els.holdArc.style.strokeDashoffset = String(314.16 * (1 - p));
    els.holdPercent.textContent = `${Math.round(p * 100)}%`;
    els.holdStatus.textContent = p >= 1 ? 'PARKED!' : 'HOLD STEADY';
  } else {
    els.holdContainer.classList.add('hidden');
  }
}

function completeParking() {
  state.levelState = 'WON';
  state.car.speedMs = 0;

  const stars = state.collisions === 0 ? 3 : state.collisions === 1 ? 2 : 1;
  const coins = 100 + stars * 50;
  const lvl = getCurrentLevel();

  recordLevelComplete(lvl.number, stars, coins);
  sound.playWin();
  syncHUDStatic();

  els.winTitle.textContent = `BAY ${String(lvl.number).padStart(2, '0')} CLEARED`;
  els.winReward.textContent = `+${coins} COINS`;
  els.winStats.textContent = `${state.collisions} Collision${state.collisions === 1 ? '' : 's'} · Alignment ${state.parking.angleErrorDeg.toFixed(1)}°`;

  els.winStars.querySelectorAll('.star').forEach((s, i) => s.classList.toggle('earned', i < stars));
  els.btnWinNext.textContent = state.levelIndex < LEVELS.length - 1 ? 'NEXT BAY' : 'REPLAY TOUR';
  els.winModal.classList.remove('hidden');
}

// ===========================================================================
// 9. PHYSICS STEP & SCENE SYNC
// ===========================================================================
function moveToward(cur, target, maxDelta) {
  if (Math.abs(target - cur) <= maxDelta) return target;
  return cur + Math.sign(target - cur) * maxDelta;
}

function stepSimulation(dt, nowSec) {
  const c = state.car;

  // Freeze vehicle kinematics, wheel return, blinkers & hold timer while paused or in menus
  if (isSimulationPaused()) {
    els.btnGas.classList.toggle('pressed', false);
    els.btnBrake.classList.toggle('pressed', false);
    if (playerCarObj) {
      playerCarObj.root.position.set(c.x, 0, c.z);
      playerCarObj.root.rotation.y = c.yaw;
    }
    sound.update(dt, 0, 0, false, true, c.enginePitch || 1.0);
    return;
  }

  // Smooth steering wheel return-to-center when released
  if (!state.wheelHeld && Math.abs(state.wheelAngleDeg) > 0.1) {
    const step = 540 * dt;
    if (Math.abs(state.wheelAngleDeg) <= step) state.wheelAngleDeg = 0;
    else state.wheelAngleDeg -= Math.sign(state.wheelAngleDeg) * step;
  }

  const kbLeft = state.keys['KeyA'] || state.keys['ArrowLeft'] ? 1 : 0;
  const kbRight = state.keys['KeyD'] || state.keys['ArrowRight'] ? 1 : 0;
  const kbSteer = kbRight - kbLeft; // +1 = steer RIGHT
  const kbGas = state.keys['KeyW'] || state.keys['ArrowUp'] ? 1 : 0;
  const kbBrake = state.keys['KeyS'] || state.keys['ArrowDown'] || state.keys['Space'] ? 1 : 0;

  let steerIn = state.wheelHeld || Math.abs(state.wheelAngleDeg) > 1
    ? state.wheelAngleDeg / 450
    : kbSteer;
  let throttleIn = state.uiGasPressed ? 1 : kbGas;
  let brakeIn = state.uiBrakePressed ? 1 : kbBrake;

  if (!state.wheelHeld && Math.abs(kbSteer) > 0.01) {
    state.wheelAngleDeg += (kbSteer * 450 - state.wheelAngleDeg) * Math.min(1, 9 * settings.steerSensitivity * dt);
  }

  els.steeringWheel.style.transform = `rotate(${state.wheelAngleDeg.toFixed(1)}deg)`;
  els.steerDegText.textContent = `${Math.round(state.wheelAngleDeg)}°`;
  els.btnGas.classList.toggle('pressed', throttleIn > 0.1);
  els.btnBrake.classList.toggle('pressed', brakeIn > 0.1);

  if (state.levelState !== 'PLAYING') {
    throttleIn = 0;
    brakeIn = 1;
    steerIn = 0;
  }

  c.steerInput = steerIn;
  c.throttleInput = throttleIn;
  c.brakeInput = brakeIn;

  // Vehicle-class precision parking physics (Sports, JDM, SUV, AUV, Mini Dump, Big Truck)
  const maxFwdMs = (c.maxFwdKmh || 25) / 3.6;
  const maxRevMs = (c.maxRevKmh || 12) / 3.6;
  const speedNorm = Math.min(1, Math.abs(c.speedMs) / maxFwdMs);
  const targetSteerDeg = steerIn * (c.maxSteerDeg || 36) * (1 - speedNorm * 0.25);
  c.steerAngleDeg += (targetSteerDeg - c.steerAngleDeg) * Math.min(1, 10 * dt);

  if (c.gear === 'P') {
    c.brakeActive = brakeIn > 0.05;
    c.speedMs = moveToward(c.speedMs, 0, 14 * dt);
  } else if (brakeIn > 0.05) {
    c.brakeActive = true;
    c.speedMs = moveToward(c.speedMs, 0, 11 * brakeIn * dt);
  } else if (c.gear === 'D') {
    c.brakeActive = false;
    if (throttleIn > 0.01) {
      if (c.speedMs < -0.15) {
        c.speedMs = moveToward(c.speedMs, 0, 8.5 * dt);
        c.brakeActive = true;
      } else {
        c.speedMs = Math.min(maxFwdMs, c.speedMs + (c.accel || 4.6) * throttleIn * dt);
      }
    } else {
      c.speedMs = moveToward(c.speedMs, 0, 2.0 * dt);
    }
  } else if (c.gear === 'R') {
    c.brakeActive = false;
    if (throttleIn > 0.01) {
      if (c.speedMs > 0.15) {
        c.speedMs = moveToward(c.speedMs, 0, 8.5 * dt);
        c.brakeActive = true;
      } else {
        c.speedMs = Math.max(-maxRevMs, c.speedMs - (c.accel || 4.6) * 0.76 * throttleIn * dt);
      }
    } else {
      c.speedMs = moveToward(c.speedMs, 0, 2.0 * dt);
    }
  }

  // Right-handed Three.js yaw: steering RIGHT (steerAngleDeg > 0) decreases yaw
  const steerRad = (c.steerAngleDeg * Math.PI) / 180;
  const angularVel = (c.speedMs / c.wheelbase) * Math.tan(steerRad);
  c.yaw -= angularVel * dt;
  c.x += Math.sin(c.yaw) * c.speedMs * dt;
  c.z += Math.cos(c.yaw) * c.speedMs * dt;
  c.wheelSpinRad += (c.speedMs / (c.wheelRadius || 0.34)) * dt;

  // Perimeter + Obstacle Collisions
  const prevSpeed = Math.abs(c.speedMs);
  let collided = false;
  const corners = getBoxCorners(c.x, c.z, c.yaw, c.width, c.length);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const pt of corners) {
    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.z < minZ) minZ = pt.z;
    if (pt.z > maxZ) maxZ = pt.z;
  }
  if (minX < -GARAGE_HALF_W) { c.x += (-GARAGE_HALF_W - minX); collided = true; }
  if (maxX > GARAGE_HALF_W) { c.x -= (maxX - GARAGE_HALF_W); collided = true; }
  if (minZ < -GARAGE_HALF_L) { c.z += (-GARAGE_HALF_L - minZ); collided = true; }
  if (maxZ > GARAGE_HALF_L) { c.z -= (maxZ - GARAGE_HALF_L); collided = true; }

  const lvl = getCurrentLevel();
  const carPoly = getBoxCorners(c.x, c.z, c.yaw, c.width, c.length);
  for (const p of lvl.pillars || []) {
    const mtv = satOverlap(carPoly, getBoxCorners(p.x, p.z, 0, p.w + 0.1, p.l + 0.1));
    if (mtv) { c.x += mtv.x; c.z += mtv.z; collided = true; }
  }
  for (const obs of lvl.obstacles || []) {
    const mtv = satOverlap(carPoly, getBoxCorners(obs.x, obs.z, obs.yaw || 0, obs.w, obs.l));
    if (mtv) { c.x += mtv.x; c.z += mtv.z; collided = true; }
  }
  for (const pc of lvl.parkedCars || []) {
    const dims = getVehicleDims(pc.type);
    const mtv = satOverlap(carPoly, getBoxCorners(pc.x, pc.z, pc.yaw, dims.w, dims.l));
    if (mtv) { c.x += mtv.x; c.z += mtv.z; collided = true; }
  }

  if (collided) {
    c.speedMs *= -0.22;
    if (prevSpeed > 0.35) recordCollision(nowSec, prevSpeed);
  }

  // Sync 3D Player Car Transform, Spinning Wheels, Front Knuckles & Emissive Lights
  updateLights(dt);
  if (playerCarObj) {
    playerCarObj.root.position.set(c.x, 0, c.z);
    playerCarObj.root.rotation.y = c.yaw;

    for (const piv of playerCarObj.wheelSteerPivots) {
      piv.rotation.y = -steerRad;
    }
    for (const wm of playerCarObj.wheelSpinMeshes) {
      wm.rotation.x = c.wheelSpinRad;
    }
    if (playerCarObj.cockpitWheelMesh) {
      playerCarObj.cockpitWheelMesh.rotation.z = (state.wheelAngleDeg * Math.PI) / 180;
    }

    const L = playerCarObj.lights;
    const headOn = state.lights.headlights;
    L.headMat.emissiveIntensity = headOn ? 3.5 : 0.08;
    for (const sp of L.headlightSpots) sp.intensity = headOn ? 36 : 0;
    for (const gs of L.glowSprites.head) gs.visible = headOn;

    const brakeOn = c.brakeActive;
    L.brakeMat.emissiveIntensity = brakeOn ? 5.2 : 1.7;
    if (L.brakePointLight) L.brakePointLight.intensity = brakeOn ? 11.5 : 4.5;
    for (const gs of L.glowSprites.tail) {
      gs.material.opacity = brakeOn ? 0.95 : 0.55;
      gs.scale.set(brakeOn ? 1.25 : 0.9, brakeOn ? 0.72 : 0.52, 1);
    }

    L.reverseMat.emissiveIntensity = c.gear === 'R' ? 4.2 : 0.0;
    const leftLit = state.lights.blinkOn && (state.lights.hazards || state.lights.leftSignal);
    const rightLit = state.lights.blinkOn && (state.lights.hazards || state.lights.rightSignal);
    L.leftSigMat.emissiveIntensity = leftLit ? 4.5 : 0.0;
    L.rightSigMat.emissiveIntensity = rightLit ? 4.5 : 0.0;
  }

  // Chase Camera Orbit Auto-Recenter & Smoothing
  if (settings.autoRecenterCam && !state.camera.isDraggingOrbit && nowSec - state.camera.lastOrbitTime > 2.5) {
    const k = 1 - Math.exp(-3.5 * dt);
    state.camera.orbitYaw += (0 - state.camera.orbitYaw) * k;
    state.camera.orbitPitch += (state.camera.defaultPitch - state.camera.orbitPitch) * k;
  }

  const dist = c.camDist || 6.4;
  const pitchRad = (state.camera.orbitPitch * Math.PI) / 180;
  const camYaw = c.yaw - (state.camera.orbitYaw * Math.PI) / 180;
  const horiz = Math.cos(pitchRad) * dist;
  const desired = clampCameraInsideGarage(
    c.x - Math.sin(camYaw) * horiz,
    1.15 + Math.sin(pitchRad) * dist,
    c.z - Math.cos(camYaw) * horiz
  );

  const smoothK = 1 - Math.exp(-8.5 * dt);
  state.camera.smoothX += (desired.x - state.camera.smoothX) * smoothK;
  state.camera.smoothY += (desired.y - state.camera.smoothY) * smoothK;
  state.camera.smoothZ += (desired.z - state.camera.smoothZ) * smoothK;

  if (state.shakeMag > 0.001) state.shakeMag = Math.max(0, state.shakeMag - dt * 1.4);

  evaluateParkingZone(dt);
  const speedScale = settings.speedUnit === 'mph' ? 2.23694 : 3.6;
  els.speedText.textContent = String(Math.round(Math.abs(c.speedMs) * speedScale));

  sound.update(
    dt,
    speedNorm,
    c.gear === 'P' ? 0 : throttleIn,
    c.gear === 'R',
    state.levelState !== 'PLAYING',
    c.enginePitch || 1.0
  );
}

function updateLights(dt) {
  const l = state.lights;
  const s = state.car.steerInput;
  if (!l.hazards) {
    if (l.leftSignal) {
      if (s < -0.35) l.wasSteeringIntoSignal = true;
      else if (l.wasSteeringIntoSignal && Math.abs(s) < 0.08) {
        l.leftSignal = false;
        l.wasSteeringIntoSignal = false;
      }
    } else if (l.rightSignal) {
      if (s > 0.35) l.wasSteeringIntoSignal = true;
      else if (l.wasSteeringIntoSignal && Math.abs(s) < 0.08) {
        l.rightSignal = false;
        l.wasSteeringIntoSignal = false;
      }
    }
  }

  if (l.hazards || l.leftSignal || l.rightSignal) {
    l.blinkTimer += dt;
    if (l.blinkTimer >= 0.45) {
      l.blinkTimer -= 0.45;
      l.blinkOn = !l.blinkOn;
    }
  } else {
    l.blinkTimer = 0;
    l.blinkOn = false;
  }

  els.btnLeftSig.classList.toggle('blink-on', l.blinkOn && (l.hazards || l.leftSignal));
  els.btnRightSig.classList.toggle('blink-on', l.blinkOn && (l.hazards || l.rightSignal));
  els.btnHazards.classList.toggle('blink-on', l.hazards && l.blinkOn);
  els.btnHeadlights.classList.toggle('active', l.headlights);
}

// ===========================================================================
// 10. THREE.JS MULTI-CAMERA RENDER + 30 FPS COCKPIT MIRRORS + TURNTABLE
// ===========================================================================
function resizeIfNeeded() {
  const w = Math.max(1, canvas.clientWidth || window.innerWidth);
  const h = Math.max(1, canvas.clientHeight || window.innerHeight);
  const dpr = getTargetPixelRatio();
  const targetW = Math.floor(w * dpr);
  const targetH = Math.floor(h * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH || Math.abs(mainCamera.aspect - w / h) > 0.001) {
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    mainCamera.aspect = w / h;
    mainCamera.updateProjectionMatrix();
    state.camera.forceMirrorRender = true;
  }
}

function adaptiveFov(baseLandscapeFov) {
  const aspect = mainCamera.aspect || 1;
  if (aspect >= 1.0) return baseLandscapeFov;
  const rad = (baseLandscapeFov * Math.PI) / 180;
  const vFov = 2 * Math.atan(Math.tan(rad * 0.5) / Math.max(0.58, aspect));
  return Math.min(86, Math.max(baseLandscapeFov, (vFov * 180) / Math.PI));
}

function renderMirrorIntoRT(cam, rt, pos, lookTarget) {
  cam.position.copy(pos);
  cam.up.set(0, 1, 0);
  cam.lookAt(lookTarget);
  renderer.setRenderTarget(rt);
  renderer.setScissorTest(false);
  renderer.clear();
  renderer.render(scene, cam);
}

function blitMirrorToDomRect(domEl, rt) {
  const rect = domEl.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;

  const fullW = canvas.clientWidth;
  const fullH = canvas.clientHeight;
  const x = rect.left + 2;
  const y = fullH - rect.bottom + 2;
  const w = Math.max(1, rect.width - 4);
  const h = Math.max(1, rect.height - 4);

  mirrorBlitMat.map = rt.texture;
  renderer.setRenderTarget(null);
  renderer.setScissorTest(true);
  renderer.setViewport(x, y, w, h);
  renderer.setScissor(x, y, w, h);
  renderer.clearDepth();
  renderer.render(mirrorBlitScene, mirrorBlitCam);
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, fullW, fullH);
}

function renderScene(dt) {
  resizeIfNeeded();

  const c = state.car;
  const sin = Math.sin(c.yaw);
  const cos = Math.cos(c.yaw);
  const mode = CAMERA_MODES[state.camera.modeIndex];

  const shakeX = (Math.random() - 0.5) * state.shakeMag;
  const shakeY = (Math.random() - 0.5) * state.shakeMag;

  // 1. Update Main Camera for Active Mode (auto-adapts FOV & framing for Portrait / Landscape)
  if (mode === 'CHASE') {
    mainCamera.fov = adaptiveFov(52);
    mainCamera.updateProjectionMatrix();
    mainCamera.up.set(0, 1, 0);
    mainCamera.position.set(
      state.camera.smoothX + shakeX,
      state.camera.smoothY + shakeY,
      state.camera.smoothZ
    );
    mainCamera.lookAt(c.x + sin * 1.1, Math.min(1.55, (c.seatY || 1.18) * 0.78), c.z + cos * 1.1);
  } else if (mode === 'HOOD') {
    mainCamera.fov = adaptiveFov(58);
    mainCamera.updateProjectionMatrix();
    mainCamera.up.set(0, 1, 0);
    const hoodZ = c.hoodZ ?? 0.42;
    const hoodY = c.hoodY || 1.32;
    const px = c.x + sin * hoodZ + shakeX * 0.35;
    const pz = c.z + cos * hoodZ;
    mainCamera.position.set(px, hoodY + shakeY * 0.35, pz);
    mainCamera.lookAt(px + sin * 12, Math.max(0.75, hoodY - 0.52), pz + cos * 12);
  } else if (mode === 'COCKPIT') {
    mainCamera.fov = adaptiveFov(66);
    mainCamera.updateProjectionMatrix();
    mainCamera.up.set(0, 1, 0);
    const seatX = Math.min(0.42, (c.width || 1.94) * 0.18);
    const seatZ = c.seatZ ?? -0.05;
    const seatY = c.seatY || 1.18;
    const seat = localToWorldXZ(c.x, c.z, c.yaw, seatX, seatZ);
    mainCamera.position.set(seat.x + shakeX * 0.25, seatY + shakeY * 0.25, seat.z);
    mainCamera.lookAt(seat.x + sin * 14, seatY - 0.20, seat.z + cos * 14);
  } else {
    // TOP-DOWN ASSIST
    const topHeight = mainCamera.aspect < 1.0
      ? 22.5 / Math.max(0.68, mainCamera.aspect)
      : 22.5;
    mainCamera.fov = 44;
    mainCamera.updateProjectionMatrix();
    mainCamera.position.set(c.x + sin * 0.8, topHeight, c.z + cos * 0.8);
    mainCamera.up.set(sin, 0, cos);
    mainCamera.lookAt(c.x + sin * 0.8, 0, c.z + cos * 0.8);
  }

  // 2. Render Main Viewport (60 FPS)
  renderer.setRenderTarget(null);
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, canvas.clientWidth, canvas.clientHeight);
  renderer.clear();
  renderer.render(scene, mainCamera);

  // 3. Cockpit Mirrors (Throttled Every 2nd Frame = 30 FPS — MirrorCameraOptimizer parity)
  if (mode === 'COCKPIT') {
    state.camera.frameCount++;
    if (state.camera.forceMirrorRender || state.camera.frameCount % 2 === 0) {
      state.camera.forceMirrorRender = false;
      if (playerCarObj) playerCarObj.root.visible = false;

      const mirY = (c.seatY || 1.18) - 0.14;
      const mirSideX = (c.width || 1.94) * 0.5 + 0.12;
      const rearPos = localToWorldXZ(c.x, c.z, c.yaw, 0, -(c.length || 4.46) * 0.16);
      renderMirrorIntoRT(
        mirrorCenterCam, mirrorCenterRT,
        new THREE.Vector3(rearPos.x, (c.seatY || 1.18) + 0.08, rearPos.z),
        new THREE.Vector3(rearPos.x - sin * 12, Math.max(0.85, mirY - 0.12), rearPos.z - cos * 12)
      );

      const leftPos = localToWorldXZ(c.x, c.z, c.yaw, mirSideX, (c.seatZ ?? -0.05) + 0.45);
      const lYaw = c.yaw + Math.PI + 0.16;
      renderMirrorIntoRT(
        mirrorLeftCam, mirrorLeftRT,
        new THREE.Vector3(leftPos.x, mirY, leftPos.z),
        new THREE.Vector3(leftPos.x + Math.sin(lYaw) * 12, Math.max(0.7, mirY - 0.28), leftPos.z + Math.cos(lYaw) * 12)
      );

      const rightPos = localToWorldXZ(c.x, c.z, c.yaw, -mirSideX, (c.seatZ ?? -0.05) + 0.45);
      const rYaw = c.yaw + Math.PI - 0.16;
      renderMirrorIntoRT(
        mirrorRightCam, mirrorRightRT,
        new THREE.Vector3(rightPos.x, mirY, rightPos.z),
        new THREE.Vector3(rightPos.x + Math.sin(rYaw) * 12, Math.max(0.7, mirY - 0.28), rightPos.z + Math.cos(rYaw) * 12)
      );

      if (playerCarObj) playerCarObj.root.visible = true;
    }

    blitMirrorToDomRect(els.mirrorLeftBox, mirrorLeftRT);
    blitMirrorToDomRect(els.mirrorCenterBox, mirrorCenterRT);
    blitMirrorToDomRect(els.mirrorRightBox, mirrorRightRT);
  }

  // 4. Garage Showroom Rotating 3D Turntable (only when Garage modal open)
  if (state.garageOpen && ttRenderer && turntableGroup && ttScene && ttCam) {
    turntableGroup.rotation.y += 0.55 * dt;
    ttRenderer.render(ttScene, ttCam);
  }
}

// ===========================================================================
// 11. GARAGE MODAL & UI BINDINGS
// ===========================================================================
function openGarage() {
  if (!authState.user) {
    openAuthModal('gplay', false);
    return;
  }
  closeAccountMenu();
  closeSettingsModal();
  closeHomeMenu(false);
  state.garageOpen = true;
  const selIdx = CARS.findIndex((c) => c.id === saveData.selectedCarId);
  state.garageCarBrowseIndex = selIdx >= 0 ? selIdx : 0;
  refreshGarageUI();
  els.garageModal.classList.remove('hidden');
}

function closeGarage() {
  state.garageOpen = false;
  els.garageModal.classList.add('hidden');
}

function refreshGarageUI() {
  if (els.garageDriverBadge) {
    const label = authState.user ? authState.user.characterName.toUpperCase() : 'SIGNED OUT';
    els.garageDriverBadge.textContent = `DRIVER: ${label}`;
  }
  els.garageCoins.textContent = `${saveData.coins} COINS`;
  els.coinsHudText.textContent = String(saveData.coins);

  const car = CARS[state.garageCarBrowseIndex] || CARS[0];
  setTurntableCar(car);

  const unlocked = saveData.unlockedCarIds.includes(car.id);
  const selected = saveData.selectedCarId === car.id;
  const canAfford = saveData.coins >= car.cost;

  if (els.carCategoryBadge) els.carCategoryBadge.textContent = car.category || 'VEHICLE';
  if (els.carIndexCounter) els.carIndexCounter.textContent = `${state.garageCarBrowseIndex + 1} / ${CARS.length}`;
  els.carDisplayName.textContent = car.name;
  if (els.carSpecsLabel) els.carSpecsLabel.textContent = car.specs || '';
  els.carStatusLabel.textContent = selected ? 'EQUIPPED' : unlocked ? 'OWNED' : `COST: ${car.cost} COINS`;
  els.btnBuySelectCar.textContent = selected ? 'SELECTED' : unlocked ? 'SELECT' : `BUY (${car.cost})`;
  els.btnBuySelectCar.disabled = selected || (!unlocked && !canAfford);

  if (els.venueFilterBar && els.venueFilterBar.querySelectorAll) {
    els.venueFilterBar.querySelectorAll('.venue-chip').forEach((btn) => {
      const val = btn.dataset ? btn.dataset.venue : (btn.getAttribute ? btn.getAttribute('data-venue') : '');
      btn.classList.toggle('active', val === state.garageVenueFilter);
    });
  }

  els.levelGrid.innerHTML = '';
  LEVELS.forEach((lvl, idx) => {
    const meta = VENUE_META[lvl.venue] || VENUE_META.garage;
    if (state.garageVenueFilter !== 'all' && meta.filter !== state.garageVenueFilter) return;

    const isUnlocked = lvl.number <= saveData.highestUnlockedLevel;
    const bestStars = saveData.levelStars[lvl.number] || 0;
    const tile = document.createElement('button');
    tile.className = 'level-tile' + (idx === state.levelIndex ? ' current' : '');
    tile.disabled = !isUnlocked;
    const starStr = isUnlocked ? '★'.repeat(bestStars) + '☆'.repeat(3 - bestStars) : '🔒 LOCKED';
    const numStr = String(lvl.number).padStart(2, '0');
    tile.innerHTML = `
      <span class="level-tile-badges">
        <span class="venue-pill ${meta.filter}">${meta.tag}</span>
        <span class="level-tile-num">BAY ${numStr}</span>
      </span>
      <span class="level-tile-title">${lvl.title}</span>
      <span class="level-tile-style">${lvl.style}</span>
      <span class="level-tile-stars">${starStr}</span>
    `;
    tile.addEventListener('click', () => {
      closeGarage();
      loadLevel(idx);
    });
    els.levelGrid.appendChild(tile);
  });
}

// ===========================================================================
// 11B. DRIVER LOGIN, CREATE ACCOUNT, PROFILE & LOGOUT MENU
// ===========================================================================
function clearActiveDrivingInputs() {
  for (const k in state.keys) state.keys[k] = false;
  state.uiGasPressed = false;
  state.uiBrakePressed = false;
  state.wheelHeld = false;
  state.camera.isDraggingOrbit = false;
}

function isTextInputFocused() {
  const active = document.activeElement;
  if (!active || !active.tagName) return false;
  const tag = active.tagName.toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

function getTotalEarnedStars(data) {
  let total = 0;
  const map = (data && data.levelStars) || {};
  for (const k of Object.keys(map)) total += Math.max(0, Math.min(3, map[k] | 0));
  return total;
}

function setAuthMessage(text, isError) {
  if (!els.authMessage) return;
  if (!text) {
    els.authMessage.textContent = '';
    els.authMessage.classList.add('hidden');
    els.authMessage.classList.remove('error');
    return;
  }
  els.authMessage.textContent = text;
  els.authMessage.classList.toggle('error', !!isError);
  els.authMessage.classList.remove('hidden');
}

function setRenameMessage(text, isError) {
  if (!els.renameMessage) return;
  if (!text) {
    els.renameMessage.textContent = '';
    els.renameMessage.classList.add('hidden');
    els.renameMessage.classList.remove('error');
    return;
  }
  els.renameMessage.textContent = text;
  els.renameMessage.classList.toggle('error', !!isError);
  els.renameMessage.classList.remove('hidden');
}

function renderSavedAccountChips() {
  if (!els.savedAccountsBox || !els.savedAccountsList) return;
  const store = loadAccountsStore();
  const list = Object.values(store.users).sort((a, b) => (b.lastLoginAt || 0) - (a.lastLoginAt || 0));
  els.savedAccountsList.innerHTML = '';
  if (list.length === 0 || authState.tab === 'signup') {
    els.savedAccountsBox.classList.add('hidden');
    return;
  }
  els.savedAccountsBox.classList.remove('hidden');
  list.slice(0, 6).forEach((acc) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'saved-account-chip';
    const dot = document.createElement('span');
    dot.className = 'saved-chip-dot' + (acc.authProvider === 'google_play' ? '' : ' email');
    const nameSpan = document.createElement('span');
    nameSpan.textContent = acc.characterName;
    const emailSpan = document.createElement('span');
    emailSpan.className = 'saved-chip-email';
    emailSpan.textContent = `(${acc.email})`;
    chip.appendChild(dot);
    chip.appendChild(nameSpan);
    chip.appendChild(emailSpan);
    chip.addEventListener('click', () => {
      const targetTab = acc.authProvider === 'google_play' ? 'gplay' : 'signin';
      setAuthTab(targetTab);
      if (els.authCharacterName) els.authCharacterName.value = acc.characterName;
      if (els.authEmail) els.authEmail.value = acc.email;
      setAuthMessage('', false);
      if (targetTab === 'signin' && els.authPassword && typeof els.authPassword.focus === 'function') {
        els.authPassword.focus();
      }
    });
    els.savedAccountsList.appendChild(chip);
  });
}

function setAuthTab(tab) {
  const validTab = tab === 'signin' || tab === 'signup' ? tab : 'gplay';
  authState.tab = validTab;
  const isGPlay = validTab === 'gplay';
  const isSignIn = validTab === 'signin';
  const isSignUp = validTab === 'signup';

  if (els.tabGooglePlay) {
    els.tabGooglePlay.classList.toggle('active', isGPlay);
    els.tabGooglePlay.setAttribute && els.tabGooglePlay.setAttribute('aria-selected', String(isGPlay));
  }
  if (els.tabSignIn) {
    els.tabSignIn.classList.toggle('active', isSignIn);
    els.tabSignIn.setAttribute && els.tabSignIn.setAttribute('aria-selected', String(isSignIn));
  }
  if (els.tabSignUp) {
    els.tabSignUp.classList.toggle('active', isSignUp);
    els.tabSignUp.setAttribute && els.tabSignUp.setAttribute('aria-selected', String(isSignUp));
  }

  if (els.characterNameGroup) els.characterNameGroup.classList.toggle('hidden', isSignIn);
  if (els.passwordGroup) els.passwordGroup.classList.toggle('hidden', isGPlay);
  if (els.confirmPassGroup) els.confirmPassGroup.classList.toggle('hidden', !isSignUp);

  if (els.emailFieldLabel) {
    els.emailFieldLabel.innerHTML = isGPlay
      ? 'GOOGLE PLAY EMAIL <span class="req-mark">*</span>'
      : 'SIGN-IN EMAIL <span class="req-mark">*</span>';
  }
  if (els.authPassword) {
    els.authPassword.autocomplete = isSignUp ? 'new-password' : 'current-password';
  }
  if (els.btnAuthSubmit) {
    els.btnAuthSubmit.classList.toggle('gplay-btn', isGPlay);
    els.btnAuthSubmit.textContent = isGPlay
      ? '▶ SIGN IN WITH GOOGLE PLAY'
      : isSignUp
        ? 'CREATE DRIVER & PLAY'
        : 'SIGN IN WITH EMAIL';
  }
  if (els.authFooterNote) {
    els.authFooterNote.textContent = isGPlay
      ? 'Google Play email & character name link your saved cars, coins & bay stars for future online cloud sync.'
      : isSignUp
        ? 'Your character name & email are saved with salted encryption and ready for future online cloud sync.'
        : 'Sign in with your registered email & password to load your saved driver garage.';
  }
  if (els.carryLegacyGroup) {
    const showCarry = (isGPlay || isSignUp) && hasAnyProgress(loadSaveForKey(SAVE_KEY, null));
    els.carryLegacyGroup.classList.toggle('hidden', !showCarry);
  }
  setAuthMessage('', false);
  renderSavedAccountChips();
}

function openAuthModal(tab = 'gplay', allowCancel = false, message = '', isError = false) {
  clearActiveDrivingInputs();
  closeGarage();
  closeAccountMenu();
  closeSettingsModal();
  closeHomeMenu(false);
  state.helpOpen = false;
  if (els.helpModal) els.helpModal.classList.add('hidden');

  state.authOpen = true;
  setAuthTab(tab);
  if (els.btnAuthCancel) {
    els.btnAuthCancel.classList.toggle('hidden', !(allowCancel && authState.user));
  }
  if (els.authPassword) {
    els.authPassword.value = '';
    els.authPassword.type = 'password';
  }
  if (els.authConfirmPassword) {
    els.authConfirmPassword.value = '';
    els.authConfirmPassword.type = 'password';
  }
  if (els.btnTogglePass) els.btnTogglePass.textContent = 'SHOW';
  if (message) setAuthMessage(message, isError);
  if (els.authModal) els.authModal.classList.remove('hidden');
}

function closeAuthModal() {
  if (!authState.user) return;
  state.authOpen = false;
  if (els.authModal) els.authModal.classList.add('hidden');
  setAuthMessage('', false);
}

function syncAccountUI() {
  const user = authState.user;
  const isSignedIn = !!user;
  const isGPlay = !!(user && user.authProvider === 'google_play');
  const charName = user ? user.characterName : 'SIGN IN';
  const initials = user ? getDriverInitials(user.characterName) : 'DR';

  if (els.hudAvatar) {
    els.hudAvatar.textContent = initials;
    els.hudAvatar.classList.toggle('guest', !isSignedIn);
  }
  if (els.hudDriverName) {
    els.hudDriverName.textContent = isSignedIn ? charName.toUpperCase() : 'SIGN IN';
  }
  if (els.garageDriverBadge) {
    els.garageDriverBadge.textContent = `DRIVER: ${isSignedIn ? charName.toUpperCase() : 'SIGNED OUT'}`;
  }
  if (els.accountAvatar) {
    els.accountAvatar.textContent = initials;
    els.accountAvatar.classList.toggle('guest', !isSignedIn);
  }
  if (els.accountTypeBadge) {
    els.accountTypeBadge.textContent = isGPlay
      ? '▶ GOOGLE PLAY · ONLINE READY'
      : 'EMAIL DRIVER · ONLINE READY';
  }
  if (els.accountName) {
    els.accountName.textContent = isSignedIn ? charName : 'Not Signed In';
  }
  if (els.accountMeta) {
    els.accountMeta.textContent = isSignedIn
      ? `${user.email} · ID: ${user.playerId}`
      : 'Sign in with Google Play email & character name';
  }
  if (els.accountSyncStatus) {
    els.accountSyncStatus.textContent = isGPlay
      ? '● GOOGLE PLAY LINKED · CLOUD SAVE READY'
      : '● PROGRESS SAVED · ONLINE SYNC READY';
  }
  if (els.accStatCoins) els.accStatCoins.textContent = String(saveData.coins);
  if (els.accStatStars) els.accStatStars.textContent = `${getTotalEarnedStars(saveData)} / ${LEVELS.length * 3} ★`;
  if (els.accStatCars) els.accStatCars.textContent = `${saveData.unlockedCarIds.length} / ${CARS.length}`;
  if (els.accStatBays) els.accStatBays.textContent = `${Math.min(LEVELS.length, saveData.highestUnlockedLevel)} / ${LEVELS.length}`;
}

function openAccountMenu() {
  if (!authState.user) {
    openAuthModal('gplay', false);
    return;
  }
  clearActiveDrivingInputs();
  closeGarage();
  closeSettingsModal();
  closeHomeMenu(false);
  state.helpOpen = false;
  if (els.helpModal) els.helpModal.classList.add('hidden');
  if (els.renameCharacterForm) els.renameCharacterForm.classList.add('hidden');
  setRenameMessage('', false);
  state.accountOpen = true;
  syncAccountUI();
  if (els.accountModal) els.accountModal.classList.remove('hidden');
}

function syncSettingsUI() {
  if (els.setMasterMuteBtn) {
    const soundOn = !sound.muted;
    els.setMasterMuteBtn.classList.toggle('active', soundOn);
    els.setMasterMuteBtn.textContent = soundOn ? 'ON' : 'MUTED';
  }
  const bgmPct = Math.round(settings.bgmVolume * 100);
  if (els.setBgmVol) els.setBgmVol.value = String(bgmPct);
  if (els.setBgmVolVal) els.setBgmVolVal.textContent = `${bgmPct}%`;

  const sfxPct = Math.round(settings.sfxVolume * 100);
  if (els.setSfxVol) els.setSfxVol.value = String(sfxPct);
  if (els.setSfxVolVal) els.setSfxVolVal.textContent = `${sfxPct}%`;

  if (els.setReverseBeepBtn) {
    els.setReverseBeepBtn.classList.toggle('active', settings.reverseBeep);
    els.setReverseBeepBtn.textContent = settings.reverseBeep ? 'ON' : 'OFF';
  }
  const sensPct = Math.round(settings.steerSensitivity * 100);
  if (els.setSteerSens) els.setSteerSens.value = String(sensPct);
  if (els.setSteerSensVal) els.setSteerSensVal.textContent = `${settings.steerSensitivity.toFixed(1)}×`;

  if (els.setControlLayoutGroup) {
    els.setControlLayoutGroup.querySelectorAll('.seg-btn').forEach((b) => {
      const val = (b.dataset && b.dataset.layout) || (b.getAttribute && b.getAttribute('data-layout'));
      b.classList.toggle('active', val === settings.controlLayout);
    });
  }
  if (els.setSpeedUnitGroup) {
    els.setSpeedUnitGroup.querySelectorAll('.seg-btn').forEach((b) => {
      const val = (b.dataset && b.dataset.unit) || (b.getAttribute && b.getAttribute('data-unit'));
      b.classList.toggle('active', val === settings.speedUnit);
    });
  }
  if (els.setAutoRecenterBtn) {
    els.setAutoRecenterBtn.classList.toggle('active', settings.autoRecenterCam);
    els.setAutoRecenterBtn.textContent = settings.autoRecenterCam ? 'ON' : 'OFF';
  }
  if (els.setGraphicsGroup) {
    els.setGraphicsGroup.querySelectorAll('.seg-btn').forEach((b) => {
      const val = (b.dataset && b.dataset.quality) || (b.getAttribute && b.getAttribute('data-quality'));
      b.classList.toggle('active', val === settings.graphicsQuality);
    });
  }
  if (els.setShowFpsBtn) {
    els.setShowFpsBtn.classList.toggle('active', settings.showFps);
    els.setShowFpsBtn.textContent = settings.showFps ? 'ON' : 'OFF';
  }
  if (els.setShowTelemetryBtn) {
    els.setShowTelemetryBtn.classList.toggle('active', settings.showTelemetry);
    els.setShowTelemetryBtn.textContent = settings.showTelemetry ? 'ON' : 'OFF';
  }
}

function applySettings() {
  sound.setBgmVolume(settings.bgmVolume);
  sound.setSfxVolume(settings.sfxVolume);
  sound.reverseBeepEnabled = settings.reverseBeep;

  if (els.hudBottom) {
    els.hudBottom.classList.toggle('swap-controls', settings.controlLayout === 'right');
  }
  if (els.speedUnit) {
    els.speedUnit.textContent = settings.speedUnit === 'mph' ? 'MPH' : 'KM/H';
  }
  if (els.fpsText) {
    els.fpsText.classList.toggle('hidden', !settings.showFps);
  }
  if (els.telemetryStrip) {
    els.telemetryStrip.classList.toggle('hidden', !settings.showTelemetry);
  }
  if (renderer) {
    const dpr = getTargetPixelRatio();
    renderer.setPixelRatio(dpr);
    const w = Math.max(1, canvas.clientWidth || window.innerWidth);
    const h = Math.max(1, canvas.clientHeight || window.innerHeight);
    renderer.setSize(w, h, false);
    if (renderer.shadowMap) {
      renderer.shadowMap.enabled = settings.graphicsQuality !== 'low';
      renderer.shadowMap.needsUpdate = true;
    }
  }
  if (ttRenderer) {
    ttRenderer.setPixelRatio(getTargetPixelRatio());
  }
  syncSettingsUI();
  persistSettings();
}

function openSettingsModal() {
  clearActiveDrivingInputs();
  closeGarage();
  closeAccountMenu();
  closeHomeMenu(false);
  state.helpOpen = false;
  if (els.helpModal) els.helpModal.classList.add('hidden');
  state.settingsOpen = true;
  if (els.btnSettings) els.btnSettings.classList.add('active');
  syncSettingsUI();
  if (els.settingsModal) els.settingsModal.classList.remove('hidden');
}

function closeSettingsModal() {
  state.settingsOpen = false;
  if (els.btnSettings) els.btnSettings.classList.remove('active');
  if (els.settingsModal) els.settingsModal.classList.add('hidden');
}

function syncHomeUI() {
  const lvl = getCurrentLevel();
  const car = getSelectedCar();
  const user = authState.user;
  const numStr = String(lvl.number).padStart(2, '0');
  const speedScale = settings.speedUnit === 'mph' ? 2.23694 : 3.6;
  const unitLabel = settings.speedUnit === 'mph' ? 'MPH' : 'KM/H';
  const curSpd = Math.round(Math.abs(state.car.speedMs) * speedScale);

  if (els.homeModalTag) {
    els.homeModalTag.textContent = state.levelState === 'WON'
      ? 'BAY CLEARED · HOME MENU'
      : state.levelState === 'FAILED'
        ? 'RUN ENDED · HOME MENU'
        : 'GAME PAUSED · HOME MENU';
  }
  if (els.homeDriverSubtitle) {
    els.homeDriverSubtitle.textContent = user
      ? `${user.characterName.toUpperCase()} · ${user.email}`
      : 'SIGN IN TO SAVE PROGRESS';
  }
  if (els.homeLevelName) {
    els.homeLevelName.textContent = `BAY ${numStr} · ${lvl.title}`;
  }
  if (els.homeVehicleName) {
    els.homeVehicleName.textContent = `${car.name} · ${car.category || 'VEHICLE'}`;
  }
  if (els.homeStatHits) {
    els.homeStatHits.textContent = `${state.collisions} / ${state.maxAllowedCollisions}`;
    els.homeStatHits.classList.toggle('warn', state.collisions >= 2);
  }
  if (els.homeStatCoins) {
    els.homeStatCoins.textContent = String(saveData.coins);
  }
  if (els.homeStatStars) {
    els.homeStatStars.textContent = `${getTotalEarnedStars(saveData)} / ${LEVELS.length * 3} ★`;
  }
  if (els.homeStatDrive) {
    els.homeStatDrive.textContent = state.levelState === 'PLAYING'
      ? `${state.car.gear} · ${curSpd} ${unitLabel}`
      : state.levelState;
  }
  if (els.btnHomeResume) {
    els.btnHomeResume.textContent = state.levelState === 'WON'
      ? (state.levelIndex < LEVELS.length - 1 ? '▶ NEXT BAY' : '▶ REPLAY TOUR')
      : state.levelState === 'FAILED'
        ? '▶ RETRY BAY'
        : '▶ RESUME DRIVING';
  }
  if (els.btnHomeMute) {
    els.btnHomeMute.textContent = sound.muted ? 'Sound: MUTED' : 'Sound: ON';
  }
}

function openHomeMenu() {
  if (!authState.user) {
    openAuthModal('gplay', false);
    return;
  }
  clearActiveDrivingInputs();
  closeGarage();
  closeAccountMenu();
  closeSettingsModal();
  state.helpOpen = false;
  if (els.helpModal) els.helpModal.classList.add('hidden');
  if (els.winModal) els.winModal.classList.add('hidden');
  if (els.failModal) els.failModal.classList.add('hidden');
  state.homePaused = true;
  if (els.btnHome) els.btnHome.classList.add('active');
  syncHomeUI();
  if (els.homeModal) els.homeModal.classList.remove('hidden');
}

function closeHomeMenu(restoreEndModal = true) {
  const wasPaused = state.homePaused;
  state.homePaused = false;
  if (els.btnHome) els.btnHome.classList.remove('active');
  if (els.homeModal) els.homeModal.classList.add('hidden');
  if (restoreEndModal && wasPaused) {
    if (state.levelState === 'WON' && els.winModal) els.winModal.classList.remove('hidden');
    else if (state.levelState === 'FAILED' && els.failModal) els.failModal.classList.remove('hidden');
  }
}

function closeAccountMenu() {
  state.accountOpen = false;
  if (els.renameCharacterForm) els.renameCharacterForm.classList.add('hidden');
  setRenameMessage('', false);
  if (els.accountModal) els.accountModal.classList.add('hidden');
}

function completeSignIn(userObj, remember, reloadWorld) {
  authState.user = {
    playerId: userObj.playerId,
    email: userObj.email,
    characterName: userObj.characterName,
    authProvider: userObj.authProvider || 'google_play',
    remember: !!remember,
  };
  writeStoredSession(authState.user, !!remember);
  saveData = loadSave();
  persistSave();
  state.authOpen = false;
  state.accountOpen = false;
  closeHomeMenu(false);
  if (els.authModal) els.authModal.classList.add('hidden');
  if (els.accountModal) els.accountModal.classList.add('hidden');
  setAuthMessage('', false);
  if (reloadWorld) {
    loadLevel(0);
  } else {
    rebuildPlayerCarMesh();
    syncHUDStatic();
  }
  if (state.garageOpen) refreshGarageUI();
}

function maybeImportLegacyProgress(targetUser, shouldImport) {
  if (!shouldImport) return;
  const legacy = loadSaveForKey(SAVE_KEY, null);
  const targetKey = getSaveKeyForUser(targetUser);
  if (!hasAnyProgress(legacy)) return;
  try {
    if (!localStorage.getItem(targetKey)) {
      legacy.playerId = targetUser.playerId;
      legacy.characterName = targetUser.characterName;
      legacy.email = targetUser.email;
      legacy.authProvider = targetUser.authProvider;
      localStorage.setItem(targetKey, JSON.stringify(legacy));
    }
  } catch (_) {}
}

function handleAuthSubmit(e) {
  if (e && typeof e.preventDefault === 'function') e.preventDefault();
  sound.unlock();

  const rawChar = els.authCharacterName ? els.authCharacterName.value : '';
  const email = normalizeEmail(els.authEmail ? els.authEmail.value : '');
  const password = els.authPassword ? els.authPassword.value : '';
  const confirmPass = els.authConfirmPassword ? els.authConfirmPassword.value : '';
  const remember = !els.authRemember || !!els.authRemember.checked;
  const carryLegacy = !!(els.authCarryLegacy && els.authCarryLegacy.checked);

  if (!isValidEmail(email)) {
    setAuthMessage('Please enter a valid Google Play / sign-in email (e.g. driver@gmail.com).', true);
    return;
  }

  const store = loadAccountsStore();

  // 1. GOOGLE PLAY SIGN-IN (Required: Character Name + Google Play Email)
  if (authState.tab === 'gplay') {
    const check = validateCharacterName(rawChar);
    if (!check.ok) {
      setAuthMessage(check.error, true);
      return;
    }
    const existing = store.users[email];
    if (existing && existing.authProvider === 'email') {
      setAuthMessage('This email uses Email Login. Switch to the EMAIL LOGIN tab and enter your password.', true);
      return;
    }
    const now = Date.now();
    const record = existing
      ? {
          ...existing,
          characterName: check.value,
          lastLoginAt: now,
        }
      : {
          playerId: makePlayerId(email, 'google_play'),
          email,
          characterName: check.value,
          authProvider: 'google_play',
          passwordHash: '',
          createdAt: now,
          lastLoginAt: now,
        };
    store.users[email] = record;
    persistAccountsStore(store);

    if (!existing) maybeImportLegacyProgress(record, carryLegacy);
    completeSignIn(record, remember, true);
    return;
  }

  // 2. REGISTER EMAIL + PASSWORD ACCOUNT (Required: Character Name + Email + Password)
  if (authState.tab === 'signup') {
    const check = validateCharacterName(rawChar);
    if (!check.ok) {
      setAuthMessage(check.error, true);
      return;
    }
    if (store.users[email]) {
      const hint = store.users[email].authProvider === 'google_play'
        ? 'Already linked with Google Play. Tap ▶ GOOGLE PLAY tab.'
        : 'Email already registered. Tap EMAIL LOGIN tab.';
      setAuthMessage(hint, true);
      return;
    }
    if (password.length < 4) {
      setAuthMessage('Password / PIN must be at least 4 characters.', true);
      return;
    }
    if (password !== confirmPass) {
      setAuthMessage('Passwords do not match.', true);
      return;
    }
    const now = Date.now();
    const record = {
      playerId: makePlayerId(email, 'email'),
      email,
      characterName: check.value,
      authProvider: 'email',
      passwordHash: hashPassword(email, password),
      createdAt: now,
      lastLoginAt: now,
    };
    store.users[email] = record;
    persistAccountsStore(store);

    maybeImportLegacyProgress(record, carryLegacy);
    completeSignIn(record, remember, true);
    return;
  }

  // 3. EMAIL LOGIN (Returning Email + Password Account)
  const existing = store.users[email];
  if (!existing) {
    setAuthMessage('No account found for this email. Use ▶ GOOGLE PLAY or REGISTER.', true);
    return;
  }
  if (existing.authProvider === 'google_play') {
    setAuthMessage('This email is linked to Google Play. Tap ▶ GOOGLE PLAY tab to sign in.', true);
    return;
  }
  if (password.length < 4 || existing.passwordHash !== hashPassword(email, password)) {
    setAuthMessage('Invalid email or password.', true);
    return;
  }
  existing.lastLoginAt = Date.now();
  persistAccountsStore(store);
  completeSignIn(existing, remember, true);
}

function handleRenameSubmit(e) {
  if (e && typeof e.preventDefault === 'function') e.preventDefault();
  if (!authState.user) return;
  const check = validateCharacterName(els.renameCharacterInput ? els.renameCharacterInput.value : '');
  if (!check.ok) {
    setRenameMessage(check.error, true);
    return;
  }

  authState.user.characterName = check.value;
  const store = loadAccountsStore();
  if (store.users[authState.user.email]) {
    store.users[authState.user.email].characterName = check.value;
    persistAccountsStore(store);
  }
  writeStoredSession(authState.user, !!authState.user.remember);
  persistSave();
  syncAccountUI();
  setRenameMessage(`Character name updated to "${check.value}"!`, false);
  if (els.renameCharacterForm) els.renameCharacterForm.classList.add('hidden');
}

function handleLogout() {
  sound.unlock();
  if (authState.user) persistSave();
  const prevName = authState.user ? authState.user.characterName : '';
  const prevEmail = authState.user ? authState.user.email : '';
  const prevTab = authState.user && authState.user.authProvider === 'email' ? 'signin' : 'gplay';
  writeStoredSession(null, false);
  authState.user = null;
  saveData = createDefaultSave(null);
  clearActiveDrivingInputs();
  closeAccountMenu();
  closeGarage();
  closeHomeMenu(false);
  if (els.winModal) els.winModal.classList.add('hidden');
  if (els.failModal) els.failModal.classList.add('hidden');
  loadLevel(0);
  const notice = prevName
    ? `Logged out of ${prevName} (${prevEmail}). Sign in to continue.`
    : 'Signed out safely. Enter your character name & Google Play email.';
  openAuthModal(prevTab, false, notice, false);
}

function initAuthSession() {
  const stored = readStoredSession();
  if (stored && stored.email) {
    const store = loadAccountsStore();
    const record = store.users[normalizeEmail(stored.email)];
    if (record && record.characterName) {
      authState.user = {
        playerId: record.playerId,
        email: record.email,
        characterName: record.characterName,
        authProvider: record.authProvider || 'google_play',
        remember: stored.remember !== false,
      };
      saveData = loadSave();
      state.authOpen = false;
      if (els.authModal) els.authModal.classList.add('hidden');
      syncAccountUI();
      return;
    }
  }

  // No active session -> require Character Name + Google Play / Sign-In Email
  authState.user = null;
  saveData = createDefaultSave(null);
  openAuthModal('gplay', false);
  syncAccountUI();
}

function toggleLeftSignal() {
  state.lights.hazards = false;
  state.lights.leftSignal = !state.lights.leftSignal;
  if (state.lights.leftSignal) state.lights.rightSignal = false;
  state.lights.blinkTimer = 0;
  state.lights.blinkOn = state.lights.leftSignal;
  state.lights.wasSteeringIntoSignal = false;
}

function toggleRightSignal() {
  state.lights.hazards = false;
  state.lights.rightSignal = !state.lights.rightSignal;
  if (state.lights.rightSignal) state.lights.leftSignal = false;
  state.lights.blinkTimer = 0;
  state.lights.blinkOn = state.lights.rightSignal;
  state.lights.wasSteeringIntoSignal = false;
}

function toggleHazards() {
  state.lights.hazards = !state.lights.hazards;
  if (state.lights.hazards) {
    state.lights.leftSignal = false;
    state.lights.rightSignal = false;
  }
  state.lights.blinkTimer = 0;
  state.lights.blinkOn = state.lights.hazards;
}

window.addEventListener('keydown', (e) => {
  if (isTextInputFocused() || state.authOpen) {
    if (e.code === 'Escape' && state.authOpen && authState.user) {
      closeAuthModal();
    }
    return;
  }

  sound.unlock();
  if (!isSimulationPaused()) {
    state.keys[e.code] = true;
  }
  if (e.code === 'Space') e.preventDefault();
  if (e.repeat) return;

  if (e.code === 'KeyP') {
    if (state.homePaused) closeHomeMenu(true);
    else openHomeMenu();
  } else if (e.code === 'Escape') {
    if (state.garageOpen || state.accountOpen || state.settingsOpen || state.helpOpen || state.homePaused) {
      closeGarage();
      closeAccountMenu();
      closeSettingsModal();
      closeHomeMenu(true);
      state.helpOpen = false;
      els.helpModal.classList.add('hidden');
    } else if (state.levelState === 'PLAYING') {
      openHomeMenu();
    }
  } else if (e.code === 'KeyG') state.garageOpen ? closeGarage() : openGarage();
  else if (e.code === 'KeyO') state.settingsOpen ? closeSettingsModal() : openSettingsModal();
  else if (e.code === 'KeyU') state.accountOpen ? closeAccountMenu() : openAccountMenu();
  else if (e.code === 'KeyM') { sound.setMuted(!sound.muted); syncHUDStatic(); }
  else if (e.code === 'KeyN') { sound.nextBgmTrack(); syncHUDStatic(); }
  else if (!isSimulationPaused()) {
    if (e.code === 'Digit1') setGear('P');
    else if (e.code === 'Digit2') setGear('R');
    else if (e.code === 'Digit3') setGear('D');
    else if (e.code === 'KeyC') setCameraMode(state.camera.modeIndex + 1);
    else if (e.code === 'KeyR') loadLevel(state.levelIndex);
    else if (e.code === 'KeyL') { state.lights.headlights = !state.lights.headlights; syncHUDStatic(); }
    else if (e.code === 'KeyQ') toggleLeftSignal();
    else if (e.code === 'KeyE') toggleRightSignal();
    else if (e.code === 'KeyH') toggleHazards();
  }
});

window.addEventListener('keyup', (e) => {
  state.keys[e.code] = false;
});

function getWheelPointerAngle(e) {
  const rect = els.steeringWheel.getBoundingClientRect();
  return (Math.atan2(e.clientY - (rect.top + rect.height * 0.5), e.clientX - (rect.left + rect.width * 0.5)) * 180) / Math.PI;
}

els.steeringWheel.addEventListener('pointerdown', (e) => {
  sound.unlock();
  e.stopPropagation();
  els.steeringWheel.setPointerCapture(e.pointerId);
  state.wheelHeld = true;
  state.wheelPrevPointerAngle = getWheelPointerAngle(e);
});

els.steeringWheel.addEventListener('pointermove', (e) => {
  if (!state.wheelHeld) return;
  const cur = getWheelPointerAngle(e);
  const delta = normalizeAngleDeg(cur - state.wheelPrevPointerAngle);
  state.wheelPrevPointerAngle = cur;
  state.wheelAngleDeg = Math.max(-450, Math.min(450, state.wheelAngleDeg + delta * settings.steerSensitivity));
});

const releaseWheel = () => { state.wheelHeld = false; };
els.steeringWheel.addEventListener('pointerup', releaseWheel);
els.steeringWheel.addEventListener('pointercancel', releaseWheel);

function bindPedal(el, keyName) {
  el.addEventListener('pointerdown', (e) => {
    sound.unlock();
    e.stopPropagation();
    el.setPointerCapture(e.pointerId);
    state[keyName] = true;
  });
  const up = () => { state[keyName] = false; };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
}
bindPedal(els.btnGas, 'uiGasPressed');
bindPedal(els.btnBrake, 'uiBrakePressed');

canvas.addEventListener('pointerdown', (e) => {
  sound.unlock();
  if (CAMERA_MODES[state.camera.modeIndex] !== 'CHASE') return;
  canvas.setPointerCapture(e.pointerId);
  state.camera.isDraggingOrbit = true;
  state.camera.lastDragX = e.clientX;
  state.camera.lastDragY = e.clientY;
});

canvas.addEventListener('pointermove', (e) => {
  if (!state.camera.isDraggingOrbit) return;
  const dx = e.clientX - state.camera.lastDragX;
  const dy = e.clientY - state.camera.lastDragY;
  state.camera.lastDragX = e.clientX;
  state.camera.lastDragY = e.clientY;
  state.camera.orbitYaw = normalizeAngleDeg(state.camera.orbitYaw + dx * 0.35);
  state.camera.orbitPitch = Math.max(8, Math.min(50, state.camera.orbitPitch + dy * 0.25));
  state.camera.lastOrbitTime = performance.now() * 0.001;
});

const stopOrbit = () => { state.camera.isDraggingOrbit = false; };
canvas.addEventListener('pointerup', stopOrbit);
canvas.addEventListener('pointercancel', stopOrbit);

els.btnGearP.addEventListener('click', () => { sound.unlock(); setGear('P'); });
els.btnGearR.addEventListener('click', () => { sound.unlock(); setGear('R'); });
els.btnGearD.addEventListener('click', () => { sound.unlock(); setGear('D'); });
els.btnCamera.addEventListener('click', () => { sound.unlock(); setCameraMode(state.camera.modeIndex + 1); });
els.btnMute.addEventListener('click', () => { sound.unlock(); sound.setMuted(!sound.muted); syncHUDStatic(); });
if (els.btnBgmNext) {
  els.btnBgmNext.addEventListener('click', () => { sound.unlock(); sound.nextBgmTrack(); syncHUDStatic(); });
}
if (els.btnFullscreen) {
  els.btnFullscreen.addEventListener('click', () => {
    sound.unlock();
    const docEl = document.documentElement;
    if (!document.fullscreenElement) {
      if (docEl.requestFullscreen) {
        docEl.requestFullscreen().then(() => {
          // Keep orientation unlocked so phone rotates freely between Portrait & Landscape
          if (screen.orientation && screen.orientation.unlock) {
            try { screen.orientation.unlock(); } catch (_) {}
          }
          resizeIfNeeded();
        }).catch(() => {});
      }
    } else if (document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  });
}
els.btnRestartTop.addEventListener('click', () => { sound.unlock(); loadLevel(state.levelIndex); });
els.btnOpenGarage.addEventListener('click', () => { sound.unlock(); openGarage(); });
els.btnCloseGarage.addEventListener('click', closeGarage);
if (els.venueFilterBar) {
  els.venueFilterBar.addEventListener('click', (e) => {
    const btn = e && e.target && e.target.closest ? e.target.closest('.venue-chip') : e.target;
    if (!btn) return;
    const v = (btn.dataset && btn.dataset.venue) || (btn.getAttribute && btn.getAttribute('data-venue'));
    if (!v) return;
    state.garageVenueFilter = v;
    refreshGarageUI();
  });
}
if (els.btnGarageAccount) {
  els.btnGarageAccount.addEventListener('click', () => { sound.unlock(); openAccountMenu(); });
}
if (els.btnAccount) {
  els.btnAccount.addEventListener('click', () => { sound.unlock(); openAccountMenu(); });
}
els.btnHelp.addEventListener('click', () => {
  clearActiveDrivingInputs();
  closeSettingsModal();
  closeHomeMenu(false);
  state.helpOpen = true;
  els.helpModal.classList.remove('hidden');
});
els.btnCloseHelp.addEventListener('click', () => {
  state.helpOpen = false;
  els.helpModal.classList.add('hidden');
});

// Home / Pause Icon Button & Modal Bindings
if (els.btnHome) {
  els.btnHome.addEventListener('click', () => {
    sound.unlock();
    if (state.homePaused) closeHomeMenu(true);
    else openHomeMenu();
  });
}
if (els.btnCloseHomeTop) {
  els.btnCloseHomeTop.addEventListener('click', () => closeHomeMenu(true));
}
if (els.homeModal) {
  els.homeModal.addEventListener('click', (e) => {
    if (e && e.target === els.homeModal) closeHomeMenu(true);
  });
}
if (els.btnHomeResume) {
  els.btnHomeResume.addEventListener('click', () => {
    sound.unlock();
    if (state.levelState === 'WON') loadLevel(state.levelIndex + 1);
    else if (state.levelState === 'FAILED') loadLevel(state.levelIndex);
    else closeHomeMenu(true);
  });
}
if (els.btnHomeRestart) {
  els.btnHomeRestart.addEventListener('click', () => {
    sound.unlock();
    closeHomeMenu(false);
    loadLevel(state.levelIndex);
  });
}
if (els.btnHomeGarage) {
  els.btnHomeGarage.addEventListener('click', () => {
    sound.unlock();
    closeHomeMenu(false);
    openGarage();
  });
}
if (els.btnHomeSettings) {
  els.btnHomeSettings.addEventListener('click', () => {
    sound.unlock();
    closeHomeMenu(false);
    openSettingsModal();
  });
}
if (els.btnHomeAccount) {
  els.btnHomeAccount.addEventListener('click', () => {
    sound.unlock();
    closeHomeMenu(false);
    openAccountMenu();
  });
}
if (els.btnHomeHelp) {
  els.btnHomeHelp.addEventListener('click', () => {
    closeHomeMenu(false);
    clearActiveDrivingInputs();
    state.helpOpen = true;
    if (els.helpModal) els.helpModal.classList.remove('hidden');
  });
}
if (els.btnHomeMute) {
  els.btnHomeMute.addEventListener('click', () => {
    sound.unlock();
    sound.setMuted(!sound.muted);
    syncHUDStatic();
  });
}
if (els.btnHomeLogout) {
  els.btnHomeLogout.addEventListener('click', () => {
    closeHomeMenu(false);
    handleLogout();
  });
}

// Settings Gear Icon & Settings Modal Bindings
if (els.btnSettings) {
  els.btnSettings.addEventListener('click', () => {
    sound.unlock();
    if (state.settingsOpen) closeSettingsModal();
    else openSettingsModal();
  });
}
if (els.btnCloseSettingsTop) els.btnCloseSettingsTop.addEventListener('click', closeSettingsModal);
if (els.btnCloseSettings) els.btnCloseSettings.addEventListener('click', closeSettingsModal);
if (els.btnSettingsControls) {
  els.btnSettingsControls.addEventListener('click', () => {
    closeSettingsModal();
    clearActiveDrivingInputs();
    state.helpOpen = true;
    if (els.helpModal) els.helpModal.classList.remove('hidden');
  });
}
if (els.btnSettingsReset) {
  els.btnSettingsReset.addEventListener('click', () => {
    settings = { ...DEFAULT_SETTINGS };
    sound.setMuted(false);
    applySettings();
    syncHUDStatic();
  });
}
if (els.setMasterMuteBtn) {
  els.setMasterMuteBtn.addEventListener('click', () => {
    sound.unlock();
    sound.setMuted(!sound.muted);
    syncHUDStatic();
  });
}
if (els.setBgmVol) {
  els.setBgmVol.addEventListener('input', () => {
    settings.bgmVolume = Math.max(0, Math.min(1, Number(els.setBgmVol.value) / 100));
    applySettings();
  });
}
if (els.setSfxVol) {
  els.setSfxVol.addEventListener('input', () => {
    settings.sfxVolume = Math.max(0, Math.min(1, Number(els.setSfxVol.value) / 100));
    applySettings();
  });
}
if (els.setReverseBeepBtn) {
  els.setReverseBeepBtn.addEventListener('click', () => {
    settings.reverseBeep = !settings.reverseBeep;
    applySettings();
  });
}
if (els.setSteerSens) {
  els.setSteerSens.addEventListener('input', () => {
    settings.steerSensitivity = Math.max(0.5, Math.min(1.8, Number(els.setSteerSens.value) / 100));
    applySettings();
  });
}
if (els.setControlLayoutGroup) {
  els.setControlLayoutGroup.addEventListener('click', (e) => {
    const btn = e && e.target && e.target.closest ? e.target.closest('.seg-btn') : e.target;
    if (!btn) return;
    const layout = (btn.dataset && btn.dataset.layout) || (btn.getAttribute && btn.getAttribute('data-layout'));
    if (layout === 'left' || layout === 'right') {
      settings.controlLayout = layout;
      applySettings();
    }
  });
}
if (els.setSpeedUnitGroup) {
  els.setSpeedUnitGroup.addEventListener('click', (e) => {
    const btn = e && e.target && e.target.closest ? e.target.closest('.seg-btn') : e.target;
    if (!btn) return;
    const unit = (btn.dataset && btn.dataset.unit) || (btn.getAttribute && btn.getAttribute('data-unit'));
    if (unit === 'kmh' || unit === 'mph') {
      settings.speedUnit = unit;
      applySettings();
    }
  });
}
if (els.setAutoRecenterBtn) {
  els.setAutoRecenterBtn.addEventListener('click', () => {
    settings.autoRecenterCam = !settings.autoRecenterCam;
    applySettings();
  });
}
if (els.setGraphicsGroup) {
  els.setGraphicsGroup.addEventListener('click', (e) => {
    const btn = e && e.target && e.target.closest ? e.target.closest('.seg-btn') : e.target;
    if (!btn) return;
    const q = (btn.dataset && btn.dataset.quality) || (btn.getAttribute && btn.getAttribute('data-quality'));
    if (q === 'low' || q === 'medium' || q === 'high') {
      settings.graphicsQuality = q;
      applySettings();
    }
  });
}
if (els.setShowFpsBtn) {
  els.setShowFpsBtn.addEventListener('click', () => {
    settings.showFps = !settings.showFps;
    applySettings();
  });
}
if (els.setShowTelemetryBtn) {
  els.setShowTelemetryBtn.addEventListener('click', () => {
    settings.showTelemetry = !settings.showTelemetry;
    applySettings();
  });
}

// Login / Google Play / Register / Rename & Logout Menu Bindings
if (els.tabGooglePlay) els.tabGooglePlay.addEventListener('click', () => setAuthTab('gplay'));
if (els.tabSignIn) els.tabSignIn.addEventListener('click', () => setAuthTab('signin'));
if (els.tabSignUp) els.tabSignUp.addEventListener('click', () => setAuthTab('signup'));
if (els.authForm) els.authForm.addEventListener('submit', handleAuthSubmit);
if (els.authEmail) {
  els.authEmail.addEventListener('blur', () => {
    if (authState.tab !== 'gplay' || !els.authCharacterName || els.authCharacterName.value.trim()) return;
    const store = loadAccountsStore();
    const rec = store.users[normalizeEmail(els.authEmail.value)];
    if (rec && rec.characterName) els.authCharacterName.value = rec.characterName;
  });
}
if (els.btnAuthCancel) els.btnAuthCancel.addEventListener('click', closeAuthModal);
if (els.btnTogglePass) {
  els.btnTogglePass.addEventListener('click', () => {
    const show = els.authPassword && els.authPassword.type === 'password';
    if (els.authPassword) els.authPassword.type = show ? 'text' : 'password';
    if (els.authConfirmPassword) els.authConfirmPassword.type = show ? 'text' : 'password';
    els.btnTogglePass.textContent = show ? 'HIDE' : 'SHOW';
  });
}
if (els.btnRenameToggle) {
  els.btnRenameToggle.addEventListener('click', () => {
    if (!authState.user || !els.renameCharacterForm) return;
    const isHidden = els.renameCharacterForm.classList.contains('hidden');
    els.renameCharacterForm.classList.toggle('hidden', !isHidden);
    setRenameMessage('', false);
    if (isHidden && els.renameCharacterInput) {
      els.renameCharacterInput.value = authState.user.characterName;
      if (typeof els.renameCharacterInput.focus === 'function') els.renameCharacterInput.focus();
    }
  });
}
if (els.btnRenameCancel) {
  els.btnRenameCancel.addEventListener('click', () => {
    if (els.renameCharacterForm) els.renameCharacterForm.classList.add('hidden');
    setRenameMessage('', false);
  });
}
if (els.renameCharacterForm) {
  els.renameCharacterForm.addEventListener('submit', handleRenameSubmit);
}
if (els.btnAccountGarage) {
  els.btnAccountGarage.addEventListener('click', () => { closeAccountMenu(); openGarage(); });
}
if (els.btnAccountResume) els.btnAccountResume.addEventListener('click', closeAccountMenu);
if (els.btnAccountSwitch) {
  els.btnAccountSwitch.addEventListener('click', () => openAuthModal('gplay', true));
}
if (els.btnLogout) els.btnLogout.addEventListener('click', handleLogout);

els.btnHeadlights.addEventListener('click', () => { sound.unlock(); state.lights.headlights = !state.lights.headlights; syncHUDStatic(); });
els.btnLeftSig.addEventListener('click', () => { sound.unlock(); toggleLeftSignal(); });
els.btnRightSig.addEventListener('click', () => { sound.unlock(); toggleRightSignal(); });
els.btnHazards.addEventListener('click', () => { sound.unlock(); toggleHazards(); });

els.btnWinNext.addEventListener('click', () => loadLevel(state.levelIndex + 1));
els.btnWinRestart.addEventListener('click', () => loadLevel(state.levelIndex));
els.btnWinGarage.addEventListener('click', () => { els.winModal.classList.add('hidden'); openGarage(); });
if (els.btnWinHome) els.btnWinHome.addEventListener('click', () => openHomeMenu());

els.btnFailRestart.addEventListener('click', () => loadLevel(state.levelIndex));
els.btnFailGarage.addEventListener('click', () => { els.failModal.classList.add('hidden'); openGarage(); });
if (els.btnFailHome) els.btnFailHome.addEventListener('click', () => openHomeMenu());

els.btnPrevCar.addEventListener('click', () => {
  state.garageCarBrowseIndex = (state.garageCarBrowseIndex - 1 + CARS.length) % CARS.length;
  refreshGarageUI();
});
els.btnNextCar.addEventListener('click', () => {
  state.garageCarBrowseIndex = (state.garageCarBrowseIndex + 1) % CARS.length;
  refreshGarageUI();
});
els.btnBuySelectCar.addEventListener('click', () => {
  const car = CARS[state.garageCarBrowseIndex];
  if (!car) return;
  if (saveData.unlockedCarIds.includes(car.id)) {
    saveData.selectedCarId = car.id;
    persistSave();
    rebuildPlayerCarMesh();
  } else if (saveData.coins >= car.cost) {
    saveData.coins -= car.cost;
    saveData.unlockedCarIds.push(car.id);
    saveData.selectedCarId = car.id;
    persistSave();
    rebuildPlayerCarMesh();
  }
  refreshGarageUI();
});
els.btnResetSave.addEventListener('click', () => {
  localStorage.removeItem(getActiveSaveKey());
  saveData = loadSave();
  persistSave();
  rebuildPlayerCarMesh();
  refreshGarageUI();
  syncAccountUI();
  loadLevel(0);
});

// ===========================================================================
// 12. 60 FPS MAIN LOOP
// ===========================================================================
let lastTime = performance.now();
let fpsAccum = 0;
let fpsFrames = 0;

function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) * 0.001);
  lastTime = now;

  stepSimulation(dt, now * 0.001);
  renderScene(dt);

  fpsAccum += dt;
  fpsFrames++;
  if (fpsAccum >= 0.5) {
    els.fpsText.textContent = `${Math.round(fpsFrames / fpsAccum)} FPS`;
    fpsAccum = 0;
    fpsFrames = 0;
  }

  requestAnimationFrame(loop);
}

const handleViewportOrientationChange = () => {
  resizeIfNeeded();
  setTimeout(resizeIfNeeded, 120);
};
window.addEventListener('resize', handleViewportOrientationChange);
window.addEventListener('orientationchange', handleViewportOrientationChange);
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', handleViewportOrientationChange);
}
if (typeof screen !== 'undefined' && screen.orientation && screen.orientation.addEventListener) {
  screen.orientation.addEventListener('change', handleViewportOrientationChange);
}

applySettings();
initAuthSession();
setCameraMode(0);
loadLevel(0);
requestAnimationFrame(loop);
})();
