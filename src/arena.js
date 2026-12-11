import * as THREE from 'three';
import { config } from './config.js';

export function paint(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// Bake the painted lines, rubber tiles, pool of light and perimeter glow
// together. The moving players and ball still cast real shadows over them.
function courtPaint(ctx, w, h) {
  ctx.translate(w / 2, h / 2);
  ctx.scale(w / config.courtWidth, h / config.courtLength);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(1, side);
    const color = side > 0 ? '#28ffe0' : '#ff8146';
    const base = ctx.createLinearGradient(0, 0, 0, 6);
    base.addColorStop(0, side > 0 ? '#205899' : '#524579');
    base.addColorStop(1, side > 0 ? '#104979' : '#47315c');
    ctx.fillStyle = base;
    ctx.fillRect(-8, 0, 16, 6);
    // Alternating strips across the grain.
    for (let i = -8; i < 8; i++) {
      ctx.fillStyle = i % 2 ? '#c8e5ff08' : '#06133308';
      ctx.fillRect(i, 0, 1, 6);
      ctx.fillStyle = '#09143724';
      ctx.fillRect(i, 0, 0.012, 6);
    }

    ctx.strokeStyle = '#0a133754';
    ctx.lineWidth = 0.39;
    ctx.beginPath();
    ctx.moveTo(-7.805, 0);
    ctx.lineTo(-7.805, 5.805);
    ctx.lineTo(7.805, 5.805);
    ctx.lineTo(7.805, 0);
    ctx.stroke();
    ctx.strokeStyle = '#c1dfff59';
    ctx.lineWidth = 0.032;
    ctx.beginPath();
    ctx.moveTo(-7.6, 3.85);
    ctx.lineTo(7.6, 3.85);
    ctx.stroke();
    ctx.strokeStyle = '#ecfcffed';
    ctx.lineWidth = 0.065;
    ctx.beginPath();
    ctx.moveTo(-7.6, 0);
    ctx.lineTo(-7.6, 5.6);
    ctx.lineTo(7.6, 5.6);
    ctx.lineTo(7.6, 0);
    ctx.stroke();

    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 48;
    ctx.lineWidth = 0.14;
    ctx.beginPath();
    ctx.moveTo(-7.95, 0);
    ctx.lineTo(-7.95, 5.95);
    ctx.lineTo(7.95, 5.95);
    ctx.lineTo(7.95, 0);
    ctx.stroke();
    ctx.shadowBlur = 16;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = color;
    for (const sign of [-1, 1]) {
      ctx.save();
      ctx.scale(sign, 1);
      for (let i = 0; i < 3; i++) {
        const y = 0.34 + i * 0.22;
        ctx.beginPath();
        ctx.moveTo(7.1, y + 0.19);
        ctx.lineTo(7.26, y);
        ctx.lineTo(7.42, y + 0.19);
        ctx.lineTo(7.26, y + 0.1);
        ctx.fill();
      }
      for (let i = 0; i < 18; i++) ctx.fillRect(0.75 + i * 0.36, 5.73, 0.035, i % 3 ? 0.065 : 0.12);
      ctx.restore();
    }
    ctx.restore();
  }
  const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 9.6);
  light.addColorStop(0, '#7db8ff3b');
  light.addColorStop(0.63, '#547acf15');
  light.addColorStop(1, '#0a123f42');
  ctx.fillStyle = light;
  ctx.fillRect(-8, -6, 16, 12);

  ctx.strokeStyle = '#e9f8ffcf';
  ctx.lineWidth = 0.074;
  ctx.beginPath();
  ctx.arc(0, 0, 1.48, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#19265c5c';
  ctx.fill();
  ctx.setLineDash([0.33, 0.16]);
  for (const sign of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sign * 1.55, 0);
    ctx.lineTo(sign * 7.6, 0);
    ctx.stroke();
  }
  // Lightning insignia.
  ctx.fillStyle = '#d4eaffab';
  ctx.fill(new Path2D('M .1 -1.05 L .75 -1.05 L .13 -.18 L .73 -.18 L -.53 1.08 L -.24 .22 L -.82 .22 Z'));
}

