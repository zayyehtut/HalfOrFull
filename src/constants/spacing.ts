/**
 * Neobrutalist spacing scale for Half or Full.
 *
 * Centralises padding, margin, and gap values so the same semantic
 * relationship renders identically across every screen. Import and use
 * a step instead of hard-coding pixel values in component StyleSheets.
 *
 * ─── Usage ─────────────────────────────────────────────────────────
 *   import { Spacing, Gap } from '@/constants/spacing';
 *
 *   cardDescription: {
 *     ...Typography.body,
 *     marginBottom: Gap.textToCta, // body text → primary CTA
 *     color: Colors.onSurfaceVariant,
 *   },
 * ───────────────────────────────────────────────────────────────────
 *
 * Design notes:
 * - The scale is a 4px-multiple ladder (4, 8, 12, 16, 20, 24, 32).
 * - `Gap` holds named semantic relationships (e.g. textToCta) that are
 *   the most-duplicated spacing decisions in the app. Always prefer a
 *   named `Gap` over a raw step when one exists — that's the whole point
 *   of centralising spacing.
 * - If you reach for a value not on the scale, that's a signal to either
 *   add a named `Gap` or reconsider the layout.
 */

export const Spacing = {
  /** 4px — hairline gaps, icon-to-text spacing inside pills/badges. */
  xs: 4,
  /** 8px — small interior padding, tight stacks. */
  sm: 8,
  /** 12px — default interior padding, label-to-field spacing. */
  md: 12,
  /** 16px — standard interior padding, row-to-row gaps. */
  lg: 16,
  /** 20px — body text → primary CTA, sheet internal padding. */
  xl: 20,
  /** 24px — section-to-section gaps, large interior padding. */
  x2l: 24,
  /** 32px — card-to-card gaps, section-to-section breathing room. */
  x3l: 32,
} as const;

export type SpacingStep = keyof typeof Spacing;

/**
 * Named semantic gaps — the most-duplicated spacing relationships in the
 * app. Prefer these over raw `Spacing` steps when one fits.
 */
export const Gap = {
  /**
   * Gap between a body-text block and the primary CTA button below it.
   * Establishes breathing room so buttons never collide with description
   * copy (the settle-screen bug this token was created to prevent).
   */
  textToCta: Spacing.xl,
  /**
   * Standard vertical gap between two stacked cards or sections.
   */
  betweenCards: Spacing.x3l,
  /**
   * Standard horizontal padding for screen content (left & right).
   * Matches the 20px padding used by every screen's scrollContent.
   */
  screenHorizontal: Spacing.xl,
  /**
   * Standard top padding for screen content under the header.
   */
  screenTop: Spacing.lg,
} as const;

export type GapName = keyof typeof Gap;
