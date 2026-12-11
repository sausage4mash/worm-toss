export const config = {
  gravity: 12,
  movementSpeed: 6.5,
  catchTolerance: 0.82,
  throwPower: 8,
  holdTime: 3,
  courtWidth: 16,
  courtLength: 12,
  ballRadius: 0.36,
  scoreToWin: 10,
  difficulty: 'normal'
};

export const FIXED_STEP = 1 / 60;
export const CHARGE_TIME = 0.75;
export const X_LIMIT = config.courtWidth / 2 - 1;
export const Z_LIMIT = config.courtLength / 2 - 0.9;
export const FRONT_LIMIT = 0.85;
