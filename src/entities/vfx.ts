import * as THREE from 'three';

interface RibbonSample {
  hilt: THREE.Vector3;
  tip: THREE.Vector3;
  age: number;
}

/**
 * Dynamic 14-sample tapered Weapon Ribbon Trail with HDR outer glow
 * and hot inner core for crisp UnrealBloomPass slash arcs.
 */
export class WeaponRibbonTrail {
  public readonly mesh: THREE.Mesh;
  private readonly coreMesh: THREE.Mesh;
  private readonly geometry: THREE.BufferGeometry;
  private readonly coreGeometry: THREE.BufferGeometry;
  private readonly material: THREE.MeshBasicMaterial;
  private readonly coreMaterial: THREE.MeshBasicMaterial;
  private readonly samples: RibbonSample[] = [];
  private readonly maxSamples = 14;
  private readonly maxAge = 0.28;
  private readonly positions: Float32Array;
  private readonly colors: Float32Array;
  private readonly corePositions: Float32Array;
  private readonly coreColors: Float32Array;
  private readonly baseColor = new THREE.Color(0xffe099);
  private readonly coreColor = new THREE.Color(0xfffaf0);
  private readonly tempInner = new THREE.Vector3();
  private readonly tempOuter = new THREE.Vector3();
  private readonly tempNextInner = new THREE.Vector3();
  private readonly tempNextOuter = new THREE.Vector3();

  constructor(scene: THREE.Scene) {
    // (maxSamples - 1) quads * 2 triangles * 3 vertices = 78 vertices
    const maxVerts = (this.maxSamples - 1) * 6;
    this.positions = new Float32Array(maxVerts * 3);
    this.colors = new Float32Array(maxVerts * 3);
    this.corePositions = new Float32Array(maxVerts * 3);
    this.coreColors = new Float32Array(maxVerts * 3);

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    this.geometry.setDrawRange(0, 0);

    this.material = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
    scene.add(this.mesh);

    this.coreGeometry = new THREE.BufferGeometry();
    this.coreGeometry.setAttribute('position', new THREE.BufferAttribute(this.corePositions, 3));
    this.coreGeometry.setAttribute('color', new THREE.BufferAttribute(this.coreColors, 3));
    this.coreGeometry.setDrawRange(0, 0);

    this.coreMaterial = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.coreMesh = new THREE.Mesh(this.coreGeometry, this.coreMaterial);
    this.coreMesh.frustumCulled = false;
    this.coreMesh.renderOrder = 11;
    scene.add(this.coreMesh);
  }

  public setColor(hex: number, coreHex?: number): void {
    this.baseColor.setHex(hex);
    if (coreHex !== undefined) {
      this.coreColor.setHex(coreHex);
    } else {
      // Auto-derive a bright hot core tinted slightly toward baseColor
      this.coreColor.copy(this.baseColor).lerp(new THREE.Color(0xffffff), 0.72);
    }
  }

  public record(hiltWorld: THREE.Vector3, tipWorld: THREE.Vector3): void {
    // Skip duplicate identical samples to preserve curve resolution in slow-mo
    if (this.samples.length > 0) {
      const head = this.samples[0];
      if (head.tip.distanceToSquared(tipWorld) < 0.0004 && head.hilt.distanceToSquared(hiltWorld) < 0.0004) {
        head.age = 0;
        return;
      }
    }
    this.samples.unshift({
      hilt: hiltWorld.clone(),
      tip: tipWorld.clone(),
      age: 0,
    });
    if (this.samples.length > this.maxSamples) {
      this.samples.pop();
    }
  }

  public clear(): void {
    this.samples.length = 0;
    this.geometry.setDrawRange(0, 0);
    this.coreGeometry.setDrawRange(0, 0);
  }

