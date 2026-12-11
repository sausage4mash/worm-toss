import * as THREE from 'three';
import { CATCH_HEIGHT, Flight } from './physics.js';
import { paint } from './arena.js';

function volleyball(ctx, w, h) {
  // Broad curved panels leave a distinctive silhouette even at a few pixels.
  const colors = ['#fff8e0', '#ffbe17', '#fffdec', '#224bcb', '#fffdec', '#ffbb12'];
  ctx.fillStyle = '#141947';
  ctx.fillRect(0, 0, w, h);
  const step = w / colors.length;
  for (let panel = -1; panel <= colors.length; panel++) {
    ctx.fillStyle = colors[(panel + colors.length) % colors.length];
    ctx.beginPath();
    for (const side of [0, 1]) {
      for (let i = 0; i <= 80; i++) {
        const t = side === 0 ? i / 80 : 1 - i / 80;
        const curve = Math.sin(t * Math.PI * 1.6) * step * 0.65;
        ctx.lineTo((panel + side) * step + curve + (side ? -2 : 2), h * t);
      }
    }
    ctx.fill();
  }
}

// The crosshair sits on the court directly below the intended catch.
function reticle(ctx) {
  ctx.translate(128, 128);
  ctx.strokeStyle = 'white';
  ctx.fillStyle = 'white';
  ctx.shadowColor = '#142042';
  ctx.shadowBlur = 9;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, 0, 83, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.fillRect(-5, -115, 10, 48);
  }
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fill();
}

const aqua = '#5cffe2';
const amber = '#ffb536';

export class BallView {
  constructor(scene, config) {
    this.preview = new Flight();
    this.temp = new THREE.Vector3();
    this.matrix = new THREE.Matrix4();
    this.sphere = new THREE.Mesh(
      new THREE.SphereGeometry(config.ballRadius, 32, 24),
      new THREE.MeshStandardMaterial({ map: paint(512, 256, volleyball), roughness: 0.28 })
    );
    this.sphere.rotation.set(0.32, 2.2, 0.38);
    this.sphere.castShadow = true;
    this.shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.38, 32),
      new THREE.MeshBasicMaterial({ color: '#080929', transparent: true, depthWrite: false })
    );
    this.shadow.rotation.x = -Math.PI / 2;

    this.marker = new THREE.Mesh(
      new THREE.PlaneGeometry(2.15, 2.15),
      new THREE.MeshBasicMaterial({ map: paint(256, 256, reticle), transparent: true, depthWrite: false })
    );
    this.marker.rotation.x = -Math.PI / 2;
    this.timer = new THREE.Mesh(
      new THREE.RingGeometry(0.78, 0.84, 48),
      new THREE.MeshBasicMaterial({ color: '#fffbd3', transparent: true, opacity: 0.88, depthWrite: false })
    );
    this.timer.rotation.x = -Math.PI / 2;

    this.dots = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 8, 6),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.93 }),
      24
    );
    this.dots.frustumCulled = false;
    scene.add(this.marker, this.timer, this.sphere, this.shadow, this.dots);
  }

  update(match, time, dt) {
    const { ball, player, aim, config, charge } = match;
    const { position, flight, receiver } = ball;
    this.sphere.position.copy(position);
    if (receiver) {
      this.sphere.rotation.x += flight.velocity.z * dt * 0.7;
      this.sphere.rotation.z -= flight.velocity.x * dt * 0.7;
    } else if (ball.spilling) {
      this.sphere.rotation.z -= ball.rollSpeed * dt / config.ballRadius;
    } else if (match.holdUrgent) {
      this.sphere.position.x += 0.085 * Math.sin(match.holdRemaining * 26);
    }
    this.shadow.position.set(position.x, 0.075, position.z);
    this.shadow.scale.setScalar(1.05 + position.y * 0.045);
    this.shadow.material.opacity = Math.max(0.13, 0.49 - position.y * 0.065);

    const serving = ball.heldBy === player;
    const incoming = receiver === player;
    this.marker.visible = serving || incoming;
    const timed = match.holdRemaining !== null;
    this.timer.visible = incoming || timed;
    this.dots.visible = serving || !!receiver;
    if (serving || incoming) {
      this.marker.position.copy(incoming ? flight.target : aim).setY(0.09);
      this.marker.material.color.set(incoming ? '#ffdc50' : aqua);
      this.marker.scale.setScalar((config.catchTolerance / 0.75) * (1 + Math.sin(time * 5) * 0.03));
    }
    if (this.timer.visible) {
      const fraction = timed ? match.holdRemaining / config.holdTime : 1;
      this.timer.geometry.setDrawRange(0, 6 * Math.ceil(48 * fraction));
      this.timer.rotation.z = Math.PI / 2;
      this.timer.position.copy(timed ? player.position : this.marker.position).setY(0.09);
      this.timer.material.color.set(incoming ? '#fffbd3' : match.holdUrgent ? '#ff673f' : aqua);
      const remaining = Math.max(0, 1 - ball.elapsed / flight.duration);
      this.timer.scale.setScalar(timed ? 1 : config.catchTolerance / 0.8 + remaining * 0.98);
    }
    if (!this.dots.visible) return;
    const arc = serving ? this.preview.plan(position, aim, charge, config) : flight;
    this.dots.material.color.set(serving ? '#e3fff9' : incoming ? amber : aqua);
    const count = this.dots.count = serving ? 20 : 9;
    for (let i = 0; i < count; i++) {
      const t = serving ? (i + 1 + (time * 2 % 1)) / (count + 1) : i / count;
      const radius = serving ? 0.062 - 0.028 * t : 0.19 * (1 - t);
      if (serving && t > 0.8) {
        this.temp.copy(aim).setY(CATCH_HEIGHT * (1 - t) * 5);
      } else {
        arc.sample(serving ? t * arc.duration / 0.8 : Math.max(0, ball.elapsed - 0.14 * t), this.temp);
      }
      this.matrix.makeScale(radius, radius, radius).setPosition(this.temp);
      this.dots.setMatrixAt(i, this.matrix);
    }
    this.dots.instanceMatrix.needsUpdate = true;
  }
}
