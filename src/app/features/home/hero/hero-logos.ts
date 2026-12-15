import * as THREE from 'three';

/**
 * Builds the six primary technology logos as real extruded 3D badges
 * (metallic body + printed face) and the texture atlas for the technology rain.
 */
export type TechId = 'angular' | 'javascript' | 'typescript' | 'html' | 'css' | 'dotnet';

export interface TechVisual {
  id: TechId;
  color: string;
  size: number;
}

export const PRIMARY_TECHS: TechVisual[] = [
  { id: 'angular', color: '#ff1f4b', size: 0.82 },
  { id: 'javascript', color: '#f7d038', size: 0.6 },
  { id: 'typescript', color: '#3a8bff', size: 0.6 },
  { id: 'html', color: '#ff6a2b', size: 0.6 },
  { id: 'css', color: '#2f8fff', size: 0.6 },
  { id: 'dotnet', color: '#8a5cff', size: 0.6 },
];

export const RAIN_TECHS: { name: string; short: string; color: string }[] = [
  { name: 'RxJS', short: 'Rx', color: '#e2187c' },
  { name: 'NgRx', short: 'Ng', color: '#ba2bd2' },
  { name: 'Signals', short: 'S', color: '#ff3158' },
  { name: 'Material', short: 'M', color: '#ff5a7a' },
  { name: 'Bootstrap', short: 'B', color: '#8b5cf6' },
  { name: 'SCSS', short: 'S', color: '#cf649a' },
  { name: 'Node.js', short: 'N', color: '#5fa04e' },
  { name: 'Express', short: 'Ex', color: '#d4d4d8' },
  { name: 'SQL', short: 'SQ', color: '#3a8bff' },
  { name: 'MongoDB', short: 'Mo', color: '#47a248' },
  { name: 'React', short: 'R', color: '#61dafb' },
  { name: 'Git', short: 'G', color: '#f05032' },
  { name: 'GitHub', short: 'GH', color: '#f5f5f5' },
  { name: 'Webpack', short: 'W', color: '#8dd6f9' },
  { name: 'REST APIs', short: '{}', color: '#b69b7d' },
  { name: 'Jasmine', short: 'J', color: '#8a4182' },
  { name: 'Karma', short: 'K', color: '#56c5a8' },
  { name: 'NPM', short: 'np', color: '#cb3837' },
  { name: 'Figma', short: 'F', color: '#a259ff' },
  { name: 'Jira', short: 'Ji', color: '#2684ff' },
  { name: 'Claude AI', short: 'C', color: '#d97757' },
  { name: 'ChatGPT', short: 'AI', color: '#74aa9c' },
  { name: 'Copilot', short: 'Co', color: '#c9d1d9' },
];

// Badge outlines in a 512 × 512 design box (y grows downward, as in SVG).
const SHIELD_ANGULAR: [number, number][] = [
  [256, 18], [486, 100], [450, 398], [256, 500], [62, 398], [26, 100],
];
const SHIELD_W3C: [number, number][] = [
  [52, 18], [460, 18], [420, 448], [256, 494], [92, 448],
];
const HEXAGON: [number, number][] = [
  [256, 20], [460, 138], [460, 374], [256, 492], [52, 374], [52, 138],
];

function roundedSquare(): [number, number][] {
  const pts: [number, number][] = [];
  const r = 64;
  const corners: [number, number, number][] = [
    [448 - r + 32, 32 + r, -Math.PI / 2],
    [448 - r + 32, 480 - r, 0],
    [32 + r, 480 - r, Math.PI / 2],
    [32 + r, 32 + r, Math.PI],
  ];
  for (const [cx, cy, start] of corners) {
    for (let i = 0; i <= 6; i++) {
      const a = start + (i / 6) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  }
  return pts;
}

function outlineFor(id: TechId): [number, number][] {
  switch (id) {
    case 'angular':
      return SHIELD_ANGULAR;
    case 'html':
    case 'css':
      return SHIELD_W3C;
    case 'dotnet':
      return HEXAGON;
    default:
      return roundedSquare();
  }
}

function toShape(points: [number, number][]): THREE.Shape {
  const shape = new THREE.Shape();
  points.forEach(([x, y], i) => {
    const px = (x - 256) / 512;
    const py = (256 - y) / 512;
    if (i === 0) {
      shape.moveTo(px, py);
    } else {
      shape.lineTo(px, py);
    }
  });
  shape.closePath();
  return shape;
}

function tracePath(ctx: CanvasRenderingContext2D, points: [number, number][]): void {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
}

function shade(hex: string, amount: number): string {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, amount);
  return `#${c.getHexString()}`;
}

