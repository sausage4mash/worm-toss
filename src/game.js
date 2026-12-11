import * as THREE from 'three';
import { config, FIXED_STEP } from './config.js';
import { Worm } from './worm.js';
import { Match, clampToHalf } from './match.js';
import { createArena } from './arena.js';
import { BallView } from './ball-view.js';
import { GameAudio } from './audio.js';

const movementKeys = ['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright'];
const aimKeys = ['i', 'j', 'k', 'l'];

export class WormTossGame {
  constructor(container, ui) {
    this.container = container;
    this.ui = ui;
    this.audio = new GameAudio();
    this.keys = new Set();
    this.direction = new THREE.Vector3();
    this.moveTarget = new THREE.Vector3();
    this.ray = new THREE.Raycaster();
    this.floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.04);
    this.pointer = new THREE.Vector2();
    this.hit = new THREE.Vector3();
    this.accumulator = this.time = 0;
    this.paused = false;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(28, 1, 0.1, 120);
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.canvas = this.renderer.domElement;
    this.container.appendChild(this.canvas);
    createArena(this.scene);

    const player = new Worm({ color: '#00cdb6', position: [0, 3.6], facing: 1, player: true });
    const cpu = new Worm({ color: '#ff661c', position: [0, -3.6], facing: -1 });
    this.scene.add(player.root, cpu.root);
    this.ballView = new BallView(this.scene, config);
    this.match = new Match(player, cpu, { ...config }, (event, value) => this.handleEvent(event, value));
    this.resize();
    this.bindEvents();
    this.handleEvent('serve', player);
    this.renderer.setAnimationLoop((ms) => this.animate(ms));
  }

  handleEvent(event, value) {
    const { match, audio } = this;
    if (event === 'toss') audio.toss(value);
    if (event === 'catch') audio.catchBall();
    if (event === 'warning') audio.warning();
    if (event === 'spill') this.cancelInput();
    if (event === 'point') {
      this.cancelInput();
      audio.bounce();
      audio.point(value === match.player, match.over);
    }
    if (event === 'serve' && match.playerScore + match.cpuScore > 0) audio.ready();
    this.ui.update(event, match);
  }

  cancelInput() {
    this.keys.clear();
    this.moveId = this.aimId = null;
    this.destination = null;
    this.match.cancelCharge();
  }

  setPaused(paused) {
    this.paused = paused;
    this.cancelInput();
    this.previousTime = null;
  }

  bindEvents() {
    const { canvas, match } = this;
    window.addEventListener('keydown', (event) => {
      if (event.ctrlKey || event.altKey || event.metaKey || this.paused) return;
      const key = event.key.toLowerCase();
      if (event.repeat) return;
      if (key === 'm') this.ui.toggleSound();
      if (match.over) {
        if (key === 'r') this.ui.restart();
        return;
      }
      if (key === 'escape' || key === 'p') {
        event.preventDefault();
        this.ui.pause();
      }
      if (movementKeys.includes(key) || aimKeys.includes(key)) {
        event.preventDefault();
        if (movementKeys.includes(key)) this.destination = null;
        this.keys.add(key);
      }
      if (key === ' ' && event.target.tagName !== 'BUTTON' && this.aimId == null) {
        event.preventDefault();
        this.audio.unlock();
        this.aimId = 'space';
        match.startCharge();
      }
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.key.toLowerCase());
      if (event.key === ' ' && this.aimId === 'space') {
        this.aimId = null;
        match.release();
      }
    });
    canvas.addEventListener('pointerdown', (event) => {
      if (this.paused || match.over || match.breakTime > 0 || event.button !== 0) return;
      this.audio.unlock();
      const point = this.floorPoint(event);
      if (point.z > 0) {
        if (this.moveId != null) return;
        this.moveId = event.pointerId;
        this.destination = clampToHalf(this.moveTarget.copy(point), 1);
      } else {
        if (this.aimId != null || match.ball.heldBy !== match.player) return;
        this.aimId = event.pointerId;
        clampToHalf(match.aim.copy(point), -1);
        match.startCharge();
      }
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', (event) => {
      if (this.paused || match.over) return;
      const point = this.floorPoint(event);
      if (event.pointerId === this.moveId) {
        this.destination = clampToHalf(this.moveTarget.copy(point), 1);
      } else if (event.pointerId === this.aimId ||
          (event.pointerType === 'mouse' && point.z <= 0 && point.z > -6.7 && Math.abs(point.x) < 8.4)) {
        clampToHalf(match.aim.copy(point), -1);
      }
    });
    canvas.addEventListener('pointerup', (event) => {
      if (event.pointerId === this.moveId) this.moveId = null;
      if (event.pointerId === this.aimId) {
        clampToHalf(match.aim.copy(this.floorPoint(event)), -1);
        this.aimId = null;
        match.release();
      }
    });
    canvas.addEventListener('lostpointercapture', (event) => {
      if (this.aimId === event.pointerId || this.moveId === event.pointerId) this.cancelInput();
    });
    window.addEventListener('blur', () => {
      this.cancelInput();
      if (!this.paused && !match.over && (match.rally || match.ball.heldBy !== match.player || match.holdRemaining !== null)) {
        this.ui.pause();
      }
    });
    window.addEventListener('resize', () => this.resize());
  }

  floorPoint(event) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.set(2 * (event.clientX - rect.left) / rect.width - 1, 1 - 2 * (event.clientY - rect.top) / rect.height);
    this.ray.setFromCamera(this.pointer, this.camera);
    return this.ray.ray.intersectPlane(this.floor, this.hit) || this.match.aim;
  }

  resize() {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const aspect = width / height;
    const distance = aspect < 1.4 ? 41 : 32;
    const tilt = THREE.MathUtils.clamp(0.99 - aspect * 0.16, 0.68, 0.85);
    // Leave room for the status and controls below the near end of the court.
    const depth = config.courtLength * Math.sin(tilt);
    const nearScale = 1 - config.courtLength / 2 * Math.cos(tilt) / distance;
    const viewHeight = Math.max(depth / 0.555, (config.courtWidth + 2.1) / (aspect * nearScale));
    this.camera.position.set(0, distance * Math.sin(tilt), distance * Math.cos(tilt));
    this.camera.lookAt(0, 0, 0);
    this.camera.aspect = aspect;
    this.camera.fov = 2 * Math.atan(viewHeight / (2 * distance)) * 180 / Math.PI;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.setSize(width, height, false);
    this.render(0);
  }

  step() {
    const axis = (a, b) => Number(this.keys.has(a)) - Number(this.keys.has(b));
    const x = axis('d', 'a') + axis('arrowright', 'arrowleft');
    const z = axis('s', 'w') + axis('arrowdown', 'arrowup');
    const { aim } = this.match;
    aim.x += axis('l', 'j') * 9 * FIXED_STEP;
    aim.z += axis('k', 'i') * 6 * FIXED_STEP;
    clampToHalf(aim, -1);
    this.match.step(FIXED_STEP, this.direction.set(x, 0, z), this.destination);
    if (this.destination && this.match.player.position.distanceToSquared(this.destination) < 0.001) {
      this.destination = null;
    }
  }

  render(dt) {
    this.ballView.update(this.match, this.time, dt);
    this.ui.charge(this.match);
    this.renderer.render(this.scene, this.camera);
  }

  animate(ms) {
    if (this.paused) return;
    const dt = Math.min((ms - (this.previousTime ?? ms)) / 1000, 0.1);
    this.previousTime = ms;
    this.accumulator += dt;
    while (this.accumulator >= FIXED_STEP) {
      this.step();
      this.accumulator -= FIXED_STEP;
    }
    this.time += dt;
    this.render(dt);
  }
}
