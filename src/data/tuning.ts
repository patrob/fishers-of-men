export const TUNING = {
  walkSpeed: 4.4,
  boatSpeed: 5,
  boatAccel: 1.6,
  boatTurn: 3,
  /** The joystick ignores pushes smaller than this. */
  deadZone: 0.12,
  /** Pixel ratio is capped here and steps down if the frame rate drops. */
  dprSteps: [1, 1.25, 1.5],
  /** Longest slice of time one frame may simulate, in seconds. */
  maxFrame: 0.1,
  /** A verse or chapter card ignores presses for this long, so a child mashing the button still sees it. */
  cardHoldSeconds: 1,
} as const;
