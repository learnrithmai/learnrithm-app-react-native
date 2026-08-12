/**
 * streakTokens — canonical streak palette + animation timings.
 *
 * Source of truth for all streak-related UI (StreakFlame, StreakBadge,
 * PerfectStreakBadge, WeeklyCalendarGrid). Centralized so the freezeless
 * "perfect streak" prestige treatment stays consistent with the base flame
 * palette.
 *
 * Duolingo-inspired (Section 10 — Perfect Streak):
 *  - FLAME orange is shared with the base streak flame for visual continuity.
 *  - PERFECT_HALO yellow is the prestige signal — a brighter, warmer glow
 *    that only appears when a streak has never used a freeze.
 */

export const streakTokens = {
  // Base flame palette (shared with StreakFlame / StreakBadge)
  FLAME: '#FF9600',
  FLAME_DEEP: '#FF6B35',

  // Perfect streak prestige (freezeless)
  PERFECT_HALO: '#FFC800',
  PERFECT_TEXT: '#FF9600',
  PERFECT_BG: 'rgba(255, 150, 0, 0.15)',

  // Halo pulse animation (scale 0.95↔1.05, opacity 0.6↔1.0, 2s loop)
  HALO_SCALE_MIN: 0.95,
  HALO_SCALE_MAX: 1.05,
  HALO_OPACITY_MIN: 0.6,
  HALO_OPACITY_MAX: 1.0,
  HALO_PULSE_MS: 2000,

  // WeeklyCalendarGrid — 7-day strip cell states
  COMPLETED: '#58CC02', // feather green — completed day fill
  FREEZE_SAVED: '#1CB0F6', // macaw blue — freeze-saved day fill
  FUTURE: 'rgba(255,255,255,0.08)', // translucent surface — pending/future day
  DAY_LABEL: '#AFAFAF', // hare gray — inactive day-of-week label
  DAY_LABEL_ACTIVE: '#58CC02', // active day-of-week label (matches completed)

  // Today-pending pulse (opacity 0.4↔1.0, 800ms loop). Fill reuses FLAME.
  PENDING_PULSE_MS: 800,
  PENDING_PULSE_MIN: 0.4,
  PENDING_PULSE_MAX: 1.0,

  // Perfect-streak continuous bar (reuses FLAME fill)
  PERFECT_BAR_HEIGHT: 18, // within spec's 16–20px band
  PERFECT_BAR_GROW_MS: 700,

  // -----------------------------------------------------------------
  // Detail-page dark theme (`/streak` screen).
  // The streak page is intentionally always-dark (Duolingo-style) — these
  // tokens are concrete hex/rgba so the surface renders identically in any
  // app color scheme. Consumed by streak.tsx, WeeklyCalendarGrid, and
  // StreakFlame's hero variant.
  // -----------------------------------------------------------------

  // Page surfaces (solid dark, stacked) — never low-alpha tints, which read
  // muddy on a dark canvas.
  PAGE_BG: '#0D0D14', // near-black canvas — lets the flame halo bloom
  SURFACE: '#1A1A2E', // stat cards / calendar well / freeze button bg
  BORDER: '#E5E5E5', // hairline card border (rendered at 0.5px width)
  DIVIDER: 'rgba(255,255,255,0.06)', // subtle header/section separators

  // Stat numbers (animate idle → active on load via reanimated interpolateColor)
  VALUE_IDLE: '#4B4B4B', // resting dim, before the value arrives or when 0
  VALUE_ACTIVE: '#FFFFFF', // resolved bright white once the value renders

  // Uppercase micro-labels under each stat
  LABEL_IDLE: '#777777', // idle
  LABEL_ACTIVE: '#9CA3AF', // active (more contrast against SURFACE)

  // Freeze theme (Duolingo blue) — same shade StreakFlame already uses
  FREEZE_BLUE: '#1CB0F6',
  FREEZE_SURFACE: 'rgba(28, 176, 246, 0.12)',
  FREEZE_BORDER: 'rgba(28, 176, 246, 0.3)',
  FREEZE_TEXT: '#1CB0F6',

  // Body copy on the dark page
  BODY: '#777777',

  // Constants — kept here so UI + logic share one source of truth
  FREEZE_COST: 100,
  FREEZE_MAX: 2,

  // -----------------------------------------------------------------
  // StreakCompletionAnimation — Duolingo-style celebration overlay.
  // Colors here reuse the base palette above (FLAME / PERFECT_HALO /
  // COMPLETED / VALUE_IDLE / VALUE_ACTIVE / SURFACE); this block holds
  // the celebration-only scrim + geometry + timeline constants so the
  // animation reads from the same source of truth as every other streak
  // surface.
  // -----------------------------------------------------------------

  /** Full-screen celebration scrim. */
  CELEBR_OVERLAY: 'rgba(0, 0, 0, 0.85)',
  /** Card fill — matches the detail-page SURFACE so the overlay reads as
   *  part of the same dark streak system. */
  CELEBR_CARD_BG: '#1A1A2E',
  /** Hairline orange tint for the celebration card border. */
  CELEBR_CARD_BORDER: 'rgba(255, 150, 0, 0.25)',
  /** Incomplete day chip fill on the celebration card. */
  CELEBR_CHIP_IDLE: '#3D3D3D',

  // Particle burst (Phase 1)
  CELEBR_PARTICLE_COUNT: 8, // 8 sparks at 45° steps = full radial coverage
  CELEBR_PARTICLE_MIN_PX: 6,
  CELEBR_PARTICLE_MAX_PX: 12,
  CELEBR_PARTICLE_DIST_MIN: 95,
  CELEBR_PARTICLE_DIST_MAX: 135,
  CELEBR_BURST_MS: 400,
  CELEBR_FLAME_PEAK: 1.3, // gray flame scales 1.0 → peak during burst
  CELEBR_FLAME_SETTLE: 1.08, // gentle spring settle after the pop
  CELEBR_FLAME_LIT_MS: 300, // gray → vibrant #FF9600 crossfade duration

  // Number swap (Phase 2)
  CELEBR_NUMBER_DELAY_MS: 300,
  CELEBR_NUMBER_SWAP_MS: 200,
  CELEBR_NUMBER_COLOR_MS: 400, // yellow → white

  // Staggered slide-up (Phase 3) — translateY CELEBR_SLIDE_FROM_Y → 0
  CELEBR_SLIDE_FROM_Y: 20,
  CELEBR_STAGGER_BASE_MS: 500, // first item (label) starts here
  CELEBR_STAGGER_STEP_MS: 100, // 100ms between each subsequent item
  CELEBR_STAGGER_ITEM_MS: 350, // per-item slide duration
} as const;

