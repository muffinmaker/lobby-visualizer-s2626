// Every built-in preset. The first one of a visual is what it opens on. Settings that are not named here
// start from their normal value.
export const PRESET_LIST = [
  { name: 'J04 Spocks', shader: 'spocks', values: {
    uSpeed: 12, uScale: 11, uComplexity: 40, uBrightness: 50, uSaturation: 67, uBloom: 40, uUp: 50, uDown: 50, uScaleY: 49, uScaleZ: 51, uWidth: 41,
    uHeight: 41, uRotate: 62, uMyTime: 45, uZoom: 50, uRed: 0, uGreen: 0, uBlue: 155, uLineWidth: 36, uIterations: 65, uTrailDecay: 92,
    uWidthRand: 0, uHeightRand: 0, uPalette: 0, uHueShift: 8, uColorSpeed: 30,
  } },
  { name: 'Lava Lamp', shader: 'metaballs', values: {
    uSpeed: 9, uScale: 26, uComplexity: 50, uBrightness: 40, uSaturation: 88, uBloom: 20, uBallCount: 9, uSoftness: 40, uEdgeGlow: 14, uZoom: 10,
    uPalette: 36, uMetaballsSize: 7, uMetaballsShine: 65, uMetaballsStripes: 0, uMetaballsWobble: 40,
  } },
  { name: 'Spocks Drift', shader: 'spocks', values: {
    uSpeed: 12, uScale: 12, uComplexity: 40, uBrightness: 55, uSaturation: 77, uBloom: 40, uUp: 52, uDown: 48, uScaleY: 51, uScaleZ: 49, uWidth: 38,
    uHeight: 44, uRotate: 68, uMyTime: 47, uZoom: 48, uRed: 38, uGreen: 89, uBlue: 217, uLineWidth: 32, uIterations: 65, uTrailDecay: 94,
    uWidthRand: 1, uHeightRand: 1, uPalette: 5, uHueShift: 70, uColorSpeed: 55,
  } },
  { name: 'Calm Orbits', shader: 'spiro', values: {
    uSpeed: 18, uScale: 22, uComplexity: 72, uBrightness: 62, uSaturation: 72, uBloom: 32, uPointSize: 42, uPointShape: 0, uTransparency: 12,
    uTrailDecay: 78, uOrbitCount: 8, uTwist: 26, uPulse: 10, uZoom: 47, uPalette: 2, uHueShift: 42, uColorSpread: 48, uGravity: 0, uObjectScale: 66,
    uSpiroMelt: 100, uSpiroShine: 85, uSpiroFlow: 35,
  } },
  { name: 'Neon Kaleido', shader: 'kaleido', values: {
    uSpeed: 12, uScale: 12, uComplexity: 56, uBrightness: 65, uSaturation: 87, uBloom: 55, uSegments: 10, uRingCount: 7, uWarp: 40, uLineWidth: 8,
    uCenterShape: 5, uCenterSize: 48, uCenterStrength: 70, uShapeCount: 3, uShape2: 3, uShape3: 4, uShape4: 2, uShapeMorph: 28, uPalette: 3,
    uHueShift: 78, uColorSpeed: 60,
  } },
  { name: 'Deep Flow', shader: 'flow', values: {
    uSpeed: 12, uScale: 11, uComplexity: 64, uBrightness: 45, uSaturation: 73, uBloom: 50, uParticleCount: 35, uFieldScale: 40, uNoiseScale: 32,
    uPointSize: 28, uPalette: 6, uHueShift: 22,
  } },
  { name: 'Liquid Merge', shader: 'metaballs', values: {
    uSpeed: 11, uScale: 12, uComplexity: 48, uBrightness: 55, uSaturation: 77, uBloom: 60, uBallCount: 8, uSoftness: 35, uEdgeGlow: 40, uZoom: 10,
    uPalette: 2, uHueShift: 30,
  } },
  { name: 'Hyperspin', shader: 'spiro', values: {
    uSpeed: 26, uScale: 20, uComplexity: 84, uBrightness: 66, uSaturation: 83, uBloom: 40, uPointSize: 36, uPointShape: 0, uTransparency: 10,
    uTrailDecay: 74, uOrbitCount: 12, uTwist: 70, uPulse: 18, uZoom: 45, uPalette: 3, uHueShift: 72, uColorSpread: 85, uGravity: 0, uObjectScale: 60,
    uSpiroMelt: 90, uSpiroShine: 100, uSpiroFlow: 55,
  } },
  { name: 'Vulcan Grid', shader: 'spocks', values: {
    uSpeed: 12, uScale: 11, uComplexity: 38, uBrightness: 72, uSaturation: 70, uBloom: 35, uUp: 50, uDown: 50, uScaleY: 48, uScaleZ: 52, uWidth: 36,
    uHeight: 36, uRotate: 62, uMyTime: 42, uZoom: 75, uRed: 0, uGreen: 180, uBlue: 200, uLineWidth: 55, uIterations: 72, uTrailDecay: 90,
    uWidthRand: 0, uHeightRand: 0, uPalette: 1, uHueShift: 20, uColorSpeed: 40,
  } },
  { name: 'Nebula Boxes', shader: 'spocks', values: {
    uSpeed: 12, uScale: 12, uComplexity: 45, uBrightness: 58, uSaturation: 82, uBloom: 45, uUp: 54, uDown: 46, uScaleY: 55, uScaleZ: 45, uWidth: 42,
    uHeight: 38, uRotate: 55, uMyTime: 50, uZoom: 46, uRed: 220, uGreen: 90, uBlue: 140, uLineWidth: 30, uIterations: 58, uTrailDecay: 93,
    uWidthRand: 1, uHeightRand: 1, uPalette: 12, uHueShift: 80, uColorSpeed: 62,
  } },
  { name: 'Warp Tunnel', shader: 'spocks', values: {
    uSpeed: 14, uScale: 11, uComplexity: 52, uBrightness: 60, uSaturation: 75, uBloom: 50, uUp: 48, uDown: 52, uScaleY: 58, uScaleZ: 62, uWidth: 34,
    uHeight: 34, uRotate: 78, uMyTime: 55, uZoom: 38, uRed: 100, uGreen: 140, uBlue: 255, uLineWidth: 28, uIterations: 70, uTrailDecay: 88,
    uWidthRand: 0, uHeightRand: 0, uPalette: 6, uHueShift: 35, uColorSpeed: 48,
  } },
  { name: 'Korax Lattice', shader: 'spocks', values: {
    uSpeed: 11, uScale: 11, uComplexity: 35, uBrightness: 54, uSaturation: 62, uBloom: 28, uUp: 50, uDown: 50, uScaleY: 46, uScaleZ: 54, uWidth: 60,
    uHeight: 22, uRotate: 20, uMyTime: 38, uZoom: 70, uRed: 80, uGreen: 140, uBlue: 200, uLineWidth: 38, uIterations: 78, uTrailDecay: 85,
    uWidthRand: 0, uHeightRand: 0, uPalette: 9, uHueShift: 50, uColorSpeed: 36,
  } },
  { name: 'Tellar Ember', shader: 'spocks', values: {
    uSpeed: 11, uScale: 13, uComplexity: 42, uBrightness: 62, uSaturation: 78, uBloom: 65, uUp: 52, uDown: 48, uScaleY: 49, uScaleZ: 51, uWidth: 48,
    uHeight: 46, uRotate: 40, uMyTime: 42, uZoom: 62, uRed: 255, uGreen: 140, uBlue: 40, uLineWidth: 34, uIterations: 60, uTrailDecay: 96,
    uWidthRand: 0, uHeightRand: 1, uPalette: 36, uHueShift: 15, uColorSpeed: 58,
  } },
  { name: 'Proxus Vortex', shader: 'spocks', values: {
    uSpeed: 15, uScale: 10, uComplexity: 58, uBrightness: 58, uSaturation: 70, uBloom: 42, uUp: 48, uDown: 52, uScaleY: 62, uScaleZ: 68, uWidth: 32,
    uHeight: 32, uRotate: 85, uMyTime: 65, uZoom: 30, uRed: 180, uGreen: 200, uBlue: 255, uLineWidth: 22, uIterations: 55, uTrailDecay: 82,
    uWidthRand: 0, uHeightRand: 0, uPalette: 20, uHueShift: 88, uColorSpeed: 70,
  } },
  { name: 'Syrax Bloom', shader: 'spocks', values: {
    uSpeed: 12, uScale: 13, uComplexity: 48, uBrightness: 42, uSaturation: 88, uBloom: 55, uUp: 56, uDown: 44, uScaleY: 62, uScaleZ: 38, uWidth: 46,
    uHeight: 50, uRotate: 52, uMyTime: 48, uZoom: 54, uRed: 200, uGreen: 120, uBlue: 255, uLineWidth: 26, uIterations: 62, uTrailDecay: 97,
    uWidthRand: 1, uHeightRand: 1, uPalette: 16, uHueShift: 42, uColorSpeed: 44,
  } },
  { name: 'Zephon Void', shader: 'spocks', values: {
    uSpeed: 11, uScale: 12, uComplexity: 30, uBrightness: 38, uSaturation: 28, uBloom: 32, uUp: 50, uDown: 50, uScaleY: 48, uScaleZ: 52, uWidth: 52,
    uHeight: 52, uRotate: 28, uMyTime: 35, uZoom: 65, uRed: 0, uGreen: 90, uBlue: 70, uLineWidth: 42, uIterations: 45, uTrailDecay: 88,
    uWidthRand: 1, uHeightRand: 0, uPalette: 7, uHueShift: 5, uColorSpeed: 22,
  } },
  { name: 'Lobby Safe', shader: 'spocks', values: {
    uSpeed: 11, uScale: 12, uComplexity: 28, uBrightness: 85, uSaturation: 60, uBloom: 45, uUp: 50, uDown: 50, uScaleY: 49, uScaleZ: 51, uWidth: 40,
    uHeight: 40, uRotate: 40, uMyTime: 38, uZoom: 50, uRed: 0, uGreen: 100, uBlue: 140, uLineWidth: 62, uSpocksGlow: 50, uIterations: 44,
    uTrailDecay: 55, uWidthRand: 0, uHeightRand: 0, uPalette: 55, uHueShift: 0, uColorSpeed: 25,
  },
  display: {
    motionTrails: 0,
    resolutionScale: 75,
  },
  },
  { name: 'Rigel Trails', shader: 'spiro', values: {
    uSpeed: 16, uScale: 24, uComplexity: 68, uBrightness: 58, uSaturation: 68, uBloom: 28, uPointSize: 40, uPointShape: 0, uTransparency: 8,
    uTrailDecay: 80, uOrbitCount: 5, uTwist: 18, uPulse: 6, uZoom: 46, uPalette: 1, uHueShift: 28, uColorSpread: 55, uGravity: 0, uObjectScale: 70,
    uSpiroMelt: 100, uSpiroShine: 100, uSpiroFlow: 60,
  } },
  { name: 'Trill Bloom', shader: 'spiro', values: {
    uSpeed: 17, uScale: 18, uComplexity: 76, uBrightness: 70, uSaturation: 80, uBloom: 55, uPointSize: 30, uPointShape: 9, uTransparency: 14,
    uTrailDecay: 76, uOrbitCount: 10, uTwist: 34, uPulse: 22, uZoom: 45, uPalette: 4, uHueShift: 55, uColorSpread: 78, uGravity: 0, uObjectScale: 66,
    uSpiroMelt: 0, uSpiroShine: 0, uSpiroFlow: 45, uMotion: 2, uSpiroHalo: 70, uSpiroHollow: 1,
  } },
  { name: 'Andor Ink', shader: 'spiro', values: {
    uSpeed: 15, uScale: 26, uComplexity: 64, uBrightness: 56, uSaturation: 40, uBloom: 22, uPointSize: 34, uPointShape: 6, uTransparency: 6,
    uTrailDecay: 82, uOrbitCount: 7, uTwist: 14, uPulse: 4, uZoom: 47, uPalette: 7, uHueShift: 15, uColorSpread: 35, uGravity: 0, uObjectScale: 62,
    uSpiroMelt: 100, uSpiroShine: 100, uSpiroFlow: 90,
  } },
  { name: 'Gravity Arc', shader: 'spiro', values: {
    uSpeed: 19, uScale: 20, uComplexity: 70, uBrightness: 64, uSaturation: 76, uBloom: 30, uPointSize: 38, uPointShape: 0, uTransparency: 10,
    uTrailDecay: 78, uOrbitCount: 6, uTwist: 20, uPulse: 8, uZoom: 45, uPalette: 5, uHueShift: 20, uGravity: 18, uGravityAngle: 18, uObjectScale: 66,
    uSpiroMelt: 90, uSpiroShine: 85, uSpiroFlow: 50,
  } },
  { name: 'Wide Petals', shader: 'spiro', values: {
    uSpeed: 16, uScale: 28, uComplexity: 74, uBrightness: 60, uSaturation: 78, uBloom: 36, uPointSize: 52, uPointShape: 9, uTransparency: 16,
    uTrailDecay: 76, uOrbitCount: 14, uTwist: 30, uPulse: 12, uZoom: 44, uPalette: 16, uHueShift: 48, uGravity: 0, uObjectScale: 70, uSpiroMelt: 100,
    uSpiroShine: 95, uSpiroFlow: 30,
  } },
  { name: 'Slow Ink', shader: 'spiro', values: {
    uSpeed: 13, uScale: 22, uComplexity: 66, uBrightness: 58, uSaturation: 55, uBloom: 24, uPointSize: 44, uPointShape: 9, uTransparency: 8,
    uTrailDecay: 84, uOrbitCount: 4, uTwist: 10, uPulse: 2, uZoom: 47, uPalette: 14, uHueShift: 10, uGravity: 0, uObjectScale: 74, uSpiroMelt: 100,
    uSpiroShine: 90, uSpiroFlow: 100,
  } },
  { name: 'Neon Rings', shader: 'spiro', values: {
    uSpeed: 21, uScale: 18, uComplexity: 80, uBrightness: 72, uSaturation: 90, uBloom: 48, uPointSize: 32, uPointShape: 6, uTransparency: 12,
    uTrailDecay: 74, uOrbitCount: 16, uTwist: 48, uPulse: 16, uZoom: 47, uPalette: 20, uHueShift: 60, uGravity: 0, uObjectScale: 58, uSpiroMelt: 85,
    uSpiroShine: 100, uSpiroFlow: 40,
  } },
  { name: 'Dense Weave', shader: 'spiro', values: {
    uSpeed: 20, uScale: 16, uComplexity: 78, uBrightness: 64, uSaturation: 74, uBloom: 26, uPointSize: 28, uPointShape: 5, uTransparency: 18,
    uTrailDecay: 70, uOrbitCount: 24, uTwist: 55, uPulse: 8, uZoom: 52, uPalette: 8, uHueShift: 36, uGravity: 28, uGravityAngle: 62,
    uObjectScale: 55, uSpiroMelt: 95, uSpiroShine: 90, uSpiroFlow: 60,
  } },
  { name: 'Mirror Six', shader: 'kaleido', values: {
    uSpeed: 11, uScale: 13, uComplexity: 40, uBrightness: 55, uSaturation: 72, uBloom: 38, uSegments: 6, uRingCount: 5, uWarp: 22, uLineWidth: 8,
    uCenterShape: 1, uCenterSize: 40, uCenterStrength: 55, uShapeCount: 1, uShape2: 1, uShape3: 1, uShape4: 1, uShapeMorph: 0, uPalette: 6,
    uHueShift: 18, uColorSpeed: 32,
  } },
  { name: 'Hex Morph', shader: 'kaleido', values: {
    uSpeed: 12, uScale: 12, uComplexity: 58, uBrightness: 60, uSaturation: 80, uBloom: 48, uSegments: 6, uRingCount: 4, uWarp: 35, uLineWidth: 16,
    uCenterShape: 4, uCenterSize: 44, uCenterStrength: 75, uShapeCount: 4, uShape2: 4, uShape3: 5, uShape4: 3, uShapeMorph: 45, uKaleidoTwist: 64,
    uKaleidoRipple: 35, uPalette: 55,
  } },
  { name: 'Star Chamber', shader: 'kaleido', values: {
    uSpeed: 13, uScale: 11, uComplexity: 62, uBrightness: 56, uSaturation: 85, uBloom: 38, uSegments: 8, uRingCount: 9, uWarp: 55, uLineWidth: 9,
    uCenterShape: 5, uCenterSize: 52, uCenterStrength: 85, uShapeCount: 2, uShape2: 5, uShape3: 5, uShape4: 2, uShapeMorph: 15, uPalette: 14,
    uHueShift: 66, uColorSpeed: 44,
  } },
  { name: 'Prism Drift', shader: 'kaleido', values: {
    uSpeed: 11, uScale: 13, uComplexity: 28, uBrightness: 42, uSaturation: 65, uBloom: 32, uSegments: 10, uRingCount: 4, uWarp: 18, uLineWidth: 7,
    uCenterShape: 2, uCenterSize: 36, uCenterStrength: 45, uShapeCount: 2, uShape2: 2, uShape3: 3, uShape4: 1, uShapeMorph: 8, uPalette: 8,
    uHueShift: 12, uColorSpeed: 70,
  } },
  { name: 'Jade Carousel', shader: 'kaleido', values: {
    uSpeed: 12, uScale: 13, uComplexity: 48, uBrightness: 44, uSaturation: 78, uBloom: 42, uSegments: 8, uRingCount: 6, uWarp: 28, uLineWidth: 8,
    uCenterShape: 4, uCenterSize: 46, uCenterStrength: 68, uShapeCount: 3, uShape2: 4, uShape3: 5, uShape4: 1, uShapeMorph: 52, uPalette: 29,
    uHueShift: 30, uColorSpeed: 28,
  } },
  { name: 'Ember Fold', shader: 'kaleido', values: {
    uSpeed: 12, uScale: 12, uComplexity: 55, uBrightness: 58, uSaturation: 90, uBloom: 58, uSegments: 12, uRingCount: 7, uWarp: 42, uLineWidth: 9,
    uCenterShape: 3, uCenterSize: 50, uCenterStrength: 72, uShapeCount: 4, uShape2: 3, uShape3: 5, uShape4: 6, uShapeMorph: 65, uPalette: 5,
    uHueShift: 82, uColorSpeed: 55,
  } },
  { name: 'Crystal Swap', shader: 'kaleido', values: {
    uSpeed: 11, uScale: 12, uComplexity: 62, uBrightness: 40, uSaturation: 70, uBloom: 28, uSegments: 10, uRingCount: 9, uWarp: 24, uLineWidth: 8,
    uCenterShape: 2, uCenterSize: 44, uCenterStrength: 62, uShapeCount: 2, uShape2: 2, uShape3: 4, uShape4: 6, uShapeMorph: 38, uPalette: 15,
    uHueShift: 48, uColorSpeed: 36,
  } },
  { name: 'Particle Storm', shader: 'flow', values: {
    uSpeed: 13, uScale: 12, uComplexity: 72, uBrightness: 58, uSaturation: 85, uBloom: 55, uParticleCount: 65, uFieldScale: 48, uNoiseScale: 45,
    uPointSize: 16, uZoom: 40, uFieldShape: 6, uMotion: 6, uShapeSize: 70, uFlowSwirl: 40, uPalette: 20, uHueShift: 75,
  } },
  { name: 'Gentle Drift', shader: 'flow', values: {
    uSpeed: 11, uScale: 11, uComplexity: 35, uBrightness: 40, uSaturation: 60, uBloom: 35, uParticleCount: 22, uFieldScale: 35, uNoiseScale: 25,
    uPointSize: 12, uZoom: 44, uFieldShape: 1, uMotion: 1, uShapeSize: 75, uFlowBreathe: 60, uSizeSpread: 60, uPalette: 4, uHueShift: 15,
  } },
  { name: 'Lumis Stream', shader: 'flow', values: {
    uSpeed: 12, uScale: 13, uComplexity: 55, uBrightness: 52, uSaturation: 78, uBloom: 48, uParticleCount: 42, uFieldScale: 52, uNoiseScale: 38,
    uPointSize: 14, uZoom: 40, uFieldShape: 0, uMotion: 0, uFlowWave: 90, uShapeSize: 90, uTrailDecay: 70, uPalette: 9, uHueShift: 50,
  } },
  { name: 'Celix Wake', shader: 'flow', values: {
    uSpeed: 12, uScale: 12, uComplexity: 68, uBrightness: 55, uSaturation: 82, uBloom: 65, uParticleCount: 50, uFieldScale: 44, uNoiseScale: 42,
    uPointSize: 14, uZoom: 40, uFieldShape: 3, uMotion: 8, uShapeSize: 75, uTrailDecay: 75, uPalette: 23, uHueShift: 40,
  } },
  { name: 'Bubble Bath', shader: 'metaballs', values: {
    uSpeed: 12, uScale: 13, uComplexity: 55, uBrightness: 58, uSaturation: 80, uBloom: 55, uBallCount: 11, uSoftness: 45, uEdgeGlow: 35, uZoom: 9,
    uPalette: 16, uHueShift: 62,
  } },
  { name: 'Mercury Pool', shader: 'metaballs', values: {
    uSpeed: 11, uScale: 11, uComplexity: 55, uBrightness: 17, uSaturation: 35, uBloom: 28, uBallCount: 5, uSoftness: 55, uEdgeGlow: 80, uZoom: 12,
    uPalette: 7, uHueShift: 8,
  } },
  { name: 'Aurora Blobs', shader: 'metaballs', values: {
    uSpeed: 12, uScale: 13, uComplexity: 62, uBrightness: 60, uSaturation: 92, uBloom: 58, uBallCount: 9, uSoftness: 38, uEdgeGlow: 50, uZoom: 8,
    uPalette: 9, uHueShift: 55,
  } },
  { name: 'Solix Pulse', shader: 'metaballs', values: {
    uSpeed: 12, uScale: 12, uComplexity: 50, uBrightness: 30, uSaturation: 75, uBloom: 62, uBallCount: 7, uSoftness: 32, uEdgeGlow: 72, uZoom: 11,
    uMetaballsSize: 28, uMetaballsCores: 80, uMetaballsRings: 55, uMetaballsStripes: 10, uPalette: 53,
  } },
  { name: 'Stargate Transit', shader: 'wormhole', values: {
    uSpeed: 13, uScale: 12, uComplexity: 44, uBrightness: 58, uSaturation: 82, uBloom: 55, uChevrons: 9, uRingSize: 58, uRingWidth: 42,
    uTunnelDepth: 62, uSwirl: 48, uHorizonGlow: 72, uChevronGlow: 58, uTrailShape: 3, uZoom: 13, uPalette: 3, uHueShift: 48, uColorSpeed: 45,
    uTintRed: 100, uTintGreen: 180, uTintBlue: 255,
  } },
  { name: 'Contact Passage', shader: 'wormhole', values: {
    uSpeed: 12, uScale: 12, uComplexity: 56, uBrightness: 62, uSaturation: 88, uBloom: 62, uChevrons: 6, uRingSize: 62, uRingWidth: 52,
    uTunnelDepth: 55, uSwirl: 38, uHorizonGlow: 78, uChevronGlow: 42, uTrailShape: 1, uZoom: 12, uPalette: 2, uHueShift: 55, uColorSpeed: 38,
    uTintRed: 80, uTintGreen: 200, uTintBlue: 255,
  } },
  { name: 'Dial Home Run', shader: 'wormhole', values: {
    uSpeed: 13, uScale: 13, uComplexity: 40, uBrightness: 54, uSaturation: 75, uBloom: 48, uChevrons: 8, uRingSize: 55, uRingWidth: 38,
    uTunnelDepth: 68, uSwirl: 44, uHorizonGlow: 65, uChevronGlow: 52, uTrailShape: 10, uZoom: 13, uPalette: 13, uHueShift: 70, uColorSpeed: 55,
    uTintRed: 120, uTintGreen: 170, uTintBlue: 240,
  } },
  { name: 'Sliders Vortex', shader: 'wormhole', values: {
    uSpeed: 14, uScale: 11, uComplexity: 62, uBrightness: 60, uSaturation: 90, uBloom: 58, uChevrons: 12, uRingSize: 52, uRingWidth: 48,
    uTunnelDepth: 72, uSwirl: 78, uHorizonGlow: 82, uChevronGlow: 68, uTrailShape: 5, uZoom: 11, uPalette: 5, uHueShift: 62, uColorSpeed: 62,
    uTintRed: 140, uTintGreen: 210, uTintBlue: 255,
  } },
  { name: 'Slow Drift', shader: 'wormhole', values: {
    uSpeed: 11, uScale: 13, uComplexity: 32, uBrightness: 50, uSaturation: 68, uBloom: 42, uChevrons: 5, uRingSize: 65, uRingWidth: 55,
    uTunnelDepth: 40, uSwirl: 22, uHorizonGlow: 62, uChevronGlow: 35, uTrailShape: 0, uZoom: 14, uPalette: 1, uHueShift: 38, uColorSpeed: 28,
    uTintRed: 200, uTintGreen: 160, uTintBlue: 255,
  } },
  { name: 'Ice Spokes', shader: 'layers', values: {
    uSpeed: 14, uScale: 14, uComplexity: 48, uBrightness: 34, uSaturation: 58, uBloom: 36, uLayerCount: 4, uMix: 40, uLayerScale: 46,
    uSpeedOffset: 30, uZoom: 54, uPatternA: 5, uPatternB: 0, uPatternC: 4, uPalette: 55, uHueShift: 40,
  } },
  { name: 'Pond Cross', shader: 'layers', values: {
    uSpeed: 12, uScale: 12, uComplexity: 40, uBrightness: 58, uSaturation: 80, uBloom: 36, uPalette: 11, uLayerCount: 4, uMix: 55, uLayerScale: 40,
    uSpeedOffset: 35, uZoom: 13, uHueShift: 24,
  } },
  { name: 'Dense Moire', shader: 'layers', values: {
    uSpeed: 13, uScale: 11, uComplexity: 62, uBrightness: 64, uSaturation: 90, uBloom: 48, uPalette: 20, uLayerCount: 6, uMix: 30, uLayerScale: 62,
    uSpeedOffset: 70, uZoom: 12, uHueShift: 77,
  } },
  { name: 'Ink Field', shader: 'flow', values: {
    uSpeed: 13, uScale: 16, uComplexity: 15, uBrightness: 62, uSaturation: 42, uBloom: 18, uParticleCount: 45, uFieldScale: 60, uNoiseScale: 18,
    uPointSize: 10, uFieldShape: 7, uMotion: 0, uShapeSize: 20, uZoom: 42, uPalette: 18, uHueShift: 12,
  } },
  { name: 'Neon Dust', shader: 'flow', values: {
    uSpeed: 18, uScale: 14, uComplexity: 5, uBrightness: 70, uSaturation: 92, uBloom: 48, uParticleCount: 40, uFieldScale: 30, uNoiseScale: 55,
    uPointSize: 14, uFieldShape: 5, uMotion: 1, uShapeSize: 60, uZoom: 42, uFlowDotShape: 2, uPalette: 22, uHueShift: 68,
  } },
  { name: 'Mint Merge', shader: 'metaballs', values: {
    uSpeed: 13, uScale: 16, uComplexity: 40, uBrightness: 40, uSaturation: 70, uBloom: 40, uBallCount: 6, uSoftness: 55, uEdgeGlow: 28, uZoom: 48,
    uPalette: 29, uHueShift: 24,
  } },
  { name: 'Violet Pool', shader: 'metaballs', values: {
    uSpeed: 12, uScale: 12, uComplexity: 66, uBrightness: 36, uSaturation: 86, uBloom: 52, uBallCount: 10, uSoftness: 22, uEdgeGlow: 70, uZoom: 55,
    uPalette: 53, uHueShift: 80,
  } },
  { name: 'Silk Whirl', shader: 'ribbons', values: {
    uSpeed: 17, uScale: 16, uComplexity: 34, uBrightness: 40, uSaturation: 80, uBloom: 18, uRibbonCount: 5, uThickness: 10, uTwistAmount: 14,
    uZoom: 54, uRibbonShape: 10, uSpinPattern: 0, uWave: 36, uGlow: 14, uSpread: 34, uAngle: 24, uNoise: 0, uShapeWaves: 34, uShapeSharp: 0,
    uShapeCurl: 55, uShapeTaper: 0, uShapeVariety: 30, uPalette: 44, uRibbonsSwirl: 62, uRibbonsSoft: 45, uRibbonsRandom: 45, uRibbonsRainbow: 18,
  } },
  { name: 'Drifting Veils', shader: 'ribbons', values: {
    uSpeed: 15, uScale: 18, uComplexity: 30, uBrightness: 36, uSaturation: 74, uBloom: 14, uRibbonCount: 4, uThickness: 8, uTwistAmount: 8,
    uZoom: 58, uRibbonShape: 10, uSpinPattern: 1, uWave: 44, uGlow: 10, uSpread: 46, uAngle: 12, uNoise: 0, uShapeWaves: 30, uShapeSharp: 0,
    uShapeCurl: 46, uShapeTaper: 0, uShapeVariety: 40, uPalette: 28, uRibbonsSwirl: 34, uRibbonsSoft: 75, uRibbonsRandom: 60,
  } },
  { name: 'Ink Curls', shader: 'ribbons', values: {
    uSpeed: 18, uScale: 14, uComplexity: 40, uBrightness: 24, uSaturation: 80, uBloom: 10, uRibbonCount: 6, uThickness: 6, uTwistAmount: 16,
    uZoom: 50, uRibbonShape: 0, uSpinPattern: 0, uWave: 40, uGlow: 8, uSpread: 40, uAngle: 40, uNoise: 0, uShapeWaves: 36, uShapeSharp: 0,
    uShapeCurl: 50, uShapeTaper: 60, uShapeVariety: 50, uPalette: 47, uRibbonsSwirl: 85, uRibbonsSoft: 38, uRibbonsRandom: 85, uRibbonsShimmer: 30,
  } },
  { name: 'Moonlight Silk', shader: 'ribbons', values: {
    uSpeed: 12, uScale: 16, uComplexity: 40, uBrightness: 34, uSaturation: 70, uBloom: 15, uRibbonCount: 3, uThickness: 10, uTwistAmount: 25,
    uZoom: 56, uRibbonShape: 8, uSpinPattern: 0, uWave: 50, uGlow: 14, uSpread: 28, uAngle: 30, uNoise: 5, uShapeWaves: 40, uShapeSharp: 0,
    uShapeCurl: 55, uShapeTaper: 20, uShapeVariety: 35, uPalette: 33, uRibbonsShimmer: 90, uRibbonsSparkle: 85,
  } },
  { name: 'Copper Lines', shader: 'ribbons', values: {
    uSpeed: 14, uScale: 18, uComplexity: 36, uBrightness: 30, uSaturation: 60, uBloom: 30, uRibbonCount: 4, uThickness: 48, uTwistAmount: 20,
    uZoom: 58, uRibbonShape: 0, uSpinPattern: 0, uWave: 38, uGlow: 45, uSpread: 0, uAngle: 35, uNoise: 20, uShapeWaves: 50, uShapeSharp: 0,
    uShapeCurl: 50, uShapeTaper: 0, uShapeVariety: 0, uPalette: 52, uHueShift: 16,
  } },
  { name: 'Ice Threads', shader: 'ribbons', values: {
    uSpeed: 17, uScale: 10, uComplexity: 74, uBrightness: 42, uSaturation: 80, uBloom: 30, uRibbonCount: 8, uThickness: 10, uTwistAmount: 72,
    uZoom: 42, uRibbonShape: 0, uSpinPattern: 0, uWave: 38, uGlow: 26, uSpread: 0, uAngle: 35, uNoise: 20, uShapeWaves: 50, uShapeSharp: 0,
    uShapeCurl: 50, uShapeTaper: 0, uShapeVariety: 0, uPalette: 55, uHueShift: 40,
  } },
  { name: 'Prism Braid', shader: 'ribbons', values: {
    uSpeed: 14, uScale: 14, uComplexity: 40, uBrightness: 52, uSaturation: 85, uBloom: 40, uRibbonCount: 3, uThickness: 10, uTwistAmount: 24,
    uZoom: 52, uRibbonShape: 9, uSpinPattern: 0, uWave: 40, uGlow: 45, uSpread: 30, uAngle: 40, uNoise: 10, uShapeWaves: 45, uShapeSharp: 0,
    uShapeCurl: 50, uShapeTaper: 0, uShapeVariety: 25, uPalette: 8, uHueShift: 30,
  } },
  { name: 'Silk Turn', shader: 'ribbons', values: {
    uSpeed: 13, uScale: 16, uComplexity: 40, uBrightness: 52, uSaturation: 80, uBloom: 35, uRibbonCount: 4, uThickness: 12, uTwistAmount: 28,
    uZoom: 56, uRibbonShape: 8, uSpinPattern: 0, uWave: 45, uGlow: 40, uSpread: 20, uAngle: 30, uNoise: 10, uShapeWaves: 45, uShapeSharp: 0,
    uShapeCurl: 62, uShapeTaper: 0, uShapeVariety: 30, uPalette: 12, uHueShift: 20,
  } },
  { name: 'Sunset Zigzag', shader: 'ribbons', values: {
    uSpeed: 15, uScale: 14, uComplexity: 45, uBrightness: 40, uSaturation: 88, uBloom: 40, uRibbonCount: 4, uThickness: 12, uTwistAmount: 35,
    uZoom: 52, uRibbonShape: 5, uSpinPattern: 0, uWave: 40, uGlow: 45, uSpread: 0, uAngle: 35, uNoise: 10, uShapeWaves: 50, uShapeSharp: 0,
    uShapeCurl: 50, uShapeTaper: 20, uShapeVariety: 20, uPalette: 26, uHueShift: 14,
  } },
  { name: 'Violet Lens', shader: 'ribbons', values: {
    uSpeed: 13, uScale: 14, uComplexity: 42, uBrightness: 50, uSaturation: 86, uBloom: 42, uRibbonCount: 4, uThickness: 12, uTwistAmount: 30,
    uZoom: 54, uRibbonShape: 6, uSpinPattern: 0, uWave: 50, uGlow: 45, uSpread: 0, uAngle: 35, uNoise: 15, uShapeWaves: 55, uShapeSharp: 0,
    uShapeCurl: 50, uShapeTaper: 40, uShapeVariety: 25, uPalette: 53, uHueShift: 60,
  } },
  { name: 'Aurora Arc', shader: 'ribbons', values: {
    uSpeed: 13, uScale: 14, uComplexity: 40, uBrightness: 50, uSaturation: 82, uBloom: 40, uRibbonCount: 5, uThickness: 12, uTwistAmount: 22,
    uZoom: 50, uRibbonShape: 0, uSpinPattern: 3, uWave: 34, uGlow: 45, uSpread: 25, uAngle: 25, uNoise: 15, uShapeWaves: 45, uShapeSharp: 0,
    uShapeCurl: 75, uShapeTaper: 30, uShapeVariety: 55, uPalette: 9, uHueShift: 40,
  } },
  { name: 'Ocean Spiral', shader: 'ribbons', values: {
    uSpeed: 14, uScale: 14, uComplexity: 40, uBrightness: 52, uSaturation: 85, uBloom: 38, uRibbonCount: 2, uThickness: 10, uTwistAmount: 30,
    uZoom: 48, uRibbonShape: 7, uSpinPattern: 0, uWave: 40, uGlow: 40, uSpread: 0, uAngle: 60, uNoise: 15, uShapeWaves: 50, uShapeSharp: 0,
    uShapeCurl: 50, uShapeTaper: 25, uShapeVariety: 20, uPalette: 33, uHueShift: 40,
  } },
  { name: 'Square Steps', shader: 'ribbons', values: {
    uSpeed: 14, uScale: 16, uComplexity: 38, uBrightness: 50, uSaturation: 85, uBloom: 40, uRibbonCount: 4, uThickness: 12, uTwistAmount: 22,
    uZoom: 58, uRibbonShape: 0, uSpinPattern: 1, uWave: 38, uGlow: 45, uSpread: 0, uAngle: 35, uNoise: 0, uShapeWaves: 38, uShapeSharp: 85,
    uShapeCurl: 50, uShapeTaper: 0, uShapeVariety: 15, uPalette: 14, uHueShift: 20,
  } },
  { name: 'Candy Tangle', shader: 'ribbons', values: {
    uSpeed: 15, uScale: 13, uComplexity: 48, uBrightness: 54, uSaturation: 85, uBloom: 42, uRibbonCount: 5, uThickness: 14, uTwistAmount: 40,
    uZoom: 50, uRibbonShape: 3, uSpinPattern: 0, uWave: 38, uGlow: 45, uSpread: 0, uAngle: 35, uNoise: 15, uShapeWaves: 50, uShapeSharp: 0,
    uShapeCurl: 40, uShapeTaper: 50, uShapeVariety: 70, uPalette: 16, uHueShift: 48,
  } },
  { name: 'Violet Gate', shader: 'wormhole', values: {
    uSpeed: 15, uScale: 14, uComplexity: 58, uBrightness: 44, uSaturation: 84, uBloom: 46, uChevrons: 10, uRingSize: 48, uRingWidth: 30,
    uTunnelDepth: 70, uSwirl: 62, uZoom: 52, uPalette: 53, uHueShift: 72,
  } },
  { name: 'Gold Tunnel', shader: 'wormhole', values: {
    uSpeed: 12, uScale: 18, uComplexity: 30, uBrightness: 40, uSaturation: 72, uBloom: 34, uChevrons: 6, uRingSize: 70, uRingWidth: 55,
    uTunnelDepth: 40, uSwirl: 18, uZoom: 60, uPalette: 51, uHueShift: 18,
  } },
  { name: 'Forest Ripple', shader: 'layers', values: {
    uSpeed: 13, uScale: 16, uComplexity: 36, uBrightness: 56, uSaturation: 64, uBloom: 28, uLayerCount: 3, uMix: 48, uLayerScale: 55,
    uSpeedOffset: 22, uZoom: 50, uPatternA: 0, uPatternB: 4, uPatternC: 2, uPalette: 54, uHueShift: 26,
  } },
  { name: 'Candy Grid', shader: 'layers', values: {
    uSpeed: 16, uScale: 12, uComplexity: 70, uBrightness: 70, uSaturation: 88, uBloom: 50, uLayerCount: 5, uMix: 62, uLayerScale: 34,
    uSpeedOffset: 58, uZoom: 46, uPatternA: 3, uPatternB: 1, uPatternC: 5, uPalette: 16, uHueShift: 58,
  } },
  { name: 'Endless Lanterns', shader: 'mirrors', values: {
    uSpeed: 15, uBrightness: 56, uSaturation: 72, uBloom: 40, uZoom: 42, uPanX: 50, uPanY: 50, uLampShape: 1, uLampCount: 6, uLampSize: 46,
    uSwing: 40, uFrames: 12, uSpin: 30, uGlow: 48, uFog: 25, uMirrorsWater: 45, uMirrorsStrings: 40, uPalette: 10,
  } },
  { name: 'Mirror Globes', shader: 'mirrors', values: {
    uSpeed: 15, uBrightness: 56, uSaturation: 72, uBloom: 40, uZoom: 42, uPanX: 50, uPanY: 50, uLampShape: 0, uLampCount: 3, uLampSize: 72,
    uSwing: 70, uFrames: 0, uSpin: 35, uGlow: 55, uFog: 22, uPalette: 53,
  } },
  { name: 'Cube Reflections', shader: 'mirrors', values: {
    uSpeed: 15, uBrightness: 56, uSaturation: 72, uBloom: 40, uZoom: 42, uPanX: 50, uPanY: 50, uLampShape: 2, uLampCount: 5, uLampSize: 50,
    uSwing: 30, uFrames: 60, uSpin: 30, uGlow: 40, uFog: 30, uMirrorsRainbow: 60, uPalette: 44,
  } },
  { name: 'Halo Room', shader: 'mirrors', values: {
    uSpeed: 15, uBrightness: 56, uSaturation: 72, uBloom: 40, uZoom: 42, uPanX: 50, uPanY: 50, uLampShape: 3, uLampCount: 6, uLampSize: 62,
    uSwing: 35, uFrames: 20, uSpin: 40, uGlow: 50, uFog: 20, uPalette: 34,
  } },
  { name: 'Funhouse', shader: 'mirrors', values: {
    uSpeed: 15, uBrightness: 56, uSaturation: 72, uBloom: 40, uZoom: 42, uPanX: 50, uPanY: 50, uLampShape: 0, uLampCount: 5, uLampSize: 30,
    uSwing: 60, uFrames: 55, uSpin: 45, uGlow: 50, uFog: 28, uMirrorsWavy: 60, uMirrorsTwinkle: 40, uPalette: 8,
  } },
  { name: 'Breathing Walls', shader: 'blocks', values: {
    uSpeed: 15, uBrightness: 56, uSaturation: 72, uBloom: 40, uZoom: 42, uPanX: 50, uPanY: 50, uBlockMove: 0, uBlockPush: 58, uBlockSize: 32,
    uHallWidth: 45, uSpin: 30, uGlow: 52, uFog: 28, uBlocksGloss: 45, uPalette: 40,
  } },
  { name: 'Piston Hall', shader: 'blocks', values: {
    uSpeed: 15, uBrightness: 56, uSaturation: 72, uBloom: 40, uZoom: 42, uPanX: 50, uPanY: 50, uBlockMove: 1, uBlockPush: 62, uBlockSize: 42,
    uHallWidth: 48, uSpin: 25, uGlow: 65, uFog: 34, uPalette: 48,
  } },
  { name: 'Neon Grid Hall', shader: 'blocks', values: {
    uSpeed: 15, uBrightness: 56, uSaturation: 72, uBloom: 40, uZoom: 42, uPanX: 50, uPanY: 50, uBlockMove: 2, uBlockPush: 50, uBlockSize: 36,
    uHallWidth: 55, uSpin: 35, uGlow: 30, uFog: 30, uBlocksEdges: 75, uBlocksGloss: 40, uPalette: 44,
  } },
  { name: 'Moving Stairs', shader: 'blocks', values: {
    uSpeed: 15, uBrightness: 56, uSaturation: 72, uBloom: 40, uZoom: 42, uPanX: 50, uPanY: 50, uBlockMove: 3, uBlockPush: 60, uBlockSize: 30,
    uHallWidth: 50, uSpin: 30, uGlow: 45, uFog: 26, uBlocksGloss: 30, uPalette: 42,
  } },
  { name: 'Night City', shader: 'blocks', values: {
    uSpeed: 15, uBrightness: 56, uSaturation: 72, uBloom: 40, uZoom: 42, uPanX: 50, uPanY: 50, uBlockMove: 4, uBlockPush: 80, uBlockSize: 20,
    uHallWidth: 62, uSpin: 40, uGlow: 40, uFog: 30, uBlocksLit: 45, uBlocksChase: 30, uPalette: 47,
  } },
  { name: 'Crystal Lake', shader: 'cave', values: {
    uSpeed: 15, uBrightness: 56, uSaturation: 72, uBloom: 40, uZoom: 42, uPanX: 50, uPanY: 50, uCrystals: 70, uCrystalSize: 48, uStone: 60,
    uRipple: 30, uShimmer: 35, uSpin: 30, uGlow: 52, uFog: 26, uPalette: 9,
  } },
  { name: 'Amethyst Cave', shader: 'cave', values: {
    uSpeed: 15, uBrightness: 56, uSaturation: 72, uBloom: 40, uZoom: 42, uPanX: 50, uPanY: 50, uCrystals: 90, uCrystalSize: 62, uStone: 35,
    uRipple: 20, uShimmer: 20, uSpin: 35, uGlow: 62, uFog: 30, uCaveMist: 35, uPalette: 19,
  } },
  { name: 'Firefly Grotto', shader: 'cave', values: {
    uSpeed: 15, uBrightness: 56, uSaturation: 72, uBloom: 40, uZoom: 42, uPanX: 50, uPanY: 50, uCrystals: 40, uCrystalSize: 34, uStone: 75,
    uRipple: 35, uShimmer: 45, uSpin: 25, uGlow: 48, uFog: 34, uCaveFireflies: 80, uCaveShafts: 35, uPalette: 17,
  } },
  { name: 'Lava Veins', shader: 'cave', values: {
    uSpeed: 15, uBrightness: 56, uSaturation: 72, uBloom: 40, uZoom: 42, uPanX: 50, uPanY: 50, uCrystals: 25, uCrystalSize: 40, uStone: 70,
    uRipple: 45, uShimmer: 15, uSpin: 30, uGlow: 50, uFog: 30, uCaveVeins: 85, uCaveMist: 10, uPalette: 36,
  } },
  { name: 'Skylight Cave', shader: 'cave', values: {
    uSpeed: 15, uBrightness: 56, uSaturation: 72, uBloom: 40, uZoom: 42, uPanX: 50, uPanY: 50, uCrystals: 50, uCrystalSize: 42, uStone: 50,
    uRipple: 25, uShimmer: 55, uSpin: 25, uGlow: 42, uFog: 30, uCaveShafts: 80, uCaveDrips: 60, uPalette: 15,
  } },
  { name: 'Neon Tunnel', shader: 'tunnel', values: {
    uSpeed: 30, uScale: 18, uComplexity: 55, uBrightness: 72, uSaturation: 86, uBloom: 50, uTwist: 30, uDetail: 70, uZoom: 52, uTunnelWormhole: 100,
    uTunnelShine: 100, uTunnelOrganic: 80, uPalette: 33, uHueShift: 22,
  } },
  { name: 'Quiet Tunnel', shader: 'tunnel', values: {
    uSpeed: 20, uScale: 22, uComplexity: 28, uBrightness: 58, uSaturation: 48, uBloom: 28, uTwist: 12, uDetail: 22, uZoom: 58, uTunnelWormhole: 100,
    uTunnelShine: 70, uTunnelOrganic: 60, uPalette: 34, uHueShift: 22,
  } },
  { name: 'Helix Tunnel', shader: 'tunnel', values: {
    uSpeed: 32, uScale: 14, uComplexity: 68, uBrightness: 68, uSaturation: 90, uBloom: 56, uTwist: 85, uDetail: 48, uZoom: 48, uTunnelWormhole: 100,
    uTunnelShine: 100, uTunnelOrganic: 100, uPalette: 35, uHueShift: 22,
  } },
  { name: 'Ribbed Tunnel', shader: 'tunnel', values: {
    uSpeed: 26, uScale: 20, uComplexity: 36, uBrightness: 60, uSaturation: 62, uBloom: 32, uTwist: 8, uDetail: 92, uZoom: 58, uTunnelWormhole: 100,
    uTunnelShine: 100, uTunnelOrganic: 40, uPalette: 40, uHueShift: 22,
  } },
  { name: 'Ringed Planet', shader: 'orb', values: {
    uSpeed: 14, uScale: 12, uComplexity: 25, uBrightness: 58, uSaturation: 74, uBloom: 30, uSpin: 30, uDetail: 10, uGlow: 45, uWarp: 8, uZoom: 30,
    uPalette: 38, uOrbRings: 85, uOrbMoons: 3, uOrbPattern: 1, uOrbSparkles: 60, uOrbHalo: 30, uOrbTurnY: 50,
  } },
  { name: 'Glass Orb', shader: 'orb', values: {
    uSpeed: 16, uScale: 20, uComplexity: 40, uBrightness: 70, uSaturation: 78, uBloom: 48, uSpin: 35, uDetail: 30, uZoom: 58, uPalette: 21,
    uHueShift: 30,
  } },
  { name: 'Ember Orb', shader: 'orb', values: {
    uSpeed: 19, uScale: 16, uComplexity: 62, uBrightness: 64, uSaturation: 88, uBloom: 62, uSpin: 70, uDetail: 78, uZoom: 46, uPalette: 5,
    uHueShift: 18,
  } },
  { name: 'Pale Orb', shader: 'orb', values: {
    uSpeed: 13, uScale: 22, uComplexity: 24, uBrightness: 74, uSaturation: 42, uBloom: 30, uSpin: 12, uDetail: 14, uZoom: 64, uPalette: 15,
    uHueShift: 8,
  } },
  { name: 'Hexagon Lights', shader: 'starspin', values: {
    uSpeed: 15, uScale: 18, uComplexity: 44, uBrightness: 60, uSaturation: 85, uBloom: 34, uPointShape: 5, uMotion: 5, uSpin: 40, uWobble: 25,
    uArms: 55, uOrbitCount: 26, uTwist: 35, uPulse: 20, uZoom: 42, uTrailDecay: 80, uPointSize: 54, uObjectScale: 50, uPalette: 34, uTrailBlend: 5,
  } },
  { name: 'Star Garden', shader: 'starspin', values: {
    uSpeed: 14, uScale: 16, uComplexity: 40, uBrightness: 54, uSaturation: 80, uBloom: 40, uPointShape: 4, uMotion: 1, uSpin: 42, uWobble: 28,
    uArms: 70, uOrbitCount: 56, uTwist: 30, uPulse: 22, uZoom: 44, uTrailDecay: 82, uTrailBlend: 0, uPointSize: 52, uPalette: 5, uHueShift: 18,
  } },
  { name: 'Spiral Stars', shader: 'starspin', values: {
    uSpeed: 15, uScale: 18, uComplexity: 44, uBrightness: 54, uSaturation: 74, uBloom: 36, uPointShape: 4, uMotion: 4, uSpin: 55, uWobble: 18,
    uArms: 50, uOrbitCount: 72, uTwist: 40, uPulse: 16, uZoom: 41, uTrailDecay: 82, uTrailBlend: 0, uPointSize: 40, uPalette: 9, uHueShift: 30,
  } },
  { name: 'Rose Drift', shader: 'starspin', values: {
    uSpeed: 13, uScale: 20, uComplexity: 32, uBrightness: 56, uSaturation: 68, uBloom: 44, uPointShape: 4, uMotion: 5, uSpin: 28, uWobble: 22,
    uArms: 78, uOrbitCount: 40, uTwist: 18, uPulse: 15, uZoom: 44, uTrailDecay: 84, uTrailBlend: 0, uPointSize: 58, uPalette: 16, uHueShift: 42,
  } },
  { name: 'Lissajous Stars', shader: 'starspin', values: {
    uSpeed: 17, uScale: 14, uComplexity: 55, uBrightness: 54, uSaturation: 88, uBloom: 52, uPointShape: 4, uMotion: 2, uSpin: 70, uWobble: 55,
    uArms: 40, uOrbitCount: 36, uTwist: 62, uPulse: 48, uZoom: 40, uTrailDecay: 76, uTrailBlend: 0, uPointSize: 46, uPalette: 20, uHueShift: 64,
  } },
  { name: 'Prism Orb', shader: 'orb', values: {
    uSpeed: 22, uScale: 14, uComplexity: 74, uBrightness: 68, uSaturation: 92, uBloom: 66, uSpin: 88, uDetail: 64, uZoom: 50, uPalette: 12,
    uHueShift: 55,
  } },
  { name: 'Sound Wave', shader: 'spectrum', values: {
    uSpeed: 14, uBrightness: 64, uSaturation: 84, uBloom: 46, uLayout: 3, uBarCount: 40, uGap: 30, uGain: 60, uGlow: 70, uRound: 40, uCaps: 0,
    uZoom: 50, uPalette: 9,
  } },
  { name: 'Club Bars', shader: 'spectrum', values: {
    uSpeed: 16, uBrightness: 66, uSaturation: 88, uBloom: 44, uLayout: 0, uBarCount: 40, uGap: 28, uGain: 55, uGlow: 50, uRound: 40, uCaps: 1,
    uZoom: 50, uPalette: 21,
  } },
  { name: 'Mirror Meter', shader: 'spectrum', values: {
    uSpeed: 14, uBrightness: 62, uSaturation: 80, uBloom: 40, uLayout: 1, uBarCount: 56, uGap: 35, uGain: 60, uGlow: 55, uRound: 70, uCaps: 0,
    uZoom: 50, uPalette: 20,
  } },
  { name: 'Sound Ring', shader: 'spectrum', values: {
    uSpeed: 15, uBrightness: 68, uSaturation: 90, uBloom: 50, uLayout: 2, uBarCount: 64, uGap: 30, uGain: 55, uGlow: 60, uRound: 30, uCaps: 1,
    uZoom: 55, uPalette: 8,
  } },
  { name: 'Lotus Mandala', shader: 'mandala', values: {
    uSpeed: 14, uBrightness: 42, uSaturation: 84, uBloom: 20, uPetals: 8, uRings: 5, uSpin: 28, uDetail: 60, uGlow: 35, uWarp: 35, uLineWidth: 30,
    uZoom: 50, uPalette: 10,
  } },
  { name: 'Temple Mandala', shader: 'mandala', values: {
    uSpeed: 12, uBrightness: 62, uSaturation: 72, uBloom: 34, uPetals: 12, uRings: 7, uSpin: 18, uDetail: 80, uGlow: 40, uWarp: 20, uLineWidth: 20,
    uZoom: 52, uPalette: 14,
  } },
  { name: 'Bloom Mandala', shader: 'mandala', values: {
    uSpeed: 17, uBrightness: 70, uSaturation: 92, uBloom: 56, uPetals: 6, uRings: 4, uSpin: 45, uDetail: 40, uGlow: 70, uWarp: 60, uLineWidth: 45,
    uZoom: 46, uPalette: 16,
  } },
  { name: 'Golden Knot', shader: 'knot', values: {
    uSpeed: 20, uBrightness: 48, uSaturation: 70, uBloom: 30, uLoops: 3, uWinds: 7, uCord: 45, uPetalDepth: 0, uGloss: 70, uGlow: 40, uSpin: 40,
    uWarp: 30, uZoom: 50, uPalette: 38,
  } },
  { name: 'Candy Rope', shader: 'knot', values: {
    uSpeed: 20, uBrightness: 48, uSaturation: 74, uBloom: 25, uLoops: 2, uWinds: 5, uCord: 78, uPetalDepth: 0, uGloss: 60, uGlow: 30, uSpin: 45,
    uWarp: 20, uZoom: 50, uKnotRope: 90, uPalette: 46,
  } },
  { name: 'Oil Flower', shader: 'knot', values: {
    uSpeed: 18, uBrightness: 50, uSaturation: 76, uBloom: 35, uLoops: 5, uWinds: 8, uCord: 38, uPetalDepth: 75, uGloss: 85, uGlow: 45, uSpin: 30,
    uWarp: 40, uZoom: 45, uKnotOil: 85, uPalette: 35,
  } },
  { name: 'Light Runner', shader: 'knot', values: {
    uSpeed: 24, uBrightness: 48, uSaturation: 78, uBloom: 45, uLoops: 7, uWinds: 4, uCord: 18, uPetalDepth: 20, uGloss: 50, uGlow: 75, uSpin: 40,
    uWarp: 45, uZoom: 50, uKnotPulse: 85, uKnotDust: 60, uPalette: 44,
  } },
  { name: 'Pearl String', shader: 'knot', values: {
    uSpeed: 16, uBrightness: 46, uSaturation: 62, uBloom: 25, uLoops: 2, uWinds: 3, uCord: 60, uPetalDepth: 30, uGloss: 90, uGlow: 25, uSpin: 35,
    uWarp: 15, uZoom: 50, uKnotBeads: 85, uKnotCage: 25, uPalette: 43,
  } },
  { name: 'Aurora Lace', shader: 'lace', values: {
    uSpeed: 18, uBrightness: 44, uSaturation: 72, uBloom: 35, uWeavePetals: 7, uWeaveRings: 3, uThreads: 7, uThreadWidth: 35, uSwirlTwist: 50,
    uGlow: 40, uSpin: 35, uWarp: 35, uZoom: 50, uLaceShimmer: 30, uPalette: 34,
  } },
  { name: 'Banknote', shader: 'lace', values: {
    uSpeed: 14, uBrightness: 44, uSaturation: 66, uBloom: 25, uWeavePetals: 11, uWeaveRings: 4, uThreads: 9, uThreadWidth: 8, uSwirlTwist: 50,
    uGlow: 30, uSpin: 25, uWarp: 20, uZoom: 50, uLaceGold: 70, uPalette: 39,
  } },
  { name: 'Whirling Silk', shader: 'lace', values: {
    uSpeed: 20, uBrightness: 44, uSaturation: 74, uBloom: 35, uWeavePetals: 4, uWeaveRings: 2, uThreads: 14, uThreadWidth: 45, uSwirlTwist: 78,
    uGlow: 35, uSpin: 45, uWarp: 50, uZoom: 55, uLaceShimmer: 60, uLaceWaves: 35, uPalette: 33,
  } },
  { name: 'Rose Window', shader: 'lace', values: {
    uSpeed: 15, uBrightness: 44, uSaturation: 78, uBloom: 40, uWeavePetals: 6, uWeaveRings: 3, uThreads: 4, uThreadWidth: 45, uSwirlTwist: 50,
    uGlow: 45, uSpin: 25, uWarp: 25, uZoom: 50, uLaceFill: 90, uLaceFlower: 40, uPalette: 32,
  } },
  { name: 'Pearl Net', shader: 'lace', values: {
    uSpeed: 17, uBrightness: 44, uSaturation: 72, uBloom: 30, uWeavePetals: 5, uWeaveRings: 2, uThreads: 8, uThreadWidth: 15, uSwirlTwist: 36,
    uGlow: 50, uSpin: 30, uWarp: 40, uZoom: 50, uLaceBeads: 65, uPalette: 27,
  } },
  { name: 'Reef Marble', shader: 'marble', values: {
    uSpeed: 20, uBrightness: 46, uSaturation: 70, uBloom: 25, uPaint: 0, uStirrers: 6, uStir: 50, uStirSize: 45, uStripes: 35, uGloss: 65, uSpin: 40,
    uZoom: 50, uPalette: 31,
  } },
  { name: 'Gold Veins', shader: 'marble', values: {
    uSpeed: 16, uBrightness: 46, uSaturation: 68, uBloom: 25, uPaint: 1, uStirrers: 5, uStir: 62, uStirSize: 60, uStripes: 18, uGloss: 60, uSpin: 30,
    uZoom: 50, uMarbleGold: 90, uMarbleRough: 25, uPalette: 47,
  } },
  { name: 'Book Cover', shader: 'marble', values: {
    uSpeed: 14, uBrightness: 46, uSaturation: 66, uBloom: 20, uPaint: 1, uStirrers: 4, uStir: 26, uStirSize: 40, uStripes: 65, uGloss: 40, uSpin: 25,
    uZoom: 50, uMarbleComb: 80, uMarbleRough: 20, uPalette: 45,
  } },
  { name: 'Neon Stir', shader: 'marble', values: {
    uSpeed: 24, uBrightness: 52, uSaturation: 78, uBloom: 45, uPaint: 2, uStirrers: 9, uStir: 45, uStirSize: 30, uStripes: 30, uGloss: 30, uSpin: 50,
    uZoom: 50, uMarbleNeon: 90, uPalette: 44,
  } },
  { name: 'Soap Pearl', shader: 'marble', values: {
    uSpeed: 18, uBrightness: 48, uSaturation: 64, uBloom: 30, uPaint: 3, uStirrers: 7, uStir: 48, uStirSize: 55, uStripes: 42, uGloss: 85, uSpin: 35,
    uZoom: 50, uMarblePearl: 85, uMarbleBubbles: 55, uPalette: 28,
  } },
  { name: 'Lapland Night', shader: 'aurora', values: {
    uSpeed: 18, uBrightness: 50, uSaturation: 72, uBloom: 35, uAuroraAngle: 50, uAuroraDrift: 60, uCurtains: 3, uCurtainHeight: 50, uCurtainRays: 45,
    uSkyBlend: 65, uSkyDance: 45, uStarCount: 35, uGlow: 50, uZoom: 50, uPalette: 34,
  } },
  { name: 'Green Fire', shader: 'aurora', values: {
    uSpeed: 24, uBrightness: 48, uSaturation: 74, uBloom: 45, uAuroraAngle: 46, uAuroraDrift: 68, uCurtains: 4, uCurtainHeight: 55, uCurtainRays: 90,
    uSkyBlend: 40, uSkyDance: 80, uStarCount: 25, uGlow: 45, uZoom: 46, uPalette: 22,
  } },
  { name: 'Moonlit Sky', shader: 'aurora', values: {
    uSpeed: 14, uBrightness: 50, uSaturation: 66, uBloom: 30, uAuroraAngle: 53, uAuroraDrift: 42, uCurtains: 3, uCurtainHeight: 50, uCurtainRays: 20,
    uSkyBlend: 80, uSkyDance: 40, uStarCount: 45, uGlow: 75, uZoom: 54, uAuroraMoon: 65, uPalette: 47,
  } },
  { name: 'Pink Curtains', shader: 'aurora', values: {
    uSpeed: 20, uBrightness: 48, uSaturation: 70, uBloom: 40, uAuroraAngle: 62, uAuroraDrift: 64, uCurtains: 4, uCurtainHeight: 65, uCurtainRays: 55,
    uSkyBlend: 60, uSkyDance: 80, uStarCount: 35, uGlow: 55, uZoom: 50, uPalette: 44,
  } },
  { name: 'Falling Stars', shader: 'aurora', values: {
    uSpeed: 17, uBrightness: 50, uSaturation: 72, uBloom: 35, uAuroraAngle: 50, uAuroraDrift: 55, uCurtains: 2, uCurtainHeight: 90, uCurtainRays: 40,
    uSkyBlend: 90, uSkyDance: 25, uStarCount: 95, uGlow: 45, uZoom: 45, uAuroraMeteors: 85, uPalette: 35,
  } },
  { name: 'New Year', shader: 'fireworks', values: {
    uSpeed: 24, uBrightness: 50, uSaturation: 74, uBloom: 40, uFireworkKind: 0, uShells: 6, uClimbSpeed: 50, uBurstSpeed: 50, uBurstSize: 55,
    uSparkCount: 45, uSparkTail: 45, uSparkFall: 40, uGlow: 50, uZoom: 50, uFireworksSmoke: 35, uFireworksSecond: 40, uPalette: 8,
  } },
  { name: 'Golden Willow', shader: 'fireworks', values: {
    uSpeed: 17, uBrightness: 52, uSaturation: 68, uBloom: 45, uFireworkKind: 3, uShells: 4, uClimbSpeed: 40, uBurstSpeed: 45, uBurstSize: 78,
    uSparkCount: 60, uSparkTail: 90, uSparkFall: 62, uGlow: 55, uZoom: 50, uFireworksSmoke: 25, uPalette: 42,
  } },
  { name: 'Ring Parade', shader: 'fireworks', values: {
    uSpeed: 24, uBrightness: 50, uSaturation: 74, uBloom: 40, uFireworkKind: 2, uShells: 7, uClimbSpeed: 60, uBurstSpeed: 45, uBurstSize: 50,
    uSparkCount: 70, uSparkTail: 15, uSparkFall: 20, uGlow: 50, uZoom: 50, uFireworksHeart: 85, uPalette: 44,
  } },
  { name: 'Falling Hearts', shader: 'fireworks', values: {
    uSpeed: 19, uBrightness: 50, uSaturation: 78, uBloom: 40, uFireworkKind: 5, uShells: 4, uClimbSpeed: 50, uBurstSpeed: 40, uBurstSize: 60,
    uSparkCount: 80, uSparkTail: 12, uSparkFall: 25, uGlow: 60, uZoom: 50, uPalette: 27,
  } },
  { name: 'Crackling Palms', shader: 'fireworks', values: {
    uSpeed: 26, uBrightness: 50, uSaturation: 74, uBloom: 45, uFireworkKind: 4, uShells: 6, uClimbSpeed: 65, uBurstSpeed: 65, uBurstSize: 70,
    uSparkCount: 55, uSparkTail: 80, uSparkFall: 50, uGlow: 50, uZoom: 50, uFireworksCrackle: 75, uFireworksSmoke: 65, uPalette: 26,
  } },
  { name: 'Chain Reaction', shader: 'fireworks', values: {
    uSpeed: 20, uBrightness: 50, uSaturation: 76, uBloom: 40, uFireworkKind: 1, uShells: 4, uClimbSpeed: 60, uBurstSpeed: 55, uBurstSize: 60,
    uSparkCount: 35, uSparkTail: 50, uSparkFall: 35, uGlow: 55, uZoom: 50, uFireworksSecond: 85, uFireworksThird: 80, uFireworksSmoke: 40,
    uFireworksCrackle: 90, uPalette: 36,
  } },
  { name: 'River of Light', shader: 'particles', values: {
    uSpeed: 16, uBrightness: 50, uSaturation: 72, uBloom: 40, uDance: 0, uGrains: 60, uGrainSize: 13, uGrainMix: 60, uGrainTail: 90, uGrainForce: 50,
    uGrainSwirl: 20, uGrainHold: 55, uGlow: 40, uZoom: 50, uPalette: 9,
  } },
  { name: 'Spiral Galaxy', shader: 'particles', values: {
    uSpeed: 14, uBrightness: 50, uSaturation: 72, uBloom: 40, uDance: 1, uGrains: 62, uGrainSize: 14, uGrainMix: 75, uGrainTail: 0, uGrainForce: 45,
    uGrainSwirl: 12, uGrainHold: 60, uGlow: 45, uParticlesTwinkle: 35, uZoom: 50, uPalette: 35,
  } },
  { name: 'Whirlpool', shader: 'particles', values: {
    uSpeed: 14, uBrightness: 52, uSaturation: 72, uBloom: 40, uDance: 1, uGrains: 88, uGrainSize: 12, uGrainMix: 75, uGrainTail: 0, uGrainForce: 50,
    uGrainHold: 65, uGlow: 45, uZoom: 50, uGrainSwirl: 4, uGalaxy: 2, uParticlesArms: 2, uParticlesNatural: 70, uParticlesClouds: 60,
    uParticlesDust: 55, uParticlesFar: 40, uParticlesTwinkle: 30, uPalette: 35,
  } },
  { name: 'Milky Way', shader: 'particles', values: {
    uSpeed: 14, uBrightness: 52, uSaturation: 72, uBloom: 40, uDance: 1, uGrains: 88, uGrainSize: 12, uGrainMix: 75, uGrainTail: 0, uGrainForce: 50,
    uGrainHold: 65, uGlow: 45, uZoom: 33, uPanY: 56, uGrainSwirl: 4, uGalaxy: 3, uParticlesArms: 4, uParticlesNatural: 85, uParticlesClouds: 55,
    uParticlesDust: 60, uParticlesFar: 60, uParticlesTwinkle: 30, uPalette: 31,
  } },
  { name: 'Feather Galaxy', shader: 'particles', values: {
    uSpeed: 14, uBrightness: 52, uSaturation: 72, uBloom: 40, uDance: 1, uGrains: 88, uGrainSize: 12, uGrainMix: 75, uGrainTail: 0, uGrainForce: 50,
    uGrainHold: 65, uGlow: 45, uZoom: 38, uPanY: 55, uGrainSwirl: 4, uGalaxy: 4, uParticlesArms: 4, uParticlesNatural: 25, uParticlesClouds: 45,
    uParticlesDust: 35, uParticlesFar: 30, uParticlesTwinkle: 30, uPalette: 33,
  } },
  { name: 'Ring of Stars', shader: 'particles', values: {
    uSpeed: 14, uBrightness: 52, uSaturation: 72, uBloom: 40, uDance: 1, uGrains: 88, uGrainSize: 12, uGrainMix: 75, uGrainTail: 0, uGrainForce: 50,
    uGrainHold: 65, uGlow: 45, uZoom: 50, uGrainSwirl: 4, uGalaxy: 5, uParticlesNatural: 45, uParticlesClouds: 40, uParticlesDust: 20,
    uParticlesFar: 50, uParticlesTwinkle: 30, uPalette: 34,
  } },
  { name: 'Cosmic Wheel', shader: 'particles', values: {
    uSpeed: 14, uBrightness: 52, uSaturation: 72, uBloom: 40, uDance: 1, uGrains: 88, uGrainSize: 12, uGrainMix: 75, uGrainTail: 0, uGrainForce: 50,
    uGrainHold: 65, uGlow: 45, uZoom: 50, uGrainSwirl: 4, uGalaxy: 6, uParticlesArms: 2, uParticlesNatural: 20, uParticlesClouds: 60,
    uParticlesDust: 15, uParticlesFar: 35, uParticlesTwinkle: 30, uPalette: 44,
  } },
  { name: 'Sombrero', shader: 'particles', values: {
    uSpeed: 14, uBrightness: 52, uSaturation: 72, uBloom: 40, uDance: 1, uGrains: 88, uGrainSize: 12, uGrainMix: 75, uGrainTail: 0, uGrainForce: 50,
    uGrainHold: 65, uGlow: 45, uZoom: 50, uGrainSwirl: 4, uGalaxy: 7, uParticlesNatural: 75, uParticlesClouds: 0, uParticlesDust: 100,
    uParticlesFar: 60, uParticlesTwinkle: 30, uPalette: 38,
  } },
  { name: 'Star Ball', shader: 'particles', values: {
    uSpeed: 14, uBrightness: 52, uSaturation: 72, uBloom: 40, uDance: 1, uGrains: 88, uGrainSize: 8, uGrainMix: 75, uGrainTail: 0, uGrainForce: 50,
    uGrainHold: 65, uGlow: 25, uZoom: 50, uGrainSwirl: 4, uGalaxy: 8, uParticlesNatural: 60, uParticlesFar: 40, uParticlesTwinkle: 50, uPalette: 26,
  } },
  { name: 'Two Galaxies Meet', shader: 'particles', values: {
    uSpeed: 14, uBrightness: 52, uSaturation: 72, uBloom: 40, uDance: 1, uGrains: 88, uGrainSize: 12, uGrainMix: 75, uGrainTail: 0, uGrainForce: 50,
    uGrainHold: 65, uGlow: 45, uZoom: 32, uPanY: 57, uGrainSwirl: 4, uGalaxy: 9, uParticlesArms: 2, uParticlesNatural: 50, uParticlesClouds: 55,
    uParticlesDust: 40, uParticlesFar: 50, uParticlesTwinkle: 30, uPalette: 53,
  } },
  { name: 'Black Hole Jets', shader: 'particles', values: {
    uSpeed: 14, uBrightness: 52, uSaturation: 72, uBloom: 40, uDance: 1, uGrains: 88, uGrainSize: 12, uGrainMix: 75, uGrainTail: 0, uGrainForce: 50,
    uGrainHold: 65, uGlow: 45, uZoom: 50, uGrainSwirl: 4, uGalaxy: 10, uParticlesArms: 2, uParticlesNatural: 35, uParticlesClouds: 40,
    uParticlesDust: 50, uParticlesFar: 45, uParticlesTwinkle: 30, uPalette: 39,
  } },
  { name: 'Star Nursery', shader: 'particles', values: {
    uSpeed: 14, uBrightness: 52, uSaturation: 72, uBloom: 40, uDance: 1, uGrains: 88, uGrainSize: 12, uGrainMix: 75, uGrainTail: 0, uGrainForce: 50,
    uGrainHold: 65, uGlow: 45, uZoom: 50, uGrainSwirl: 4, uGalaxy: 11, uParticlesNatural: 40, uParticlesClouds: 100, uParticlesDust: 45,
    uParticlesFar: 50, uParticlesTwinkle: 30, uPalette: 53,
  } },
  { name: 'Galaxy Tour', shader: 'particles', values: {
    uSpeed: 14, uBrightness: 52, uSaturation: 72, uBloom: 40, uDance: 1, uGrains: 88, uGrainSize: 12, uGrainMix: 75, uGrainTail: 0, uGrainForce: 50,
    uGrainHold: 65, uGlow: 45, uZoom: 50, uGrainSwirl: 4, uGalaxy: 1, uParticlesArms: 2, uParticlesNatural: 45, uParticlesClouds: 50,
    uParticlesDust: 45, uParticlesFar: 45, uParticlesTwinkle: 30, uPalette: 51,
  } },
  { name: 'Golden Fountain', shader: 'particles', values: {
    uSpeed: 20, uBrightness: 50, uSaturation: 72, uBloom: 45, uDance: 2, uGrains: 38, uGrainSize: 20, uGrainMix: 50, uGrainTail: 30, uGrainForce: 50,
    uGrainSwirl: 18, uGrainHold: 60, uGlow: 45, uZoom: 50, uPalette: 38,
  } },
  { name: 'Tornado', shader: 'particles', values: {
    uSpeed: 20, uBrightness: 50, uSaturation: 70, uBloom: 35, uDance: 3, uGrains: 55, uGrainSize: 16, uGrainMix: 50, uGrainTail: 45, uGrainForce: 55,
    uGrainSwirl: 20, uGrainHold: 70, uGlow: 35, uZoom: 50, uPalette: 34,
  } },
  { name: 'Shape Shifter', shader: 'particles', values: {
    uSpeed: 18, uBrightness: 50, uSaturation: 74, uBloom: 40, uDance: 4, uGrainForm: 0, uGrains: 52, uGrainSize: 18, uGrainMix: 50, uGrainTail: 30,
    uGrainForce: 55, uGrainSwirl: 12, uGrainHold: 60, uGlow: 40, uZoom: 50, uPalette: 8,
  } },
  { name: 'Sea of Lights', shader: 'particles', values: {
    uSpeed: 16, uBrightness: 50, uSaturation: 70, uBloom: 40, uDance: 5, uGrains: 62, uGrainSize: 16, uGrainMix: 55, uGrainTail: 0, uGrainForce: 55,
    uGrainSwirl: 8, uGrainHold: 60, uGlow: 40, uZoom: 50, uPalette: 33,
  } },
  { name: 'Floating Bubbles', shader: 'particles', values: {
    uSpeed: 14, uBrightness: 50, uSaturation: 66, uBloom: 30, uDance: 0, uGrains: 10, uGrainLook: 2, uGrainSize: 100, uGrainMix: 90, uGrainForce: 40,
    uGrainSwirl: 30, uGrainHold: 40, uGlow: 15, uZoom: 50, uPalette: 42,
  } },
  { name: 'Exploding Heart', shader: 'particles', values: {
    uSpeed: 18, uBrightness: 50, uSaturation: 78, uBloom: 45, uDance: 4, uGrainForm: 3, uGrains: 50, uGrainSize: 20, uGrainMix: 50, uGrainTail: 45,
    uGrainForce: 35, uGrainSwirl: 10, uGrainHold: 42, uGlow: 45, uParticlesBursts: 55, uParticlesHeat: 30, uZoom: 50, uPalette: 37,
  } },
  { name: 'Quiet Hills', shader: 'landscape', values: {
    uSpeed: 16, uBrightness: 50, uSaturation: 60, uBloom: 20, uRidges: 3, uRidgeHeight: 40, uRidgeRough: 20, uRidgeLevel: 30, uRidgeMist: 35,
    uRidgeTint: 45, uRidgeSky: 35, uZoom: 50, uOwnSky: 100, uOwnSkyHour: 42, uPalette: 34,
  } },
  { name: 'Winter Forest', shader: 'landscape', values: {
    uSpeed: 16, uBrightness: 50, uSaturation: 55, uBloom: 20, uRidges: 4, uRidgeHeight: 65, uRidgeRough: 60, uRidgeLevel: 32, uRidgeMist: 55,
    uRidgeTint: 35, uRidgeSky: 40, uZoom: 50, uLandscapeTrees: 60, uLandscapeCabins: 35, uOwnSky: 100, uOwnSkyHour: 18, uPalette: 35,
  } },
  { name: 'Skyline of Sound', shader: 'city', values: {
    uSpeed: 16, uBrightness: 52, uSaturation: 66, uBloom: 22, uSkylineHeight: 88, uSkylineWidth: 58, uSkylineLevel: 25, uSkylineWindows: 58,
    uSkylineTint: 55, uSkylineHaze: 55, uZoom: 50, uCityStyle: 3, uCityMusic: 100, uCityPace: 35, uCityPanes: 55, uCityLamps: 35, uCityTraffic: 40,
    uCityTowers: 30, uOwnSky: 100, uOwnSkyHour: 24, uPalette: 47,
  } },
  { name: 'Desert Skyline', shader: 'city', values: {
    uSpeed: 16, uBrightness: 52, uSaturation: 64, uBloom: 22, uSkylineHeight: 92, uSkylineWidth: 52, uSkylineLevel: 22, uSkylineWindows: 52,
    uSkylineTint: 45, uSkylineHaze: 50, uZoom: 50, uCityStyle: 1, uCityMusic: 70, uCityPace: 25, uCityPanes: 60, uCityLamps: 22, uCityTraffic: 0,
    uCityTowers: 35, uOwnSky: 100, uOwnSkyHour: 37, uPalette: 26,
  } },
  { name: 'Planet City', shader: 'city', values: {
    uSpeed: 16, uBrightness: 52, uSaturation: 70, uBloom: 25, uSkylineHeight: 80, uSkylineWidth: 66, uSkylineLevel: 45, uSkylineWindows: 78,
    uSkylineTint: 65, uSkylineHaze: 70, uZoom: 50, uCityStyle: 2, uCityMusic: 60, uCityPace: 30, uCityPanes: 72, uCityLamps: 50, uCityTraffic: 85,
    uCityTowers: 20, uOwnSky: 100, uOwnSkyHour: 32, uPalette: 53,
  } },
  { name: 'Sleeping City', shader: 'city', values: {
    uSpeed: 16, uBrightness: 50, uSaturation: 60, uBloom: 20, uSkylineHeight: 40, uSkylineWidth: 40, uSkylineLevel: 25, uSkylineWindows: 40,
    uSkylineTint: 35, uSkylineHaze: 35, uZoom: 50, uOwnSky: 100, uOwnSkyHour: 22, uPalette: 8,
  } },
  { name: 'Downtown', shader: 'city', values: {
    uSpeed: 16, uBrightness: 50, uSaturation: 66, uBloom: 25, uSkylineHeight: 75, uSkylineWidth: 30, uSkylineLevel: 15, uSkylineWindows: 70,
    uSkylineTint: 55, uSkylineHaze: 50, uZoom: 50, uCityTowers: 60, uOwnSky: 100, uOwnSkyHour: 46, uPalette: 44,
  } },
  { name: 'Still Water', shader: 'water', values: {
    uSpeed: 16, uBrightness: 50, uSaturation: 62, uBloom: 20, uShoreLevel: 35, uShoreMirror: 65, uShoreWaves: 30, uShoreWaveSize: 40, uShoreBlur: 35,
    uShoreTint: 45, uZoom: 50, uOwnSky: 100, uOwnSkyHour: 45, uPalette: 34,
  } },
  { name: 'Moon Glitter', shader: 'water', values: {
    uSpeed: 20, uBrightness: 50, uSaturation: 62, uBloom: 25, uShoreLevel: 45, uShoreMirror: 75, uShoreWaves: 55, uShoreWaveSize: 55, uShoreBlur: 45,
    uShoreTint: 60, uZoom: 50, uWaterSparkle: 60, uOwnSky: 100, uOwnSkyHour: 8, uPalette: 35,
  } },
  { name: 'Night Bus', shader: 'rain', values: {
    uSpeed: 20, uBrightness: 50, uSaturation: 70, uBloom: 35, uDropCount: 55, uDropSize: 45, uSlide: 45, uMist: 25, uLightSize: 50, uLightCount: 55,
    uTraffic: 45, uGlow: 50, uZoom: 50, uRainCars: 60, uPalette: 40,
  } },
  { name: 'Cafe Window', shader: 'rain', values: {
    uSpeed: 12, uBrightness: 48, uSaturation: 66, uBloom: 40, uDropCount: 35, uDropSize: 70, uSlide: 25, uMist: 65, uLightSize: 75, uLightCount: 50,
    uTraffic: 10, uGlow: 60, uZoom: 50, uRainBeads: 45, uPalette: 26,
  } },
  { name: 'Neon Alley', shader: 'rain', values: {
    uSpeed: 20, uBrightness: 48, uSaturation: 76, uBloom: 45, uDropCount: 70, uDropSize: 35, uSlide: 50, uMist: 15, uLightSize: 40, uLightCount: 35,
    uTraffic: 20, uGlow: 60, uZoom: 50, uRainNeon: 85, uRainStreaks: 50, uPalette: 44,
  } },
  { name: 'Cloudburst', shader: 'rain', values: {
    uSpeed: 28, uBrightness: 52, uSaturation: 66, uBloom: 30, uDropCount: 100, uDropSize: 30, uSlide: 90, uMist: 30, uLightSize: 35, uLightCount: 65,
    uTraffic: 30, uGlow: 45, uZoom: 50, uRainStreaks: 90, uRainBeads: 60, uPalette: 33,
  } },
  { name: 'Holiday Lights', shader: 'rain', values: {
    uSpeed: 14, uBrightness: 48, uSaturation: 74, uBloom: 40, uDropCount: 45, uDropSize: 55, uSlide: 30, uMist: 20, uLightSize: 28, uLightCount: 95,
    uTraffic: 8, uGlow: 65, uZoom: 50, uPalette: 50,
  } },
  { name: 'Moon Jellies', shader: 'jelly', values: {
    uSpeed: 20, uBrightness: 50, uSaturation: 70, uBloom: 40, uSwarm: 6, uBellSize: 45, uTentacleLength: 50, uFrills: 55, uSwimPulse: 55,
    uCurrent: 40, uDeepWater: 45, uGlow: 50, uZoom: 50, uJellyPlankton: 40, uSwimUp: 40, uSwarmKinds: 80, uPalette: 35,
  } },
  { name: 'Lagoon Drift', shader: 'jelly', values: {
    uSpeed: 16, uBrightness: 50, uSaturation: 66, uBloom: 35, uSwarm: 4, uBellSize: 65, uTentacleLength: 40, uFrills: 75, uSwimPulse: 40,
    uCurrent: 65, uDeepWater: 5, uGlow: 40, uZoom: 50, uJellyRays: 80, uJellyBubbles: 45, uSwimUp: 35, uSwarmKinds: 70, uPalette: 33,
  } },
  { name: 'Neon Deep', shader: 'jelly', values: {
    uSpeed: 24, uBrightness: 50, uSaturation: 78, uBloom: 50, uSwarm: 7, uBellSize: 40, uTentacleLength: 65, uFrills: 25, uSwimPulse: 75,
    uCurrent: 45, uDeepWater: 95, uGlow: 75, uZoom: 50, uJellyDots: 90, uJellyPlankton: 55, uSwimUp: 45, uSwarmKinds: 100, uPalette: 44,
  } },
  // Four in a swarm that rises, so there is always one in the picture.
  { name: 'The Big One', shader: 'jelly', values: {
    uSpeed: 12, uBrightness: 50, uSaturation: 72, uBloom: 40, uSwarm: 4, uBellSize: 95, uTentacleLength: 45, uFrills: 100, uSwimPulse: 65,
    uCurrent: 35, uDeepWater: 70, uGlow: 60, uZoom: 50, uJellyPlankton: 80, uJellyDots: 40, uSwimUp: 35, uSwarmKinds: 45, uPalette: 37,
  } },
  { name: 'Tiny Jellyfish', shader: 'jelly', values: {
    uSpeed: 22, uBrightness: 50, uSaturation: 68, uBloom: 35, uSwarm: 9, uBellSize: 12, uTentacleLength: 20, uFrills: 70, uSwimPulse: 85,
    uCurrent: 55, uDeepWater: 0, uGlow: 50, uZoom: 50, uJellyBubbles: 80, uJellyRays: 40, uSwimUp: 50, uSwarmKinds: 90, uPalette: 46,
  } },
  { name: 'Brass Works', shader: 'gears', values: {
    uSpeed: 18, uBrightness: 48, uSaturation: 67, uBloom: 25, uTeeth: 20, uGearSize: 30, uGearLayers: 3, uGearCount: 85, uGearMetal: 90,
    uGearShine: 55, uSpin: 35, uGlow: 45, uZoom: 50, uGearMix: 45, uGearPlanets: 35, uGearOvals: 30, uGearRacks: 25, uPalette: 42,
  } },
  { name: 'Fine Watch', shader: 'gears', values: {
    uSpeed: 16, uBrightness: 48, uSaturation: 70, uBloom: 30, uTeeth: 40, uGearSize: 28, uGearLayers: 4, uGearCount: 95, uGearMetal: 80,
    uGearShine: 70, uSpin: 30, uGlow: 50, uZoom: 50, uGearsJewels: 100, uGearsEngrave: 60, uGearsTick: 100, uGearMix: 50, uGearPlanets: 50,
    uGearOvals: 15, uGearRacks: 0, uPalette: 55,
  } },
  { name: 'Toy Factory', shader: 'gears', values: {
    uSpeed: 24, uBrightness: 48, uSaturation: 74, uBloom: 20, uTeeth: 12, uGearSize: 28, uGearLayers: 2, uGearCount: 85, uGearMetal: 0,
    uGearShine: 40, uSpin: 45, uGlow: 30, uZoom: 50, uGearMix: 30, uGearPlanets: 15, uGearOvals: 45, uGearRacks: 50, uPalette: 46,
  } },
  { name: 'Steam Engine', shader: 'gears', values: {
    uSpeed: 20, uBrightness: 48, uSaturation: 68, uBloom: 35, uTeeth: 16, uGearSize: 45, uGearLayers: 4, uGearCount: 50, uGearMetal: 75,
    uGearShine: 45, uSpin: 30, uGlow: 85, uZoom: 50, uGearsSteam: 80, uGearMix: 80, uGearPlanets: 10, uGearOvals: 0, uGearRacks: 45, uPalette: 48,
  } },
  { name: 'Neon Machine', shader: 'gears', values: {
    uSpeed: 22, uBrightness: 48, uSaturation: 78, uBloom: 45, uTeeth: 24, uGearSize: 26, uGearLayers: 4, uGearCount: 60, uGearMetal: 5,
    uGearShine: 90, uSpin: 50, uGlow: 80, uZoom: 50, uGearsJewels: 80, uGearMix: 25, uGearPlanets: 70, uGearOvals: 45, uGearRacks: 10, uPalette: 44,
  } },
  { name: 'Plain Gears', shader: 'gears', values: {
    uSpeed: 18, uBrightness: 50, uSaturation: 67, uBloom: 10, uGearsStyle: 1, uTeeth: 12, uGearSize: 24, uGearLayers: 2, uGearCount: 85,
    uGearMetal: 100, uSpin: 35, uGlow: 40, uZoom: 50, uGearMix: 85, uGearPlanets: 15, uGearOvals: 0, uGearRacks: 0,
  } },
  { name: 'CAD Assembly', shader: 'gears', values: {
    uSpeed: 18, uBrightness: 50, uSaturation: 67, uBloom: 10, uGearsStyle: 2, uTeeth: 16, uGearSize: 55, uGearLayers: 2, uGearCount: 85,
    uGearMetal: 100, uGearShine: 55, uSpin: 30, uGlow: 45, uZoom: 50, uGearMix: 90, uGearPlanets: 60, uGearOvals: 0, uGearRacks: 40,
  } },
  { name: 'CAD Lines', shader: 'gears', values: {
    uSpeed: 18, uBrightness: 50, uSaturation: 67, uBloom: 20, uGearsStyle: 3, uGearsLines: 75, uTeeth: 26, uGearSize: 60, uGearLayers: 2,
    uGearCount: 90, uGearMetal: 100, uSpin: 30, uGlow: 60, uZoom: 50, uGearMix: 75, uGearPlanets: 75, uGearOvals: 0, uGearRacks: 0,
  } },
  { name: 'Gear Blueprint', shader: 'gears', values: {
    uSpeed: 16, uBrightness: 50, uSaturation: 67, uBloom: 10, uGearsStyle: 4, uGearsNotes: 65, uTeeth: 28, uGearSize: 52, uGearLayers: 2,
    uGearCount: 85, uGearMetal: 100, uSpin: 28, uGlow: 50, uZoom: 50, uGearMix: 20, uGearPlanets: 30, uGearOvals: 20, uGearRacks: 60,
  } },
  { name: 'Inventor\'s Sketch', shader: 'gears', values: {
    uSpeed: 15, uBrightness: 50, uSaturation: 67, uBloom: 5, uGearsStyle: 5, uGearsNotes: 40, uGearsLines: 90, uTeeth: 13, uGearSize: 38,
    uGearLayers: 2, uGearCount: 85, uGearMetal: 100, uSpin: 26, uGlow: 45, uZoom: 50, uGearMix: 55, uGearPlanets: 30, uGearOvals: 80, uGearRacks: 45,
  } },
  { name: 'Drawing Board', shader: 'gears', values: {
    uSpeed: 20, uBrightness: 50, uSaturation: 67, uBloom: 10, uGearsStyle: 4, uGearsNotes: 80, uGearsDraw: 45, uTeeth: 20, uGearSize: 60,
    uGearLayers: 2, uGearCount: 85, uGearMetal: 100, uSpin: 32, uGlow: 50, uZoom: 50, uGearMix: 60, uGearPlanets: 50, uGearOvals: 35, uGearRacks: 25,
  } },
  { name: 'Julia Drift', shader: 'fractals', values: {
    uSpeed: 15, uBrightness: 62, uSaturation: 80, uBloom: 36, uFractal: 0, uArms: 2, uDive: 45, uMorph: 45, uBands: 40, uGlow: 40, uZoom: 50,
    uPalette: 9,
  } },
  { name: 'Seahorse Dive', shader: 'fractals', values: {
    uSpeed: 15, uBrightness: 62, uSaturation: 80, uBloom: 36, uFractal: 1, uArms: 2, uDive: 80, uMorph: 15, uBands: 45, uGlow: 40, uZoom: 50,
    uPalette: 10,
  } },
  { name: 'Burning Ship', shader: 'fractals', values: {
    uSpeed: 15, uBrightness: 62, uSaturation: 80, uBloom: 36, uFractal: 2, uArms: 2, uDive: 30, uMorph: 20, uBands: 35, uGlow: 55, uZoom: 50,
    uPalette: 5,
  } },
  { name: 'Newton Petals', shader: 'fractals', values: {
    uSpeed: 15, uBrightness: 62, uSaturation: 80, uBloom: 36, uFractal: 3, uArms: 4, uDive: 40, uMorph: 50, uBands: 30, uGlow: 35, uZoom: 50,
    uPalette: 16,
  } },
  { name: 'Endless Triangles', shader: 'fractals', values: {
    uSpeed: 15, uBrightness: 62, uSaturation: 80, uBloom: 36, uFractal: 4, uArms: 2, uDive: 70, uMorph: 45, uBands: 45, uGlow: 45, uZoom: 50,
    uPalette: 14,
  } },
  { name: 'Snowflake Dive', shader: 'fractals', values: {
    uSpeed: 15, uBrightness: 62, uSaturation: 80, uBloom: 36, uFractal: 5, uArms: 2, uDive: 65, uMorph: 30, uBands: 40, uGlow: 50, uZoom: 50,
    uPalette: 15,
  } },
  { name: 'Bubble Foam', shader: 'fractals', values: {
    uSpeed: 15, uBrightness: 62, uSaturation: 80, uBloom: 36, uFractal: 6, uArms: 2, uDive: 30, uMorph: 50, uBands: 35, uGlow: 30, uZoom: 50,
    uPalette: 19,
  } },
  { name: 'Crystal Garden', shader: 'fractals', values: {
    uSpeed: 15, uBrightness: 62, uSaturation: 80, uBloom: 36, uFractal: 7, uArms: 6, uDive: 40, uMorph: 45, uBands: 30, uGlow: 30, uZoom: 50,
    uPalette: 21,
  } },
  { name: 'Julia Star', shader: 'fractals', values: {
    uSpeed: 15, uBrightness: 62, uSaturation: 80, uBloom: 36, uFractal: 0, uArms: 5, uDive: 20, uMorph: 50, uBands: 45, uGlow: 45, uZoom: 50,
    uPalette: 12,
  } },
  { name: 'Window Frost', shader: 'frost', values: {
    uSpeed: 18, uBrightness: 50, uSaturation: 70, uBloom: 30, uIceArms: 6, uIceSeeds: 22, uIceBranch: 78, uIceSharp: 70, uIceTwigs: 14,
    uIceTurn: 100, uIceGrow: 30, uIceStay: 25, uIceRelief: 60, uGlow: 40, uZoom: 50, uFrostTips: 40, uPalette: 33,
  } },
  { name: 'Snow Star', shader: 'frost', values: {
    uSpeed: 18, uBrightness: 50, uSaturation: 66, uBloom: 35, uIceArms: 6, uIceSeeds: 1, uIceBranch: 58, uIceSharp: 62, uIceTwigs: 8, uIceTurn: 0,
    uIceGrow: 35, uIceStay: 20, uIceRelief: 65, uGlow: 50, uZoom: 50, uFrostTips: 45, uFrostSparkle: 35, uPalette: 47,
  } },
  { name: 'Ice Pyramids', shader: 'frost', values: {
    uSpeed: 16, uBrightness: 52, uSaturation: 72, uBloom: 35, uIceArms: 6, uIceSeeds: 9, uIceBranch: 28, uIceSharp: 60, uIceTwigs: 8, uIceTurn: 80,
    uIceGrow: 30, uIceStay: 25, uIceRelief: 85, uGlow: 60, uZoom: 50, uFrostClear: 85, uFrostRings: 25, uPalette: 34,
  } },
  { name: 'Metal Ferns', shader: 'frost', values: {
    uSpeed: 18, uBrightness: 50, uSaturation: 70, uBloom: 30, uIceArms: 4, uIceSeeds: 7, uIceBranch: 62, uIceSharp: 85, uIceTwigs: 14, uIceTurn: 100,
    uIceGrow: 35, uIceStay: 25, uIceRelief: 95, uGlow: 35, uZoom: 50, uPalette: 42,
  } },
  { name: 'Agate Rings', shader: 'frost', values: {
    uSpeed: 18, uBrightness: 48, uSaturation: 74, uBloom: 25, uIceArms: 5, uIceSeeds: 16, uIceBranch: 8, uIceSharp: 35, uIceTwigs: 12, uIceTurn: 100,
    uIceGrow: 45, uIceStay: 35, uIceRelief: 45, uGlow: 30, uZoom: 50, uFrostRings: 85, uPalette: 31,
  } },
  { name: 'Heat Bloom', shader: 'frost', values: {
    uSpeed: 18, uBrightness: 48, uSaturation: 74, uBloom: 35, uIceArms: 8, uIceSeeds: 1, uIceBranch: 82, uIceSharp: 60, uIceTwigs: 8, uIceTurn: 0,
    uIceGrow: 40, uIceStay: 15, uIceRelief: 50, uGlow: 50, uZoom: 50, uFrostHeat: 80, uFrostTips: 70, uPalette: 48,
  } },
  { name: 'Amethyst Burst', shader: 'gem', values: {
    uSpeed: 18, uBrightness: 50, uSaturation: 74, uBloom: 40, uMineral: 0, uStoneCount: 11, uLength: 42, uCorners: 35, uUneven: 30, uVariety: 55,
    uFan: 80, uGrowTime: 60, uGemKeep: 60, uGrownStay: 25, uClear: 70, uSpin: 30, uGlow: 55, uZoom: 60, uPalette: 35,
  } },
  { name: 'Rock Crystal', shader: 'gem', values: {
    uSpeed: 16, uBrightness: 52, uSaturation: 70, uBloom: 35, uMineral: 0, uStoneCount: 7, uLength: 70, uCorners: 55, uUneven: 45, uVariety: 60,
    uFan: 40, uGrowTime: 55, uGemKeep: 60, uGrownStay: 25, uClear: 95, uSpin: 28, uGlow: 25, uZoom: 50, uGemFire: 25, uGemLayers: 40, uPalette: 43,
  } },
  { name: 'Emerald Columns', shader: 'gem', values: {
    uSpeed: 16, uBrightness: 52, uSaturation: 74, uBloom: 35, uMineral: 1, uStoneCount: 9, uLength: 60, uCorners: 30, uUneven: 20, uVariety: 65,
    uFan: 15, uGrowTime: 60, uGemKeep: 60, uGrownStay: 30, uClear: 75, uSpin: 25, uGlow: 50, uZoom: 50, uGemLines: 35, uPalette: 29,
  } },
  { name: 'Sun Topaz', shader: 'gem', values: {
    uSpeed: 18, uBrightness: 50, uSaturation: 74, uBloom: 40, uMineral: 2, uStoneCount: 5, uLength: 35, uCorners: 55, uUneven: 25, uVariety: 45,
    uFan: 60, uGrowTime: 60, uGemKeep: 60, uGrownStay: 30, uClear: 80, uSpin: 30, uGlow: 60, uZoom: 50, uGemLines: 50, uPalette: 36,
  } },
  { name: 'Dogtooth', shader: 'gem', values: {
    uSpeed: 18, uBrightness: 48, uSaturation: 72, uBloom: 35, uMineral: 3, uStoneCount: 12, uLength: 40, uCorners: 10, uUneven: 25, uVariety: 45,
    uFan: 100, uGrowTime: 60, uGemKeep: 60, uGrownStay: 25, uClear: 35, uSpin: 30, uGlow: 60, uZoom: 50, uPalette: 30,
  } },
  { name: 'Fluorite Cubes', shader: 'gem', values: {
    uSpeed: 16, uBrightness: 52, uSaturation: 74, uBloom: 35, uMineral: 4, uStoneCount: 10, uLength: 38, uCorners: 20, uUneven: 20, uVariety: 65,
    uFan: 75, uGrowTime: 60, uGemKeep: 60, uGrownStay: 30, uClear: 75, uSpin: 28, uGlow: 45, uZoom: 50, uGemLayers: 60, uPalette: 33,
  } },
  { name: 'Diamond Fire', shader: 'gem', values: {
    uSpeed: 18, uBrightness: 52, uSaturation: 78, uBloom: 45, uMineral: 5, uStoneCount: 6, uLength: 30, uCorners: 45, uUneven: 15, uVariety: 60,
    uFan: 90, uGrowTime: 65, uGemKeep: 60, uGrownStay: 30, uClear: 100, uSpin: 35, uGlow: 20, uZoom: 50, uGemFire: 90, uPalette: 43,
  } },
  { name: 'Garnet Cluster', shader: 'gem', values: {
    uSpeed: 18, uBrightness: 52, uSaturation: 74, uBloom: 35, uMineral: 6, uStoneCount: 9, uLength: 30, uCorners: 30, uUneven: 25, uVariety: 60,
    uFan: 85, uGrowTime: 60, uGemKeep: 60, uGrownStay: 25, uClear: 55, uSpin: 28, uGlow: 65, uZoom: 50, uPalette: 37,
  } },
  { name: 'Coral Growth', shader: 'reaction', values: {
    uSpeed: 20, uBrightness: 64, uSaturation: 80, uBloom: 36, uPattern: 0, uMorph: 35, uSeeds: 30, uRelief: 55, uGlow: 35, uZoom: 50, uPalette: 6,
  } },
  { name: 'Cell Split', shader: 'reaction', values: {
    uSpeed: 22, uBrightness: 66, uSaturation: 86, uBloom: 40, uPattern: 1, uMorph: 20, uSeeds: 25, uRelief: 70, uGlow: 30, uZoom: 55, uPalette: 22,
  } },
  { name: 'Fingerprint', shader: 'reaction', values: {
    uSpeed: 20, uBrightness: 60, uSaturation: 60, uBloom: 30, uPattern: 2, uMorph: 45, uSeeds: 20, uRelief: 60, uGlow: 25, uZoom: 45, uPalette: 18,
  } },
  { name: 'Chemical Waves', shader: 'reaction', values: {
    uSpeed: 16, uBrightness: 68, uSaturation: 90, uBloom: 46, uPattern: 4, uMorph: 30, uSeeds: 40, uRelief: 45, uGlow: 50, uZoom: 50, uPalette: 24,
  } },
  { name: 'Fading Coral', shader: 'reaction', values: {
    uSpeed: 20, uBrightness: 66, uSaturation: 84, uBloom: 40, uPattern: 0, uMorph: 30, uSeeds: 30, uPopulation: 25, uRelief: 55, uGlow: 40,
    uZoom: 50, uPalette: 5,
  } },
  { name: 'Petri Dish', shader: 'life', values: {
    uSpeed: 30, uBrightness: 58, uSaturation: 80, uBloom: 34, uPalette: 54, uRule: 4, uPopulation: 65, uSeeds: 70, uCellSize: 38, uTrail: 80,
    uGlow: 45, uZoom: 50, uLifeShape: 1, uLifeGap: 30, uLifeAgeHue: 60,
  } },
  { name: 'Game of Life', shader: 'life', values: {
    uSpeed: 30, uBrightness: 60, uSaturation: 85, uBloom: 40, uRule: 0, uPopulation: 50, uSeeds: 30, uCellSize: 45, uTrail: 55, uRound: 60,
    uGlow: 45, uZoom: 50, uPalette: 3,
  } },
  { name: 'Day and Night', shader: 'life', values: {
    uSpeed: 26, uBrightness: 60, uSaturation: 80, uBloom: 36, uRule: 2, uPopulation: 55, uSeeds: 20, uCellSize: 30, uTrail: 70, uRound: 35,
    uGlow: 35, uZoom: 50, uPalette: 7,
  } },
  { name: 'Living Maze', shader: 'life', values: {
    uSpeed: 24, uBrightness: 62, uSaturation: 80, uBloom: 30, uRule: 3, uPopulation: 40, uSeeds: 15, uCellSize: 25, uTrail: 40, uRound: 20,
    uGlow: 30, uZoom: 50, uPalette: 12,
  } },
  { name: 'Blueprint', shader: 'life', values: {
    uSpeed: 22, uBrightness: 60, uSaturation: 70, uBloom: 30, uPalette: 55, uRule: 1, uPopulation: 50, uSeeds: 35, uCellSize: 62, uTrail: 65,
    uRound: 20, uGlow: 40, uZoom: 50, uLifeHollow: 80, uLifeGrid: 45, uLifeFlash: 50,
  } },
  { name: 'Copper Colony', shader: 'life', values: {
    uSpeed: 20, uBrightness: 58, uSaturation: 80, uBloom: 26, uPalette: 52, uRule: 5, uPopulation: 55, uSeeds: 20, uCellSize: 58, uTrail: 50,
    uRound: 45, uGlow: 25, uZoom: 50, uLifeGap: 20, uLifeBevel: 80, uLifeAgeHue: 25,
  } },
  { name: 'Spiral Storm', shader: 'cyclic', values: {
    uSpeed: 34, uBrightness: 64, uSaturation: 90, uBloom: 44, uStyle: 0, uPopulation: 50, uSeeds: 10, uCellSize: 60, uTrail: 55, uGlow: 50,
    uZoom: 50, uPalette: 9,
  } },
  { name: 'Ripple Grid', shader: 'cyclic', values: {
    uSpeed: 30, uBrightness: 62, uSaturation: 85, uBloom: 40, uStyle: 1, uPopulation: 50, uSeeds: 10, uCellSize: 55, uTrail: 45, uGlow: 40,
    uZoom: 50, uPalette: 2,
  } },
  { name: 'Silk Spiral', shader: 'cyclic', values: {
    uSpeed: 22, uBrightness: 60, uSaturation: 80, uBloom: 34, uPalette: 53, uStyle: 0, uPopulation: 50, uSeeds: 8, uCellSize: 62, uTrail: 70,
    uGlow: 40, uZoom: 50, uCyclicSmooth: 100, uCyclicSmoother: 100, uCyclicStill: 60,
  } },
  { name: 'Ember Spirals', shader: 'cyclic', values: {
    uSpeed: 30, uBrightness: 60, uSaturation: 90, uBloom: 28, uPalette: 36, uStyle: 0, uPopulation: 50, uSeeds: 12, uCellSize: 58, uTrail: 40,
    uGlow: 25, uZoom: 50, uCyclicStill: 80, uCyclicBorders: 70, uCyclicSmoother: 80,
  } },
  { name: 'Mosaic Tide', shader: 'cyclic', values: {
    uSpeed: 34, uBrightness: 40, uSaturation: 80, uBloom: 26, uPalette: 55, uStyle: 1, uPopulation: 50, uSeeds: 14, uCellSize: 78, uTrail: 55,
    uGlow: 30, uZoom: 50, uCyclicStill: 35, uCyclicBevel: 85, uCyclicDrop: 6, uCyclicNew: 2,
  } },
  { name: 'Rotating Snakes', shader: 'illusions', values: {
    uSpeed: 12, uBrightness: 50, uSaturation: 75, uBloom: 30, uIllusion: 0, uTrick: 100, uDensity: 35, uTint: 75, uSway: 0, uZoom: 50, uPalette: 6,
  } },
  { name: 'False Spiral', shader: 'illusions', values: {
    uSpeed: 16, uBrightness: 50, uSaturation: 75, uBloom: 30, uIllusion: 1, uTrick: 100, uDensity: 40, uTint: 45, uSway: 20, uZoom: 50, uPalette: 14,
  } },
  { name: 'Slanted Wall', shader: 'illusions', values: {
    uSpeed: 16, uBrightness: 50, uSaturation: 75, uBloom: 30, uIllusion: 2, uTrick: 100, uDensity: 40, uTint: 70, uSway: 45, uZoom: 50, uPalette: 5,
  } },
  { name: 'Checker Bulge', shader: 'illusions', values: {
    uSpeed: 18, uBrightness: 50, uSaturation: 75, uBloom: 30, uIllusion: 3, uTrick: 100, uDensity: 50, uTint: 80, uSway: 45, uZoom: 50, uPalette: 19,
  } },
  { name: 'Sparkle Grid', shader: 'illusions', values: {
    uSpeed: 12, uBrightness: 50, uSaturation: 75, uBloom: 30, uIllusion: 4, uTrick: 100, uDensity: 40, uTint: 20, uSway: 25, uZoom: 50, uPalette: 2,
  } },
  { name: 'Rolling Dots', shader: 'illusions', values: {
    uSpeed: 18, uBrightness: 50, uSaturation: 75, uBloom: 30, uIllusion: 5, uTrick: 85, uDensity: 40, uTint: 85, uSway: 15, uZoom: 50,
    uIllusionsRainbow: 60, uPalette: 8,
  } },
  { name: 'Moire Rings', shader: 'illusions', values: {
    uSpeed: 16, uBrightness: 50, uSaturation: 75, uBloom: 30, uIllusion: 6, uTrick: 100, uDensity: 45, uTint: 85, uSway: 40, uZoom: 50,
    uIllusionsRainbow: 60, uPalette: 9,
  } },
  { name: 'Hypno Spiral', shader: 'illusions', values: {
    uSpeed: 16, uBrightness: 50, uSaturation: 75, uBloom: 30, uIllusion: 7, uTrick: 100, uDensity: 30, uTint: 70, uSway: 25, uZoom: 50, uPalette: 12,
  } },
  // Show off the Post Effects, Mirroring, 3D and Camera sections, which every other built-in preset leaves off.
  { name: 'Comic Dots', shader: 'metaballs', values: {
    uSpeed: 13, uScale: 13, uComplexity: 50, uBrightness: 42, uSaturation: 90, uBloom: 15, uBallCount: 8, uSoftness: 28, uEdgeGlow: 40, uZoom: 50,
    uFxHalftone: 75, uPalette: 48,
  } },
  { name: 'Pixel Arcade', shader: 'kaleido', values: {
    uSpeed: 12, uScale: 12, uComplexity: 45, uBrightness: 60, uSaturation: 92, uBloom: 35, uSegments: 8, uRingCount: 5, uWarp: 30, uLineWidth: 12,
    uCenterShape: 5, uCenterSize: 48, uShapeCount: 2, uShape2: 3, uShape3: 4, uShape4: 2, uShapeMorph: 20, uFxPixelate: 45, uPalette: 44,
  } },
  { name: 'Mandala Globe', shader: 'mandala', values: {
    uSpeed: 13, uBrightness: 66, uSaturation: 84, uBloom: 36, uPetals: 10, uRings: 6, uSpin: 24, uDetail: 65, uGlow: 45, uWarp: 25, uLineWidth: 28,
    uZoom: 50, uFx3dShape: 1, uFx3dShade: 80, uFxGlow: 25, uPalette: 9,
  } },
  { name: 'Silk Under Water', shader: 'ribbons', values: {
    uSpeed: 13, uScale: 16, uComplexity: 40, uBrightness: 36, uSaturation: 80, uBloom: 20, uRibbonCount: 4, uThickness: 10, uTwistAmount: 28,
    uZoom: 56, uRibbonShape: 8, uSpinPattern: 0, uWave: 45, uGlow: 38, uSpread: 20, uAngle: 30, uNoise: 10, uShapeWaves: 45, uShapeSharp: 0,
    uShapeCurl: 62, uShapeTaper: 0, uShapeVariety: 30, uFxWarp: 45, uFxGlow: 20, uViewSway: 25, uPalette: 29,
  } },
  { name: 'Fisheye Mosaic', shader: 'layers', values: {
    uSpeed: 13, uScale: 14, uComplexity: 40, uBrightness: 36, uSaturation: 88, uBloom: 14, uLayerCount: 3, uMix: 52, uLayerScale: 44,
    uSpeedOffset: 30, uZoom: 40, uPatternA: 0, uPatternB: 0, uPatternC: 3, uFxFisheye: 70, uFxEdges: 35, uViewOrbit: 30, uPalette: 11,
  } },
  { name: 'Orb Choir', shader: 'orb', values: {
    uSpeed: 16, uScale: 18, uComplexity: 45, uBrightness: 56, uSaturation: 84, uBloom: 34, uSpin: 40, uDetail: 40, uZoom: 54, uFxTile: 3,
    uFxTileStyle: 0, uFxGlow: 30, uPalette: 9,
  } },
  { name: 'Gear Canyon', shader: 'gears', values: {
    uSpeed: 13, uFx3dBuild: 2, uFx3dHeight: 55, uViewOrbit: 25, uPalette: 48,
  } },
  { name: 'Mandala Blocks', shader: 'mandala', values: {
    uSpeed: 11, uBrightness: 60, uSaturation: 84, uBloom: 30, uPetals: 8, uRings: 5, uSpin: 24, uDetail: 50, uGlow: 45, uWarp: 25, uLineWidth: 28,
    uZoom: 50, uFx3dBuild: 1, uFx3dHeight: 55, uFx3dBlock: 35, uPalette: 39,
  } },
  { name: 'Mirror Donut', shader: 'mandala', values: {
    uSpeed: 13, uBrightness: 62, uSaturation: 88, uBloom: 34, uPetals: 12, uRings: 6, uSpin: 24, uDetail: 65, uGlow: 45, uWarp: 25, uLineWidth: 28,
    uZoom: 58, uFx3dShape: 6, uFx3dTravel: 64, uFx3dFloor: 45, uPalette: 44,
  } },
  { name: 'Marble Cube', shader: 'marble', values: {
    uSpeed: 12, uFx3dShape: 5, uFx3dShade: 80, uFx3dFloor: 45, uPalette: 42,
  } },
  { name: 'Silk Banner', shader: 'lace', values: {
    uSpeed: 12, uFx3dCloth: 65, uFx3dShade: 85, uPalette: 33,
  } },
  // The relatives of the donut (Wrap onto).
  { name: 'Marble Knot', shader: 'marble', values: {
    uSpeed: 12, uFx3dShape: 9, uFx3dShade: 80, uFx3dTravel: 56, uPalette: 2,
  } },
  // The mirror keeps the middle of the lace, a black point, off the rope.
  { name: 'Silk Rope', shader: 'lace', values: {
    uSpeed: 12, uWeavePetals: 5, uThreadWidth: 50, uFxMirror: 2, uMirY: 12, uFx3dShape: 10, uFx3dShade: 85, uFx3dTravel: 56, uPalette: 11,
  } },
  { name: 'Mandala Twist', shader: 'mandala', values: {
    uSpeed: 13, uBrightness: 62, uSaturation: 88, uBloom: 34, uPetals: 10, uRings: 6, uSpin: 24, uDetail: 65, uGlow: 45, uWarp: 25, uLineWidth: 28,
    uZoom: 72, uFx3dShape: 11, uFx3dTravel: 58, uPalette: 12,
  } },
  { name: 'Clockwork Band', shader: 'gears', values: {
    uSpeed: 13, uBrightness: 62, uFx3dShape: 12, uFx3dShade: 50, uFx3dTravel: 56, uPalette: 48,
  } },
  { name: 'Neon Links', shader: 'metaballs', values: {
    uSpeed: 12, uFx3dShape: 13, uFx3dShade: 80, uFx3dTravel: 58, uFx3dFloor: 40, uPalette: 44,
  } },
  { name: 'Candy Coil', shader: 'marble', values: {
    uSpeed: 12, uFx3dShape: 14, uFx3dShade: 80, uFx3dTravel: 58, uPalette: 14,
  } },
  // One shape melts into the next.
  { name: 'Marble Metamorphosis', shader: 'marble', values: {
    uSpeed: 11, uFx3dShape: 6, uFx3dFlow: 1, uFx3dStay: 12, uFx3dShade: 80, uFx3dTravel: 55, uPalette: 33,
  } },
  { name: 'Melting Rings', shader: 'metaballs', values: {
    uSpeed: 11, uFx3dShape: 9, uFx3dFlow: 1, uFx3dStay: 12, uFx3dShade: 80, uFx3dTravel: 56, uFx3dFloor: 35, uPalette: 9,
  } },
  // Balls you can see as balls: small ones, with dark space around them.
  { name: 'Neon Drops', shader: 'metaballs', values: {
    uSpeed: 12, uScale: 28, uComplexity: 60, uBrightness: 62, uSaturation: 95, uBloom: 45, uBallCount: 12, uSoftness: 40, uEdgeGlow: 30, uZoom: 10,
    uPalette: 44, uMetaballsSize: 4, uMetaballsOutline: 1,
  } },
  { name: 'Green Terminal', shader: 'coderain', values: {
    uSpeed: 20, uBrightness: 50, uSaturation: 74, uBloom: 35, uPalette: 29, uLetterSize: 40, uStreams: 60, uStreamLength: 45, uStreamMix: 60,
    uLetterChange: 35, uRainLayers: 2, uHeadLight: 60, uGlow: 45, uZoom: 50,
  } },
  { name: 'Neon Downpour', shader: 'coderain', values: {
    uSpeed: 30, uBrightness: 50, uSaturation: 80, uBloom: 45, uPalette: 35, uLetterSize: 28, uStreams: 90, uStreamLength: 30, uStreamMix: 85,
    uLetterChange: 55, uRainLayers: 3, uHeadLight: 75, uGlow: 60, uZoom: 50, uCoderainColumns: 100,
  } },
  { name: 'Slow Archive', shader: 'coderain', values: {
    uSpeed: 9, uBrightness: 48, uSaturation: 60, uBloom: 25, uPalette: 36, uLetterSize: 72, uStreams: 55, uStreamLength: 80, uStreamMix: 35,
    uLetterChange: 12, uRainLayers: 1, uHeadLight: 30, uGlow: 35, uZoom: 50, uCoderainSparks: 50,
  } },
  { name: 'Silk Curtain Code', shader: 'coderain', values: {
    uSpeed: 15, uBrightness: 50, uSaturation: 76, uBloom: 40, uPalette: 28, uLetterSize: 34, uStreams: 80, uStreamLength: 70, uStreamMix: 40,
    uLetterChange: 25, uRainLayers: 2, uHeadLight: 45, uGlow: 70, uZoom: 50, uCoderainWave: 80,
  } },
  { name: 'Scanner', shader: 'coderain', values: {
    uSpeed: 16, uBrightness: 50, uSaturation: 74, uBloom: 35, uPalette: 40, uLetterSize: 45, uStreams: 35, uStreamLength: 35, uStreamMix: 70,
    uLetterChange: 30, uRainLayers: 2, uHeadLight: 70, uGlow: 50, uZoom: 50, uCoderainRows: 90, uCoderainSparks: 25,
  } },
  { name: 'Dream Clouds', shader: 'smoke', values: {
    uSpeed: 16, uBrightness: 52, uSaturation: 72, uBloom: 35, uPalette: 33, uSmokeKind: 0, uPuffSize: 55, uThickness: 60, uCurl: 50, uWisps: 40,
    uRise: 35, uGlow: 50, uZoom: 50, uSmokeSecond: 60,
  } },
  { name: 'Incense', shader: 'smoke', values: {
    uSpeed: 16, uBrightness: 56, uSaturation: 45, uBloom: 30, uPalette: 28, uSmokeKind: 1, uPuffSize: 42, uThickness: 78, uCurl: 45, uWisps: 55,
    uRise: 55, uGlow: 60, uZoom: 50, uSmokeEdges: 60,
  } },
  { name: 'Moor at Night', shader: 'smoke', values: {
    uSpeed: 14, uBrightness: 50, uSaturation: 55, uBloom: 25, uPalette: 34, uSmokeKind: 2, uPuffSize: 60, uThickness: 62, uCurl: 35, uWisps: 50,
    uRise: 40, uGlow: 45, uZoom: 50, uSmokeBeams: 70,
  } },
  { name: 'Campfire Smoke', shader: 'smoke', values: {
    uSpeed: 20, uBrightness: 54, uSaturation: 74, uBloom: 40, uPalette: 36, uSmokeKind: 1, uPuffSize: 65, uThickness: 85, uCurl: 60, uWisps: 60,
    uRise: 70, uGlow: 65, uZoom: 44, uSmokeEmbers: 80,
  } },
  { name: 'Silk Smoke', shader: 'smoke', values: {
    uSpeed: 12, uBrightness: 50, uSaturation: 74, uBloom: 35, uPalette: 35, uSmokeKind: 0, uPuffSize: 80, uThickness: 45, uCurl: 85, uWisps: 15,
    uRise: 25, uGlow: 50, uZoom: 50, uSmokeEdges: 85, uSmokeSecond: 40,
  } },

  // Showcase presets: each one shows off a filter from Filters, Mirroring & Pattern or 3D Effects,
  // most of them with a gentle camera move. One per visual, last in its list. They use Sway and not
  // Auto spin, because the angle of a spin stays on when the next preset opens.
  { name: 'Comic Mandala', shader: 'mandala', values: {
    uSpeed: 14, uBrightness: 66, uSaturation: 84, uBloom: 40, uPetals: 8, uRings: 5, uSpin: 28, uDetail: 60, uGlow: 50, uWarp: 35, uLineWidth: 30,
    uZoom: 50, uPalette: 5, uFxHalftone: 80, uViewSway: 25,
  } },
  { name: 'Arcade Bars', shader: 'spectrum', values: {
    uSpeed: 16, uBrightness: 68, uSaturation: 92, uBloom: 30, uLayout: 1, uBarCount: 32, uGap: 30, uGain: 60, uGlow: 35, uRound: 0, uCaps: 1,
    uZoom: 50, uPalette: 3, uFxPixelate: 70,
  } },
  { name: 'Neon Outline', shader: 'orb', values: {
    uSpeed: 14, uScale: 24, uComplexity: 80, uBrightness: 45, uSaturation: 90, uBloom: 40, uSpin: 40, uDetail: 45, uZoom: 58, uPalette: 3,
    uHueShift: 60, uFxEdges: 100, uFxGlow: 20, uViewOrbit: 30,
  } },
  { name: 'Silk Kaleidoscope', shader: 'ribbons', values: {
    uSpeed: 12, uScale: 16, uComplexity: 40, uBrightness: 38, uSaturation: 85, uBloom: 30, uRibbonCount: 4, uThickness: 12, uTwistAmount: 28,
    uZoom: 56, uRibbonShape: 8, uSpinPattern: 0, uWave: 45, uGlow: 35, uSpread: 20, uAngle: 30, uNoise: 10, uShapeWaves: 45, uShapeSharp: 0,
    uShapeCurl: 62, uShapeTaper: 0, uShapeVariety: 30, uPalette: 9, uHueShift: 40, uFxMirror: 4, uMirSlices: 8, uViewSway: 35,
  } },
  { name: 'Lens Dive', shader: 'wormhole', values: {
    uSpeed: 13, uScale: 12, uComplexity: 44, uBrightness: 58, uSaturation: 85, uBloom: 50, uChevrons: 7, uRingSize: 58, uRingWidth: 42,
    uTunnelDepth: 62, uSwirl: 48, uHorizonGlow: 65, uChevronGlow: 50, uTrailShape: 3, uZoom: 13, uPalette: 10, uHueShift: 20, uColorSpeed: 40,
    uColorSpread: 78, uFxFisheye: 70, uViewPulse: 20, uViewSway: 20,
  } },
  { name: 'Underwater Pond', shader: 'layers', values: {
    uSpeed: 11, uScale: 12, uComplexity: 40, uBrightness: 45, uSaturation: 80, uBloom: 36, uLayerCount: 4, uMix: 55, uLayerScale: 40,
    uSpeedOffset: 35, uZoom: 13, uPalette: 33, uFxWarp: 60, uFxGlow: 10, uViewSway: 30,
  } },
  { name: 'Lost Signal', shader: 'tunnel', values: {
    uSpeed: 16, uScale: 18, uComplexity: 55, uBrightness: 68, uSaturation: 86, uBloom: 45, uTwist: 58, uDetail: 70, uZoom: 52, uPalette: 20,
    uHueShift: 64, uTunnelLiving: 100, uTunnelPattern: 0, uTunnelShine: 85, uTunnelOrganic: 70, uFxGlitch: 35, uViewOrbit: 25,
  } },
  { name: 'Dream Fractal', shader: 'fractals', values: {
    uSpeed: 13, uBrightness: 56, uSaturation: 78, uBloom: 36, uFractal: 0, uArms: 2, uDive: 40, uMorph: 45, uBands: 40, uGlow: 40, uZoom: 50,
    uPalette: 16, uFxGlow: 65, uViewOrbit: 40,
  } },

  // One look for each way that trails can overlap (When trails overlap), which other presets leave on Normal.
  { name: 'Light Painting', shader: 'spiro', values: {
    uSpeed: 18, uScale: 20, uComplexity: 70, uBrightness: 40, uSaturation: 85, uBloom: 30, uMotion: 0, uPointSize: 46, uPointShape: 0,
    uTransparency: 60, uTrailDecay: 78, uOrbitCount: 10, uTwist: 30, uPulse: 10, uZoom: 46, uPalette: 35, uHueShift: 30, uObjectScale: 34,
    uTrailBlend: 1,
  } },
  { name: 'Rainbow Thread', shader: 'spocks', values: {
    uSpeed: 12, uScale: 12, uComplexity: 40, uBrightness: 55, uSaturation: 85, uBloom: 35, uUp: 50, uDown: 50, uScaleY: 50, uScaleZ: 50, uWidth: 80,
    uHeight: 80, uRotate: 56, uMyTime: 45, uZoom: 50, uLineWidth: 34, uIterations: 90, uWidthRand: 0, uHeightRand: 0, uPalette: 8, uTrailDecay: 70,
    uTrailBlend: 2, uStampShape: 1, uPolygonSides: 3, uSpocksRainbow: 80,
  } },
  { name: 'Deep Velvet', shader: 'spiro', values: {
    uSpeed: 14, uScale: 24, uComplexity: 66, uBrightness: 66, uSaturation: 80, uBloom: 24, uMotion: 0, uPointSize: 56, uPointShape: 9,
    uTransparency: 40, uTrailDecay: 82, uOrbitCount: 8, uTwist: 24, uPulse: 8, uZoom: 46, uPalette: 38, uHueShift: 20, uObjectScale: 60,
    uTrailBlend: 3,
  } },
  { name: 'Negative Threads', shader: 'spiro', values: {
    uSpeed: 15, uScale: 22, uComplexity: 66, uBrightness: 88, uSaturation: 85, uBloom: 40, uMotion: 0, uPointSize: 72, uPointShape: 4,
    uTransparency: 8, uTrailDecay: 80, uOrbitCount: 9, uTwist: 26, uPulse: 8, uZoom: 46, uPalette: 40, uHueShift: 50, uObjectScale: 56,
    uTrailBlend: 4,
  } },
  { name: 'Printed Ink', shader: 'spiro', values: {
    uSpeed: 13, uScale: 22, uComplexity: 60, uBrightness: 70, uSaturation: 80, uBloom: 14, uMotion: 1, uPointSize: 62, uPointShape: 5,
    uTransparency: 30, uTrailDecay: 84, uOrbitCount: 7, uTwist: 18, uPulse: 6, uZoom: 46, uPalette: 31, uHueShift: 40, uObjectScale: 50,
    uTrailBlend: 6, uSpiroHollow: 1,
  } },
  // These show extra sliders that the normal zoom or brightness hides: the Orb's rings and moons, the Ribbons' shimmer.
  { name: 'Lava World', shader: 'orb', values: {
    uSpeed: 14, uScale: 14, uComplexity: 40, uBrightness: 60, uSaturation: 85, uBloom: 45, uSpin: 25, uDetail: 40, uGlow: 70, uWarp: 20, uZoom: 34,
    uPalette: 5, uOrbMoons: 2, uOrbPattern: 4, uOrbSparkles: 45, uOrbHalo: 75,
  } },
  // These live: they grow, bloom, get old and start again as a different one (src/lifeCycle.js).
  { name: 'Bud to Seed', shader: 'mandala', values: {
    uSpeed: 13, uBrightness: 66, uSaturation: 82, uBloom: 36, uPetals: 9, uRings: 7, uSpin: 24, uDetail: 60, uGlow: 48, uWarp: 30, uLineWidth: 28,
    uZoom: 50, uLifeAmount: 100, uLifeLength: 42, uLifeDiffer: 70,
  } },
  { name: 'Jelly Nursery', shader: 'jelly', values: {
    uSwimUp: 40, uSwarmKinds: 80, uSpeed: 13, uPalette: 31, uSwarm: 6, uBellSize: 48, uFrills: 65, uLifeAmount: 100, uLifeLength: 48, uLifeFeed: 70,
  } },
  { name: 'Crystal Season', shader: 'cave', values: {
    uSpeed: 12, uCrystals: 80, uCrystalSize: 55, uLifeAmount: 100, uLifeLength: 50,
  } },
  { name: 'Birth of a World', shader: 'orb', values: {
    uSpeed: 13, uDetail: 40, uWarp: 30, uGlow: 60, uZoom: 50, uLifeAmount: 100, uLifeLength: 46, uLifeDiffer: 75,
  } },
  { name: 'The Machine', shader: 'gears', values: {
    uGearMix: 60, uGearPlanets: 40, uGearOvals: 25, uGearRacks: 30, uSpeed: 13, uPalette: 47, uTeeth: 34, uGearSize: 44, uGearCount: 75,
    uGearMetal: 35, uLifeAmount: 100, uLifeLength: 46,
  } },
  { name: 'Passing Storm', shader: 'rain', values: {
    uSpeed: 13, uPalette: 47, uDropCount: 65, uLifeAmount: 100, uLifeLength: 48,
  } },
  { name: 'Fireworks Evening', shader: 'fireworks', values: {
    uSpeed: 14, uShells: 6, uLifeAmount: 100, uLifeLength: 40, uLifeDiffer: 80,
  } },
  { name: 'One Drop, Many Drops', shader: 'metaballs', values: {
    uSpeed: 13, uScale: 13, uSaturation: 85, uBallCount: 9, uSoftness: 30, uZoom: 45, uLifeAmount: 100, uLifeLength: 40, uLifeFeed: 70,
  } },
  // Solarpunk: nature and clean technology together.
  { name: 'Morning Islands', shader: 'skygarden', values: {
    uSpeed: 20, uBrightness: 48, uSaturation: 68, uBloom: 25, uZoom: 50, uPalette: 33, uIslands: 5, uIslandSize: 58, uGreenery: 75, uHomes: 75,
    uWaterfalls: 55, uDayHour: 86, uSkygardenBirds: 70,
  } },
  { name: 'Sunset Harbor', shader: 'skygarden', values: {
    uSpeed: 20, uBrightness: 48, uSaturation: 68, uBloom: 25, uZoom: 50, uPalette: 26, uIslands: 6, uIslandSize: 46, uHomes: 85, uWaterfalls: 40,
    uDayHour: 46, uCloudSea: 45, uGlow: 60, uSkygardenShips: 70, uSkygardenBirds: 40,
  } },
  { name: 'Lamps over the Clouds', shader: 'skygarden', values: {
    uSpeed: 16, uBrightness: 48, uSaturation: 68, uBloom: 25, uZoom: 50, uPalette: 47, uIslands: 5, uIslandSize: 62, uHomes: 100, uWaterfalls: 60,
    uDayHour: 8, uCloudSea: 60, uGlow: 75, uSkygardenSeeds: 45,
  } },
  { name: 'The Old Greenhouse', shader: 'skygarden', values: {
    uSpeed: 16, uBrightness: 48, uSaturation: 68, uBloom: 25, uZoom: 60, uPalette: 54, uIslands: 1, uIslandSize: 95, uGreenery: 85, uHomes: 100,
    uWaterfalls: 100, uDayHour: 66, uCloudSea: 70, uSkygardenSeeds: 35, uVariant: 3,
  } },
  { name: 'Little Farms', shader: 'skygarden', values: {
    uSpeed: 20, uBrightness: 48, uSaturation: 68, uBloom: 25, uZoom: 50, uNatural: 100, uPalette: 29, uIslands: 8, uIslandSize: 30, uGreenery: 55,
    uHomes: 100, uWaterfalls: 25, uWindPower: 65, uDayHour: 100, uCloudSea: 15, uSkygardenBirds: 50,
  } },
  { name: 'Candy Archipelago', shader: 'skygarden', values: {
    uSpeed: 20, uBrightness: 48, uSaturation: 68, uBloom: 25, uZoom: 50, uPalette: 46, uIslands: 6, uIslandSize: 55, uGreenery: 90, uHomes: 60,
    uWaterfalls: 80, uDayHour: 74, uCloudSea: 80, uNatural: 5, uSkygardenShips: 50,
  } },
  { name: 'From Rock to Garden', shader: 'skygarden', values: {
    uSpeed: 15, uBrightness: 48, uSaturation: 68, uBloom: 25, uZoom: 50, uPalette: 54, uIslands: 5, uIslandSize: 60, uGreenery: 80, uHomes: 90,
    uWaterfalls: 65, uDayHour: 80, uLifeAmount: 100, uLifeLength: 48, uLifeFeed: 70,
  } },
  { name: 'Sunflower Window', shader: 'sunwindow', values: {
    uSpeed: 20, uBrightness: 48, uSaturation: 68, uBloom: 25, uZoom: 50, uPalette: 39, uSunPetals: 18, uSunSize: 52, uRayPanes: 12, uDaylight: 65,
    uSunwindowShimmer: 30,
  } },
  { name: 'Blue Sun Panels', shader: 'sunwindow', values: {
    uSpeed: 20, uBrightness: 48, uSaturation: 68, uBloom: 25, uZoom: 50, uPalette: 33, uSunPetals: 24, uSunSize: 75, uRayPanes: 9, uVines: 55,
    uGlassHills: 40, uSunwindowCells: 100, uSunwindowFrame: 45,
  } },
  { name: 'Rose Chapel', shader: 'sunwindow', values: {
    uSpeed: 20, uBrightness: 48, uSaturation: 62, uBloom: 25, uZoom: 50, uPalette: 38, uSunPetals: 12, uSunSize: 90, uRayPanes: 6, uWhiplash: 80,
    uVines: 0, uGlassHills: 0, uDaylight: 90, uGlow: 75, uNatural: 0, uSunwindowShimmer: 60,
  } },
  { name: 'Straight and Golden', shader: 'sunwindow', values: {
    uSpeed: 20, uBrightness: 48, uSaturation: 68, uBloom: 25, uZoom: 50, uPalette: 51, uSunPetals: 18, uSunSize: 58, uRayPanes: 20, uWhiplash: 0,
    uVines: 0, uGlassHills: 70, uLead: 40, uNatural: 25, uDaylight: 70, uSunwindowFrame: 80,
  } },
  { name: 'Meadow in Glass', shader: 'sunwindow', values: {
    uSpeed: 20, uBrightness: 48, uSaturation: 68, uBloom: 25, uZoom: 50, uPalette: 54, uSunPetals: 10, uSunSize: 18, uRayPanes: 8, uWhiplash: 100,
    uVines: 100, uGlassHills: 95, uLead: 30, uDaylight: 75, uNatural: 60,
  } },
  { name: 'Evening Glass', shader: 'sunwindow', values: {
    uSpeed: 16, uBrightness: 48, uSaturation: 52, uBloom: 25, uZoom: 50, uPalette: 53, uSunPetals: 16, uSunSize: 60, uRayPanes: 15, uVines: 70,
    uGlassHills: 50, uLead: 50, uDaylight: 100, uSunWander: 60, uGlow: 90, uNatural: 30, uSunwindowShimmer: 90,
  } },
  { name: 'Set Pane by Pane', shader: 'sunwindow', values: {
    uSpeed: 15, uBrightness: 48, uSaturation: 68, uBloom: 25, uZoom: 50, uPalette: 39, uSunPetals: 20, uSunSize: 55, uRayPanes: 13, uVines: 90,
    uDaylight: 65, uLifeAmount: 100, uLifeLength: 46, uLifeDiffer: 75,
  } },
  { name: 'Gardens from Above', shader: 'gardentown', values: {
    uSpeed: 20, uBrightness: 48, uSaturation: 68, uBloom: 25, uZoom: 50, uPalette: 54, uTownPlan: 0, uPlotSize: 42, uRoofs: 55, uDayHour: 82,
    uGardentownBlossom: 45, uGardentownClouds: 35,
  } },
  { name: 'Round Town at Dusk', shader: 'gardentown', values: {
    uSpeed: 16, uBrightness: 48, uSaturation: 68, uBloom: 25, uZoom: 50, uPalette: 36, uTownPlan: 1, uPlotSize: 38, uRoofs: 65, uSunPanels: 40,
    uWaterways: 35, uPathLights: 75, uDayHour: 36, uGlow: 60,
  } },
  { name: 'Lanterns Going Home', shader: 'gardentown', values: {
    uSpeed: 16, uBrightness: 48, uSaturation: 68, uBloom: 25, uZoom: 50, uPalette: 47, uTownPlan: 0, uPlotSize: 30, uRoofs: 90, uSunPanels: 20,
    uWaterways: 45, uPathLights: 100, uDayHour: 6, uGlow: 80,
  } },
  { name: 'Balloon Morning', shader: 'gardentown', values: {
    uSpeed: 20, uBrightness: 48, uSaturation: 68, uBloom: 25, uZoom: 50, uPalette: 30, uTownPlan: 0, uPlotSize: 60, uRoofs: 40, uSunPanels: 25,
    uWaterways: 30, uPathLights: 25, uDayHour: 66, uGardentownBalloons: 75, uGardentownBlossom: 100, uGardentownClouds: 50,
  } },
  { name: 'City of Canals', shader: 'gardentown', values: {
    uSpeed: 20, uBrightness: 48, uSaturation: 68, uBloom: 25, uZoom: 50, uPalette: 33, uTownPlan: 0, uPlotSize: 24, uRoofs: 100, uSunPanels: 30,
    uWaterways: 100, uPathLights: 60, uDayHour: 94,
  } },
  { name: 'Paper Map', shader: 'gardentown', values: {
    uSpeed: 20, uBrightness: 48, uSaturation: 68, uBloom: 25, uZoom: 50, uPalette: 31, uTownPlan: 1, uPlotSize: 20, uRoofs: 35, uSunPanels: 35,
    uWaterways: 55, uPathLights: 0, uTownFlight: 25, uDayHour: 100, uNatural: 0,
  } },
  { name: 'A Town Takes Root', shader: 'gardentown', values: {
    uSpeed: 15, uBrightness: 48, uSaturation: 68, uBloom: 25, uZoom: 50, uPalette: 54, uPlotSize: 44, uRoofs: 60, uDayHour: 78, uPathLights: 60,
    uLifeAmount: 100, uLifeLength: 48, uLifeDiffer: 70,
  } },
  // Scenes: presets that bring their own layers (src/presetLayers.js). The first layer lies lowest.
  { name: 'Cabin by the Lake', shader: 'aurora', values: {
    uSpeed: 13, uPalette: 22, uGlow: 50, uCurtains: 2, uCurtainRays: 60, uStarCount: 55, uAuroraMeteors: 35, uZoom: 50,
  },
  layers: [
    { shader: 'landscape', values: { uRidgeLevel: 66, uRidges: 4, uRidgeHeight: 34, uLandscapeTrees: 75, uLandscapeCabins: 55, uRidgeSky: 15 } },
    { shader: 'water', values: { uShoreLevel: 30, uShoreMirror: 80, uShoreWaves: 20, uShoreBlur: 30 } },
  ],
  },
  { name: 'Harbor Fireworks', shader: 'fireworks', values: {
    uSpeed: 14, uPalette: 8, uShells: 6, uBurstSize: 55, uFireworksSmoke: 25, uZoom: 50,
  },
  layers: [
    { shader: 'city', values: { uSkylineLevel: 38, uSkylineHeight: 34, uSkylineWindows: 60, uSkylineHaze: 40 } },
    { shader: 'water', values: { uShoreLevel: 38, uShoreMirror: 90, uShoreWaves: 40, uShoreBlur: 40 } },
  ],
  },
  { name: 'Fireflies in the Valley', shader: 'particles', values: {
    uSpeed: 11, uPalette: 38, uGrains: 14, uGrainSize: 30, uGrainTail: 12, uGrainForce: 25, uParticlesTwinkle: 80, uGlow: 55, uZoom: 50,
  },
  layers: [
    { shader: 'landscape', values: { uRidgeLevel: 38, uRidges: 5, uRidgeHeight: 45, uRidgeMist: 55, uRidgeSky: 70, uLandscapeTrees: 80, uLandscapeCabins: 30 } },
  ],
  },
  { name: 'Giant Planet Rising', shader: 'orb', values: {
    uSpeed: 11, uPalette: 9, uDetail: 0, uWarp: 0, uGlow: 35, uBrightness: 40, uZoom: 58, uOrbPattern: 1, uOrbRings: 80, uOrbSparkles: 50,
    uOrbHalo: 40,
  },
  layers: [
    { shader: 'landscape', values: { uRidgeLevel: 32, uRidges: 3, uRidgeHeight: 60, uRidgeRough: 70, uRidgeSky: 45, uRidgeMist: 60 } },
  ],
  },
  { name: 'Flower Sun at Sea', shader: 'mandala', values: {
    uSpeed: 12, uPalette: 5, uPetals: 14, uRings: 3, uSpin: 18, uGlow: 60, uLineWidth: 24, uZoom: 34,
  },
  layers: [
    { shader: 'water', values: { uShoreLevel: 55, uShoreMirror: 90, uShoreWaves: 45, uShoreWaveSize: 50, uShoreBlur: 30, uWaterSparkle: 45 } },
  ],
  },
  // Endless zoom (src/endlessZoom.js): one visual that lies in itself, or several that take turns.
  { name: 'Endless Petals', shader: 'mandala', values: {
    uSpeed: 11, uPalette: 28, uPetals: 12, uRings: 5, uSpin: 14, uGlow: 45, uLineWidth: 24, uZoom: 50, uDeepWay: 1, uDeepSpeed: 28, uDeepShape: 3,
    uDeepSoft: 45, uDeepTwist: 58,
  } },
  { name: 'Kaleidoscope without End', shader: 'kaleido', values: {
    uSpeed: 10, uPalette: 34, uSaturation: 55, uDeepWay: 1, uDeepSpeed: 26, uDeepStep: 45, uDeepSoft: 60, uDeepTwist: 56,
  } },
  { name: 'Paint in Paint', shader: 'marble', values: {
    uSpeed: 10, uDeepWay: 2, uDeepSpeed: 24, uDeepStep: 50, uDeepShape: 4, uDeepSoft: 30, uDeepTwist: 44, uDeepShade: 45,
  } },
  { name: 'Worlds within Worlds', shader: 'orb', values: {
    uSpeed: 12, uPalette: 33, uDetail: 20, uWarp: 6, uGlow: 50, uZoom: 46, uOrbHalo: 30, uOrbSparkles: 40, uDeepWay: 1, uDeepSpeed: 32,
    uDeepStep: 55, uDeepSoft: 55,
  },
  layers: [{ shader: 'fractals', mix: 100 }, { shader: 'mandala', mix: 100 }, { shader: 'smoke', mix: 100 }],
  },
  { name: 'Through the Wormhole and Back', shader: 'wormhole', values: {
    uSpeed: 11, uPalette: 34, uDeepWay: 1, uDeepSpeed: 30, uDeepStep: 50, uDeepShape: 5, uDeepSoft: 60, uDeepTwist: 60,
  },
  layers: [{ shader: 'marble', mix: 100 }],
  },
  // Every visual has at least one preset that lives. These go through their whole story in 2 to 4 minutes.
  { name: 'Ring by Ring', shader: 'spocks', values: {
    uSpeed: 12, uScale: 6, uBrightness: 50, uSaturation: 74, uBloom: 34, uUp: 50, uDown: 50, uScaleY: 49, uScaleZ: 51, uWidth: 41, uHeight: 41,
    uStampShape: 1, uRotate: 58, uMyTime: 45, uLineWidth: 30, uIterations: 70, uSpocksGlow: 20, uTrailDecay: 50, uPalette: 44, uLifeAmount: 100,
    uLifeLength: 42, uLifeDiffer: 65,
  } },
  { name: 'Pen after Pen', shader: 'spiro', values: {
    uSpeed: 16, uScale: 24, uComplexity: 66, uBrightness: 60, uSaturation: 74, uBloom: 34, uPointSize: 34, uPointShape: 0, uTrailDecay: 88,
    uOrbitCount: 24, uTwist: 34, uPulse: 16, uZoom: 47, uObjectScale: 62, uSpiroMelt: 60, uSpiroShine: 60, uPalette: 34, uLifeAmount: 100,
    uLifeLength: 42, uLifeDiffer: 65,
  } },
  { name: 'Flower of Pens', shader: 'spiro', values: {
    uSpeed: 16, uScale: 24, uComplexity: 66, uBrightness: 60, uSaturation: 78, uBloom: 28, uPointSize: 42, uPointShape: 0, uTransparency: 14,
    uTrailDecay: 73, uTrailGhost: 0, uOrbitCount: 48, uTwist: 20, uPulse: 6, uZoom: 47, uObjectScale: 26, uSpiroMelt: 90, uSpiroShine: 60, uPalette: 32,
    uSpiroOpen: 100,
  } },
  { name: 'Tied and Untied', shader: 'knot', values: {
    uSpeed: 16, uBrightness: 50, uSaturation: 72, uLoops: 2, uWinds: 5, uCord: 40, uGloss: 75, uGlow: 40, uZoom: 52, uPalette: 31, uLifeAmount: 100,
    uLifeLength: 42, uLifeDiffer: 65,
  } },
  { name: 'The Weaver', shader: 'lace', values: {
    uSpeed: 14, uBrightness: 48, uSaturation: 74, uWeavePetals: 9, uWeaveRings: 4, uThreads: 6, uThreadWidth: 36, uGlow: 45, uZoom: 50, uPalette: 27,
    uLifeAmount: 100, uLifeLength: 42, uLifeDiffer: 65,
  } },
  { name: 'Ribbons Unrolled', shader: 'ribbons', values: {
    uSpeed: 13, uScale: 16, uBrightness: 32, uSaturation: 78, uBloom: 8, uRibbonCount: 5, uRibbonShape: 8, uThickness: 12, uTwistAmount: 30,
    uGlow: 8, uSpread: 26, uShapeVariety: 50, uShapeTaper: 20, uZoom: 54, uPalette: 32, uRibbonsSwirl: 35, uRibbonsSoft: 30, uLifeAmount: 100,
    uLifeLength: 40, uLifeDiffer: 65,
  } },
  { name: 'Star Dance', shader: 'starspin', values: {
    uSpeed: 14, uScale: 18, uBrightness: 54, uSaturation: 80, uBloom: 30, uPointShape: 4, uMotion: 1, uArms: 60, uOrbitCount: 40, uTwist: 34,
    uPulse: 20, uZoom: 50, uTrailDecay: 70, uPointSize: 22, uObjectScale: 50, uPalette: 51, uLifeAmount: 100, uLifeLength: 40, uLifeDiffer: 65,
  } },
  { name: 'Swarm at Dawn', shader: 'flow', values: {
    uSpeed: 12, uScale: 10, uComplexity: 50, uBrightness: 56, uSaturation: 80, uBloom: 34, uParticleCount: 22, uPointSize: 12, uTrailDecay: 55,
    uFlowTwinkle: 25, uFieldShape: 1, uMotion: 0, uSizeSpread: 60, uZoom: 62, uPalette: 32, uLifeAmount: 100, uLifeLength: 40, uLifeDiffer: 65,
  } },
  { name: 'Swarm of Figures', shader: 'flow', values: {
    uSpeed: 12, uScale: 11, uComplexity: 40, uBrightness: 82, uSaturation: 90, uBloom: 50, uParticleCount: 85, uPointSize: 3, uFieldShape: 1,
    uMotion: 0, uFieldScale: 95, uShapeSize: 100, uSizeSpread: 60, uTrailDecay: 0, uZoom: 42, uPalette: 32, uFlowGather: 100,
  } },
  { name: 'Growing Crystal', shader: 'kaleido', values: {
    uSpeed: 11, uScale: 18, uComplexity: 72, uBrightness: 54, uSaturation: 80, uBloom: 26, uSegments: 6, uRingCount: 8, uWarp: 58, uNoise: 25,
    uCenterShape: 4, uCenterSize: 26, uShapeCount: 3, uShape2: 5, uLineWidth: 5, uPalette: 40, uLifeAmount: 100, uLifeLength: 42, uLifeDiffer: 65,
  } },
  { name: 'Sheet over Sheet', shader: 'layers', values: {
    uSpeed: 12, uScale: 14, uBrightness: 40, uSaturation: 74, uBloom: 26, uPatternA: 5, uPatternB: 3, uPatternC: 1, uLayerCount: 5, uMix: 40,
    uZoom: 48, uLayersSpin: 15, uPalette: 31, uLifeAmount: 100, uLifeLength: 42, uLifeDiffer: 65,
  } },
  { name: 'Wild Fractal', shader: 'fractals', values: {
    uSpeed: 12, uBrightness: 56, uSaturation: 80, uBloom: 30, uFractal: 3, uArms: 5, uDive: 30, uMorph: 45, uBands: 45, uGlow: 38, uZoom: 50,
    uPalette: 39, uLifeAmount: 100, uLifeLength: 44, uLifeDiffer: 65,
  } },
  { name: 'Magic Trick', shader: 'illusions', values: {
    uSpeed: 12, uBrightness: 50, uSaturation: 75, uBloom: 26, uIllusion: 3, uTrick: 100, uDensity: 35, uTint: 75, uPalette: 45, uLifeAmount: 100,
    uLifeLength: 40, uLifeDiffer: 65,
  } },
  { name: 'Machine Wakes Up', shader: 'coderain', values: {
    uSpeed: 18, uBrightness: 54, uSaturation: 74, uBloom: 34, uLetterSize: 46, uStreams: 72, uStreamLength: 55, uRainLayers: 3, uHeadLight: 65,
    uGlow: 50, uPalette: 49, uLifeAmount: 100, uLifeLength: 42, uLifeDiffer: 65,
  } },
  { name: 'Pictures in the Rain', shader: 'coderain', values: {
    uSpeed: 20, uBrightness: 54, uSaturation: 76, uBloom: 30, uLetterSize: 12, uStreams: 62, uStreamLength: 45, uStreamMix: 60, uLetterChange: 22,
    uRainLayers: 2, uHeadLight: 45, uGlow: 45, uPalette: 29, uCoderainDream: 100,
  } },
  { name: 'A Star Opens', shader: 'wormhole', values: {
    uSpeed: 13, uScale: 12, uBrightness: 56, uSaturation: 80, uBloom: 48, uChevrons: 7, uRingSize: 55, uRingWidth: 36, uTunnelDepth: 60, uSwirl: 52,
    uHorizonGlow: 60, uChevronGlow: 55, uTrailShape: 1, uZoom: 13, uPalette: 35, uLifeAmount: 100, uLifeLength: 42, uLifeDiffer: 65,
  } },
  { name: 'Light in the Tunnel', shader: 'tunnel', values: {
    uSpeed: 20, uScale: 18, uBrightness: 62, uSaturation: 80, uBloom: 36, uTwist: 32, uDetail: 45, uZoom: 54, uTunnelShape: 0, uTunnelShine: 50,
    uTunnelLights: 20, uPalette: 40, uLifeAmount: 100, uLifeLength: 44, uLifeDiffer: 65,
  } },
  { name: 'Lantern Festival', shader: 'mirrors', values: {
    uSpeed: 14, uBrightness: 56, uSaturation: 76, uBloom: 38, uLampShape: 1, uLampCount: 8, uLampSize: 40, uFrames: 10, uGlow: 52, uFog: 25,
    uMirrorsWater: 60, uMirrorsStrings: 50, uZoom: 42, uPalette: 26, uLifeAmount: 100, uLifeLength: 44, uLifeDiffer: 65,
  } },
  { name: 'Waking Walls', shader: 'blocks', values: {
    uSpeed: 14, uBrightness: 58, uSaturation: 74, uBloom: 38, uBlockMove: 2, uBlockPush: 62, uBlockSize: 30, uHallWidth: 48, uGlow: 52, uFog: 24,
    uBlocksGloss: 55, uZoom: 42, uPalette: 53, uLifeAmount: 100, uLifeLength: 42, uLifeDiffer: 65,
  } },
  { name: 'One Night in the North', shader: 'aurora', values: {
    uSpeed: 15, uBrightness: 54, uSaturation: 74, uBloom: 34, uCurtains: 4, uCurtainHeight: 56, uCurtainRays: 60, uSkyBlend: 45, uSkyDance: 55,
    uStarCount: 45, uGlow: 55, uPalette: 34, uLifeAmount: 100, uLifeLength: 46, uLifeDiffer: 65,
  } },
  { name: 'Stardust', shader: 'particles', values: {
    uSpeed: 14, uBrightness: 52, uSaturation: 74, uBloom: 38, uDance: 1, uGrains: 62, uGrainSize: 18, uGrainMix: 60, uGrainTail: 25, uGrainForce: 50,
    uGrainHold: 55, uGlow: 44, uPalette: 26, uLifeAmount: 100, uLifeLength: 44, uLifeDiffer: 65,
  } },
  { name: 'Life of a Galaxy', shader: 'particles', values: {
    uSpeed: 14, uBrightness: 52, uSaturation: 74, uBloom: 38, uDance: 1, uGalaxy: 2, uGrains: 84, uGrainSize: 13, uGrainMix: 75, uGrainTail: 0,
    uGrainForce: 50, uGrainSwirl: 4, uGrainHold: 60, uGlow: 44, uPalette: 44, uParticlesArms: 2, uParticlesNatural: 45, uParticlesClouds: 55,
    uParticlesDust: 45, uParticlesFar: 45, uParticlesTwinkle: 25, uLifeAmount: 100, uLifeLength: 44, uLifeDiffer: 75,
  } },
  { name: 'From Spark to Smoke', shader: 'smoke', values: {
    uSpeed: 15, uBrightness: 54, uSaturation: 74, uBloom: 34, uSmokeKind: 0, uPuffSize: 42, uThickness: 64, uCurl: 58, uWisps: 50, uGlow: 50,
    uSmokeSecond: 50, uPalette: 26, uLifeAmount: 100, uLifeLength: 42, uLifeDiffer: 65,
  } },
  { name: 'Forest from Seed', shader: 'landscape', values: {
    uSpeed: 14, uBrightness: 52, uSaturation: 66, uBloom: 20, uRidges: 4, uRidgeHeight: 46, uRidgeRough: 28, uRidgeLevel: 46, uRidgeMist: 40,
    uRidgeTint: 50, uLandscapeTrees: 38, uLandscapeCabins: 15, uOwnSky: 100, uOwnSkyHour: 42, uPalette: 36, uLifeAmount: 100, uLifeLength: 46,
    uLifeDiffer: 65,
  } },
  { name: 'A City Is Born', shader: 'city', values: {
    uSpeed: 14, uBrightness: 52, uSaturation: 66, uBloom: 22, uSkylineHeight: 80, uSkylineWidth: 50, uSkylineLevel: 20, uSkylineWindows: 62,
    uSkylineTint: 45, uSkylineHaze: 42, uCityTowers: 30, uCityStyle: 3, uCityPanes: 55, uCityLamps: 25, uCityTraffic: 30, uOwnSky: 100,
    uOwnSkyHour: 24, uPalette: 47, uLifeAmount: 100, uLifeLength: 46, uLifeDiffer: 65,
  } },
  { name: 'A Day at the Lake', shader: 'water', values: {
    uSpeed: 15, uBrightness: 52, uSaturation: 68, uBloom: 22, uShoreLevel: 42, uShoreMirror: 80, uShoreWaves: 38, uShoreWaveSize: 44, uShoreBlur: 30,
    uOwnSky: 100, uOwnSkyHour: 46, uPalette: 26, uLifeAmount: 100, uLifeLength: 46, uLifeDiffer: 65,
  } },
  { name: 'Drops of Paint', shader: 'marble', values: {
    uSpeed: 15, uBrightness: 48, uSaturation: 74, uBloom: 22, uPaint: 0, uStirrers: 8, uStir: 56, uStirSize: 40, uStripes: 40, uGloss: 70, uZoom: 48,
    uPalette: 39, uLifeAmount: 100, uLifeLength: 42, uLifeDiffer: 65,
  } },
  { name: 'From Spot to Bone', shader: 'reaction', values: {
    uSpeed: 20, uBrightness: 60, uSaturation: 80, uBloom: 32, uPattern: 1, uMorph: 30, uSeeds: 35, uRelief: 62, uGlow: 36, uPalette: 31,
    uLifeAmount: 100, uLifeLength: 40, uLifeDiffer: 65,
  } },
  { name: 'A Few Cells', shader: 'life', values: {
    uSpeed: 22, uBrightness: 58, uSaturation: 80, uBloom: 32, uRule: 0, uPopulation: 50, uSeeds: 55, uCellSize: 58, uTrail: 62, uGlow: 45,
    uLifeShape: 0, uPalette: 33, uLifeAmount: 100, uLifeLength: 40, uLifeDiffer: 65,
  } },
  { name: 'Waves to Stone', shader: 'cyclic', values: {
    uSpeed: 26, uBrightness: 58, uSaturation: 84, uBloom: 34, uStyle: 0, uPopulation: 50, uSeeds: 12, uCellSize: 66, uTrail: 58, uGlow: 44,
    uCyclicSmoother: 60, uPalette: 39, uLifeAmount: 100, uLifeLength: 40, uLifeDiffer: 65,
  } },
  { name: 'Winter Window', shader: 'frost', values: {
    uSpeed: 18, uBrightness: 52, uSaturation: 70, uBloom: 34, uIceArms: 6, uIceSeeds: 7, uIceBranch: 54, uIceSharp: 60, uIceTwigs: 18, uIceGrow: 45,
    uIceRelief: 64, uGlow: 48, uFrostTips: 30, uPalette: 55, uLifeAmount: 100, uLifeLength: 44, uLifeDiffer: 65,
  } },
  { name: 'Stone to Gem', shader: 'gem', values: {
    uSpeed: 16, uBrightness: 52, uSaturation: 76, uBloom: 36, uMineral: 1, uStoneCount: 10, uLength: 50, uFan: 74, uVariety: 60, uClear: 68,
    uGemKeep: 60, uGlow: 50, uPalette: 53, uLifeAmount: 100, uLifeLength: 42, uLifeDiffer: 65,
  } },
  { name: 'The Concert', shader: 'spectrum', values: {
    uSpeed: 14, uBrightness: 62, uSaturation: 82, uBloom: 40, uLayout: 1, uBarCount: 44, uGap: 28, uGain: 58, uGlow: 58, uRound: 60,
    uSpectrumWave: 30, uPalette: 44, uLifeAmount: 100, uLifeLength: 40, uLifeDiffer: 65,
  } },
  // Living scenes: all layers share one life.
  { name: 'City under Northern Lights', shader: 'aurora', values: {
    uSpeed: 14, uPalette: 53, uGlow: 55, uCurtains: 3, uCurtainHeight: 62, uCurtainRays: 60, uStarCount: 45, uZoom: 50, uLifeAmount: 100,
    uLifeLength: 46, uLifeDiffer: 60,
  },
  layers: [
    { shader: 'city', values: { uSkylineLevel: 30, uSkylineHeight: 56, uSkylineWindows: 60, uSkylineHaze: 30, uCityTowers: 30 } },
    { shader: 'water', values: { uShoreLevel: 30, uShoreMirror: 85, uShoreWaves: 26, uShoreBlur: 30 } },
  ],
  },
  { name: 'Fire in the Woods', shader: 'smoke', values: {
    uSpeed: 14, uPalette: 26, uSmokeKind: 1, uPuffSize: 46, uThickness: 66, uCurl: 48, uGlow: 45, uBrightness: 46, uZoom: 50, uLifeAmount: 100,
    uLifeLength: 44, uLifeDiffer: 60,
  },
  layers: [
    { shader: 'landscape', values: { uRidgeLevel: 30, uRidges: 3, uRidgeHeight: 36, uRidgeMist: 40, uRidgeSky: 15, uLandscapeTrees: 40, uLandscapeCabins: 15 } },
  ],
  },
  { name: 'World over the Sea', shader: 'orb', values: {
    uSpeed: 12, uPalette: 33, uDetail: 20, uWarp: 6, uGlow: 50, uZoom: 38, uOrbHalo: 30, uLifeAmount: 100, uLifeLength: 46, uLifeDiffer: 60,
  },
  layers: [
    { shader: 'water', values: { uShoreLevel: 26, uShoreMirror: 88, uShoreWaves: 30, uShoreBlur: 30, uWaterSparkle: 25 } },
  ],
  },
  { name: 'Fireworks over the Hills', shader: 'fireworks', values: {
    uSpeed: 14, uPalette: 32, uShells: 5, uBurstSize: 52, uFireworksSmoke: 15, uZoom: 50, uLifeAmount: 100, uLifeLength: 42, uLifeDiffer: 60,
  },
  layers: [
    { shader: 'landscape', values: { uRidgeLevel: 26, uRidges: 4, uRidgeHeight: 40, uRidgeSky: 20, uLandscapeTrees: 35, uLandscapeCabins: 40 } },
  ],
  },
];