  public update(dt: number, emitting: boolean): void {
    for (let i = this.samples.length - 1; i >= 0; i--) {
      this.samples[i].age += dt;
      if (this.samples[i].age > this.maxAge) {
        this.samples.splice(i, 1);
      }
    }

    if (!emitting && this.samples.length < 2) {
      this.geometry.setDrawRange(0, 0);
      this.coreGeometry.setDrawRange(0, 0);
      return;
    }

    const segCount = Math.max(0, this.samples.length - 1);
    let vi = 0;
    const outerHdr = 1.75;
    const coreHdr = 2.55;

    for (let i = 0; i < segCount; i++) {
      const a = this.samples[i];
      const b = this.samples[i + 1];
      const tA = i / (this.maxSamples - 1);
      const tB = (i + 1) / (this.maxSamples - 1);

      const alphaA = Math.max(0, Math.pow(1 - tA, 1.15) * (1 - a.age / this.maxAge));
      const alphaB = Math.max(0, Math.pow(1 - tB, 1.15) * (1 - b.age / this.maxAge));

      // Taper the ribbon slightly toward the tip as it ages
      const hiltBiasA = Math.min(0.88, tA * 0.55);
      const hiltBiasB = Math.min(0.88, tB * 0.55);

      this.tempInner.lerpVectors(a.hilt, a.tip, hiltBiasA);
      this.tempOuter.copy(a.tip);
      this.tempNextInner.lerpVectors(b.hilt, b.tip, hiltBiasB);
      this.tempNextOuter.copy(b.tip);

      const rA = this.baseColor.r * alphaA * outerHdr;
      const gA = this.baseColor.g * alphaA * outerHdr;
      const bA = this.baseColor.b * alphaA * outerHdr;
      const rB = this.baseColor.r * alphaB * outerHdr;
      const gB = this.baseColor.g * alphaB * outerHdr;
      const bB = this.baseColor.b * alphaB * outerHdr;

      const writeOuter = (p: THREE.Vector3, r: number, g: number, bl: number) => {
        this.positions[vi * 3] = p.x;
        this.positions[vi * 3 + 1] = p.y;
        this.positions[vi * 3 + 2] = p.z;
        this.colors[vi * 3] = r;
        this.colors[vi * 3 + 1] = g;
        this.colors[vi * 3 + 2] = bl;
      };

      // Inner bright core ribbon sits near the outer 35% of the blade arc
      const coreInnerBiasA = 0.58 + tA * 0.32;
      const coreInnerBiasB = 0.58 + tB * 0.32;
      const cA = Math.max(0, Math.pow(1 - tA, 1.55) * (1 - a.age / this.maxAge));
      const cB = Math.max(0, Math.pow(1 - tB, 1.55) * (1 - b.age / this.maxAge));
      const crA = this.coreColor.r * cA * coreHdr;
      const cgA = this.coreColor.g * cA * coreHdr;
      const cbA = this.coreColor.b * cA * coreHdr;
      const crB = this.coreColor.r * cB * coreHdr;
      const cgB = this.coreColor.g * cB * coreHdr;
      const cbB = this.coreColor.b * cB * coreHdr;

      const writeCore = (p: THREE.Vector3, r: number, g: number, bl: number) => {
        this.corePositions[vi * 3] = p.x;
        this.corePositions[vi * 3 + 1] = p.y;
        this.corePositions[vi * 3 + 2] = p.z;
        this.coreColors[vi * 3] = r;
        this.coreColors[vi * 3 + 1] = g;
        this.coreColors[vi * 3 + 2] = bl;
      };

      const coreAIn = a.hilt.clone().lerp(a.tip, Math.min(0.95, coreInnerBiasA));
      const coreBIn = b.hilt.clone().lerp(b.tip, Math.min(0.95, coreInnerBiasB));
      const coreAOut = a.hilt.clone().lerp(a.tip, 0.99);
      const coreBOut = b.hilt.clone().lerp(b.tip, 0.99);

      // Triangle 1
      writeOuter(this.tempInner, rA * 0.18, gA * 0.18, bA * 0.18);
      writeCore(coreAIn, crA * 0.22, cgA * 0.22, cbA * 0.22);
      vi++;
      writeOuter(this.tempOuter, rA, gA, bA);
      writeCore(coreAOut, crA, cgA, cbA);
      vi++;
      writeOuter(this.tempNextOuter, rB, gB, bB);
      writeCore(coreBOut, crB, cgB, cbB);
      vi++;

      // Triangle 2
      writeOuter(this.tempInner, rA * 0.18, gA * 0.18, bA * 0.18);
      writeCore(coreAIn, crA * 0.22, cgA * 0.22, cbA * 0.22);
      vi++;
      writeOuter(this.tempNextOuter, rB, gB, bB);
      writeCore(coreBOut, crB, cgB, cbB);
      vi++;
      writeOuter(this.tempNextInner, rB * 0.18, gB * 0.18, bB * 0.18);
      writeCore(coreBIn, crB * 0.22, cgB * 0.22, cbB * 0.22);
      vi++;
    }

    this.geometry.setDrawRange(0, vi);
    (this.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;

    this.coreGeometry.setDrawRange(0, vi);
    (this.coreGeometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.coreGeometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }

  public dispose(): void {
    this.mesh.parent?.remove(this.mesh);
    this.coreMesh.parent?.remove(this.coreMesh);
    this.geometry.dispose();
    this.material.dispose();
    this.coreGeometry.dispose();
    this.coreMaterial.dispose();
  }
}

interface FlashInstance {
  group: THREE.Group;
  mat: THREE.MeshBasicMaterial;
  coreMat: THREE.MeshBasicMaterial;
  age: number;
  duration: number;
  maxScale: number;
  active: boolean;
}

/**
 * Pooled HDR Hit-Impact Star Flashes (crisp crossed spikes + core diamond).
 */
export class HitFlashPool {
  private readonly flashes: FlashInstance[] = [];
  private readonly spikeGeo: THREE.PlaneGeometry;
  private readonly coreGeo: THREE.OctahedronGeometry;

  constructor(scene: THREE.Scene, count = 12) {
    this.spikeGeo = new THREE.PlaneGeometry(1.15, 0.14);
    this.coreGeo = new THREE.OctahedronGeometry(0.18, 0);

    for (let i = 0; i < count; i++) {
      const group = new THREE.Group();
      group.visible = false;
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffd27a,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

      const s1 = new THREE.Mesh(this.spikeGeo, mat);
      const s2 = new THREE.Mesh(this.spikeGeo, mat);
      s2.rotation.z = Math.PI / 2;
      const s3 = new THREE.Mesh(this.spikeGeo, mat);
      s3.rotation.z = Math.PI / 4;
      s3.scale.set(0.72, 0.72, 1);
      const s4 = new THREE.Mesh(this.spikeGeo, mat);
      s4.rotation.z = -Math.PI / 4;
      s4.scale.set(0.72, 0.72, 1);
      const core = new THREE.Mesh(this.coreGeo, coreMat);
      group.add(s1, s2, s3, s4, core);
      scene.add(group);

      this.flashes.push({
        group,
        mat,
        coreMat,
        age: 0,
        duration: 0.2,
        maxScale: 1,
        active: false,
      });
    }
  }

  public spawn(x: number, y: number, z: number, colorHex: number, scale = 1.0, duration = 0.2): void {
    const slot = this.flashes.find((f) => !f.active) ?? this.flashes[0];
    slot.active = true;
    slot.age = 0;
    slot.duration = duration;
    slot.maxScale = scale;
    slot.group.visible = true;
    slot.group.position.set(x, y, z);
    slot.group.rotation.z = Math.random() * Math.PI;
    slot.mat.color.setHex(colorHex).multiplyScalar(1.6);
    slot.mat.opacity = 1;
    slot.coreMat.color.setHex(0xffffff).multiplyScalar(2.2);
    slot.coreMat.opacity = 1;
  }

  public update(dt: number, camera: THREE.Camera): void {
    for (const f of this.flashes) {
      if (!f.active) continue;
      f.age += dt;
      if (f.age >= f.duration) {
        f.active = false;
        f.group.visible = false;
        continue;
      }
      const t = f.age / f.duration;
      const easeOut = 1 - Math.pow(1 - t, 3);
      const s = f.maxScale * (0.45 + easeOut * 1.15);
      f.group.scale.setScalar(s);
      f.group.quaternion.copy(camera.quaternion);
      f.group.rotateZ(t * 0.9);
      f.mat.opacity = (1 - t) * 0.95;
      f.coreMat.opacity = Math.max(0, 1 - t * 1.6);
    }
  }

  public dispose(): void {
    for (const f of this.flashes) {
      f.group.parent?.remove(f.group);
      f.mat.dispose();
      f.coreMat.dispose();
    }
    this.spikeGeo.dispose();
    this.coreGeo.dispose();
  }
}

interface RippleInstance {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  duration: number;
  maxScale: number;
  active: boolean;
}

/**
 * Pooled ground shockwave / water ripple rings (used for footsteps, fishing splashes, skills).
 */
export class RipplePool {
  private readonly items: RippleInstance[] = [];
  private readonly geo: THREE.RingGeometry;

  constructor(scene: THREE.Scene, count = 16) {
    this.geo = new THREE.RingGeometry(0.68, 1.0, 32);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x7de2ff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      scene.add(mesh);
      this.items.push({ mesh, mat, age: 0, duration: 0.5, maxScale: 1, active: false });
    }
  }

  public spawn(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    maxScale = 1.6,
    duration = 0.55,
    opacity = 0.72,
  ): void {
    const slot = this.items.find((r) => !r.active) ?? this.items[0];
    slot.active = true;
    slot.age = 0;
    slot.duration = duration;
    slot.maxScale = maxScale;
    slot.mesh.visible = true;
    slot.mesh.position.set(x, y, z);
    slot.mesh.scale.setScalar(0.2);
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = opacity;
    slot.mesh.userData.baseOpacity = opacity;
  }

  public update(dt: number): void {
    for (const r of this.items) {
      if (!r.active) continue;
      r.age += dt;
      if (r.age >= r.duration) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const t = r.age / r.duration;
      const easeOut = 1 - Math.pow(1 - t, 2.2);
      r.mesh.scale.setScalar(0.18 + easeOut * r.maxScale);
      const baseOp = (r.mesh.userData.baseOpacity as number) ?? 0.72;
      r.mat.opacity = (1 - t) * baseOp;
    }
  }

  public dispose(): void {
    for (const r of this.items) {
      r.mesh.parent?.remove(r.mesh);
      r.mat.dispose();
    }
    this.geo.dispose();
  }
}

/**
 * Procedural jagged lightning bolt strike VFX (for Müneccim Şimşek ve Tütsü).
 */
export class LightningBoltVfx {
  public readonly group = new THREE.Group();
  private readonly lineMat: THREE.MeshBasicMaterial;
  private readonly glowMat: THREE.MeshBasicMaterial;
  private readonly segments: THREE.Mesh[] = [];
  private readonly glowSegments: THREE.Mesh[] = [];
  private readonly segGeo: THREE.CylinderGeometry;
  private timer = 0;
  private duration = 0.45;