/**
 * Duolingo-inspired design tokens for the wider streak system.
 *
 * `streakTokens` above covers the perfect-streak prestige treatment; the
 * named exports below are the general palette/spacing/type/radius used by
 * all other streak surfaces (week strips, heroes, banners, milestones).
 * Color roles are documented inline so every streak surface reads as one system.
 */

export const StreakColors = {
  featherGreen: '#58CC02', // success, completed days, primary CTA
  foxOrange: '#FF9600', // streaks, fire, hero color
  beeYellow: '#FFC800', // perfect streak halo, at-risk accent
  macawBlue: '#1CB0F6', // freeze snowflake, info
  cardinalRed: '#FF4B4B', // lost streak, errors
  beetlePurple: '#CE82FF',
  eelBlack: '#4B4B4B', // primary text
  wolfGray: '#777777', // secondary text
  hareGray: '#AFAFAF', // labels, captions, broken state
  swanGray: '#E5E5E5', // borders, pending days
  polarGray: '#F7F7F7', // card backgrounds
  snowWhite: '#FFFFFF',
  paleAmber: '#FAEEDA', // at-risk banner bg
  paleRed: '#FCEBEB', // lost streak banner bg
  darkRed: '#A32D2D', // lost streak text
} as const;

export const StreakSpacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  '2xl': 32,
  '3xl': 48,
  '4xl': 64,
} as const;

export const StreakTypography = {
  /** Day count number (e.g. the big "7" on the streak hero). */
  display: { size: 48, weight: '700' as const },
  /** Section titles. */
  heading: { size: 32, weight: '500' as const },
  /** Descriptions and body copy. */
  body: { size: 17, weight: '400' as const },
  /** Labels and captions. */
  caption: { size: 13, weight: '400' as const },
} as const;

export const StreakRadius = {
  sm: 8,
  md: 12,
  lg: 16,
} as const;

/** Milestone thresholds used to trigger celebration moments. */
export const STREAK_MILESTONES = [3, 7, 14, 30, 60, 90, 180, 365] as const;

