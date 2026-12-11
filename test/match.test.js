import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { CHARGE_TIME, FIXED_STEP, X_LIMIT, Z_LIMIT, config } from '../src/config.js';
import { Match } from '../src/match.js';
import { Flight } from '../src/physics.js';
import { Worm } from '../src/worm.js';

const idle = new Vector3();

function makeMatch(options, onEvent) {
  const player = new Worm({ color: 'cyan', position: [0, 3.6], facing: 1, player: true });
  const cpu = new Worm({ color: 'orange', position: [0, -3.6], facing: -1 });
  return new Match(player, cpu, { ...config, ...options }, onEvent);
}

function advanceUntil(match, condition, destination) {
  for (let i = 0; i < 4 / FIXED_STEP; i++) {
    if (condition()) return;
    match.step(FIXED_STEP, idle, destination);
  }
  assert.fail('Expected match state within four simulated seconds');
}

function advance(match, seconds) {
  for (let i = 0; i < Math.round(seconds / FIXED_STEP); i++) match.step(FIXED_STEP, idle);
}

test('a missed shot scores once on first impact and the winner serves', () => {
  const points = [];
  const match = makeMatch({ difficulty: 'easy' }, (event, worm) => {
    if (event === 'point') points.push(worm);
  });
  match.aim.set(X_LIMIT, 0, -Z_LIMIT);
  match.startCharge();
  match.release();
  advanceUntil(match, () => match.ball.position.y <= config.ballRadius);
  assert.equal(match.playerScore, 1);
  assert.equal(match.cpuScore, 0);
  assert.equal(match.ball.heldBy, null);
  advanceUntil(match, () => match.ball.heldBy === match.player);
  assert.equal(points.length, 1);
  assert.equal(points[0], match.player);
  assert.equal(match.rally, 0);
  assert.equal(match.bestRally, 1);
});

test('CPU pursues an off-centre toss and the player can catch its return at the marker', () => {
  const match = makeMatch({ difficulty: 'easy' });
  match.aim.set(-2.5, 0, -3);
  match.startCharge();
  match.release();
  advanceUntil(match, () => match.ball.heldBy === match.cpu);
  const catchPosition = match.cpu.position.clone();
  advanceUntil(match, () => match.ball.receiver === match.player);
  assert.deepEqual(match.cpu.position, catchPosition);
  advanceUntil(match, () => match.ball.heldBy === match.player, match.ball.flight.target);
  assert.equal(match.rally, 2);
  assert.equal(match.winner, null);
});

test('Normal leaves a charged corner open but returns a charged shot down the middle', (t) => {
  const match = makeMatch({ difficulty: 'normal' });
  // Give the CPU a perfect read so winning the corner never depends on random error.
  t.mock.method(Math, 'random', () => 0.5);
  function fire(x, z) {
    match.aim.set(x, 0, z);
    match.startCharge();
    advanceUntil(match, () => match.charge === 1);
    match.release();
  }
  fire(X_LIMIT, -Z_LIMIT);
  advanceUntil(match, () => match.ball.heldBy || match.ball.elapsed >= match.ball.flight.duration);
  const gap = match.cpu.getCupPosition().setY(0).distanceTo(match.aim);
  assert.ok(gap > match.config.catchTolerance + 0.5, 'corner should clear the cup by half a unit');
  advanceUntil(match, () => match.ball.heldBy === match.player);
  assert.equal(match.playerScore, 1);
  fire(0, -3);
  advanceUntil(match, () => match.ball.receiver === match.player);
  assert.equal(match.rally, 2);
});

test('CPU serves after a point and play stops at match point until a full reset', () => {
  const match = makeMatch({ scoreToWin: 2 });
  match.aim.set(0, 0, -3);
  match.startCharge();
  match.release();
  advanceUntil(match, () => match.cpuScore === 1);
  advanceUntil(match, () => match.ball.heldBy === match.cpu);
  advanceUntil(match, () => match.over);
  match.step(2, idle);
  assert.equal(match.winner, match.cpu);
  assert.equal(match.cpuScore, 2);
  assert.equal(match.ball.heldBy, null);
  match.reset();
  assert.equal(match.over, false);
  assert.equal(match.winner, null);
  assert.deepEqual([match.playerScore, match.cpuScore, match.rally, match.bestRally], [0, 0, 0, 0]);
  assert.equal(match.player.velocity.length() + match.cpu.velocity.length(), 0);
  assert.equal(match.ball.heldBy, match.player);
});

