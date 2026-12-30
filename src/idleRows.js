// Rows that can't do anything right now, because another setting has to be on first, are dimmed: the
// mirror's Slices while Mirror is off, the Stop colors while the palette isn't Custom. They can still
// be moved. Hovering one says what it is waiting for.
//
// To add one: name the setting, what it waits for (in the menu's own words), and when that is so.
// `v` holds the menu's values.

import { DEEP_UNIFORMS, SPIRO_PALETTE_OPTIONS, SURFACE_UNIFORMS, MOUSE_UNIFORMS, WEATHER_EFFECT_UNIFORMS, WEATHER_MY_COLOR, WEATHER_OWN_SECTIONS, WEATHER_SHARED_UNIFORMS, LEAK_MY_COLOR } from './uniformSpecs.js';

const all = (keys, waitsFor, works) => Object.fromEntries(keys.map((key) => [key, { waitsFor, works }]));
const isRingShape = (v) => v.uFx3dShape === 6 || v.uFx3dShape > 8;
const hasPack = (v) => v.logoPack !== 'none';
const hasLogo = (v) => hasPack(v) || Boolean(v.logoOverlay && v.logoOverlay !== 'none');
const text = (keys, waitsFor, works = () => true) =>
  all(keys, waitsFor ? `Show the text, and ${waitsFor}` : 'Show the text', (v) => v.textEnabled && works(v));
const usesTextColor = (v, textColors, accent) => textColors.includes(v.textColor) || v.textLook !== 'none'
  || (v.textStroke > 0 && v.textOutlineColor === accent) || (v.textBox > 0 && v.textBoxColor === accent)
  || ((v.textGlow > 0 || v.textMusicGlow > 0) && v.textGlowColor === accent);
const FALLING = ['uFxSnow', 'uFxRain', 'uFxConfetti'];
const mine = (prefix) => ['R', 'G', 'B'].map((part) => `${prefix}Mine${part}`);
const WEATHER = Object.keys(WEATHER_EFFECT_UNIFORMS).filter((key) => key !== 'uFxWind');

/**
 * Sliders in Look & Colors that some visuals have no use for: they are dimmed and folded away there.
 * Measured with `node scripts/audit.mjs --set shared`. A new visual starts with all of them.
 */
const SCENERY = ['landscape', 'city', 'water'];
const NO_SCALE = ['aurora', 'coderain', 'cyclic', 'fireworks', 'frost', 'gears', 'gem', 'illusions', 'jelly', 'knot', 'lace', 'life',
  'mandala', 'marble', 'orb', 'particles', 'rain', 'reaction', 'smoke', 'spectrum', 'tunnel',
  'skygarden', 'sunwindow', 'gardentown', ...SCENERY];
const NO_BACKGROUND = ['blocks', 'cave', 'flow', 'fractals', 'kaleido', 'layers', 'metaballs', 'mirrors', 'ribbons', 'wormhole',
  ...NO_SCALE.filter((id) => id !== 'fireworks' && id !== 'particles')];
/** The main visual and the layers over it. */
const onScreen = (v) => [v.shader, ...(v.mixers ?? []).filter((slot) => slot.on).map((slot) => slot.shader)];
const notOn = (keys, visuals, says) => Object.fromEntries(keys.map((key) => [key, {
  says, works: (v) => onScreen(v).some((id) => id && !visuals.includes(id)),
}]));