/**
 * StreakBadgeColors — Duolingo-spec palette for StreakBadge (dark theme).
 *
 * Scoped name: the general Duolingo palette above is `StreakColors` (used by
 * week strips, heroes, banners); this object is the dark-theme badge-only
 * sub-palette. Dark-theme rules (load-bearing — do not regress):
 *  - Card backgrounds are SOLID fills. Never low-alpha tints: the dark card
 *    background (#1A1A2E) makes tints read as muddy and "generic AI". The
 *    zero state uses a solid dark amber (#3D2800), not an orange tint.
 *  - Alpha/opacity is reserved for animation endpoints (the at-risk border
 *    pulse interpolates between two solid colors) and for shadows.
 *
 * Palette:
 *  - #FF9600  fox orange  — active flame, default card border, zero text.
 *  - #FFC800  warm gold   — milestone ring + at-risk pulse high endpoint.
 *  - #1A1A2E  card bg     — solid dark-theme surface.
 *  - #3D2800  zero bg     — solid dark amber, keeps the zero state visible.
 */
export const StreakBadgeColors = {
  /** Fox orange — active flame + default 1px card border. */
  flame: '#FF9600',
  /** Deeper orange, reserved for pressed/active accents. */
  flameDeep: '#E78500',
  /** Warm gold — milestone ring + at-risk pulse high endpoint. */
  gold: '#FFC800',
  /** Dim gold — at-risk pulse LOW endpoint (still a solid fill, never a tint). */
  goldDim: '#7A6200',

  /** Solid dark-theme card background. */
  cardBg: '#1A1A2E',
  /** Default card border (fox orange, 1px). */
  cardBorder: '#FF9600',

  /** Zero-state background (solid dark amber). */
  zeroBg: '#3D2800',
  /** Zero-state number color. */
  zeroText: '#FF9600',

  /** Active-state number color. */
  countText: '#FFFFFF',
  /** Secondary caption text on the dark card. */
  captionText: '#E5E5F0',
} as const;

/**
 * StreakLostColors — Duolingo-spec "streak broken" palette (dark theme).
 *
 * Consumed by StreakLostBanner. The red urgency ramp intentionally reuses
 * the base streak family's #FF4B4B (see StreakFlame FLAME_URGENT) and
 * #58CC02 duo-green so the loss banner reads as part of the same system
 * rather than a generic AI alert.
 *
 * Light-theme Duolingo originals (#FCEBEB pale-red bg, #A32D2D deep-red
 * text) are kept as `*Light` references; the dark UI renders the dark values
 * per the spec's `light → dark` mapping.
 */
export const StreakLostColors = {
  /** Dark-theme container fill (spec: rgba(255,75,75,0.12)). */
  bg: 'rgba(255, 75, 75, 0.12)',
  /** Duolingo pale-red (light-theme reference, unused on dark). */
  bgLight: '#FCEBEB',
  /** Container border — duo-red. */
  border: '#FF4B4B',
  /** Accent red — heart, title, restore window (same hue as border). */
  red: '#FF4B4B',
  /** Deep red — light-theme title/copy reference. */
  redDeep: '#A32D2D',
  /** Body copy on dark (light-theme: redDeep). */
  copy: '#FF9999',
  /** Dismiss / "Maybe later" low-emphasis text. */
  dismiss: '#AFAFAF',
  /** Solid CTA green — matches duo-green used elsewhere. */
  ctaGreen: '#58CC02',
  /** Pressed-state green for the Restore button. */
  ctaGreenPressed: '#46A302',
  /** Label color on the green CTA. */
  ctaText: '#FFFFFF',
  /** Broken-heart hero emoji. */
  heart: '💔',
} as const;

/** StreakLostMetrics — geometry + copy constants for StreakLostBanner. */
export const StreakLostMetrics = {
  cardRadius: 12,
  borderWidth: 2,
  padding: 16,
  heartSize: 32,
  titleSize: 17,
  copySize: 15,
  windowSize: 13,
  ctaRadius: 12,
  /** Coin cost surfaced in the Restore CTA label. */
  restoreCostCoins: 200,
  /** Quizzes required to revive the streak (drives body copy). */
  quizzesToRestore: 1,
} as const;

/** StreakLostAnimation — entrance slide + mount-shake timings. */
export const StreakLostAnimation = {
  /** translateY start for the slide-in-from-top entrance. */
  enterFromY: -20,
  /** translateX magnitude (px) for the attention shake. */
  shakeOffset: 2,
  /** Duration of each shake step (ms). */
  shakeStepMs: 50,
  /** Number of full ±shake cycles on mount. */
  shakeCycles: 2,
} as const;

