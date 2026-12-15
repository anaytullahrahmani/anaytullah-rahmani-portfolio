import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  PRIMARY_TECHS,
  RAIN_TECHS,
  TechId,
  createGlowTexture,
  createLogo,
  createRainAtlas,
} from './hero-logos';

/**
 * Three.js scene for the hero: the engineering studio, the central energy point, and every
 * energy effect. It owns no timing — hero.ts drives all values through one GSAP
 * master timeline, so changing the speed there keeps everything in sync.
 */
export type Quality = 'high' | 'low';

type Uniform<T> = { value: T };

export interface TechFx {
  id: TechId;
  color: THREE.Color;
  logo: THREE.Group;
  logoMaterials: THREE.Material[];
  logoBody: THREE.MeshPhysicalMaterial;
  halo: THREE.Sprite;
  particles: { uProgress: Uniform<number>; uAura: Uniform<number> };
  streams: { uFlow: Uniform<number>; uOpacity: Uniform<number> };
}

export interface ScreenFx {
  uBoot: Uniform<number>;
}

/** Central energy point in front of the workstation: every technology merges here. */
const CHEST = new THREE.Vector3(0, 1.33, 0.0);
const WHITE = new THREE.Color('#ffffff');
const LOGO_HOVER = new THREE.Vector3(0, 2.42, 0.05);

// ---------------------------------------------------------------- shaders
const UV_VS = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/** Replaces NaN/Inf pixels before bloom so one bad fragment can never blank the frame. */
const SANITIZE_SHADER = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      if (any(isnan(c)) || any(isinf(c))) c = vec4(0.0, 0.0, 0.0, 1.0);
      gl_FragColor = vec4(min(c.rgb, vec3(64.0)), c.a);
    }
  `,
};

const SCREEN_FS = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uPower;
  uniform float uBoot;
  uniform float uReact;
  uniform vec3 uReactColor;
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(uMap, vUv).rgb;
    float on = step(1.0 - uBoot, vUv.y);
    float edge = (1.0 - smoothstep(0.0, 0.02, abs(vUv.y - (1.0 - uBoot)))) * step(0.001, uBoot) * (1.0 - step(0.999, uBoot));
    float scan = 0.93 + 0.07 * sin(vUv.y * 900.0 + uTime * 6.0);
    vec3 col = c * on * uPower * scan * 1.15;
    col += vec3(1.0, 0.35, 0.45) * edge * 1.5;
    col += uReactColor * uReact * (0.25 + 0.35 * (1.0 - vUv.y));
    col += vec3(0.012, 0.012, 0.016);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const PARTICLE_VS = /* glsl */ `
  attribute vec3 aOffset;
  attribute float aSeed;
  uniform float uProgress;
  uniform float uAura;
  uniform float uTime;
  uniform float uSize;
  uniform float uSpread;
  uniform vec3 uOrigin;
  uniform vec3 uTarget;
  varying float vAlpha;
  vec3 rotY(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(c * v.x + s * v.z, v.y, -s * v.x + c * v.z); }
  void main() {
    vec3 p0 = uOrigin + rotY(aOffset * uSpread, uTime * (0.7 + aSeed * 1.6));
    float t = clamp(uProgress * 1.4 - aSeed * 0.4, 0.0, 1.0);
    float e = t * t * (3.0 - 2.0 * t);
    vec3 mid = mix(p0, uTarget, 0.5) + vec3(sin(aSeed * 40.0) * 0.7, 0.25, cos(aSeed * 31.0) * 0.7);
    vec3 p = mix(mix(p0, mid, e), mix(mid, uTarget, e), e);
    float sp = (1.0 - e) * e * 1.1;
    p.x += cos(aSeed * 20.0 + e * 14.0) * sp;
    p.z += sin(aSeed * 20.0 + e * 14.0) * sp;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float flick = 0.65 + 0.35 * sin(uTime * 9.0 + aSeed * 60.0);
    gl_PointSize = uSize * (0.35 + aSeed) * flick / max(-mv.z, 0.25);
    float started = step(0.0001, t);
    vAlpha = uAura * (1.0 - started) + started * (1.0 - smoothstep(0.9, 1.0, t));
  }
`;

const PARTICLE_FS = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = 1.0 - smoothstep(0.0, 0.5, d);
    if (a * vAlpha < 0.01) discard;
    gl_FragColor = vec4(uColor * (0.75 + a * 1.1), a * vAlpha * 0.85);
  }
`;

const STREAM_FS = /* glsl */ `
  uniform vec3 uColor;
  uniform float uFlow;
  uniform float uOpacity;
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    float d = fract(vUv.x * 5.0 - uTime * 2.8);
    float dash = smoothstep(0.0, 0.12, d) * (1.0 - smoothstep(0.3, 0.55, d));
    float reach = 1.0 - smoothstep(uFlow - 0.06, uFlow, vUv.x);
    float a = (0.25 + dash) * reach * uOpacity;
    if (a < 0.005) discard;
    gl_FragColor = vec4(uColor * (1.0 + dash * 2.5), a);
  }
`;

