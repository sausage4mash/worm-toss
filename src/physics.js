import { Vector3, MathUtils } from 'three';

// An aim point marks the receiving cup on the floor. At t = duration the
// ball crosses that spot on its way down, at the height of a resting catch.
export const CATCH_HEIGHT = 2.02;

export class Flight {
  constructor() {
    this.origin = new Vector3();
    this.velocity = new Vector3();
    this.target = new Vector3();
  }

  plan(origin, target, charge, config) {
    this.origin.copy(origin);
    this.target.copy(target);
    const distance = Math.hypot(target.x - origin.x, target.z - origin.z);
    const pace = (1.16 - 0.39 * charge + distance * 0.03) * 8 / config.throwPower;
    const t = this.duration = MathUtils.clamp(pace, 0.78, 1.6);
    this.gravity = config.gravity;
    this.velocity.subVectors(target, origin).divideScalar(t);
    this.velocity.y = (CATCH_HEIGHT - origin.y) / t + this.gravity * t / 2;
    return this;
  }

  sample(t, out) {
    out.copy(this.origin).addScaledVector(this.velocity, t);
    out.y -= this.gravity * t * t / 2;
    return out;
  }
}

export class BallPhysics {
  constructor(config) {
    this.config = config;
    this.position = new Vector3();
    this.flight = new Flight();
  }

  attach(worm) {
    this.heldBy = worm;
    this.spilling = false;
    this.receiver = null;
    this.elapsed = 0;
    this.sync();
  }

  sync() {
    this.heldBy.getCupPosition(this.position);
    this.position.y += 0.18;
  }

  launch(receiver, target, charge) {
    this.flight.plan(this.position, target, charge, this.config);
    this.heldBy.extend();
    this.heldBy = null;
    this.receiver = receiver;
  }

  spill() {
    this.spilling = true;
    this.heldBy = null;
    this.elapsed = 0;
    // Roll toward the open court, then fall from the lip under gravity.
    this.rollSpeed = this.position.x > 0 ? -2.4 : 2.4;
    this.flight.origin.copy(this.position);
    this.flight.gravity = this.config.gravity;
  }

  updateSpill() {
    const { origin, gravity } = this.flight;
    const rimTime = 0.5 / Math.abs(this.rollSpeed);
    const progress = Math.min(1, this.elapsed / rimTime);
    const fallTime = Math.max(0, this.elapsed - rimTime);
    this.position.x = origin.x + this.rollSpeed * this.elapsed;
    this.position.y = origin.y + 0.29 * MathUtils.smoothstep(progress, 0, 1) - gravity * fallTime ** 2 / 2;
  }

  update(dt) {
    if (this.heldBy) {
      this.sync();
      return;
    }
    if (!this.receiver && !this.spilling) return;
    const { flight, receiver, config, position } = this;
    const previous = this.elapsed;
    this.elapsed += dt;
    if (this.spilling) this.updateSpill();
    else flight.sample(this.elapsed, position);
    // Reflect the run-out of a missed shot off the edge rails.
    for (const [axis, size] of [['x', config.courtWidth], ['z', config.courtLength]]) {
      const limit = size / 2 - config.ballRadius;
      if (Math.abs(position[axis]) > limit) {
        position[axis] = 2 * Math.sign(position[axis]) * limit - position[axis];
      }
    }
    if (receiver && this.elapsed >= flight.duration && previous < flight.duration) {
      const cup = receiver.getCupPosition();
      const distance = Math.hypot(cup.x - flight.target.x, cup.z - flight.target.z);
      if (distance <= config.catchTolerance) {
        this.attach(receiver);
        return 'catch';
      }
    }
    if (position.y <= config.ballRadius) {
      position.y = config.ballRadius;
      this.receiver = null;
      this.spilling = false;
      return 'ground';
    }
  }
}