const WAITING = {
  ...notOn(['uScale'], NO_SCALE, 'This visual has no use for it. To make it bigger or smaller, use Zoom.'),
  ...notOn(['uComplexity'], [...NO_SCALE, 'spocks', 'starspin'], 'This visual has no use for it. Its own sliders do this.'),
  ...notOn(['uBgRed', 'uBgGreen', 'uBgBlue'], NO_BACKGROUND, 'This visual fills the whole screen, so no background is left to see.'),
  ...notOn(['uBloom', 'uColorMode'], SCENERY, 'Landscape, City and Water have no use for it.'),
  ...all(['uPal0R', 'uPal0G', 'uPal0B', 'uPal1R', 'uPal1G', 'uPal1B', 'uPal2R', 'uPal2G', 'uPal2B'],
    'Colors (palette) on Custom', (v) => v.uPalette === SPIRO_PALETTE_OPTIONS.Custom),
  ...all(['uColorPhase'], 'Color along on anything but Along path', (v) => v.uColorMode > 0),

  ...all(['uMirAngle', 'uMirX', 'uMirY', 'uMirFlip'], 'Mirror', (v) => v.uFxMirror > 0),
  ...all(['uMirSlices'], 'Mirror on Kaleidoscope or Spin copies', (v) => v.uFxMirror === 4 || v.uFxMirror === 6),
  ...all(['uOwnSkyHour'], 'Own sky', (v) => v.uOwnSky > 0),
  ...all(['uCityPace'], 'Grow with music', (v) => v.uCityMusic > 0),
  ...all(['uLifeLength', 'uLifeFeed', 'uLifeDiffer'], 'Life cycle', (v) => v.uLifeAmount > 0),
  ...all(Object.keys(DEEP_UNIFORMS).filter((key) => key !== 'uDeepWay' && key !== 'uDeepWhat'), 'Endless zoom', (v) => v.uDeepWay > 0),
  ...all(['uDeepWhat'], 'Endless zoom, and a layer in Visual Settings & Layers', (v) => v.uDeepWay > 0 && (v.mixers ?? []).some((slot) => slot.on)),
  ...all(['uFxEchoZoom', 'uFxEchoTurn', 'uFxEchoColor'], 'Echo', (v) => v.uFxEcho > 0),
  ...all(['uFxTileStyle'], 'Repeat picture at 2 or more', (v) => v.uFxTile > 1),
  ...all(['uFx3dFlow'], 'Wrap onto on Donut or one of the rings after Inside a room', isRingShape),
  ...all(['uFx3dStay'], 'Flow into the next', (v) => v.uFx3dFlow > 0 && isRingShape(v)),
  ...all(['uFx3dTravel', 'uFx3dTurnX'], 'Wrap onto', (v) => v.uFx3dShape > 0),
  ...all(['uFx3dTurnY'], 'Wrap onto on anything but Column', (v) => v.uFx3dShape > 0 && v.uFx3dShape !== 2),
  ...all(['uFx3dHeight'], 'Stand out in 3D', (v) => v.uFx3dBuild > 0),
  ...all(['uFx3dBlock'], 'Stand out in 3D on Blocks', (v) => v.uFx3dBuild === 1),
  ...all(Object.keys(SURFACE_UNIFORMS).filter((key) => key !== 'uSurfShine' && key !== 'uSurfTexture'),
    'Texture', (v) => v.uSurfTexture > 0),

  ...all(Object.keys(WEATHER_SHARED_UNIFORMS), 'a weather effect', (v) => WEATHER.some((key) => v[key] > 0)),
  ...all(['uFxWind'], 'Snow, Rain or Confetti', (v) => FALLING.some((key) => v[key] > 0)),
  ...Object.assign({}, ...WEATHER_OWN_SECTIONS.map(({ effect, specs }) => all(
    Object.keys(specs), WEATHER_EFFECT_UNIFORMS[effect].label, (v) => v[effect] > 0,
  ))),
  ...all(['uWxLand'], 'Falls on Towards you, with Snow, Rain or Confetti', (v) => v.uWxFly === 1 && FALLING.some((key) => v[key] > 0)),
  ...all(mine('uWx'), 'Color on My color', (v) => v.uWxColor === WEATHER_MY_COLOR && WEATHER.some((key) => v[key] > 0)),
  ...Object.assign({}, ...[
    ['uSnow', 'uFxSnow'], ['uRain', 'uFxRain'], ['uConf', 'uFxConfetti'], ['uTwinkle', 'uFxSparkle'], ['uLights', 'uFxBokeh'], ['uBolt', 'uFxLightning'],
  ].map(([prefix, effect]) => all(mine(prefix), 'the color choice above on My color', (v) => v[effect] > 0 && v[`${prefix}Color`] === WEATHER_MY_COLOR))),
  ...all(mine('uLeak'), 'Leak colors on My color', (v) => v.uFxLeak > 0 && v.uLeakColors === LEAK_MY_COLOR),

  ...all(Object.keys(MOUSE_UNIFORMS).filter((key) => key !== 'uMousePath'), 'Pattern', (v) => v.uMousePath > 0),
  ...all(['uMouseChangeStyle', 'uMouseChangePace'], 'Pattern and Speed changes', (v) => v.uMousePath > 0 && v.uMouseChange > 0),

  ...all(['uTunnelLiving'], 'Wormhole below 100', (v) => v.uTunnelWormhole < 100),
  ...all(['uTunnelPattern'], 'Living walls, with Wormhole below 100', (v) => v.uTunnelLiving > 0 && v.uTunnelWormhole < 100),
  ...all(['uKaleidoHeavyInk'], 'Dark lines', (v) => v.uKaleidoDarkLines > 0),
  ...all(['uGrainForm'], 'What they do on Shapes', (v) => v.uDance === 4),
  ...all(['uGalaxy', 'uParticlesView', 'uParticlesNatural', 'uParticlesClouds'], 'What they do on Galaxy', (v) => v.uDance === 1),
  ...all(['uParticlesDust'], 'What they do on Galaxy, not a Star ball', (v) => v.uDance === 1 && v.uGalaxy !== 8),
  ...all(['uParticlesArms', 'uParticlesWind'], 'What they do on Galaxy, with arms', (v) => v.uDance === 1 && v.uGalaxy !== 8 && v.uGalaxy !== 11),
  ...all(['uGearsEngrave'], 'Drawn as on Real gears', (v) => !v.uGearsStyle),
  ...all(['uGearShine'], 'Drawn as on Real gears or CAD model', (v) => !v.uGearsStyle || v.uGearsStyle === 2),
  ...all(['uGearsLines'], 'Drawn as on a CAD model or a drawing', (v) => v.uGearsStyle > 1),
  ...all(['uGearsDraw'], 'Drawn as on a CAD model or a drawing', (v) => v.uGearsStyle > 1),
  ...all(['uGearsNotes'], 'Drawn as on CAD drawing, Blueprint or Ink drawing', (v) => v.uGearsStyle > 2),
  ...all(['uGearsPaper'], 'Drawn as on anything but Real gears', (v) => v.uGearsStyle > 0),
  ...all(['uWindPower'], 'Homes & windmills', (v) => v.uHomes > 0),
  ...all(['uSunWander'], 'Sunlight', (v) => v.uDaylight > 0),
  ...all(['uCyclicDrop'], 'Seed drops', (v) => v.uSeeds > 0),
  ...all(['uTrailDecay', 'uTrailBlend'], 'Motion trails, in Display & Quality', (v) => v.motionTrails > 0),
  ...all(['uTrailGhost'], 'Trails stay for below 100, with Motion trails above 0', (v) => v.motionTrails > 0 && v.uTrailDecay < 100),
  // Flow Field's colors only move by themselves in the choices that travel.
  ...all(['uColorSpeed'], 'Color along on By speed, Rings, Spiral, Left to right, Top to bottom or Marble',
    (v) => v.shader !== 'flow' || [1, 6, 7, 8, 9, 11].includes(v.uColorMode)),
  ...all(['uRoundShapes'], 'Field shape on anything but the first one', (v) => v.shader !== 'flow' || v.uFieldShape > 0),
  ...all(['uPolygonSides'], 'Stamp shape on Polygon', (v) => v.uStampShape === 1),
  ...all(['uGravityAngle'], 'Gravity', (v) => v.uGravity > 0),
  ...all(['uShapeCount'], 'Shape Morph', (v) => v.uShapeMorph > 0),
  ...Object.fromEntries([2, 3, 4].map((n) => [`uShape${n}`, {
    waitsFor: `Shape Count at ${n} or more, and Shape Morph`, works: (v) => v.uShapeCount >= n && v.uShapeMorph > 0,
  }])),
  ...all(['uLogoCollider'], 'a logo, in Flow Field', (v) => hasLogo(v) && v.shader === 'flow'),
  ...all(['uLogoColliderBounce'], 'Logo Collider, in Flow Field', (v) => hasLogo(v) && v.shader === 'flow' && v.uLogoCollider > 0),
  ...all(['logoScale', 'logoOpacity', 'logoMove', 'logoFx', 'logoFxAmount', 'logoFxSpeed', 'logoReact', 'logoCopies', 'logoGlow'],
    'an Image or a Pack', hasLogo),
  ...all(['logoReactAmount'], 'an Image or a Pack, and Follows', (v) => hasLogo(v) && v.logoReact !== 'off'),
  ...all(['logoPackVariant', 'logoPackDrift', 'logoPackTextVisible'], 'a Pack', hasPack),
  ...all(['logoPackSymbol'], 'a Pack, with Pack drift off', (v) => hasPack(v) && !v.logoPackDrift),
  ...all(['logoPackDriftSpeed'], 'Pack drift', (v) => hasPack(v) && v.logoPackDrift),
  ...all(['logoMix'], 'a Pack, and How many at 2 or more', (v) => hasPack(v) && v.logoCopies > 1),
  ...all(['logoColor1'], 'Pack variant on Color 1 or Two colors, or Glow', (v) => hasLogo(v)
    && (v.logoGlow > 0 || (hasPack(v) && ['color', 'duo'].includes(v.logoPackVariant)))),
  ...all(['logoColor2'], 'Pack variant on Two colors', (v) => hasPack(v) && v.logoPackVariant === 'duo'),

  // Text: everything waits for the words to be on the screen.
  ...text(['textFont', 'textSize', 'textOpacity', 'textColor', 'textLook', 'textWeight', 'textItalic', 'textCaps', 'textTracking',
    'textLineHeight', 'textStroke', 'textGlow', 'textBox', 'textShadow', 'textPosition', 'textAlign', 'textAutoFit', 'textX', 'textY',
    'textWidth', 'textTilt', 'textShape', 'textEffect', 'textDrift', 'textMusicGlow', 'textMusicColor', 'textBeat', 'textCycle']),
  ...text(['textColor1'], 'a color choice that says Color 1, or a Look', (v) => usesTextColor(v, ['custom', 'gradient'], 'color1')),
  ...text(['textColor2'], 'a color choice that says Color 2, or a Look', (v) => usesTextColor(v, ['gradient'], 'color2')),
  ...text(['textOutlineColor'], 'Outline', (v) => v.textStroke > 0),
  ...text(['textGlowColor'], 'Glow, or Glow with the music', (v) => v.textGlow > 0 || v.textMusicGlow > 0),
  ...text(['textBoxColor', 'textBoxRound'], 'Background box', (v) => v.textBox > 0),
  ...text(['textShapeAmount'], 'Shape', (v) => v.textShape !== 'none'),
  ...text(['textEffectAmount', 'textEffectSpeed', 'textReact'], 'Animation', (v) => v.textEffect !== 'none'),
  ...text(['textReactAmount'], 'Animation, and Animation follows', (v) => v.textEffect !== 'none' && v.textReact !== 'off'),
  ...text(['textDriftSpeed', 'textDriftDirection'], 'Drift', (v) => v.textDrift),
  ...text(['textCycleSeconds'], 'Rotate messages', (v) => v.textCycle),
};

/** Can this setting do anything with these values (the menu's, and `shader`)? */
export function worksNow(key, values) {
  return WAITING[key]?.works(values) ?? true;
}

/** Dim or undim one row of the menu. Does nothing for rows that always work. */
export function markIdle(controller, values) {
  const rule = WAITING[controller.idleKey ?? controller.property];
  if (!rule) return;
  const row = controller.domElement;
  const idle = !rule.works(values);
  if (row.classList.contains('is-idle') === idle) return;
  row.classList.toggle('is-idle', idle);
  if (idle) row.title = rule.says ?? `Does nothing yet. It waits for: ${rule.waitsFor}.`;
  else row.removeAttribute('title');
}