function spectators(ctx, w, h) {
  const colors = ['#459bcb', '#644cb9', '#2bbbb3', '#f29047', '#c173cc', '#ee6371', '#536fd8'];
  // A repeating grandstand of little worm fans.
  for (let row = 0; row < 5; row++) {
    const y = row * 100;
    ctx.fillStyle = '#121632';
    ctx.fillRect(0, y, w, 100);
    for (let col = 0; col < 22; col++) {
      const x = (col + 0.5) * w / 22;
      const top = y + Math.random() * 26 + 38;
      ctx.fillStyle = colors[Math.floor(Math.random() * colors.length)];
      ctx.beginPath();
      ctx.roundRect(x - 30, top - 26, 60, 96, 28);
      ctx.fill();
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.fillStyle = '#d7ebfa';
        ctx.arc(x + s * 11, top, 10, 0, 2 * Math.PI);
        ctx.fill();
        ctx.fillStyle = '#0b0d2b';
        ctx.beginPath();
        ctx.arc(x + s * 10, top + 2, 6, 0, 2 * Math.PI);
        ctx.fill();
      }
      if (Math.random() < 0.16) {
        ctx.fillStyle = '#f4df75';
        ctx.fillRect(x - 32, top - 16, 64, 6);
      }
    }
    ctx.fillStyle = '#31395e';
    ctx.fillRect(0, y + 87, w, 4);
    ctx.fillStyle = '#17182e';
    ctx.fillRect(0, y + 91, w, 10);
  }
  const shade = ctx.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, '#0a0d29fa');
  shade.addColorStop(1, '#0b0e2ca3');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);
}

function boardPaint(ctx, w, h) {
  ctx.fillStyle = '#151936';
  ctx.fillRect(0, 0, w, h);
  ctx.transform(1, 0, -0.22, 1, 20, 0);
  ctx.font = 'italic 900 77px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#d1dfff';
  ctx.fillText('WORM', w / 2 - 97, 91);
  ctx.fillStyle = '#45eadc';
  ctx.fillText('TOSS', w / 2 + 126, 91);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? '#333764' : '#5463a2';
    for (const x of [0, w - 226]) ctx.fillRect(x + i * 30, 40, 18, 48);
  }
}