/** Paints the printed face of a badge: colour, two-tone split and glyph. */
function paintFace(id: TechId, color: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const outline = outlineFor(id);

  tracePath(ctx, outline);
  ctx.save();
  ctx.clip();
  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, shade(color, 0.06));
  grad.addColorStop(1, shade(color, -0.1));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  if (id === 'angular' || id === 'html' || id === 'css') {
    // The recognisable two-tone split of these shields.
    ctx.fillStyle = shade(color, id === 'angular' ? -0.12 : 0.08);
    ctx.fillRect(256, 0, 256, 512);
  }
  ctx.restore();

  ctx.fillStyle = id === 'javascript' ? '#111' : '#fff';
  ctx.textBaseline = 'alphabetic';

  if (id === 'angular') {
    // Angular "A": outer triangle with a cut-out crossbar window.
    ctx.beginPath();
    ctx.moveTo(256, 70);
    ctx.lineTo(392, 400);
    ctx.lineTo(340, 400);
    ctx.lineTo(312, 330);
    ctx.lineTo(200, 330);
    ctx.lineTo(172, 400);
    ctx.lineTo(120, 400);
    ctx.closePath();
    ctx.moveTo(256, 170);
    ctx.lineTo(220, 282);
    ctx.lineTo(292, 282);
    ctx.closePath();
    ctx.fill('evenodd');
  } else if (id === 'javascript' || id === 'typescript') {
    ctx.font = '900 200px "Arial Black", Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(id === 'javascript' ? 'JS' : 'TS', 440, 440);
  } else if (id === 'html' || id === 'css') {
    ctx.font = '900 290px "Arial Black", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(id === 'html' ? '5' : '3', 256, 400);
    ctx.font = '800 54px Arial, sans-serif';
    ctx.fillText(id === 'html' ? 'HTML' : 'CSS', 256, 110);
  } else {
    ctx.font = '800 118px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('.NET', 256, 298);
  }
  return canvas;
}

function normaliseShapeUVs(geometry: THREE.BufferGeometry): void {
  const pos = geometry.attributes['position'] as THREE.BufferAttribute;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = pos.getX(i) + 0.5;
    uv[i * 2 + 1] = pos.getY(i) + 0.5;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

export interface LogoBuild {
  group: THREE.Group;
  materials: (THREE.MeshPhysicalMaterial | THREE.MeshBasicMaterial)[];
  body: THREE.MeshPhysicalMaterial;
}

export function createLogo(tech: TechVisual, maxAnisotropy: number): LogoBuild {
  const shape = toShape(outlineFor(tech.id));
  const depth = 0.09;
  const bevel = 0.018;

  const bodyGeo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 4,
  });
  bodyGeo.translate(0, 0, -depth / 2);

  const body = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(tech.color).multiplyScalar(0.55),
    metalness: 0.75,
    roughness: 0.26,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
    emissive: new THREE.Color(tech.color),
    emissiveIntensity: 0.18,
    transparent: true,
  });

  const faceTex = new THREE.CanvasTexture(paintFace(tech.id, tech.color));
  faceTex.colorSpace = THREE.SRGBColorSpace;
  faceTex.anisotropy = maxAnisotropy;
  const faceGeo = new THREE.ShapeGeometry(shape);
  normaliseShapeUVs(faceGeo);
  const face = new THREE.MeshBasicMaterial({ map: faceTex, transparent: true, color: new THREE.Color(1.15, 1.15, 1.15) });

  const group = new THREE.Group();
  const bodyMesh = new THREE.Mesh(bodyGeo, body);
  const front = new THREE.Mesh(faceGeo, face);
  front.position.z = depth / 2 + bevel + 0.002;
  const back = new THREE.Mesh(faceGeo, face);
  back.position.z = -(depth / 2 + bevel + 0.002);
  back.rotation.y = Math.PI;
  group.add(bodyMesh, front, back);
  group.scale.setScalar(tech.size);
  group.userData['baseScale'] = tech.size;
  return { group, materials: [body, face], body };
}

/** One texture holding every rain chip (8 × 4 grid of 256 × 128 cells). */
export function createRainAtlas(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  RAIN_TECHS.forEach((tech, i) => {
    const x = (i % 8) * 256;
    const y = Math.floor(i / 8) * 128;
    ctx.save();
    ctx.translate(x, y);
    // chip body
    ctx.fillStyle = 'rgba(14,14,18,0.92)';
    ctx.strokeStyle = tech.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(14, 24);
    ctx.lineTo(232, 24);
    ctx.lineTo(244, 36);
    ctx.lineTo(244, 104);
    ctx.lineTo(24, 104);
    ctx.lineTo(12, 92);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // glyph tile
    ctx.fillStyle = tech.color;
    ctx.fillRect(24, 36, 56, 56);
    ctx.fillStyle = '#0b0b0e';
    ctx.font = '800 26px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tech.short, 52, 65);
    // name
    ctx.fillStyle = '#f5f5f5';
    ctx.textAlign = 'left';
    ctx.font = `700 ${tech.name.length > 8 ? 25 : 30}px Arial, sans-serif`;
    ctx.fillText(tech.name, 94, 65);
    ctx.restore();
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft radial sprite used for halos, chest core and dust. */
export function createGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}
