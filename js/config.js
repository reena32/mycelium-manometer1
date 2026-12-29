window.MM = window.MM || {};

MM.CONFIG = {
  WORLD_WIDTH: 1600,
  WORLD_HEIGHT: 2600,
  SURFACE_Y: 220,
  PIXELS_PER_METER: 22,

  // Pressure (kPa) thresholds
  MAX_GAUGE_PRESSURE: 160,
  SAFE_PRESSURE: 75,
  ELEVATED_PRESSURE: 112,
  CRITICAL_PRESSURE: 138,
  RUPTURE_PRESSURE: 150,

  // Growth & tool costs (in Nutrients)
  MAX_GROW_DISTANCE: 138,
  MIN_NODE_SPACING: 32,
  COST_GROW: 6,
  COST_PUMP: 14,
  COST_VALVE: 10,

  // Resource starting values
  START_NUTRIENTS: 46,
  START_WATER: 100,
  START_PRESSURE: 32,

  // Soil strata from shallow emerald forest floor to deep violet abyss
  STRATA: [
    { name: 'Emerald Canopy Floor', startY: 220,  endY: 580,  top: '#0b221e', bottom: '#0a1c22', grain: 'rgba(56,214,167,0.08)', resistance: 1.0, pressureMod: 0 },
    { name: 'Moss & Root Grotto',   startY: 580,  endY: 1000, top: '#0a1c22', bottom: '#0b182c', grain: 'rgba(58,158,214,0.07)', resistance: 1.15, pressureMod: 8 },
    { name: 'Azure Mycelial Vault', startY: 1000, endY: 1480, top: '#0b182c', bottom: '#111430', grain: 'rgba(84,132,255,0.07)', resistance: 1.35, pressureMod: 16 },
    { name: 'Indigo Conduit Rift',  startY: 1480, endY: 2020, top: '#111430', bottom: '#17102c', grain: 'rgba(138,104,255,0.07)', resistance: 1.55, pressureMod: 26 },
    { name: 'Amethyst Fungal Abyss',startY: 2020, endY: 2600, top: '#17102c', bottom: '#090716', grain: 'rgba(196,118,255,0.07)', resistance: 1.8, pressureMod: 38 }
  ],

  COLORS: {
    skyTop: '#050b14',
    skyBottom: '#0c2a29',
    surfaceMoss: '#1d5a46',
    surfaceHighlight: '#41c79a',
    hyphaCalm: '#3de0b8',
    hyphaElevated: '#66a6ff',
    hyphaCritical: '#e066ff',
    waterPocket: '#3eb8ff',
    nutrientPocket: '#38e8a8',
    sporePocket: '#c685ff',
    rockColor: '#131d2d',
    pipeBody: '#1e3545',
    pipeHighlight: '#4a7a8e',
    pipeBand: '#2b5f63',
    bioPalette: ['#3de0b8', '#42b8ff', '#8a7dff', '#c97cff', '#52f2c8']
  }
};

MM.LEVELS = [
  {
    id: 1,
    name: 'Emerald Canopy',
    stratum: 'Topsoil & Moss Grotto',
    difficulty: 'Tutorial',
    targetDepth: 22,
    maxMoves: 28,
    timeLimit: 120,
    targetPressure: 55,
    startNutrients: 56,
    pressureOffset: -6,
    rockCount: 10,
    tankCount: 1,
    hasDormantSpores: false,
    cameraY: 390,
    accent: '#3de0b8',
    description: 'Beginner tutorial: 1 linked tank, no spore obstacles. Learn liquid adjustment and exact equalization.'
  },
  {
    id: 2,
    name: 'Azure Vault',
    stratum: 'Blue Mycelial Vault',
    difficulty: 'Normal',
    targetDepth: 42,
    maxMoves: 24,
    timeLimit: 140,
    targetPressure: 75,
    startNutrients: 48,
    pressureOffset: 4,
    rockCount: 20,
    tankCount: 2,
    hasDormantSpores: true,
    cameraY: 420,
    accent: '#42b8ff',
    description: '2 linked tanks with different target pressures (75 & 83 kPa) and a tight 24-move budget.'
  },
  {
    id: 3,
    name: 'Indigo Conduit',
    stratum: 'Deep Pipe Rift',
    difficulty: 'Hard',
    targetDepth: 64,
    maxMoves: 32,
    timeLimit: 160,
    targetPressure: 95,
    startNutrients: 42,
    pressureOffset: 16,
    rockCount: 28,
    tankCount: 3,
    hasDormantSpores: true,
    cameraY: 440,
    accent: '#8a7dff',
    description: '3 linked tanks, pressure warnings, and active dormant spore dead-ends. Equalize columns while avoiding dangerous pathways.'
  },
  {
    id: 4,
    name: 'Amethyst Abyss',
    stratum: 'Fungal Abyss',
    difficulty: 'Expert',
    targetDepth: 88,
    maxMoves: 38,
    timeLimit: 180,
    targetPressure: 112,
    startNutrients: 38,
    pressureOffset: 20,
    rockCount: 34,
    tankCount: 3,
    hasDormantSpores: true,
    dynamicPressure: true,
    sporeCycleScale: 0.65,
    cameraY: 450,
    accent: '#d56bff',
    description: 'Split network lanes, 3 linked tanks, shifting target pressure, fast-cycling spores, and a strict 38-move limit.'
  },
  {
    id: 5,
    name: 'Abyssal Core',
    stratum: 'Critical Fungal Core',
    difficulty: 'Final',
    targetDepth: 100,
    maxMoves: 44,
    timeLimit: 200,
    targetPressure: 124,
    startNutrients: 36,
    pressureOffset: 24,
    rockCount: 38,
    tankCount: 3,
    hasDormantSpores: true,
    dynamicPressure: true,
    sporeCycleScale: 0.55,
    requireAllTanksStabilized: true,
    cameraY: 460,
    accent: '#ff4d80',
    description: 'Final expert challenge: 3 interconnected tanks, critical pressure, rapid spore barriers. Stabilize the complete network to win.'
  }
];
