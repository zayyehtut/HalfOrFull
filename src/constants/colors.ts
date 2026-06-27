/**
 * M3-extended color palette for Half or Full.
 *
 * These tokens drive the entire neobrutalist industrial design system.
 * Import and reference by key — never hard-code hex values in components.
 *
 * ─── Neobrutalist Design Spec ────────────────────────────────────
 * Border:     3px solid, color = Colors.border
 * Shadow:     absolute View at top:6 left:6 right:-6 bottom:-6,
 *             backgroundColor = Colors.shadow  (cards, buttons, inputs)
 * Pill shadow: absolute View at top:4 left:4 right:-4 bottom:-4,
 *             backgroundColor = Colors.shadow  (pills, badges, tags)
 * Press anim: Animated.timing 80ms, translateX/Y 0→2px on press-in
 * Fonts:      'Archivo-Narrow-Bold' for headings/titles (NEVER pair
 *             with fontWeight — the named family carries the weight)
 *             'Hanken-Grotesk-Bold' for labels, 'Hanken-Grotesk' for body
 * Accent:     Colors.primaryContainer (#facc15 yellow)
 * Surface:    Colors.surface (#FAF8F5 warm off-white)
 * ─────────────────────────────────────────────────────────────────
 */

export const Colors = {
  // Primary
  primary: '#735c00',
  primaryContainer: '#facc15',
  onPrimaryContainer: '#6c5700',

  // Secondary
  secondary: '#006d36',
  secondaryContainer: '#6dfe9c',

  // Background & Surface
  background: '#FAF8F5',
  surface: '#FAF8F5',
  surfaceContainer: '#f0edec',
  surfaceContainerHigh: '#ebe7e7',
  surfaceContainerHighest: '#e5e2e1',
  surfaceContainerLowest: '#ffffff',

  // On-surface
  onBackground: '#1c1b1b',
  onSurface: '#1c1b1b',
  onSurfaceVariant: '#4d4632',

  // Outline
  outline: '#7f7660',
  outlineVariant: '#d1c6ab',

  // Border & Shadow (neobrutalist structural tokens)
  border: '#1c1b1b',
  shadow: '#1c1b1b',

  // Status
  statusPositive: '#16a34a',
  statusNegative: '#dc2626',
  statusPositiveBg: '#4ADE80',
  statusNegativeBg: '#F87171',

  // Error
  error: '#ba1a1a',
  errorContainer: '#ffdad6',
  onErrorContainer: '#93000a',

  // Inverse
  inverseSurface: '#313030',
  inverseOnSurface: '#f3f0ef',
  inversePrimary: '#eec200',
} as const;

/** Convenience type for referencing any colour token by key. */
export type ColorToken = keyof typeof Colors;
