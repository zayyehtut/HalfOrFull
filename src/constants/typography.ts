/**
 * Neobrutalist typography scale for Half or Full.
 *
 * Centralises font families, sizes, line heights, and letter spacing so the
 * same semantic role renders identically across every screen. Import and
 * spread a step into a `TextStyle` — never hard-code `fontSize` or repeat
 * font-family string literals in component StyleSheets.
 *
 * ─── Usage ─────────────────────────────────────────────────────────
 *   import { Typography, fontFamily } from '@/constants/typography';
 *
 *   balanceAmount: {
 *     ...Typography.hero,
 *     color: Colors.onBackground,
 *     textAlign: 'center',
 *   },
 * ───────────────────────────────────────────────────────────────────
 *
 * Design notes:
 * - Archivo-Narrow-Bold carries its own weight — NEVER pair these families
 *   with `fontWeight`; the named family is the weight.
 * - Negative letter-spacing is reserved for large display/hero numbers.
 * - 12px is the floor for body/caption text. There is no `micro` step;
 *   if you need smaller text, that's a signal you need section-level
 *   grouping instead of cramming a pill into a row.
 */

import { type TextStyle } from 'react-native';

/**
 * Font family tokens. Use these instead of repeating the string literal,
 * so a font rename is a one-line change.
 */
export const fontFamily = {
  /** Headlines, titles, display numbers, button labels. */
  heading: 'Archivo-Narrow-Bold',
  /** Pills, labels, meta, category names. */
  label: 'Hanken-Grotesk-Bold',
  /** Body copy, descriptions, input text. */
  body: 'Hanken-Grotesk',
} as const;

type TypeStep = {
  readonly fontFamily: string;
  readonly fontSize: number;
  readonly lineHeight?: number;
  readonly letterSpacing?: number;
};

export type TypeStepName =
  | 'display'
  | 'hero'
  | 'heading'
  | 'title'
  | 'stat'
  | 'body'
  | 'bodySmall'
  | 'label'
  | 'caption'
  | 'captionBold';

/**
 * Named typography steps. Each step is spread into a `TextStyle`.
 *
 * Step       | Family              | Size | LineH | Track | Used for
 * -----------+---------------------+------+-------+-------+------------------------------
 * display    | Archivo-Narrow-Bold |  48  |  —    | -2    | NeoHeader `display` (rare)
 * hero       | Archivo-Narrow-Bold |  72  |  —    | -2    | Pinned balance numbers
 * heading    | Archivo-Narrow-Bold |  28  |  —    | -1    | NeoHeader `large`, crash headline
 * title      | Archivo-Narrow-Bold |  24  |  —    | -0.5  | Card titles, sheet titles, NeoHeader `small`, settle card title
 * stat       | Archivo-Narrow-Bold |  32  |  —    |  0    | Summary stat values (history)
 * body       | Hanken-Grotesk      |  16  |  22   |  0    | Paragraph descriptions
 * bodySmall  | Hanken-Grotesk      |  14  |  20   |  0    | Smaller paragraph text (dialog, danger)
 * label      | Hanken-Grotesk-Bold |  14  |  —    |  0.5  | Form labels, toggle text, error banner
 * caption    | Hanken-Grotesk      |  12  |  —    |  0    | Log meta, log desc, sync subtitle
 * captionBold| Hanken-Grotesk-Bold |  12  |  —    |  1    | Stat labels, eyebrow, ID badge
 */
export const Typography: Readonly<Record<TypeStepName, TypeStep>> = {
  display: { fontFamily: fontFamily.heading, fontSize: 48, letterSpacing: -2 },
  hero: { fontFamily: fontFamily.heading, fontSize: 72, letterSpacing: -2 },
  heading: { fontFamily: fontFamily.heading, fontSize: 28, letterSpacing: -1 },
  title: { fontFamily: fontFamily.heading, fontSize: 24, letterSpacing: -0.5 },
  stat: { fontFamily: fontFamily.heading, fontSize: 32 },
  body: { fontFamily: fontFamily.body, fontSize: 16, lineHeight: 22 },
  bodySmall: { fontFamily: fontFamily.body, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: fontFamily.label, fontSize: 14, letterSpacing: 0.5 },
  caption: { fontFamily: fontFamily.body, fontSize: 12 },
  captionBold: { fontFamily: fontFamily.label, fontSize: 12, letterSpacing: 1 },
};

/** Convenience: get a single step's TextStyle (e.g. for inline use). */
export function typeStep(name: TypeStepName): TextStyle {
  return Typography[name];
}