  constructor(scene: THREE.Scene) {
    this.group.visible = false;
    this.segGeo = new THREE.CylinderGeometry(0.06, 0.09, 1.0, 5);
    this.lineMat = new THREE.MeshBasicMaterial({
      color: 0xe6fbff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.glowMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(this.segGeo, this.lineMat);
      const g = new THREE.Mesh(this.segGeo, this.glowMat);
      g.scale.set(2.4, 1.0, 2.4);
      this.group.add(m, g);
      this.segments.push(m);
      this.glowSegments.push(g);
    }
    scene.add(this.group);
  }

  public trigger(x: number, groundY: number, z: number, height = 12, duration = 0.45): void {
    this.timer = duration;
    this.duration = duration;
    this.group.visible = true;
    this.group.position.set(x, groundY, z);

    const steps = this.segments.length;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const jitter = i === 0 || i === steps ? 0 : (1 - t * 0.4) * 0.85;
      pts.push(
        new THREE.Vector3(
          (Math.random() - 0.5) * 2 * jitter,
          height * (1 - t),
          (Math.random() - 0.5) * 2 * jitter,
        ),
      );
    }

    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < steps; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const dir = b.clone().sub(a);
      const len = dir.length();
      const quat = new THREE.Quaternion().setFromUnitVectors(up, dir.normalize());

      this.segments[i].position.copy(mid);
      this.segments[i].quaternion.copy(quat);
      this.segments[i].scale.set(1, len * 1.05, 1);

      this.glowSegments[i].position.copy(mid);
      this.glowSegments[i].quaternion.copy(quat);
      this.glowSegments[i].scale.set(2.8, len * 1.05, 2.8);
    }
  }