/**
 * Streak counts that trigger the badge's gold milestone ring + warm glow.
 *
 * Scoped name: the broader `STREAK_MILESTONES` above (3/7/14/30/60/90/180/365)
 * drives celebration moments across the whole streak system; THIS list is the
 * badge-only ring threshold per the Duolingo spec (7/30/100/365).
 */
export const STREAK_BADGE_MILESTONES = [7, 30, 100, 365] as const;

/**
 * Card geometry — picked inside the Duolingo spec ranges so the flame,
 * number, and caption all fit at 1x scale without clipping.
 */
export const StreakMetrics = {
  cardWidth: undefined as any, // auto-size pill — no fixed width
  cardHeight: 30,
  cardRadius: 12,
  borderWidth: 1,
  milestoneBorderWidth: 2,
  paddingHorizontal: 8,
  paddingVertical: 4,
  flameSize: 14,
  countSize: 13,
  captionSize: 0,
} as const;

/**
 * StreakAtRiskColors — "Streak at risk!" warning palette (Duolingo spec).
 *
 * Consumed by StreakAtRiskBanner. The at-risk banner uses an amber wash (dark)
 * or pale amber (light) with a pulsing #FFC800 border. The urgency hue is amber,
 * not red: the streak isn't gone yet (see StreakLostColors), just threatened.
 * The primary CTA reuses featherGreen (#58CC02) so the recovery path reads as
 * part of the same streak system.
 *
 * Light-theme Duolingo originals (#FAEEDA pale-amber bg, #4B4B4B title,
 * #777777 copy) are kept as `*Light` references; the dark UI renders the dark
 * values per the spec's `light → dark` mapping.
 */
export const StreakAtRiskColors = {
  /** Dark-theme container fill (spec: rgba(255,200,0,0.12)). */
  bg: 'rgba(255, 200, 0, 0.12)',
  /** Duolingo pale-amber (light-theme reference). */
  bgLight: '#FAEEDA',
  /** Signal-amber border + warning icon (#FFC800 bee yellow). */
  border: '#FFC800',
  /** Title text — light-theme reference (#4B4B4B eel black). */
  titleLight: '#4B4B4B',
  /** Title text — dark-theme (#FFFFFF snow white). */
  titleDark: '#FFFFFF',
  /** Body copy — light-theme reference (#777777 wolf gray). */
  copyLight: '#777777',
  /** Body copy — dark-theme (#AFAFAF hare gray). */
  copyDark: '#AFAFAF',
  /** "expires at midnight" timer accent (#FF9600 fox orange). */
  timer: '#FF9600',
  /** Solid primary CTA — duo green (matches StreakLostColors.ctaGreen). */
  ctaGreen: '#58CC02',
  /** Pressed-state green for the Take Quiz button. */
  ctaGreenPressed: '#46A302',
  /** "Use Freeze" outline — light-theme border + text (#E5E5E5 swan gray). */
  freezeOutlineLight: '#E5E5E5',
  /** "Use Freeze" outline — dark-theme border + text (#AFAFAF hare gray). */
  freezeOutlineDark: '#AFAFAF',
  /** Label color on the green CTA. */
  ctaText: '#FFFFFF',
} as const;

/** StreakAtRiskMetrics — geometry + type constants for StreakAtRiskBanner. */
export const StreakAtRiskMetrics = {
  cardRadius: 12,
  borderWidth: 2,
  padding: 16,
  iconSize: 24,
  iconSpacing: 8,
  titleSize: 17,
  titleWeight: '700',
  copySize: 15,
  timerSize: 13,
  timerWeight: '600',
  ctaRadius: 12,
  ctaPaddingY: 12,
  ctaPaddingX: 12,
  ctaGap: 10,
} as const;

/**
 * StreakAtRiskAnimation — entrance slide + border-pulse timings.
 *
 * The border gently pulses on a 2s cycle (alpha low↔high) to signal urgency
 * without alarm. The slide-down entrance mirrors StreakLostAnimation but starts
 * further up so the banner clearly "drops in" from above the viewport.
 */
export const StreakAtRiskAnimation = {
  /** translateY start for the slide-down-from-top entrance. */
  enterFromY: -120,
  /** Entrance duration (ms). */
  enterMs: 450,
  /** Dismiss slide-up duration (ms). */
  dismissMs: 280,
  /** Border pulse: alpha low endpoint (steady state). */
  borderAlphaLow: 0.55,
  /** Border pulse: alpha high endpoint (peak). */
  borderAlphaHigh: 1,
  /** Border pulse half-cycle (ms) — full cycle is 2x this (2s total). */
  borderPulseHalfMs: 1000,
} as const;
