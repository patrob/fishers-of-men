export const TUNING = {
  walkSpeed: 3.9,
  sprintSpeed: 6.6,
  jumpSpeed: 5.4,
  boatSpeed: 5,
  boatAccel: 1.6,
  boatTurn: 3,
  /** A stick ignores pushes smaller than this. */
  deadZone: 0.12,
  /** Longest slice of time one frame may simulate, in seconds. Above about 0.12 the spring that holds the player up becomes unstable. */
  maxFrame: 0.07,
  /** A verse or chapter card ignores presses for this long, so a child mashing the button still sees it. */
  cardHoldSeconds: 1,
  /** One frame never counts for more than this toward holding a card, in seconds. */
  maxStall: 0.1,
  climb: {
    /** How close a wall must be, from the middle of the body. */
    reach: 0.72,
    speed: 2.5,
    /** Walls lower than this are vaulted in one move. */
    vault: 1.35,
    /** Nothing taller than this can be climbed. */
    highest: 13,
    /** Seconds of pushing against a wall before climbing starts by itself. */
    pushSeconds: 0.35,
    mantleSeconds: 0.55,
  },
  /** Running off an edge leaps if there is something to land on within this many metres. */
  leap: 4.2,
  camera: { walk: 4.4, boat: 9, lookSpeed: 0.0025, padSpeed: 2.6, turnWithStick: 0.5 },
  stealth: {
    range: 9.5,
    /** Guards rarely look up. */
    roofRange: 3.4,
    /** Cosine of half the angle a guard can see. */
    cone: 0.77,
    /** Seconds to be spotted at arm's length and at full range. */
    nearSeconds: 0.55,
    farSeconds: 2.2,
    forgetSeconds: 1.6,
    guardSpeed: 1.25,
    pauseSeconds: 2.4,
    /** How far a pausing guard looks to each side, in radians. */
    lookAngle: 0.85,
    /** This many townspeople within `blendRadius` hide you. */
    blendPeople: 3,
    blendRadius: 2.3,
    caughtSeconds: 1.8,
  },
} as const;