test('holding caps charge, shortens flight time and leaves the chosen target fixed', () => {
  const match = makeMatch();
  const tap = new Flight().plan(match.ball.position, match.aim, 0, match.config);
  match.startCharge();
  for (let i = 0; i < CHARGE_TIME / FIXED_STEP + 1; i++) match.step(FIXED_STEP, idle);
  assert.equal(match.charge, 1);
  match.release();
  assert.equal(match.charge, 0);
  const { flight } = match.ball;
  assert.ok(flight.duration < tap.duration);
  match.aim.set(0, 0, -1);
  assert.deepEqual(flight.target, tap.target);
  const catchSpot = flight.sample(flight.duration, new Vector3());
  assert.ok(catchSpot.distanceTo(tap.sample(tap.duration, new Vector3())) < 1e-8);
});

test('a fast shot crossing the catch marker between updates is caught even at minimum tolerance', () => {
  const { player, cpu, ball } = makeMatch({ gravity: 18, throwPower: 12, catchTolerance: 0.35 });
  player.position.set(-X_LIMIT, 0, Z_LIMIT);
  cpu.position.set(X_LIMIT, 0, -Z_LIMIT);
  ball.sync();
  const marker = cpu.getCupPosition().setY(0);
  ball.launch(cpu, marker, 1);
  const { flight } = ball;
  const atCup = flight.sample(flight.duration, new Vector3());
  assert.ok(atCup.distanceTo(marker.clone().setY(ball.position.y)) < 1e-8);
  assert.equal(ball.update(flight.duration - 0.01), undefined);
  assert.equal(ball.update(0.04), 'catch');
  assert.equal(ball.heldBy, cpu);
});

test('idle serves are safe but cancelling and restarting a charge cannot extend hold time', () => {
  const events = [];
  const match = makeMatch({ holdTime: 1 }, (event) => events.push(event));
  const { ball } = match;
  advance(match, 2);
  assert.equal(ball.heldBy, match.player);
  match.startCharge();
  advance(match, 0.4);
  assert.deepEqual(events, []);
  match.cancelCharge();
  advance(match, 0.2);
  assert.deepEqual(events, ['warning']);
  match.startCharge();
  advance(match, 0.4 - FIXED_STEP);
  assert.equal(ball.heldBy, match.player);
  advance(match, 2 * FIXED_STEP);
  assert.deepEqual(events, ['warning', 'spill']);
  assert.equal(ball.heldBy, null);
  assert.equal(ball.receiver, null);
  assert.equal(ball.spilling, true);
  assert.equal(match.charging, false);
  assert.equal(match.charge, 0);
  match.release();
  assert.equal(match.rally, 0);
  advance(match, 0.25);
  const rimHeight = ball.position.y;
  advance(match, 0.2);
  assert.equal(match.cpuScore, 0);
  assert.ok(ball.position.y < rimHeight && ball.position.y > config.ballRadius);
  advanceUntil(match, () => ball.position.y <= config.ballRadius);
  assert.equal(match.cpuScore, 1);
  advanceUntil(match, () => ball.heldBy === match.cpu);
  assert.deepEqual(events, ['warning', 'spill', 'point', 'serve']);
  assert.equal(match.cpuScore, 1);
});

test('catching starts the default three-second countdown even without a charge', () => {
  const match = makeMatch({ difficulty: 'easy' });
  match.serve(match.cpu);
  advanceUntil(match, () => match.ball.receiver === match.player);
  advanceUntil(match, () => match.ball.heldBy === match.player, match.ball.flight.target);
  advance(match, 1);
  match.cancelCharge();
  advance(match, 2 - FIXED_STEP);
  assert.equal(match.ball.heldBy, match.player);
  advance(match, 2 * FIXED_STEP);
  assert.equal(match.ball.spilling, true);
  assert.equal(match.rally, 1);
});

test('release works one tick before expiry or indefinitely with hold time off', () => {
  for (const [holdTime, wait] of [[1, 1 - FIXED_STEP], [0, 9]]) {
    const match = makeMatch({ holdTime });
    match.startCharge();
    advance(match, wait);
    match.release();
    advance(match, 2 * FIXED_STEP);
    assert.equal(match.ball.receiver, match.cpu);
    assert.equal(match.rally, 1);
  }
});