const BASIC_UV_VS = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vViewDir;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const BEAM_FS = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vViewDir;
  void main() {
    // clamp: |dot| can exceed 1.0 by rounding, and pow() of a negative base is NaN
    float f = clamp(1.0 - abs(dot(normalize(vNormalW), normalize(vViewDir))), 0.0, 1.0);
    float edge = pow(f, 2.2);
    float core = pow(1.0 - f, 6.0) * 0.35;
    float streak = 0.7 + 0.3 * sin(vUv.x * 60.0 + uTime * 3.0) * sin(vUv.y * 9.0 - uTime * 5.0);
    float v = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.7, 1.0, vUv.y));
    float a = (edge * 0.55 + core * 0.6) * streak * v * uOpacity * 0.6;
    gl_FragColor = vec4(uColor * 1.6, a);
  }
`;

const WAVE_FS = /* glsl */ `
  uniform vec3 uColor;
  uniform float uProgress;
  uniform float uStrength;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vViewDir;
  void main() {
    // clamp: |dot| can exceed 1.0 by rounding, and pow() of a negative base is NaN
    float f = clamp(1.0 - abs(dot(normalize(vNormalW), normalize(vViewDir))), 0.0, 1.0);
    float a = pow(f, 3.0) * (1.0 - uProgress) * uStrength * step(0.001, uProgress);
    gl_FragColor = vec4(uColor * 2.0, a);
  }
`;

const RING_FS = /* glsl */ `
  uniform vec3 uColor;
  uniform float uProgress;
  uniform float uStrength;
  varying vec2 vUv;
  void main() {
    float a = (1.0 - uProgress) * uStrength * step(0.001, uProgress) * smoothstep(0.0, 1.0, vUv.x);
    gl_FragColor = vec4(uColor * 2.4, a);
  }
`;

const RAIN_VS = /* glsl */ `
  attribute vec3 aStart;
  attribute vec3 aEnd;
  attribute float aCell;
  attribute float aDelay;
  attribute float aSpin;
  attribute float aScale;
  uniform float uProgress;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vGlow;
  void main() {
    float t = clamp((uProgress - aDelay) / 0.42, 0.0, 1.0);
    float e = t * t * (3.0 - 2.0 * t);
    vec3 p = mix(aStart, aEnd, e);
    float ang = aSpin * e * 6.2831;
    float rad = sin(e * 3.1416) * 0.55;
    p.x += cos(ang) * rad;
    p.z += sin(ang) * rad;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float s = aScale * (1.0 - smoothstep(0.72, 1.0, t) * 0.9);
    mv.xy += position.xy * s;
    gl_Position = projectionMatrix * mv;
    vec2 cell = vec2(mod(aCell, 8.0), 3.0 - floor(aCell / 8.0));
    vUv = (uv + cell) / vec2(8.0, 4.0);
    vAlpha = smoothstep(0.0, 0.1, t) * (1.0 - smoothstep(0.9, 1.0, t));
    vGlow = smoothstep(0.62, 1.0, t);
  }
`;

const RAIN_FS = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform vec3 uGlowColor;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vGlow;
  void main() {
    vec4 c = texture2D(uAtlas, vUv);
    vec3 col = mix(c.rgb * 1.1, uGlowColor * 1.2, vGlow * 0.6);
    float a = c.a * vAlpha;
    if (a < 0.01) discard;
    gl_FragColor = vec4(col, a);
  }
`;

const DUST_VS = /* glsl */ `
  attribute float aSeed;
  uniform float uTime;
  uniform float uSize;
  varying float vAlpha;
  void main() {
    vec3 p = position;
    p.y = mod(p.y + uTime * (0.04 + aSeed * 0.08), 4.2);
    p.x += sin(uTime * 0.3 + aSeed * 30.0) * 0.15;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (0.3 + aSeed) / max(-mv.z, 0.25);
    vAlpha = (0.25 + 0.75 * aSeed) * smoothstep(0.0, 0.6, p.y) * (1.0 - smoothstep(3.2, 4.2, p.y));
  }
`;

const DUST_FS = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = (1.0 - smoothstep(0.1, 0.5, d)) * vAlpha * uOpacity;
    if (a < 0.01) discard;
    gl_FragColor = vec4(uColor, a);
  }
