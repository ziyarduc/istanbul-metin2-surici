import * as THREE from 'three';

interface ArticulatedLeg {
  upper: THREE.Group;
  lower: THREE.Group;
  isFront: boolean;
}

/**
 * Procedural articulated Ottoman Armored Warhorse (Osmanlı Küheylanı).
 * Attached beneath the player rig when mounted, with 4-phase gallop,
 * articulated neck/head/tail, armored sheen, rear-up & charging lunge animations.
 */
export class MountSystem {
  public readonly group = new THREE.Group();
  private readonly bodyPivot = new THREE.Group();
  private readonly neckPivot = new THREE.Group();
  private readonly tailPivot = new THREE.Group();
  private readonly tailTip: THREE.Mesh;
  private readonly legs: ArticulatedLeg[] = [];
  private readonly plume: THREE.Mesh;
  private readonly armorMat: THREE.MeshStandardMaterial;
  private readonly goldMat: THREE.MeshStandardMaterial;

  private rearTimer = 0;
  private rearDuration = 0.78;
  private chargeTimer = 0;
  private chargeDuration = 0.45;
  private gallopPhase = 0;
  private lastHoofBeat = 0;
  private hoofStepTriggered = false;

  constructor() {
    this.group.visible = false;
    this.group.add(this.bodyPivot);

    const coatMat = new THREE.MeshStandardMaterial({
      color: 0x3b2214,
      roughness: 0.62,
      metalness: 0.08,
    });
    const muzzleMat = new THREE.MeshStandardMaterial({ color: 0x22130b, roughness: 0.72 });
    this.armorMat = new THREE.MeshStandardMaterial({
      color: 0x9aa0a8,
      metalness: 0.84,
      roughness: 0.24,
    });
    const bardingMat = new THREE.MeshStandardMaterial({
      color: 0x821920,
      roughness: 0.68,
      metalness: 0.14,
    });
    this.goldMat = new THREE.MeshStandardMaterial({
      color: 0xd9af42,
      metalness: 0.9,
      roughness: 0.22,
    });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x160f0a, roughness: 0.88 });
    const hoofMat = new THREE.MeshStandardMaterial({ color: 0x1f1c18, roughness: 0.45, metalness: 0.4 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffd27a });

    // Sculpted torso (core chest + muscular haunch)
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.86, 2.12), coatMat);
    body.position.set(0, 1.32, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    this.bodyPivot.add(body);

    const chestMuscle = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.78, 0.66), coatMat);
    chestMuscle.position.set(0, 1.36, 0.86);
    chestMuscle.castShadow = true;
    this.bodyPivot.add(chestMuscle);

    const haunch = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.82, 0.68), coatMat);
    haunch.position.set(0, 1.34, -0.82);
    haunch.castShadow = true;
    this.bodyPivot.add(haunch);

    // Ottoman crimson & gold barding blanket + layered trim
    const barding = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.6, 1.54), bardingMat);
    barding.position.set(0, 1.4, -0.05);
    barding.castShadow = true;
    this.bodyPivot.add(barding);

    const trimBottom = new THREE.Mesh(new THREE.BoxGeometry(1.07, 0.09, 1.6), this.goldMat);
    trimBottom.position.set(0, 1.12, -0.05);
    this.bodyPivot.add(trimBottom);

    const trimBack = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.56, 0.08), this.goldMat);
    trimBack.position.set(0, 1.4, -0.82);
    this.bodyPivot.add(trimBack);

    // Armored saddle with pommel, cantle & stirrups
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.2, 0.82), this.armorMat);
    saddle.position.set(0, 1.81, -0.02);
    this.bodyPivot.add(saddle);

    const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.14), this.goldMat);
    pommel.position.set(0, 1.98, 0.34);
    pommel.rotation.x = -0.18;
    this.bodyPivot.add(pommel);

    const cantle = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 0.14), this.goldMat);
    cantle.position.set(0, 1.99, -0.38);
    cantle.rotation.x = 0.24;
    this.bodyPivot.add(cantle);

    for (const sx of [-0.46, 0.46]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.58, 0.07), hairMat);
      strap.position.set(sx, 1.45, 0.04);
      this.bodyPivot.add(strap);
      const stirrup = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.18), this.goldMat);
      stirrup.position.set(sx, 1.16, 0.04);
      this.bodyPivot.add(stirrup);
    }

    // Embossed steel chest armor (peytral) + crescent medallion
    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.64, 0.28), this.armorMat);
    chestPlate.position.set(0, 1.38, 1.1);
    chestPlate.castShadow = true;
    this.bodyPivot.add(chestPlate);

    const chestBoss = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), this.goldMat);
    chestBoss.scale.set(1.1, 1.1, 0.45);
    chestBoss.position.set(0, 1.38, 1.26);
    this.bodyPivot.add(chestBoss);

    // Side armored flank plates (cruppers)
    for (const sx of [-0.51, 0.51]) {
      const flank = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.36, 0.72), this.armorMat);
      flank.position.set(sx, 1.38, -0.68);
      this.bodyPivot.add(flank);
    }

    // Articulated Neck Pivot (rotates smoothly for breathing, gallop, rear & charge)
    this.neckPivot.position.set(0, 1.56, 0.88);
    this.bodyPivot.add(this.neckPivot);

    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.98, 0.56), coatMat);
    neck.position.set(0, 0.36, 0.12);
    neck.rotation.x = 0.46;
    neck.castShadow = true;
    this.neckPivot.add(neck);

    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.92, 0.26), hairMat);
    mane.position.set(0, 0.44, -0.14);
    mane.rotation.x = 0.46;
    this.neckPivot.add(mane);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.86), coatMat);
    head.position.set(0, 0.74, 0.54);
    head.rotation.x = 0.24;
    head.castShadow = true;
    this.neckPivot.add(head);

    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.28), muzzleMat);
    muzzle.position.set(0, 0.63, 0.96);
    muzzle.rotation.x = 0.22;
    this.neckPivot.add(muzzle);

    // Brass chanfron armor plate + spike crest on forehead
    const chanfron = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.7), this.goldMat);
    chanfron.position.set(0, 0.95, 0.52);
    chanfron.rotation.x = 0.24;
    this.neckPivot.add(chanfron);

    const plumeMat = new THREE.MeshStandardMaterial({
      color: 0xc0292b,
      roughness: 0.78,
      emissive: 0x3b080a,
      emissiveIntensity: 0.25,
    });
    this.plume = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.48, 6), plumeMat);
    this.plume.position.set(0, 1.18, 0.34);
    this.plume.rotation.x = -0.5;
    this.neckPivot.add(this.plume);

    for (const sx of [-0.14, 0.14]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 4), coatMat);
      ear.position.set(sx, 1.06, 0.28);
      this.neckPivot.add(ear);

      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.08), eyeMat);
      eye.position.set(sx * 1.48, 0.8, 0.64);
      this.neckPivot.add(eye);
    }

    // Reins linking bridle to saddle pommel
    for (const sx of [-0.22, 0.22]) {
      const rein = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.95), this.goldMat);
      rein.position.set(sx, 0.58, 0.22);
      rein.rotation.x = 0.22;
      this.neckPivot.add(rein);
    }

    // Articulated two-segment flowing tail
    this.tailPivot.position.set(0, 1.48, -1.12);
    this.bodyPivot.add(this.tailPivot);

    const tailBase = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.56, 0.2), hairMat);
    tailBase.position.set(0, -0.26, -0.06);
    tailBase.rotation.x = -0.22;
    this.tailPivot.add(tailBase);

    this.tailTip = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.58, 0.17), hairMat);
    this.tailTip.position.set(0, -0.68, -0.18);
    this.tailTip.rotation.x = -0.35;
    this.tailPivot.add(this.tailTip);

    // 4 two-segment jointed legs with armored shin greaves & iron hooves
    const legOffsets: Array<[number, number, boolean]> = [
      [-0.32, 0.8, true],
      [0.32, 0.8, true],
      [-0.32, -0.8, false],
      [0.32, -0.8, false],
    ];
    for (const [lx, lz, isFront] of legOffsets) {
      const upperPivot = new THREE.Group();
      upperPivot.position.set(lx, 0.98, lz);

      const upperMesh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.54, 0.25), coatMat);
      upperMesh.position.y = -0.25;
      upperMesh.castShadow = true;
      upperPivot.add(upperMesh);

      const kneeJoint = new THREE.Group();
      kneeJoint.position.set(0, -0.5, 0);

      const lowerMesh = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.48, 0.2), coatMat);
      lowerMesh.position.y = -0.22;
      lowerMesh.castShadow = true;
      kneeJoint.add(lowerMesh);

      const greave = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.24), this.armorMat);
      greave.position.y = -0.18;
      kneeJoint.add(greave);

      const hoof = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.26), hoofMat);
      hoof.position.set(0, -0.44, 0.03);
      kneeJoint.add(hoof);

      upperPivot.add(kneeJoint);
      this.bodyPivot.add(upperPivot);
      this.legs.push({ upper: upperPivot, lower: kneeJoint, isFront });
    }
  }

  public setMounted(mounted: boolean): void {
    this.group.visible = mounted;
    if (!mounted) this.resetPose();
  }

  public resetPose(): void {
    this.rearTimer = 0;
    this.chargeTimer = 0;
    this.bodyPivot.rotation.set(0, 0, 0);
    this.bodyPivot.position.set(0, 0, 0);
    this.neckPivot.rotation.set(0, 0, 0);
    this.tailPivot.rotation.set(0, 0, 0);
    for (const leg of this.legs) {
      leg.upper.rotation.x = 0;
      leg.lower.rotation.x = 0;
    }
  }

  public triggerRear(duration = 0.78): void {
    this.rearDuration = duration;
    this.rearTimer = duration;
    this.chargeTimer = 0;
  }

  public triggerCharge(duration = 0.45): void {
    this.chargeDuration = duration;
    this.chargeTimer = duration;
    this.rearTimer = 0;
  }

  /** Returns true once per hoof impact beat while galloping so callers can spawn dust sparks. */
  public consumeHoofStep(): boolean {
    if (this.hoofStepTriggered) {
      this.hoofStepTriggered = false;
      return true;
    }
    return false;
  }

  public getRiderSeatOffsetY(): number {
    if (!this.group.visible) return 0;
    // Track subtle body bounce / rear elevation so rider stays seated cleanly
    return 1.18 + this.bodyPivot.position.y * 0.65;
  }

  public getRiderPitchOffset(): number {
    if (!this.group.visible) return 0;
    return this.bodyPivot.rotation.x * 0.52;
  }

  public update(dt: number, moving: boolean): void {
    if (!this.group.visible) return;

    // Subtle metallic sheen pulse on armor in motion
    this.armorMat.roughness = 0.22 + Math.sin(this.gallopPhase * 0.5) * 0.04;
    this.goldMat.roughness = 0.2 + Math.cos(this.gallopPhase * 0.4) * 0.04;

    if (this.rearTimer > 0) {
      this.rearTimer = Math.max(0, this.rearTimer - dt);
      const t = 1 - this.rearTimer / this.rearDuration;
      const arc = Math.sin(t * Math.PI);
      this.bodyPivot.rotation.x = -arc * 0.58;
      this.bodyPivot.position.y = arc * 0.48;
      this.neckPivot.rotation.x = arc * 0.34;
      this.plume.rotation.x = -0.5 - arc * 0.45;
      this.tailPivot.rotation.x = -0.55 - arc * 0.3;
      this.tailTip.rotation.x = -0.45 - Math.sin(t * Math.PI * 3) * 0.2;

      // Front legs paw dramatically in the air, hind legs crouch and brace
      this.legs[0].upper.rotation.x = -arc * 1.12 + Math.sin(t * Math.PI * 4) * 0.2 * arc;
      this.legs[0].lower.rotation.x = arc * 0.95;
      this.legs[1].upper.rotation.x = -arc * 0.98 - Math.sin(t * Math.PI * 4) * 0.2 * arc;
      this.legs[1].lower.rotation.x = arc * 0.85;
      this.legs[2].upper.rotation.x = arc * 0.42;
      this.legs[2].lower.rotation.x = arc * 0.22;
      this.legs[3].upper.rotation.x = arc * 0.42;
      this.legs[3].lower.rotation.x = arc * 0.22;
      return;
    }

    if (this.chargeTimer > 0) {
      this.chargeTimer = Math.max(0, this.chargeTimer - dt);
      this.gallopPhase += dt * 22;
      const t = 1 - this.chargeTimer / this.chargeDuration;
      const lunge = Math.sin(t * Math.PI);
      this.bodyPivot.rotation.x = lunge * 0.2;
      this.bodyPivot.position.y = Math.abs(Math.sin(this.gallopPhase)) * 0.16 + lunge * 0.08;
      this.bodyPivot.position.z = lunge * 0.22;
      this.neckPivot.rotation.x = 0.24 * lunge;
      this.plume.rotation.x = -1.05;
      this.tailPivot.rotation.x = -0.85 + Math.sin(this.gallopPhase) * 0.18;
      this.tailTip.rotation.x = -0.65;

      const sF = Math.sin(this.gallopPhase);
      const sB = Math.sin(this.gallopPhase + Math.PI * 0.9);
      this.legs[0].upper.rotation.x = sF * 0.85;
      this.legs[0].lower.rotation.x = Math.max(0, -sF) * 0.72;
      this.legs[1].upper.rotation.x = Math.sin(this.gallopPhase + 0.35) * 0.85;
      this.legs[1].lower.rotation.x = Math.max(0, -Math.sin(this.gallopPhase + 0.35)) * 0.72;
      this.legs[2].upper.rotation.x = sB * 0.82;
      this.legs[2].lower.rotation.x = Math.max(0, sB) * 0.65;
      this.legs[3].upper.rotation.x = Math.sin(this.gallopPhase + Math.PI * 0.9 + 0.35) * 0.82;
      this.legs[3].lower.rotation.x = Math.max(0, Math.sin(this.gallopPhase + Math.PI * 0.9 + 0.35)) * 0.65;

      const beat = Math.floor(this.gallopPhase / Math.PI);
      if (beat !== this.lastHoofBeat) {
        this.lastHoofBeat = beat;
        this.hoofStepTriggered = true;
      }
      return;
    }

    const damp = 1 - Math.exp(-dt * 12);
    this.bodyPivot.position.z *= 1 - damp;

    if (moving) {
      // Fluid 4-phase gallop gait (trailing-lead front/hind pairing)
      this.gallopPhase += dt * 15.0;
      const phases = [0, 0.42, Math.PI * 0.92, Math.PI * 0.92 + 0.42];
      for (let i = 0; i < 4; i++) {
        const leg = this.legs[i];
        const p = this.gallopPhase + phases[i];
        const swing = Math.sin(p);
        leg.upper.rotation.x = swing * 0.68;
        // Front knees bend backward when lifted; hind hocks flex forward
        leg.lower.rotation.x = leg.isFront
          ? Math.max(0, Math.cos(p)) * 0.68
          : Math.max(0, -Math.cos(p)) * 0.56;
      }
      this.bodyPivot.position.y = Math.abs(Math.sin(this.gallopPhase)) * 0.14;
      this.bodyPivot.rotation.x += (Math.cos(this.gallopPhase) * 0.085 - this.bodyPivot.rotation.x) * damp;
      this.neckPivot.rotation.x = 0.08 + Math.sin(this.gallopPhase - 0.5) * 0.14;
      this.neckPivot.rotation.y = Math.sin(this.gallopPhase * 0.5) * 0.05;
      this.plume.rotation.x = -0.82 + Math.sin(this.gallopPhase * 1.1) * 0.16;
      this.tailPivot.rotation.x = -0.58 + Math.sin(this.gallopPhase * 0.9) * 0.18;
      this.tailTip.rotation.x = -0.42 + Math.sin(this.gallopPhase * 0.9 - 0.8) * 0.24;

      const beat = Math.floor(this.gallopPhase / Math.PI);
      if (beat !== this.lastHoofBeat) {
        this.lastHoofBeat = beat;
        this.hoofStepTriggered = true;
      }
    } else {
      this.gallopPhase += dt * 3.0;
      for (const leg of this.legs) {
        leg.upper.rotation.x *= 1 - damp;
        leg.lower.rotation.x *= 1 - damp;
      }
      // Subtle breathing & impatient head nod / ear twitch mood
      this.bodyPivot.rotation.x *= 1 - damp;
      this.bodyPivot.position.y = Math.sin(this.gallopPhase * 0.7) * 0.028;
      this.neckPivot.rotation.x = Math.sin(this.gallopPhase * 0.55) * 0.065;
      this.neckPivot.rotation.y = Math.sin(this.gallopPhase * 0.3) * 0.09;
      this.plume.rotation.x = -0.48 + Math.sin(this.gallopPhase * 0.9) * 0.06;
      this.tailPivot.rotation.x = -0.22 + Math.sin(this.gallopPhase * 0.85) * 0.09;
      this.tailTip.rotation.x = -0.25 + Math.cos(this.gallopPhase * 0.85) * 0.12;
    }
  }
}
