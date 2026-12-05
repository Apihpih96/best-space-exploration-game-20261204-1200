// Game configuration constants
export const CONFIG = {
  // Canvas
  CANVAS_WIDTH: 1280,
  CANVAS_HEIGHT: 720,

  // Game states
  STATE: {
    TITLE: 'title',
    PLAYING: 'playing',
    SCANNING: 'scanning',
    DISCOVERY: 'discovery',
    VICTORY: 'victory',
    DEFEAT: 'defeat',
    PAUSED: 'paused'
  },

  // Ship
  SHIP: {
    MAX_FUEL: 1000,
    MAX_HULL: 100,
    BASE_SPEED: 180, // pixels per second
    BOOST_MULTIPLIER: 2.5,
    BOOST_FUEL_COST: 8, // per second
    IDLE_FUEL_COST: 0.5, // per second
    TURN_SPEED: 3.5, // radians per second
    SCAN_RANGE: 200,
    SCAN_FUEL_COST: 15,
    SCAN_TIME: 2.0 // seconds
  },

  // Star system
  SYSTEM: {
    STAR_RADIUS: 80,
    MIN_PLANETS: 5,
    MAX_PLANETS: 8,
    MIN_ORBIT_RADIUS: 180,
    MAX_ORBIT_RADIUS: 500,
    PLANET_MIN_RADIUS: 18,
    PLANET_MAX_RADIUS: 45,
    MIN_PLANET_SPACING: 80
  },

  // Planet types
  PLANET_TYPES: [
    { name: 'Barren', color: '#8b7d6b', atmosphere: '#5a5248', resources: 'low', hazard: 0.1, weight: 30 },
    { name: 'Rocky', color: '#a09487', atmosphere: '#7a6f65', resources: 'medium', hazard: 0.2, weight: 25 },
    { name: 'Ice', color: '#c8d8e8', atmosphere: '#a8c8e0', resources: 'medium', hazard: 0.15, weight: 15 },
    { name: 'Volcanic', color: '#c85830', atmosphere: '#a03818', resources: 'high', hazard: 0.4, weight: 10 },
    { name: 'Ocean', color: '#3078c8', atmosphere: '#2058a0', resources: 'high', hazard: 0.25, weight: 10 },
    { name: 'Toxic', color: '#78a830', atmosphere: '#588020', resources: 'high', hazard: 0.5, weight: 8 },
    { name: 'Crystal', color: '#c890e0', atmosphere: '#a068b8', resources: 'very high', hazard: 0.3, weight: 5 },
    { name: 'Ancient', color: '#e0c870', atmosphere: '#c0a050', resources: 'maximum', hazard: 0.35, weight: 2 }
  ],

  // Discovery types
  DISCOVERIES: [
    { id: 'mineral_deposit', name: 'Mineral Deposit', desc: 'Rich mineral concentrations detected. Valuable resources for refining.', value: 50, type: 'resource' },
    { id: 'alien_ruins', name: 'Alien Ruins', desc: 'Ancient structures of unknown origin. Xenoarchaeological treasure.', value: 100, type: 'artifact' },
    { id: 'energy_source', name: 'Energy Anomaly', desc: 'Unusual energy readings. Could be harnessed for fuel.', value: 75, type: 'energy' },
    { id: 'life_signs', name: 'Biological Signatures', desc: 'Atmospheric analysis suggests microbial life. First contact potential.', value: 150, type: 'science' },
    { id: 'ship_wreckage', name: 'Derelict Vessel', desc: 'A lost ship from a previous expedition. Salvageable technology.', value: 80, type: 'salvage' },
    { id: 'gravity_well', name: 'Gravity Anomaly', desc: 'Localized spacetime distortion. Navigation hazard, scientific opportunity.', value: 60, type: 'hazard' },
    { id: 'rare_elements', name: 'Rare Earth Cache', desc: 'Concentrations of elements vital for advanced electronics.', value: 120, type: 'resource' },
    { id: 'precursor_tech', name: 'Precursor Technology', desc: 'Advanced machinery far beyond current understanding.', value: 200, type: 'artifact' }
  ],

  // Mission
  MISSION: {
    SURVEY_TARGET: 0.85, // Percentage of planets to scan for victory
    BASE_FUEL_REWARD: 200,
    BASE_HULL_REPAIR: 30,
    TIME_LIMIT: 1800 // seconds (30 minutes)
  },

  // Visual
  VISUAL: {
    STAR_COLOR: '#fff8e8',
    STAR_GLOW: '#ffd860',
    BG_STARS: 300,
    NEBULA_LAYERS: 3,
    PARTICLE_MAX: 200,
    SCAN_PULSE_SPEED: 3,
    SCAN_RING_MAX: 3
  },

  // Colors
  COLORS: {
    UI_BG: 'rgba(5, 5, 15, 0.85)',
    UI_BORDER: '#3a3a5a',
    UI_TEXT: '#e8e8f0',
    UI_ACCENT: '#60c8ff',
    UI_WARNING: '#ff8040',
    UI_DANGER: '#ff4040',
    UI_SUCCESS: '#40ff80',
    FUEL_HIGH: '#40ff80',
    FUEL_MID: '#ffd840',
    FUEL_LOW: '#ff8040',
    FUEL_CRITICAL: '#ff4040',
    HULL_HIGH: '#40ff80',
    HULL_MID: '#ffd840',
    HULL_LOW: '#ff8040',
    HULL_CRITICAL: '#ff4040'
  },

  // Input
  KEYS: {
    UP: ['ArrowUp', 'KeyW'],
    DOWN: ['ArrowDown', 'KeyS'],
    LEFT: ['ArrowLeft', 'KeyA'],
    RIGHT: ['ArrowRight', 'KeyD'],
    BOOST: ['ShiftLeft', 'ShiftRight'],
    SCAN: ['Space'],
    PAUSE: ['Escape', 'KeyP'],
    CONFIRM: ['Enter', 'KeyE'],
    BACK: ['Backspace', 'KeyQ']
  }
};