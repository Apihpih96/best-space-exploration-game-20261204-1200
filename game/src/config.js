// Voidfarer - Game Configuration
// All tunable constants in one place

export const CONFIG = {
  // Canvas & rendering
  STAR_COUNT: 350,
  NEBULA_LAYERS: 3,
  PARTICLE_COUNT: 80,

  // Ship
  SHIP: {
    MAX_SPEED: 320,
    ACCELERATION: 480,
    TURN_RATE: 3.5,
    DRAG: 0.985,
    MAX_FUEL: 1000,
    FUEL_CONSUMPTION_IDLE: 0.15,
    FUEL_CONSUMPTION_THRUST: 1.8,
    FUEL_CONSUMPTION_SCAN: 8,
    HULL_MAX: 100,
    SCAN_RANGE: 280,
    SCAN_COOLDOWN: 1.5,
  },

  // System generation
  SYSTEM: {
    MIN_PLANETS: 6,
    MAX_PLANETS: 9,
    MIN_DISTANCE: 400,
    MAX_DISTANCE: 1800,
    SUN_RADIUS: 120,
    SUN_GLOW_RADIUS: 220,
  },

  // Planet types
  PLANET_TYPES: [
    { name: 'Terran', color: '#4a7c59', glow: '#2ecc71', radius: [45, 65], resources: ['water', 'life_signs', 'minerals'], weight: 0.15 },
    { name: 'Desert', color: '#c49a6c', glow: '#f39c12', radius: [38, 58], resources: ['minerals', 'artifacts'], weight: 0.2 },
    { name: 'Ice', color: '#7fb3d3', glow: '#3498db', radius: [35, 55], resources: ['water', 'volatiles'], weight: 0.18 },
    { name: 'Volcanic', color: '#b84a3a', glow: '#e74c3c', radius: [40, 60], resources: ['minerals', 'energy'], weight: 0.12 },
    { name: 'Gas Giant', color: '#c9b896', glow: '#f1c40f', radius: [70, 100], resources: ['volatiles', 'energy'], weight: 0.1 },
    { name: 'Barren', color: '#7a7a7a', glow: '#95a5a6', radius: [30, 50], resources: ['minerals'], weight: 0.25 },
  ],

  // Resources
  RESOURCES: {
    water: { name: 'Water Ice', color: '#3498db', value: 50, desc: 'Vital for life support and fuel synthesis' },
    minerals: { name: 'Minerals', color: '#e67e22', value: 40, desc: 'Raw materials for repairs and construction' },
    volatiles: { name: 'Volatiles', color: '#f39c12', value: 60, desc: 'Cryogenic compounds for fuel production' },
    energy: { name: 'Energy Signatures', color: '#f1c40f', value: 80, desc: 'Geothermal or magnetic anomalies' },
    life_signs: { name: 'Biosignatures', color: '#2ecc71', value: 120, desc: 'Possible indicators of extraterrestrial life' },
    artifacts: { name: 'Xenoartifacts', color: '#9b59b6', value: 200, desc: 'Remnants of a vanished civilization' },
  },

  // Discovery thresholds
  DISCOVERY: {
    BASIC_SCAN: 0.35,
    DETAILED_SCAN: 0.65,
    FULL_SURVEY: 0.95,
  },

  // Win conditions
  WIN: {
    MIN_PLANETS_SURVEYED: 5,
    MIN_TOTAL_VALUE: 400,
    REQUIRED_DISCOVERIES: ['life_signs', 'artifacts'],
  },

  // UI
  UI: {
    LOG_MAX_LINES: 12,
    MESSAGE_DURATION: 4000,
    PANEL_ALPHA: 0.88,
  },

  // Colors
  COLORS: {
    BG: '#050508',
    UI_BG: 'rgba(10, 14, 26, 0.92)',
    UI_BORDER: '#2a3548',
    UI_TEXT: '#c8d0e0',
    UI_TEXT_DIM: '#6b7a94',
    UI_ACCENT: '#4a90d9',
    UI_WARN: '#f39c12',
    UI_DANGER: '#e74c3c',
    UI_GOOD: '#2ecc71',
    SHIP_THRUST: '#4ecdc4',
    SHIP_BODY: '#e8eef4',
    SCAN_RING: 'rgba(74, 144, 217, 0.35)',
    SCAN_PULSE: 'rgba(74, 144, 217, 0.6)',
  },

  // State keys
  STATE: {
    TITLE: 'title',
    PLAYING: 'playing',
    PAUSED: 'paused',
    WON: 'won',
    LOST: 'lost',
  },
};

// Derived constants
export const RESOURCE_KEYS = Object.keys(CONFIG.RESOURCES);
export const PLANET_TYPE_NAMES = CONFIG.PLANET_TYPES.map(t => t.name);