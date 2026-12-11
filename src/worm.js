import * as THREE from 'three';

const BODY_RINGS = 30;
const RADIAL_SEGMENTS = 20;
const REST_HEIGHT = 1.48;
const { clamp, damp } = THREE.MathUtils;

function makeBodyGeometry() {
  const positions = new Float32Array((BODY_RINGS + 1) * RADIAL_SEGMENTS * 3);
  const colors = new Float32Array(positions.length);
  const indices = [];

  // Six round folds. Store the resting profile so each frame only has to bend and stretch it.
  for (let ring = 0; ring <= BODY_RINGS; ring += 1) {
    const t = ring / BODY_RINGS;
    const fold = Math.sin(t * Math.PI * 6) ** 2;
    const radius = (0.325 + 0.064 * fold) * (1 - t * 0.15);
    for (let side = 0; side < RADIAL_SEGMENTS; side += 1) {
      const a = ring * RADIAL_SEGMENTS + side;
      const angle = side * 2 * Math.PI / RADIAL_SEGMENTS;
      positions[3 * a] = Math.cos(angle) * radius;
      positions[3 * a + 2] = Math.sin(angle) * radius;
      colors.fill(0.62 + fold * 0.38, 3 * a, 3 * a + 3);
      if (ring === BODY_RINGS) continue;
      const b = ring * RADIAL_SEGMENTS + (side + 1) % RADIAL_SEGMENTS;
      const c = (ring + 1) * RADIAL_SEGMENTS + side;
      const d = (ring + 1) * RADIAL_SEGMENTS + (side + 1) % RADIAL_SEGMENTS;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.attributes.position.setUsage(THREE.DynamicDrawUsage);
  return geometry;
}

function makeCupGeometry() {
  const profile = [
    new THREE.Vector2(0, 0.04),
    new THREE.Vector2(0.18, 0.04),
    new THREE.Vector2(0.3, 0.1),
    new THREE.Vector2(0.4, 0.24),
    new THREE.Vector2(0.49, 0.39),
    new THREE.Vector2(0.48, 0.43),
    new THREE.Vector2(0.43, 0.4),
    new THREE.Vector2(0.34, 0.25),
    new THREE.Vector2(0.22, 0.15),
    new THREE.Vector2(0, 0.14)
  ];
  const geometry = new THREE.LatheGeometry(profile, 40);
  const colors = new Float32Array(geometry.attributes.position.count * 3);
  for (let i = 0; i < geometry.attributes.position.count; i += 1) {
    const row = i % profile.length;
    // Shade the recessed part of the bowl without another shadow pass.
    const light = row < 7 ? 1 : (profile[row].y / 0.4) ** 1.6;
    colors.fill(light, i * 3, i * 3 + 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

function makeCheeksGeometry() {
  const geometry = new THREE.SphereGeometry(1, 32, 20);
  geometry.scale(0.56, 0.46, 0.5).translate(0, -0.155, 0.145);
  const points = geometry.attributes.position;
  // Scoop out the top of the head so it doesn't protrude into the empty cup.
  for (let i = 0; i < points.count; i += 1) {
    const radiusSq = points.getX(i) ** 2 + points.getZ(i) ** 2;
    points.setY(i, Math.min(points.getY(i), 0.07 + 1.25 * radiusSq));
  }
  geometry.computeVertexNormals();
  return geometry;
}

export class Worm {
  constructor({ color, position, facing, player = false }) {
    this.player = player;
    this.facing = facing;
    this.position = new THREE.Vector3(position[0], 0, position[1]);
    this.velocity = new THREE.Vector3();
    this.targetAim = new THREE.Vector2(0, -facing);
    this.time = Math.random() * Math.PI * 2;
    this.root = new THREE.Group();

    const bodyColor = new THREE.Color(color);
    this.material = new THREE.MeshStandardMaterial({
      color: bodyColor,
      roughness: 0.32,
      vertexColors: true
    });
    const baseMaterial = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.28 });
    const trim = new THREE.MeshStandardMaterial({
      color: bodyColor.clone().lerp(new THREE.Color('#ffffff'), 0.32),
      roughness: 0.25
    });
    const ribGeometry = makeBodyGeometry();
    this.restProfile = ribGeometry.attributes.position.array.slice();
    this.bodyMesh = new THREE.Mesh(ribGeometry, this.material);
    this.bodyMesh.castShadow = true;
    this.bodyMesh.receiveShadow = true;
    this.root.add(this.bodyMesh);

    this.base = new THREE.Group();
    this.root.add(this.base);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.55, 0.14, 36), baseMaterial);
    foot.position.y = 0.13;
    foot.castShadow = true;
    this.base.add(foot);
    const suctionRing = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.052, 10, 36), trim);
    suctionRing.rotation.x = Math.PI / 2;
    suctionRing.position.y = 0.115;
    this.base.add(suctionRing);

    this.head = new THREE.Group();
    this.root.add(this.head);
    const bowl = new THREE.Mesh(makeCupGeometry(), this.material);
    bowl.castShadow = true;
    this.head.add(bowl);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.466, 0.061, 12, 40), trim);
    lip.rotation.x = Math.PI / 2;
    lip.position.y = 0.405;
    this.head.add(lip);

    // The camera looks down the court. Tilt both faces up toward it, independently of aim.
    const face = new THREE.Group();
    face.position.set(0, -0.155, 0.145);
    face.rotation.x = -0.53;
    this.head.add(face);
    const cheeks = new THREE.Mesh(makeCheeksGeometry(), baseMaterial);
    cheeks.castShadow = true;
    this.head.add(cheeks);

    const ink = new THREE.MeshBasicMaterial({ color: '#10142a', toneMapped: false });
    const smile = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.135, -0.15, 0.475),
      new THREE.Vector3(0, -0.29, 0.435),
      new THREE.Vector3(0.135, -0.15, 0.475)
    );
    face.add(new THREE.Mesh(new THREE.TubeGeometry(smile, 12, 0.033, 8), ink));

    this.eyes = [];
    const eyeWhite = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25, emissive: '#999999' });
    const shine = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
    const whiteGeometry = new THREE.SphereGeometry(0.214, 24, 16);
    const pupilGeometry = new THREE.SphereGeometry(0.117, 18, 12);
    const glintGeometry = new THREE.SphereGeometry(0.037, 10, 8);
    for (const x of [-0.22, 0.22]) {
      const eye = new THREE.Group();
      eye.position.set(x, 0.065, 0.43);
      face.add(eye);
      const gaze = new THREE.Group();
      const pupil = new THREE.Mesh(pupilGeometry, ink);
      pupil.position.z = 0.178;
      pupil.scale.z = 0.64;
      const glint = new THREE.Mesh(glintGeometry, shine);
      glint.position.set(-0.036, 0.046, 0.242);
      gaze.add(pupil, glint);
      eye.add(new THREE.Mesh(whiteGeometry, eyeWhite), gaze);
      this.eyes.push({ eye, gaze });
    }

    this.shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.67, 32),
      new THREE.MeshBasicMaterial({ color: '#050824', transparent: true, opacity: 0.24, depthWrite: false })
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.07;
    this.root.add(this.shadow);
    this.resetPose();
  }

  resetPose() {
    this.velocity.set(0, 0, 0);
    this.targetAim.set(0, -this.facing);
    this.compression = this.extension = this.hop = 0;
    this.height = REST_HEIGHT;
    this.head.rotation.set(0, 0, 0);
    this.head.position.set(0, this.height, -this.facing * 0.12);
    this.root.position.copy(this.position);
    this.shadow.scale.setScalar(1);
    this.shadow.material.opacity = 0.24;
    for (const { eye, gaze } of this.eyes) {
      eye.scale.y = 1;
      gaze.rotation.set(-0.16, -eye.position.x * 0.4, 0);
    }
    this.updateGeometry();
  }

  setAim(x, z) {
    if (x * x + z * z > 0.001) this.targetAim.set(x, z).normalize();
  }

  update(dt, ballPosition, compressed, speed = 0) {
    this.time += dt;
    this.compression = damp(this.compression, clamp(Number(compressed ?? 0), 0, 1), 28, dt);
    this.extension = damp(this.extension, 0, 5, dt);
    this.hop = damp(this.hop, speed > 0.25 ? Math.min(speed / 8, 1) : 0, 10, dt);

    const bob = Math.sin(this.time * 12) * this.hop * 0.13
      + Math.sin(this.time * 3) * (1 - this.hop) * 0.028;
    const desiredHeight = REST_HEIGHT - this.compression * 0.52 + this.extension * 0.46 + bob;
    this.height = damp(this.height, desiredHeight, 21, dt);
    const aim = this.targetAim;
    const reach = 0.12 + this.extension * 0.12;
    this.head.position.set(
      damp(this.head.position.x, aim.x * reach, 18, dt),
      this.height,
      damp(this.head.position.z, aim.y * reach, 18, dt)
    );
    this.head.rotation.x = damp(this.head.rotation.x, aim.y * 0.055, 9, dt);
    this.head.rotation.z = damp(this.head.rotation.z, -aim.x * 0.1 - this.velocity.x * 0.014, 9, dt);
    this.head.rotation.y = damp(this.head.rotation.y, aim.x * 0.16, 9, dt);
    this.updateEyes(dt, ballPosition);
    this.shadow.scale.setScalar(1 + this.hop * 0.1);
    this.shadow.material.opacity = 0.24 - this.hop * 0.06;
    this.updateGeometry();
    this.root.position.copy(this.position);
  }

  updateEyes(dt, ball) {
    // Project the ball onto the camera's up axis. Pivot each pupil about its own eyeball.
    const dx = ball ? ball.x - this.position.x : 0;
    const up = ball ? (ball.y - this.height) * 0.77 - (ball.z - this.position.z) * 0.64 : 0;
    const blink = Math.max(0, 1 - Math.abs(this.time % 3.8 - 1.9) / 0.085);
    for (const { eye, gaze } of this.eyes) {
      eye.scale.y = (1 - 0.94 * blink) * (1 - this.compression * 0.18 + this.extension * 0.12);
      gaze.rotation.y = damp(gaze.rotation.y, clamp(dx * 0.085, -0.29, 0.29) - eye.position.x * 0.4, 14, dt);
      gaze.rotation.x = damp(gaze.rotation.x, -0.16 - clamp(up * 0.075, -0.2, 0.23), 14, dt);
    }
  }

  updateGeometry() {
    const position = this.bodyMesh.geometry.attributes.position;
    const width = 1 + this.compression * 0.2 - this.extension * 0.11;
    const sway = 0.05 * Math.sin(this.time * 3) - this.velocity.x * 0.026;
    for (let ring = 0; ring <= BODY_RINGS; ring += 1) {
      const t = ring / BODY_RINGS;
      const bend = 4 * t * (1 - t);
      const centerX = this.head.position.x * t + bend * sway;
      const centerZ = this.head.position.z * t - bend * this.velocity.z * 0.025;
      const y = 0.17 + t * (this.height - 0.17);
      for (let side = 0; side < RADIAL_SEGMENTS; side += 1) {
        const index = (ring * RADIAL_SEGMENTS + side) * 3;
        position.array[index] = centerX + this.restProfile[index] * width;
        position.array[index + 1] = y;
        position.array[index + 2] = centerZ + this.restProfile[index + 2] * width;
      }
    }
    position.needsUpdate = true;
    this.bodyMesh.geometry.computeVertexNormals();
  }

  getCupPosition(target = new THREE.Vector3()) {
    return target.set(
      this.position.x + this.head.position.x,
      this.height + 0.36,
      this.position.z + this.head.position.z
    );
  }

  extend() {
    this.extension = 0.9;
  }
}
