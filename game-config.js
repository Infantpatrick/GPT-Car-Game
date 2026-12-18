export const DEFAULT_CONFIG = {
  branding: {
    title: 'STRADA',
    subtitle: 'PASSO SERA',
    routeName: 'Passo Sera',
    openingText: 'A late drive through the mountains.'
  },
  route: {
    totalMiles: 14.9,
    stops: [
      { name: 'Lago di Sera', mile: 0 },
      { name: 'Bosco Verde', mile: 2.5 },
      { name: 'San Luca', mile: 5 },
      { name: 'Val di Rocca', mile: 7.5 },
      { name: 'Passo delle Aquile', mile: 9.9 },
      { name: "Costa d’Oro", mile: 12.4 },
      { name: 'Belvedere', mile: 14.9 }
    ]
  },
  cars: [
    { name: 'Verona Falco R', spec: 'TWIN TURBO V8  ·  612 HP', color: '#4c2930', horsepower: 612, maxSpeed: 178, acceleration: 25, braking: 58, steering: 4 },
    { name: 'Corsa 6S', spec: 'FLAT SIX  ·  510 HP', color: '#343a3d', horsepower: 510, maxSpeed: 166, acceleration: 22, braking: 55, steering: 4.2 },
    { name: 'Lupo GT', spec: 'V6 HYBRID  ·  540 HP', color: '#47564b', horsepower: 540, maxSpeed: 172, acceleration: 27, braking: 61, steering: 4.4 }
  ],
  selectedCar: 0,
  environment: {
    skyTop: '#394651',
    skyHorizon: '#d8b391',
    ground: '#33463a',
    road: '#292d30',
    roadside: '#69685f',
    fog: '#b3a58e',
    fogDensity: 0.000105,
    roadWidth: 12.2,
    treeDensity: 1,
    trafficCount: 3,
    curveAmount: 1,
    guardrails: true
  },
  driving: {
    maxSpeed: 178,
    acceleration: 25,
    braking: 58,
    coastingDrag: 3.8,
    handbrake: 26,
    steering: 4,
    steeringResponse: 0.8,
    offRoadLimit: 1.04,
    offRoadPenalty: 11,
    mileRate: 1800,
    startingSpeed: 43
  },
  hud: {
    accent: '#f8bd3e',
    warningAfterSeconds: 23,
    showMap: true,
    showSpeed: true,
    showRoute: true,
    showAudio: true,
    showMobileControls: true
  },
  controls: {
    accelerate: 'w',
    brake: 's',
    left: 'a',
    right: 'd',
    handbrake: ' ',
    repair: 'r',
    camera: 'c',
    lookLeft: 'q',
    lookRight: 'e',
    lookBack: 'b',
    shiftDown: 'z',
    shiftUp: 'x',
    pause: 'escape',
    audio: 'm',
    nextTrack: 'n',
    cruise: 'v',
    photo: 'p',
    hud: 'h',
    fullscreen: 'f'
  }
};

const STORAGE_KEY = 'strada-game-config-v1';
const clone = value => JSON.parse(JSON.stringify(value));

function mergeDefaults(defaults, saved) {
  if (Array.isArray(defaults)) return Array.isArray(saved) ? saved : clone(defaults);
  if (defaults && typeof defaults === 'object') {
    const result = {};
    for (const [key, value] of Object.entries(defaults)) result[key] = mergeDefaults(value, saved?.[key]);
    for (const [key, value] of Object.entries(saved || {})) if (!(key in result)) result[key] = value;
    return result;
  }
  return saved ?? defaults;
}

export function loadGameConfig() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    return mergeDefaults(DEFAULT_CONFIG, saved);
  } catch {
    return clone(DEFAULT_CONFIG);
  }
}

export function saveGameConfig(config) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
}

export function resetGameConfig() {
  localStorage.removeItem(STORAGE_KEY);
  return clone(DEFAULT_CONFIG);
}

export function normalizeGameConfig(config) {
  const result = mergeDefaults(DEFAULT_CONFIG, config);
  result.cars = result.cars.filter(car => car && car.name);
  if (!result.cars.length) result.cars = clone(DEFAULT_CONFIG.cars);
  result.selectedCar = Math.max(0, Math.min(result.cars.length - 1, Number(result.selectedCar) || 0));
  result.route.stops = result.route.stops
    .filter(stop => stop && stop.name)
    .map(stop => ({ name: String(stop.name), mile: Math.max(0, Number(stop.mile) || 0) }))
    .sort((a, b) => a.mile - b.mile);
  if (!result.route.stops.length) result.route.stops = clone(DEFAULT_CONFIG.route.stops);
  result.route.totalMiles = Math.max(result.route.stops.at(-1).mile, Number(result.route.totalMiles) || 1);
  result.environment.treeDensity = Math.max(0, Math.min(2, Number(result.environment.treeDensity) || 0));
  result.environment.trafficCount = Math.max(0, Math.min(3, Number(result.environment.trafficCount) || 0));
  result.driving.maxSpeed = Math.max(20, Number(result.driving.maxSpeed) || 178);
  result.hud.warningAfterSeconds = Math.max(0, Number(result.hud.warningAfterSeconds) || 0);
  for (const key of Object.keys(result.controls)) result.controls[key] = String(result.controls[key] ?? '').toLowerCase();
  return result;
}