  public update(dt: number): void {
    if (this.timer <= 0) return;
    this.timer = Math.max(0, this.timer - dt);
    if (this.timer <= 0) {
      this.group.visible = false;
      return;
    }
    const t = this.timer / this.duration;
    const flicker = 0.6 + Math.random() * 0.4;
    this.lineMat.opacity = t * flicker;
    this.glowMat.opacity = t * 0.72 * flicker;
  }

  public dispose(): void {
    this.group.parent?.remove(this.group);
    this.segGeo.dispose();
    this.lineMat.dispose();
    this.glowMat.dispose();
  }
}

/**
 * Rising layered skill vortex / aura dome VFX used for spinning skills & buffs.
 */
export class SkillVortexVfx {
  public readonly group = new THREE.Group();
  private readonly rings: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; baseY: number; speed: number }> = [];
  private timer = 0;
  private duration = 0.6;

  constructor(scene: THREE.Scene) {
    this.group.visible = false;
    for (let i = 0; i < 4; i++) {
      const geo = new THREE.TorusGeometry(0.95 + i * 0.55, 0.065 + (3 - i) * 0.012, 8, 32);
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffaa33,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = Math.PI / 2;
      this.group.add(mesh);
      this.rings.push({
        mesh,
        mat,
        baseY: 0.3 + i * 0.48,
        speed: (i % 2 === 0 ? 1 : -1) * (5 + i * 1.4),
      });
    }
    scene.add(this.group);
  }

  public trigger(x: number, groundY: number, z: number, colorHex: number, scale = 1.0, duration = 0.55): void {
    this.group.position.set(x, groundY, z);
    this.group.scale.setScalar(scale);
    this.group.visible = true;
    this.timer = duration;
    this.duration = duration;
    for (const r of this.rings) {
      r.mat.color.setHex(colorHex).multiplyScalar(1.35);
      r.mat.opacity = 0.85;
    }
  }

  public follow(x: number, groundY: number, z: number): void {
    if (this.timer > 0) this.group.position.set(x, groundY, z);
  }

  public update(dt: number): void {
    if (this.timer <= 0) return;
    this.timer = Math.max(0, this.timer - dt);
    if (this.timer <= 0) {
      this.group.visible = false;
      return;
    }
    const t = 1 - this.timer / this.duration;
    this.rings.forEach((r, idx) => {
      r.mesh.rotation.z += dt * r.speed;
      r.mesh.rotation.x = Math.PI / 2 + Math.sin(t * Math.PI + idx * 0.6) * 0.22;
      r.mesh.position.y = r.baseY + t * (1.2 + idx * 0.25);
      r.mesh.scale.setScalar(0.85 + Math.sin(t * Math.PI) * 0.55);
      r.mat.opacity = (1 - t) * 0.85;
    });
  }

  public dispose(): void {
    this.group.parent?.remove(this.group);
    for (const r of this.rings) {
      r.mesh.geometry.dispose();
      r.mat.dispose();
    }
  }
}