export function createArena(scene) {
  scene.background = new THREE.Color('#090c24');
  const sky = new THREE.HemisphereLight('#fffaff', '#b2a6ff', 1.68);
  const key = new THREE.DirectionalLight('#fff2df', 2.18);
  key.position.set(-5, 11, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 0.2, far: 32 });
  key.shadow.normalBias = 0.025;
  key.shadow.bias = -0.0004;
  const rim = new THREE.DirectionalLight('#a8d9ff', 1.6);
  rim.position.set(1, 3, -6);
  scene.add(sky, key, rim);

  const basic = (color, map = null) => new THREE.MeshBasicMaterial({ color, map });
  const cube = new THREE.BoxGeometry();
  const plane = new THREE.PlaneGeometry();
  function add(geometry, material, x, y, z, width, height, depth = 1) {
    const object = new THREE.Mesh(geometry, material);
    object.scale.set(width, height, depth);
    object.position.set(x, y, z);
    scene.add(object);
    return object;
  }

  const { courtWidth: w, courtLength: h } = config;
  const deck = basic('#1f2449');
  const rail = basic('#454e80');
  const dark = basic('#10132e');
  add(cube, deck, 0, -0.3, 0, w + 0.38, 0.66, h + 0.38);
  add(cube, dark, 0, -0.67, 0, w + 0.22, 0.2, h + 0.22);
  const surface = add(plane, basic('white', paint(2048, 1536, courtPaint)), 0, 0.04, 0, w, h);
  surface.rotation.x = -Math.PI / 2;
  const shadows = add(plane, new THREE.ShadowMaterial({ opacity: 0.32, depthWrite: false }), 0, 0.05, 0, w, h);
  shadows.rotation.x = -Math.PI / 2;
  shadows.receiveShadow = true;

  const crowd = paint(2048, 512, spectators);
  crowd.wrapS = THREE.RepeatWrapping;
  crowd.repeat.x = 2;
  const stand = basic('#e0e2ff', crowd);
  const ad = basic('white', paint(1024, 128, boardPaint));
  const far = add(plane, stand, 0, 1.25, -10.2, 34, 7);
  far.rotation.x = -0.72;
  add(cube, dark, 0, -0.1, -7.17, 26, 1.4, 0.38);
  add(cube, rail, 0, 0.62, -7.17, 26, 0.065, 0.42);
  for (const x of [-8.8, -4.4, 0, 4.4, 8.8]) {
    add(plane, ad, x, 0.24, -6.97, 4.3, 0.59);
  }

  const lamp = basic('#e6efff');
  const floodlights = basic('white', paint(320, 128, (ctx) => {
    ctx.fillStyle = '#202850';
    ctx.fillRect(0, 0, 320, 128);
    ctx.fillStyle = '#daefff';
    for (let j = 0; j < 10; j++) ctx.fillRect(j % 5 * 62 + 12, j < 5 ? 10 : 70, 49, 48);
  }));
  const glow = paint(128, 128, (ctx) => {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(0.26, '#a3cfff77');
    gradient.addColorStop(1, '#7d81ff00');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  });
  for (const side of [-1, 1]) {
    const edge = basic(side > 0 ? '#48ffe6' : '#ff864b');
    add(cube, edge, 0, -0.17, side * 6.2, w + 0.27, 0.105, 0.04);
    add(cube, rail, 0, 0.03, side * 6.11, w + 0.31, 0.055, 0.14);
    for (const sign of [-1, 1]) {
      add(cube, rail, sign * 8.11, 0.03, side * 3, 0.15, 0.055, 5.97);
      add(cube, edge, sign * 8.2, -0.1, side * 3, 0.046, 0.12, 5.95);
      add(cube, dark, sign * 8.12, 0.03, side * 6.1, 0.44, 0.22, 0.46);
      add(cube, edge, sign * 8.12, 0.145, side * 6.1, 0.23, 0.02, 0.23);
      add(cube, edge, sign * 9.24, -0.14, side * 3.6, 0.075, 0.065, 6.9);
    }

    const wall = add(plane, stand, side * 12.85, 0.8, 0, 27, 7.2);
    wall.rotation.order = 'YXZ';
    wall.rotation.y = -side * Math.PI / 2;
    wall.rotation.x = -0.9;
    add(cube, dark, side * 9.7, -0.7, 0, 0.9, 1, 18);
    add(cube, rail, side * 9.9, -0.17, 0, 0.04, 0.04, 18);
    add(cube, deck, side * 8.11, 0.2, 0, 0.36, 0.48, 0.4);
    add(cube, lamp, side * 8.11, 0.44, 0, 0.235, 0.04, 0.28);

    // Floodlight arrays on either side of the crowd.
    for (let i = 0; i < 2; i++) {
      const x = side * (6.85 + i * 3.65);
      const y = 1.86 - i * 0.72;
      const z = -8.2 + i * 3.18;
      const panel = add(plane, floodlights, x, y, z, 1.75, 0.7);
      panel.rotation.y = -side * 0.33;
      panel.rotation.x = -0.42;
      add(cube, rail, x, y - 1.4, z, 0.12, 2.7, 0.12);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glow, transparent: true, opacity: 0.74, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      halo.position.set(x, y, z + 0.3);
      halo.scale.set(5, 3.4, 1);
      scene.add(halo);
    }
  }

  const floor = paint(1024, 1024, (ctx, width, height) => {
    const light = ctx.createRadialGradient(512, 512, 200, 512, 512, 495);
    light.addColorStop(0, '#27345d');
    light.addColorStop(0.3, '#141832');
    light.addColorStop(1, '#080b22');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#62689822';
    for (let i = 0; i < 1024; i += 32) {
      ctx.strokeRect(i, 0, 32, height);
      ctx.strokeRect(0, i, width, 32);
    }
    ctx.shadowColor = '#19ffed';
    ctx.shadowBlur = 45;
    ctx.fillStyle = '#1ddaca91';
    ctx.fillRect(262, 700, 500, 5);
  });
  add(plane, basic('white', floor), 0, -0.94, 0, 32, 32).rotation.x = -Math.PI / 2;
}