`;

// ---------------------------------------------------------------- scene
export class HeroScene {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly composer: EffectComposer;

  /** GSAP tweens these two vectors; the camera follows them each frame. */
  readonly camBase = new THREE.Vector3(0, 2.1, 6.2);
  readonly lookTarget = new THREE.Vector3(0, 1.5, -2.4);
  readonly logoHover = LOGO_HOVER.clone();

  readonly time: Uniform<number> = { value: 0 };
  readonly techs = {} as Record<TechId, TechFx>;
  readonly screens: ScreenFx[] = [];
  readonly screenShared = {
    uPower: { value: 0 },
    uReact: { value: 0 },
    uReactColor: { value: new THREE.Color('#ff3158') },
  };
  /**
   * The central energy point (tweened by the timeline): `level` 0..1 sets its size and
   * brightness, `color` follows the technology being absorbed.
   */
  readonly orb = { level: 0, color: new THREE.Color('#ff3158') };
  readonly beam = { uColor: { value: new THREE.Color('#ff3158') }, uOpacity: { value: 0 } };
  readonly wave = { uColor: { value: new THREE.Color('#ff3158') }, uProgress: { value: 0 }, uStrength: { value: 1 } };
  readonly rain = { uProgress: { value: 0 }, uGlowColor: { value: new THREE.Color('#ffcf7a') } };
  readonly dust = { uOpacity: { value: 0 } };
  /** Emissive architecture (light strips, portal) — one intensity for all. */
  readonly ambience = { strips: 0, portal: 0 };
  readonly portalColor = new THREE.Color('#ff3158');

  energyLight!: THREE.PointLight;
  keyLight!: THREE.SpotLight;
  core!: THREE.Sprite;
  idle = 0;

  private readonly quality: Quality;
  private readonly pointer = new THREE.Vector2();
  private readonly pointerSmooth = new THREE.Vector2();
  private readonly glowTex = createGlowTexture();
  private stripMaterials: THREE.MeshStandardMaterial[] = [];
  private portalMaterials: THREE.MeshStandardMaterial[] = [];
  private rainMesh!: THREE.Mesh;
  private ring!: THREE.Mesh;
  private shell!: THREE.Mesh;
  private bloom!: UnrealBloomPass;
  private width = 1;
  private height = 1;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    quality: Quality,
    private readonly text: { systemTitle: string },
  ) {
    this.quality = quality;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: quality === 'high',
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setClearColor('#060607');
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = quality === 'high';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.camera = new THREE.PerspectiveCamera(40, 1, 0.05, 80);
    this.scene.fog = new THREE.FogExp2('#08080a', 0.055);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.scene.environment = pmrem.fromScene(room, 0.04).texture;
    this.scene.environmentIntensity = 0.32;
    room.dispose();
    pmrem.dispose();

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(new ShaderPass(SANITIZE_SHADER));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.35, 0.9);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.buildLights();
    this.buildArchitecture();
    this.buildWorkstation();
    this.buildPortal();
    this.buildEffects();
    this.buildTechs();
    this.buildRain();
    this.buildDust();
    this.buildOrb();
  }

  get isPortrait(): boolean {
    return this.height > this.width;
  }

  setPointer(x: number, y: number): void {
    this.pointer.set(x, y);
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    const dprCap = this.quality === 'high' ? 1.75 : 1.25;
    const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.width, this.height, false);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(this.width, this.height);
    this.bloom.resolution.set(this.width * 0.5, this.height * 0.5);
    this.camera.aspect = this.width / this.height;
    this.camera.fov = this.isPortrait ? 54 : 40;
    this.camera.updateProjectionMatrix();
  }

  render(time: number): void {
    this.time.value = time;

    // camera = tweened base + subtle idle breathing + pointer parallax
    this.pointerSmooth.lerp(this.pointer, 0.05);
    const idle = this.idle;
    this.camera.position.set(
      this.camBase.x + (Math.sin(time * 0.35) * 0.06 + this.pointerSmooth.x * 0.18) * idle,
      this.camBase.y + (Math.sin(time * 0.5) * 0.03 - this.pointerSmooth.y * 0.08) * idle,
      this.camBase.z,
    );
    this.camera.lookAt(this.lookTarget);

    this.updateOrb(time);

    for (const m of this.stripMaterials) m.emissiveIntensity = this.ambience.strips;
    for (const m of this.portalMaterials) {
      m.emissiveIntensity = this.ambience.portal;
      m.emissive.copy(this.portalColor);
    }

    // shockwave geometry follows its progress
    const wp = this.wave.uProgress.value;
    this.ring.scale.setScalar(0.2 + wp * 7);
    this.shell.scale.setScalar(0.3 + wp * 1.1);
    this.ring.visible = this.shell.visible = wp > 0.001 && wp < 0.999;
    const rp = this.rain.uProgress.value;
    this.rainMesh.visible = rp > 0.001 && rp < 0.999;

    for (const id in this.techs) {
      const fx = this.techs[id as TechId];
      if (fx.logo.visible) {
        fx.logo.position.y += Math.sin(time * 1.8) * 0.0015;
      }
    }

    this.composer.render();
  }

  dispose(): void {
    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
      for (const mat of mats) {
        for (const value of Object.values(mat)) {
          if (value instanceof THREE.Texture) value.dispose();
        }
        const uniforms = (mat as THREE.ShaderMaterial).uniforms;
        if (uniforms) {
          for (const u of Object.values(uniforms)) {
            if (u.value instanceof THREE.Texture) u.value.dispose();
          }
        }
        mat.dispose();
      }
      if (obj instanceof Reflector) obj.dispose();
    });
    this.scene.environment?.dispose();
    this.glowTex.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  // ------------------------------------------------------------ builders
  private buildLights(): void {
    this.scene.add(new THREE.HemisphereLight('#9a9ab0', '#0a0a0c', 0.35));

    this.keyLight = new THREE.SpotLight('#ffe9d8', 60, 14, 0.62, 0.75, 1.6);
    this.keyLight.position.set(2.6, 5.2, 2.4);
    this.keyLight.target.position.set(0, 0.8, -1.6);
    this.keyLight.castShadow = this.quality === 'high';
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.bias = -0.0004;
    this.scene.add(this.keyLight, this.keyLight.target);

    const backRed = new THREE.PointLight('#ff2448', 14, 9, 1.6);
    backRed.position.set(0, 1.6, -3.6);
    const rimL = new THREE.PointLight('#ff2448', 9, 8, 1.6);
    rimL.position.set(-3.6, 2.2, -0.6);
    const rimR = new THREE.PointLight('#ff8a5c', 6, 8, 1.6);
    rimR.position.set(3.8, 1.8, -0.2);
    this.scene.add(backRed, rimL, rimR);

    this.energyLight = new THREE.PointLight('#ff3158', 0, 6, 1.6);
    this.energyLight.position.set(0, 2.5, 0.5);
    this.scene.add(this.energyLight);
  }

  private stripMaterial(color: string): THREE.MeshStandardMaterial {
    const m = new THREE.MeshStandardMaterial({ color: '#111', emissive: color, emissiveIntensity: 0, roughness: 0.4 });
    this.stripMaterials.push(m);
    return m;
  }

  private buildArchitecture(): void {
    const metal = new THREE.MeshStandardMaterial({ color: '#17171b', metalness: 0.85, roughness: 0.38 });
    const panel = new THREE.MeshStandardMaterial({ color: '#121215', metalness: 0.55, roughness: 0.6 });

    // floor
    if (this.quality === 'high') {
      const mirror = new Reflector(new THREE.PlaneGeometry(30, 30), {
        textureWidth: 1024,
        textureHeight: 1024,
        color: '#5a5a62',
        clipBias: 0.003,
      });
      mirror.rotation.x = -Math.PI / 2;
      this.scene.add(mirror);
      const gloss = new THREE.Mesh(
        new THREE.PlaneGeometry(30, 30),
        new THREE.MeshStandardMaterial({ color: '#08080a', roughness: 0.55, metalness: 0.4, transparent: true, opacity: 0.86 }),
      );
      gloss.rotation.x = -Math.PI / 2;
      gloss.position.y = 0.002;
      gloss.receiveShadow = true;
      this.scene.add(gloss);
    } else {
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(30, 30),
        new THREE.MeshStandardMaterial({ color: '#0b0b0d', roughness: 0.35, metalness: 0.6 }),
      );
      floor.rotation.x = -Math.PI / 2;
      this.scene.add(floor);
    }

    // floor guide strips running toward the workstation
    const floorStrip = this.stripMaterial('#ff2448');
    for (const x of [-2.6, 2.6]) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.01, 9), floorStrip);
      s.position.set(x, 0.006, -0.5);
      this.scene.add(s);
    }

    // back wall: layered architectural panels
    const wallZ = -4.6;
    for (let i = -6; i <= 6; i++) {
      const depth = 0.12 + ((i * 7919) % 5) * 0.05;
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.92, 5.2, depth), panel);
      p.position.set(i * 0.96, 2.6, wallZ + depth / 2 + (Math.abs(i) % 2) * 0.08);
      p.receiveShadow = true;
      this.scene.add(p);
    }
    const redStrip = this.stripMaterial('#ff2448');
    const warmStrip = this.stripMaterial('#ffb37a');
    for (const x of [-2.9, -1.95, 1.95, 2.9]) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.035, 3.6, 0.035), Math.abs(x) > 2.5 ? redStrip : warmStrip);
      s.position.set(x, 2.4, wallZ + 0.32);
      this.scene.add(s);
    }
    for (const y of [4.3, 0.42]) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.03, 0.03), y > 1 ? warmStrip : redStrip);
      s.position.set(0, y, wallZ + 0.34);
      this.scene.add(s);
    }

    // side columns with angled light fins
    for (const side of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.5, 5.4, 0.5), metal);
        col.position.set(side * (4.4 + k * 0.15), 2.7, -3.2 + k * 2.4);
        col.castShadow = col.receiveShadow = this.quality === 'high';
        this.scene.add(col);
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 3.8, 0.03), redStrip);
        fin.position.set(side * (4.4 + k * 0.15) - side * 0.27, 2.3, -3.2 + k * 2.4);
        this.scene.add(fin);
      }
    }

    // ceiling slats
    for (let i = 0; i < 7; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(10, 0.12, 0.35), metal);
      slat.position.set(0, 5.1, -4 + i * 1.3);
      this.scene.add(slat);
      if (i % 2 === 0) {
        const glow = new THREE.Mesh(new THREE.BoxGeometry(3, 0.02, 0.04), warmStrip);
        glow.position.set(i % 4 === 0 ? -2.6 : 2.6, 5.03, -4 + i * 1.3);
        this.scene.add(glow);
      }
    }
  }

  private buildWorkstation(): void {
    const metal = new THREE.MeshStandardMaterial({ color: '#1b1b20', metalness: 0.9, roughness: 0.3 });
    const satin = new THREE.MeshStandardMaterial({ color: '#0f0f12', metalness: 0.6, roughness: 0.45 });
    const shadows = this.quality === 'high';

    // desk
    const top = new THREE.Mesh(new RoundedBoxGeometry(3.9, 0.07, 1.05, 3, 0.02), metal);
    top.position.set(0, 0.8, -2.35);
    top.castShadow = top.receiveShadow = shadows;
    this.scene.add(top);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(3.86, 0.012, 0.012), this.stripMaterial('#ff2448'));
    edge.position.set(0, 0.765, -1.82);
    this.scene.add(edge);
    for (const x of [-1.55, 1.55]) {
      const cab = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.76, 0.9, 2, 0.015), satin);
      cab.position.set(x, 0.38, -2.4);
      cab.castShadow = cab.receiveShadow = shadows;
      this.scene.add(cab);
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.008, 0.01), this.stripMaterial('#ff2448'));
      seam.position.set(x, 0.5, -1.945);
      this.scene.add(seam);
    }

    // keyboard + mouse
    const kb = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.025, 0.28, 2, 0.008), satin);
    kb.position.set(0, 0.85, -2.0);
    kb.castShadow = shadows;
    this.scene.add(kb);
    const kbGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.24), this.stripMaterial('#ff3158'));
    kbGlow.rotation.x = -Math.PI / 2;
    kbGlow.position.set(0, 0.864, -2.0);
    kbGlow.scale.setScalar(1);
    (kbGlow.material as THREE.MeshStandardMaterial).transparent = true;
    (kbGlow.material as THREE.MeshStandardMaterial).opacity = 0.35;
    this.scene.add(kbGlow);
    const mouse = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), satin);
    mouse.scale.set(0.8, 0.35, 1.2);
    mouse.position.set(0.65, 0.85, -2.0);
    this.scene.add(mouse);

    // PC tower with glass and red internals
    const tower = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.72, 0.68, 2, 0.02), metal);
    tower.position.set(2.45, 0.36, -2.25);
    tower.castShadow = shadows;
    this.scene.add(tower);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.62), this.stripMaterial('#ff2448'));
    glass.position.set(2.284, 0.38, -2.25);
    glass.rotation.y = -Math.PI / 2;
    (glass.material as THREE.MeshStandardMaterial).transparent = true;
    (glass.material as THREE.MeshStandardMaterial).opacity = 0.5;
    this.scene.add(glass);

    // monitors
    const layout = [
      { x: -1.28, y: 1.3, w: 1.08, h: 0.62, ry: 0.34, z: -2.55, kind: 'code' },
      { x: 0, y: 1.32, w: 1.26, h: 0.7, ry: 0, z: -2.72, kind: 'dash' },
      { x: 1.28, y: 1.3, w: 1.08, h: 0.62, ry: -0.34, z: -2.55, kind: 'terminal' },
      { x: 0, y: 2.6, w: 3.4, h: 1.15, ry: 0, z: -3.9, kind: 'system' },
    ] as const;
    for (const m of layout) {
      const group = new THREE.Group();
      const bezel = new THREE.Mesh(new RoundedBoxGeometry(m.w + 0.05, m.h + 0.05, 0.04, 2, 0.012), metal);
      bezel.castShadow = shadows;
      group.add(bezel);

      const tex = new THREE.CanvasTexture(this.paintScreen(m.kind));
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      const uBoot = { value: 0 };
      const screenMat = new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: tex },
          uBoot,
          uPower: this.screenShared.uPower,
          uReact: this.screenShared.uReact,
          uReactColor: this.screenShared.uReactColor,
          uTime: this.time,
        },
        vertexShader: UV_VS,
        fragmentShader: SCREEN_FS,
      });
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(m.w, m.h), screenMat);
      screen.position.z = 0.022;
      group.add(screen);
      this.screens.push({ uBoot });

      if (m.kind !== 'system') {
        const stand = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.05), metal);
        stand.position.set(0, -m.h / 2 - 0.12, -0.05);
        group.add(stand);
      }
      group.position.set(m.x, m.y, m.z);
      group.rotation.y = m.ry;
      this.scene.add(group);
    }
  }

  private paintScreen(kind: 'code' | 'dash' | 'terminal' | 'system'): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = kind === 'system' ? 2048 : 1024;
    c.height = kind === 'system' ? 692 : 588;
    const g = c.getContext('2d')!;
    const bg = g.createLinearGradient(0, 0, 0, c.height);
    bg.addColorStop(0, '#0e0f14');
    bg.addColorStop(1, '#07070a');
    g.fillStyle = bg;
    g.fillRect(0, 0, c.width, c.height);
    g.font = '20px "JetBrains Mono", monospace';

    if (kind === 'code' || kind === 'terminal') {
      // editor chrome
      g.fillStyle = '#16171d';
      g.fillRect(0, 0, c.width, 40);
      ['#ff5f57', '#febc2e', '#28c840'].forEach((col, i) => {
        g.fillStyle = col;
        g.beginPath();
        g.arc(24 + i * 22, 20, 7, 0, Math.PI * 2);
        g.fill();
      });
      g.fillStyle = '#8a8a96';
      g.fillText(kind === 'code' ? 'hero.ts — portfolio' : 'terminal — ng', 100, 27);
      const code =
        kind === 'code'
          ? [
              ['#c792ea', "import { Component, signal } from '@angular/core';"],
              ['#5c6370', ''],
              ['#ff5370', '@Component({'],
              ['#e6e6e6', "  selector: 'ar-hero',"],
              ['#e6e6e6', "  templateUrl: './hero.html',"],
              ['#ff5370', '})'],
              ['#c792ea', 'export class Hero {'],
              ['#82aaff', '  animationSpeed = 1;'],
              ['#82aaff', '  angularDuration = 2.5;'],
              ['#f78c6c', '  readonly phase = signal<Phase>(\'loading\');'],
              ['#5c6370', '  // engineer experiences, not just code'],
              ['#c3e88d', '  private timeline = gsap.timeline();'],
              ['#e6e6e6', '  play(): void {'],
              ['#e6e6e6', '    this.timeline.timeScale(this.animationSpeed);'],
              ['#e6e6e6', '  }'],
              ['#c792ea', '}'],
            ]
          : [
              ['#c3e88d', '$ ng build --configuration production'],
              ['#8a8a96', '  Initial chunk files   | Names    |  Raw size'],
              ['#e6e6e6', '  main.js               | main     |  lazy'],
              ['#e6e6e6', '  hero-scene.js         | hero     |  deferred'],
              ['#c3e88d', '✔ Application bundle generation complete.'],
              ['#c3e88d', '$ ng test --watch=false'],
              ['#e6e6e6', '  Jasmine · Karma'],
              ['#82aaff', '$ git status'],
              ['#e6e6e6', '  On branch main'],
              ['#e6e6e6', '  nothing to commit, working tree clean'],
              ['#ff5370', '> rise-of-an-engineer: ready'],
            ];
      code.forEach(([col, text], i) => {
        g.fillStyle = '#3a3a44';
        g.fillText(String(i + 1).padStart(2, ' '), 18, 78 + i * 31);
        g.fillStyle = col;
        g.fillText(text, 64, 78 + i * 31);
      });
    } else if (kind === 'dash') {
      g.fillStyle = '#16171d';
      g.fillRect(0, 0, 200, c.height);
      for (let i = 0; i < 8; i++) {
        g.fillStyle = i === 1 ? '#ff3158' : '#2a2a33';
        g.fillRect(24, 90 + i * 52, i === 1 ? 150 : 110, 14);
      }
      g.fillStyle = '#f5f5f5';
      g.font = '700 30px Arial, sans-serif';
      g.fillText('Application Insights', 236, 70);
      [['Components', '#ff3158'], ['Modules', '#b69b7d'], ['Routes', '#4cc2ff']].forEach(([label, col], i) => {
        const x = 236 + i * 255;
        g.fillStyle = '#121219';
        g.fillRect(x, 100, 235, 120);
        g.fillStyle = col;
        g.fillRect(x, 100, 4, 120);
        g.fillStyle = '#8a8a96';
        g.font = '20px Arial, sans-serif';
        g.fillText(label, x + 20, 138);
        g.fillStyle = '#2a2a33';
        g.fillRect(x + 20, 160, 150, 20);
        g.fillStyle = col;
        g.fillRect(x + 20, 160, 60 + i * 30, 20);
      });
      // area chart
      g.fillStyle = '#121219';
      g.fillRect(236, 245, 760, 310);
      const grad = g.createLinearGradient(0, 300, 0, 540);
      grad.addColorStop(0, 'rgba(255,49,88,0.75)');
      grad.addColorStop(1, 'rgba(255,49,88,0.0)');
      g.beginPath();
      g.moveTo(256, 535);
      const pts = [430, 470, 400, 420, 340, 380, 300, 330, 290, 350, 310, 270];
      pts.forEach((y, i) => g.lineTo(256 + i * 66, y));
      g.lineTo(256 + 11 * 66, 535);
      g.closePath();
      g.fillStyle = grad;
      g.fill();
      g.strokeStyle = '#ff3158';
      g.lineWidth = 3;
      g.beginPath();
      pts.forEach((y, i) => (i ? g.lineTo(256 + i * 66, y) : g.moveTo(256, y)));
      g.stroke();
    } else {
      // large system display: HUD
      g.strokeStyle = 'rgba(255,49,88,0.35)';
      g.lineWidth = 2;
      for (let x = 0; x < c.width; x += 64) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x, c.height);
        g.stroke();
      }
      g.strokeStyle = 'rgba(255,255,255,0.05)';
      for (let y = 0; y < c.height; y += 64) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(c.width, y);
        g.stroke();
      }
      g.fillStyle = '#ff3158';
      g.font = '700 30px "JetBrains Mono", monospace';
      g.fillText(`SYSTEM // ${this.text.systemTitle.toUpperCase()}`, 70, 90);
      g.fillStyle = '#b69b7d';
      g.font = '22px "JetBrains Mono", monospace';
      g.fillText('CORE: ANGULAR   ·   LANG: TYPESCRIPT   ·   STREAMS: RXJS   ·   STATE: SIGNALS', 70, 136);
      for (let i = 0; i < 4; i++) {
        const cx = 260 + i * 470;
        g.strokeStyle = '#2a2a33';
        g.lineWidth = 16;
        g.beginPath();
        g.arc(cx, 420, 120, 0, Math.PI * 2);
        g.stroke();
        g.strokeStyle = i === 0 ? '#ff3158' : i === 1 ? '#b69b7d' : i === 2 ? '#3a8bff' : '#8a5cff';
        g.beginPath();
        g.arc(cx, 420, 120, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (0.92 - i * 0.14));
        g.stroke();
        g.fillStyle = '#f5f5f5';
        g.font = '700 34px Arial, sans-serif';
        g.textAlign = 'center';
        g.fillText(['ANGULAR', 'UI', 'TS', '.NET'][i], cx, 432);
        g.textAlign = 'left';
      }
    }
    return c;
  }

  private buildPortal(): void {
    const metal = new THREE.MeshStandardMaterial({ color: '#1d1d22', metalness: 0.95, roughness: 0.25 });
    const glowMat = () => {
      const m = new THREE.MeshStandardMaterial({ color: '#0a0a0a', emissive: '#ff3158', emissiveIntensity: 0 });
      this.portalMaterials.push(m);
      return m;
    };
    const portal = new THREE.Group();
    const rings: [number, number, THREE.Material][] = [
      [1.95, 0.08, metal],
      [1.7, 0.025, glowMat()],
      [1.38, 0.06, metal],
      [1.08, 0.02, glowMat()],
      [0.62, 0.05, metal],
    ];
    for (const [r, tube, mat] of rings) {
      const t = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 12, 128), mat);
      t.rotation.x = Math.PI / 2;
      portal.add(t);
    }
    // segmented light arcs
    for (let i = 0; i < 12; i++) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.05), glowMat());
      const a = (i / 12) * Math.PI * 2;
      seg.position.set(Math.cos(a) * 2.25, 0.05, Math.sin(a) * 2.25);
      seg.rotation.y = -a + Math.PI / 2;
      portal.add(seg);
    }
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.6, 48), glowMat());
    disc.rotation.x = Math.PI / 2;
    disc.position.y = 0.02;
    portal.add(disc);
    portal.position.set(0, 3.75, 0);
    this.scene.add(portal);

    // floor pad under the character
    const pad = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.6, 96), glowMat());
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = 0.01;
    this.scene.add(pad);
    const padOuter = new THREE.Mesh(new THREE.RingGeometry(0.95, 0.965, 96), glowMat());
    padOuter.rotation.x = -Math.PI / 2;
    padOuter.position.y = 0.01;
    this.scene.add(padOuter);
  }

  private buildEffects(): void {
    // energy beam from the portal
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.62, 3.7, 64, 1, true),
      new THREE.ShaderMaterial({
        uniforms: { uColor: this.beam.uColor, uOpacity: this.beam.uOpacity, uTime: this.time },
        vertexShader: BASIC_UV_VS,
        fragmentShader: BEAM_FS,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );
    beam.position.set(0, 1.9, 0);
    this.scene.add(beam);

    // chest core
    this.core = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTex,
        color: '#ff3158',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.core.position.copy(CHEST).add(new THREE.Vector3(0, 0, 0.15));
    this.core.scale.setScalar(0.5);
    this.scene.add(this.core);

    // shockwaves
    const waveUniforms = { uColor: this.wave.uColor, uProgress: this.wave.uProgress, uStrength: this.wave.uStrength };
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1, 128, 1),
      new THREE.ShaderMaterial({
        uniforms: waveUniforms,
        vertexShader: BASIC_UV_VS,
        fragmentShader: RING_FS,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    // RingGeometry UV.x isn't radial; remap so the inner edge fades
    const ringPos = this.ring.geometry.attributes['position'] as THREE.BufferAttribute;
    const ringUv = this.ring.geometry.attributes['uv'] as THREE.BufferAttribute;
    for (let i = 0; i < ringPos.count; i++) {
      const r = Math.hypot(ringPos.getX(i), ringPos.getY(i));
      ringUv.setX(i, (r - 0.9) / 0.1);
    }
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.03;
    this.scene.add(this.ring);

    this.shell = new THREE.Mesh(
      new THREE.SphereGeometry(1, 48, 24),
      new THREE.ShaderMaterial({
        uniforms: waveUniforms,
        vertexShader: BASIC_UV_VS,
        fragmentShader: WAVE_FS,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.shell.position.copy(CHEST);
    this.scene.add(this.shell);
  }

  private buildTechs(): void {
    const count = this.quality === 'high' ? 1400 : 500;
    const aniso = this.renderer.capabilities.getMaxAnisotropy();
    for (const tech of PRIMARY_TECHS) {
      const color = new THREE.Color(tech.color);
      const { group, materials, body } = createLogo(tech, Math.min(8, aniso));
      group.position.copy(LOGO_HOVER).setY(5.4);
      group.visible = false;
      group.traverse((o) => ((o as THREE.Mesh).castShadow = false));
      this.scene.add(group);

      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowTex,
          color,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      halo.scale.setScalar(tech.size * 2.6);
      halo.position.z = -0.2;
      group.add(halo);

      // energy particles: orbit the logo (aura) then travel into the character
      const offsets = new Float32Array(count * 3);
      const seeds = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        const v = new THREE.Vector3().randomDirection().multiplyScalar(0.55 + Math.random() * 0.6);
        v.y *= 0.7;
        offsets.set([v.x, v.y, v.z], i * 3);
        seeds[i] = Math.random();
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
      pGeo.setAttribute('aOffset', new THREE.BufferAttribute(offsets, 3));
      pGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
      const pUniforms = {
        uProgress: { value: 0 },
        uAura: { value: 0 },
        uTime: this.time,
        uSize: { value: this.quality === 'high' ? 52 : 40 },
        uSpread: { value: tech.size * 1.05 },
        uOrigin: { value: LOGO_HOVER.clone() },
        uTarget: { value: CHEST.clone() },
        uColor: { value: color },
      };
      const points = new THREE.Points(
        pGeo,
        new THREE.ShaderMaterial({
          uniforms: pUniforms,
          vertexShader: PARTICLE_VS,
          fragmentShader: PARTICLE_FS,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      points.frustumCulled = false;
      this.scene.add(points);

      // luminous streams linking logo and character
      const tubes: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.random() * 0.4;
        const r = 0.35 + Math.random() * 0.45;
        const curve = new THREE.CatmullRomCurve3([
          LOGO_HOVER.clone().add(new THREE.Vector3(Math.cos(a) * 0.2, -0.15, Math.sin(a) * 0.2)),
          new THREE.Vector3(Math.cos(a) * r, 2.08, Math.sin(a) * r + 0.1),
          new THREE.Vector3(Math.cos(a + 1.2) * r * 0.7, 1.72, Math.sin(a + 1.2) * r * 0.7 + 0.12),
          CHEST.clone(),
        ]);
        tubes.push(new THREE.TubeGeometry(curve, 64, 0.007, 5, false));
      }
      const sUniforms = { uFlow: { value: 0 }, uOpacity: { value: 0 }, uColor: { value: color }, uTime: this.time };
      const streams = new THREE.Mesh(
        mergeGeometries(tubes),
        new THREE.ShaderMaterial({
          uniforms: sUniforms,
          vertexShader: UV_VS,
          fragmentShader: STREAM_FS,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      tubes.forEach((t) => t.dispose());
      this.scene.add(streams);

      this.techs[tech.id] = {
        id: tech.id,
        color,
        logo: group,
        logoMaterials: materials,
        logoBody: body,
        halo,
        particles: pUniforms,
        streams: sUniforms,
      };
    }
  }

  private buildRain(): void {
    const copies = 2;
    const n = RAIN_TECHS.length * copies;
    const geo = new THREE.InstancedBufferGeometry();
    const quad = new THREE.PlaneGeometry(0.62, 0.31);
    geo.index = quad.index;
    geo.setAttribute('position', quad.attributes['position']);
    geo.setAttribute('uv', quad.attributes['uv']);
    const start = new Float32Array(n * 3);
    const end = new Float32Array(n * 3);
    const cell = new Float32Array(n);
    const delay = new Float32Array(n);
    const spin = new Float32Array(n);
    const scale = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 1.1 + Math.random() * 2.6;
      start.set([Math.cos(a) * r, 5.5 + Math.random() * 2, Math.sin(a) * r * 0.8 - 0.4], i * 3);
      const intoComputer = i % 4 === 3;
      if (intoComputer) {
        end.set([(Math.random() - 0.5) * 3, 1.2 + Math.random() * 1.6, -2.7], i * 3);
      } else {
        end.set([(Math.random() - 0.5) * 0.25, 1.2 + Math.random() * 0.4, 0.05], i * 3);
      }
      cell[i] = i % RAIN_TECHS.length;
      delay[i] = (i / n) * 0.55 + Math.random() * 0.05;
      spin[i] = (Math.random() - 0.5) * 1.6;
      scale[i] = 0.75 + Math.random() * 0.5;
    }
    geo.setAttribute('aStart', new THREE.InstancedBufferAttribute(start, 3));
    geo.setAttribute('aEnd', new THREE.InstancedBufferAttribute(end, 3));
    geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 1));
    geo.setAttribute('aDelay', new THREE.InstancedBufferAttribute(delay, 1));
    geo.setAttribute('aSpin', new THREE.InstancedBufferAttribute(spin, 1));
    geo.setAttribute('aScale', new THREE.InstancedBufferAttribute(scale, 1));
    geo.instanceCount = n;

    this.rainMesh = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        uniforms: { uProgress: this.rain.uProgress, uGlowColor: this.rain.uGlowColor, uAtlas: { value: createRainAtlas() } },
        vertexShader: RAIN_VS,
        fragmentShader: RAIN_FS,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.rainMesh.frustumCulled = false;
    this.rainMesh.visible = false;
    this.scene.add(this.rainMesh);
  }

  private buildDust(): void {
    const n = this.quality === 'high' ? 700 : 260;
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos.set([(Math.random() - 0.5) * 9, Math.random() * 4.2, (Math.random() - 0.5) * 8 - 1], i * 3);
      seed[i] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    const dust = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: this.time,
          uSize: { value: 40 },
          uColor: { value: new THREE.Color('#ffc9a8') },
          uOpacity: this.dust.uOpacity,
        },
        vertexShader: DUST_VS,
        fragmentShader: DUST_FS,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    dust.frustumCulled = false;
    this.scene.add(dust);
  }

  // ------------------------------------------------------------ energy point
  private orbCore!: THREE.Mesh<THREE.IcosahedronGeometry, THREE.MeshBasicMaterial>;
  private orbHalo!: THREE.Sprite;

  /** A small luminous core with a soft halo, at the centre of the stage. */
  private buildOrb(): void {
    this.orbCore = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.06, 3),
      new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.orbHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.glowTex, color: '#ff3158', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.orbCore.position.copy(CHEST);
    this.orbHalo.position.copy(CHEST);
    this.scene.add(this.orbCore, this.orbHalo);
  }

  /** Keeps the energy point's look in step with `orb.level` / `orb.color` (shader time = timeline time). */
  private updateOrb(time: number): void {
    const l = this.orb.level;
    const pulse = 1 + Math.sin(time * 6) * 0.06 * l;
    this.orbCore.visible = this.orbHalo.visible = l > 0.001;
    this.orbCore.scale.setScalar((0.6 + l * 0.9) * pulse);
    this.orbCore.material.opacity = Math.min(0.85, l * 1.1);
    this.orbCore.material.color.copy(this.orb.color).lerp(WHITE, 0.35);
    this.orbHalo.scale.setScalar((0.35 + l * 0.75) * pulse);
    this.orbHalo.material.opacity = Math.min(0.6, l * 0.8);
    this.orbHalo.material.color.copy(this.orb.color);
  }
}
