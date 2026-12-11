import { MathUtils, Vector3 } from 'three';
import { CHARGE_TIME, X_LIMIT, Z_LIMIT, FRONT_LIMIT } from './config.js';
import { BallPhysics } from './physics.js';

const { clamp, damp } = MathUtils;
const levels = {
  easy:   { speed: 4.4, reaction: 0.32, read: 0.09, reach: 3.2, power: 0.10 },
  normal: { speed: 5.2, reaction: 0.24, read: 0.14, reach: 4.5, power: 0.32 },
  hard:   { speed: 6.1, reaction: 0.16, read: 0.28, reach: 5.6, power: 0.62 }
};

export function clampToHalf(point, side) {
  point.x = clamp(point.x, -X_LIMIT, X_LIMIT);
  point.y = 0;
  point.z = side * clamp(point.z * side, FRONT_LIMIT, Z_LIMIT);
  return point;
}

export class Match {
  constructor(player, cpu, config, onEvent = () => {}) {
    this.player = player;
    this.cpu = cpu;
    this.config = config;
    this.ball = new BallPhysics(config);
    this.aim = new Vector3(-4, 0, -3);
    this.cpuAim = new Vector3();
    this.cpuTarget = new Vector3();
    this.move = new Vector3();
    this.reset();
    this.onEvent = onEvent;
  }

  reset() {
    this.playerScore = this.cpuScore = this.bestRally = 0;
    this.cover = 0;
    this.over = false;
    this.serve(this.player);
  }

  serve(server) {
    this.player.position.set(0, 0, 3.6);
    this.cpu.position.set(0, 0, -3.6);
    this.player.resetPose();
    this.cpu.resetPose();
    this.charge = this.rally = this.breakTime = 0;
    this.charging = false;
    this.holdElapsed = null;
    this.winner = null;
    this.ball.attach(server);
    if (server === this.cpu) this.planReturn(1.25);
    this.onEvent?.('serve', server);
  }

  get level() {
    return levels[this.config.difficulty];
  }

  startCharge() {
    if (this.ball.heldBy !== this.player) return;
    this.charging = true;
    // An idle serve is safe. Recharging must not reset a catch's clock.
    this.holdElapsed ??= 0;
  }

  get holdRemaining() {
    if (this.holdElapsed === null || !this.config.holdTime) return null;
    return Math.max(0, this.config.holdTime - this.holdElapsed);
  }

  get holdUrgent() {
    const remaining = this.holdRemaining;
    return remaining !== null && remaining <= Math.min(1, this.config.holdTime / 2);
  }

  updateHold(dt) {
    if (this.holdRemaining === null) return;
    const wasUrgent = this.holdUrgent;
    this.holdElapsed += dt;
    if (this.holdRemaining < 1e-8) {
      this.holdElapsed = null;
      this.cancelCharge();
      this.ball.spill();
      this.onEvent('spill');
    } else if (this.holdUrgent && !wasUrgent) {
      this.onEvent('warning');
    }
  }

  cancelCharge() {
    this.charging = false;
    this.charge = 0;
  }

  release() {
    if (!this.charging) return;
    this.holdElapsed = null;
    this.toss(this.cpu, this.aim, this.charge);
    this.cancelCharge();
    // Commit to an intercept after a short reaction delay. The CPU can be
    // wrong-footed by aiming one way during the wind-up and switching late.
    this.reaction = this.level.reaction;
    this.cpuTarget.copy(this.aim);
    this.cpuTarget.x += (Math.random() - 0.5) * 0.65;
    this.cpuTarget.z += (Math.random() - 0.5) * 0.55;
    clampToHalf(this.cpuTarget, -1);
  }

  toss(receiver, target, power) {
    this.ball.launch(receiver, target, power);
    this.rally++;
    this.bestRally = Math.max(this.rally, this.bestRally);
    this.onEvent('toss', power);
  }

  planReturn(delay) {
    this.serveTimer = delay;
    const { x, z } = this.player.position;
    const span = this.level.reach * (0.48 + Math.random() * 0.52);
    const side = Math.random() < 0.5 ? -1 : 1;
    const offset = Math.abs(x + span * side) > X_LIMIT ? -span * side : span * side;
    this.cpuAim.set(x + offset, 0, z + (Math.random() - 0.5) * this.level.reach);
    clampToHalf(this.cpuAim, 1);
    this.cpuPower = this.level.power + Math.random() * 0.22;
    this.cpu.velocity.set(0, 0, 0);
  }

  moveCpu(dt) {
    const { cpu, ball, level } = this;
    if (ball.heldBy === cpu) {
      this.serveTimer -= dt;
      cpu.setAim(this.cpuAim.x - cpu.position.x, this.cpuAim.z - cpu.position.z);
      if (this.serveTimer <= 0) this.toss(this.player, this.cpuAim, this.cpuPower);
      return;
    }
    if (ball.receiver === cpu) {
      this.reaction -= dt;
      if (this.reaction > 0) {
        cpu.velocity.set(0, 0, 0);
        return;
      }
    } else {
      // Recover to centre, leaning into the player's wind-up.
      this.cpuTarget.set(this.cover, 0, -3.1);
      if (this.charging) this.cpuTarget.lerp(this.aim, level.read * this.charge);
    }
    cpu.velocity.subVectors(this.cpuTarget, cpu.position).divideScalar(dt).clampLength(0, level.speed);
    cpu.position.addScaledVector(cpu.velocity, dt);
    cpu.setAim(ball.position.x - cpu.position.x, ball.position.z - cpu.position.z);
  }

  step(dt, direction, destination) {
    if (this.over) return;
    if (this.breakTime > 0) {
      this.breakTime -= dt;
      if (this.breakTime <= 0) this.serve(this.winner);
      return;
    }
    const { player, cpu, ball, move, config } = this;
    if (this.charging) this.charge = Math.min(1, this.charge + dt / CHARGE_TIME);
    if (destination) move.subVectors(destination, player.position).multiplyScalar(5);
    else move.copy(direction).normalize().multiplyScalar(config.movementSpeed);
    move.clampLength(0, config.movementSpeed);
    player.velocity.x = damp(player.velocity.x, move.x, 15, dt);
    player.velocity.z = damp(player.velocity.z, move.z, 15, dt);
    clampToHalf(player.position.addScaledVector(player.velocity, dt), 1);
    const focus = ball.heldBy === player ? this.aim : ball.position;
    player.setAim(focus.x - player.position.x, focus.z - player.position.z);
    this.moveCpu(dt);
    player.update(dt, ball.position, this.charge, player.velocity.length());
    const windup = ball.heldBy === cpu ? this.cpuPower * clamp(1 - this.serveTimer / 0.55, 0, 1) : 0;
    cpu.update(dt, ball.position, windup, cpu.velocity.length());

    const event = ball.update(dt);
    if (event === 'catch') {
      if (ball.heldBy === cpu) this.planReturn(0.83);
      else this.holdElapsed = 0;
      this.onEvent('catch', ball.heldBy);
    } else if (ball.heldBy === player) {
      this.updateHold(dt);
    }
    if (event === 'ground') {
      this.winner = ball.position.z < 0 ? player : cpu;
      // Guard the last winning lane, leaving the opposite corner exposed.
      this.cover = this.winner === player ? ball.flight.target.x * 0.2 : 0;
      if (this.winner === player) this.playerScore++;
      else this.cpuScore++;
      this.over = Math.max(this.playerScore, this.cpuScore) >= config.scoreToWin;
      this.breakTime = 1.1;
      this.onEvent('point', this.winner);
    }
  }
}
