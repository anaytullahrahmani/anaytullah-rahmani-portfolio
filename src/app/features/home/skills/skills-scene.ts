import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createLogo, PRIMARY_TECHS, createGlowTexture } from '../hero/hero-logos';
import type { SkillCategory } from '../../../shared/constants/skills.constants';

/**
 * Interactive technology architecture: Angular is the core, each skill category
 * is an orbital layer, each skill a selectable module on that layer.
 */
export class SkillsScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(38, 1, 0.1, 50);
  private readonly root = new THREE.Group();
  private readonly layers: { id: string; group: THREE.Group; line: THREE.LineLoop; speed: number; nodes: THREE.Sprite[] }[] = [];
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2(9, 9);
  private readonly core: THREE.Group;
  private readonly glow = createGlowTexture();
  private hovered: THREE.Sprite | null = null;
  private active: string | null = null;
  private rafId = 0;
  private running = false;
  private time = 0;
  private last = 0;
  private drag = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    categories: SkillCategory[],
    private readonly onPick: (categoryId: string, skill: string) => void,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.setClearColor(0x000000, 0);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera.position.set(0, 4.2, 7.4);
    this.camera.lookAt(0, -0.3, 0);
    this.scene.add(new THREE.AmbientLight('#ffffff', 0.4));
    const key = new THREE.PointLight('#ff3158', 30, 10);
    key.position.set(2, 2, 3);
    this.scene.add(key);

    const { group } = createLogo({ ...PRIMARY_TECHS[0], size: 1.0 }, 4);
    this.core = group;
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.glow, color: '#ff3158', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    halo.scale.setScalar(3);
    halo.position.z = -0.3;
    this.core.add(halo);
    this.root.add(this.core);

    categories.forEach((cat, i) => {
      const radius = 1.3 + i * 0.36;
      const group = new THREE.Group();
      group.rotation.x = Math.PI / 2 + (i % 2 ? 0.1 : -0.1);
      group.position.y = (i - 2.5) * 0.14;
      group.rotation.z = (i - 2.5) * 0.09;

      const pts: THREE.Vector3[] = [];
      for (let k = 0; k < 128; k++) {
        const a = (k / 128) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0));
      }
      const line = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: cat.color, transparent: true, opacity: 0.28 }),
      );
      group.add(line);

      const nodes: THREE.Sprite[] = [];
      cat.skills.forEach((skill, k) => {
        const a = (k / cat.skills.length) * Math.PI * 2 + i * 0.7;
        const tex = this.chipTexture(skill, cat.color, cat.level === 'core');
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
        const w = cat.level === 'core' ? 0.9 : 0.72;
        sprite.scale.set(w, w / 4, 1);
        sprite.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
        sprite.userData = { category: cat.id, skill, baseScale: w };
        group.add(sprite);
        nodes.push(sprite);
      });

      this.root.add(group);
      this.layers.push({ id: cat.id, group, line, speed: 0.05 + (i % 3) * 0.025 * (i % 2 ? -1 : 1), nodes });
    });

    this.scene.add(this.root);

    canvas.addEventListener('pointermove', this.onMove);
    canvas.addEventListener('pointerleave', this.onLeave);
    canvas.addEventListener('click', this.onClick);
  }

  setActive(id: string | null): void {
    this.active = id;
  }

  resize(w: number, h: number): void {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.position.z = w / h < 0.9 ? 10 : 7.4;
    this.camera.updateProjectionMatrix();
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const tick = () => {
      if (!this.running) return;
      this.rafId = requestAnimationFrame(tick);
      const now = performance.now();
      this.time += Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.frame();
    };
    tick();
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.rafId);
  }

  /** Static single frame for reduced-motion users. */
  renderOnce(): void {
    this.frame();
  }

  dispose(): void {
    this.stop();
    this.canvas.removeEventListener('pointermove', this.onMove);
    this.canvas.removeEventListener('pointerleave', this.onLeave);
    this.canvas.removeEventListener('click', this.onClick);
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      mats.forEach((mat) => {
        (mat as THREE.MeshBasicMaterial).map?.dispose();
        mat.dispose();
      });
    });
    this.scene.environment?.dispose();
    this.glow.dispose();
    this.renderer.dispose();
  }

  private frame(): void {
    const t = this.time;
    this.core.rotation.y = Math.sin(t * 0.6) * 0.5;
    this.core.lookAt(this.camera.position.x, this.core.position.y + 1.2, this.camera.position.z);
    this.core.rotateY(Math.sin(t * 0.6) * 0.4);
    this.root.rotation.y = this.drag * 0.4 + Math.sin(t * 0.15) * 0.08;
    for (const layer of this.layers) {
      layer.group.rotation.z += layer.speed * 0.016;
      const dim = this.active && this.active !== layer.id;
      (layer.line.material as THREE.LineBasicMaterial).opacity = dim ? 0.12 : this.active ? 0.7 : 0.28;
      for (const node of layer.nodes) {
        const mat = node.material as THREE.SpriteMaterial;
        mat.opacity += ((dim ? 0.32 : 1) - mat.opacity) * 0.12;
        const target = node.userData['baseScale'] * (node === this.hovered ? 1.25 : 1);
        node.scale.x += (target - node.scale.x) * 0.2;
        node.scale.y = node.scale.x / 4;
      }
    }

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.layers.flatMap((l) => l.nodes), false);
    this.hovered = (hits[0]?.object as THREE.Sprite) ?? null;
    this.canvas.style.cursor = this.hovered ? 'pointer' : 'grab';

    this.renderer.render(this.scene, this.camera);
  }

  private chipTexture(text: string, color: string, core: boolean): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const g = c.getContext('2d')!;
    g.fillStyle = core ? 'rgba(40,10,16,0.92)' : 'rgba(14,14,18,0.9)';
    g.strokeStyle = color;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(16, 8);
    g.lineTo(496, 8);
    g.lineTo(504, 20);
    g.lineTo(504, 120);
    g.lineTo(24, 120);
    g.lineTo(8, 108);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = color;
    g.fillRect(30, 52, 22, 22);
    g.fillStyle = '#f5f5f5';
    g.font = `${core ? 800 : 600} ${text.length > 20 ? 34 : 44}px Arial, sans-serif`;
    g.textBaseline = 'middle';
    g.fillText(text, 72, 66);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private onMove = (e: PointerEvent): void => {
    const r = this.canvas.getBoundingClientRect();
    this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    if (e.buttons === 1) {
      this.drag += e.movementX * 0.01;
    }
  };

  private onLeave = (): void => {
    this.pointer.set(9, 9);
  };

  private onClick = (): void => {
    if (this.hovered) {
      this.onPick(this.hovered.userData['category'], this.hovered.userData['skill']);
    }
  };
}
