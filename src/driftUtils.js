/** Whether a uniform spec can use the ↻ slow-drift system. */
export function canDrift(spec) {
  if (!spec || spec.rebuild) return false;
  if (spec.kind === 'options' || spec.kind === 'seed') return false;
  if (spec.kind === 'palette' || spec.kind === 'shape' || spec.kind === 'trailShape' || spec.kind === 'stampShape' || spec.kind === 'pointShape' || spec.kind === 'symmetry' || spec.kind === 'spacingMode' || spec.kind === 'patternType' || spec.kind === 'fieldShape' || spec.kind === 'flowMotion' || spec.kind === 'starMotion' || spec.kind === 'colorMode' || spec.kind === 'toggle') {
    return false;
  }
  return true;
}

/** Whether Auto (toolbar or a section) turns drift on for this spec. Extras only drift by hand. */
export function inDriftAll(spec) {
  return canDrift(spec) && !spec.extra;
}

export function isDiscreteDriftSpec(spec) {
  return (
    spec?.kind === 'count' ||
    spec?.kind === 'options' ||
    spec?.kind === 'seed' ||
    spec?.kind === 'palette' ||
    spec?.kind === 'shape' ||
    spec?.kind === 'trailShape' ||
    spec?.kind === 'stampShape' ||
    spec?.kind === 'pointShape' ||
    spec?.kind === 'symmetry' ||
    spec?.kind === 'spacingMode' ||
    spec?.kind === 'patternType' ||
    spec?.kind === 'fieldShape' ||
    spec?.kind === 'flowMotion' ||
    spec?.kind === 'starMotion' ||
    spec?.kind === 'colorMode' ||
    spec?.kind === 'toggle'
  );
}
