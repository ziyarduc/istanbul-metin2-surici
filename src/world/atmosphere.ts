import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { GraphicsQuality, TimeOfDay, ZoneId } from '../types/game';

interface TorchEntry {
  light: THREE.PointLight;
  baseIntensity: number;
  phase: number;
  flickerAmp: number;
}

type AtmospherePreset = TimeOfDay | 'day';

/**
 * Atmosphere, Lighting, Skybox, Volumetric Light Shafts & Selective Bloom Post-Processing manager.
 * Realistic golden-hour Istanbul × classic Metin2 aesthetic: warm dusty amber sunset haze,
 * layered drifting procedural clouds, glowing solar disc + Mie halo, crescent moon & stars at night,
 * ACESFilmicToneMapping, sharper PCFSoftShadowMap frustum, and selective UnrealBloomPass (threshold 0.90)
 * so stone buildings never blow out while flames, lanterns, Metins, and +7/+8/+9 weapons gleam cleanly.
 */
export class AtmosphereSystem {
  public readonly sunLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly ambientLight: THREE.AmbientLight;
  public readonly skyMesh: THREE.Mesh;
  private readonly skyGeo: THREE.SphereGeometry;
  private readonly skyMat: THREE.ShaderMaterial;

  private readonly lightShaftGroup = new THREE.Group();
  private readonly shaftMat: THREE.ShaderMaterial;
  private readonly shaftGeo: THREE.PlaneGeometry;

  private readonly composer: EffectComposer;
  private readonly bloomPass: UnrealBloomPass;
  private readonly torches: TorchEntry[] = [];

  private quality: GraphicsQuality = 'high';
  private timeOfDay: TimeOfDay = 'sunset';
  private activePreset: AtmospherePreset = 'sunset';
  private zone: ZoneId = 'surici';
  private floor = 1;
  private elapsed = 0;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera,
    private readonly renderer: THREE.WebGLRenderer,
    width: number,
    height: number,
  ) {
    // Renderer setup matching target Metin2 PBR spec
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    // Procedural Istanbul sky dome: multi-band gradient, drifting fBm clouds, Mie solar halo, moon & stars
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x3a5270) },
        midColor: { value: new THREE.Color(0x9a7570) },
        bottomColor: { value: new THREE.Color(0xdba06b) },
        sunDir: { value: new THREE.Vector3(0.58, 0.27, -0.77).normalize() },
        sunColor: { value: new THREE.Color(0xffdfa6) },
        cloudColor: { value: new THREE.Color(0x7c6a72) },
        cloudLitColor: { value: new THREE.Color(0xffba78) },
        cloudDensity: { value: 0.48 },
        horizonGlow: { value: 0.55 },
        nightFactor: { value: 0.0 },
        uTime: { value: 0.0 },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 bottomColor;
        uniform vec3 sunDir;
        uniform vec3 sunColor;
        uniform vec3 cloudColor;
        uniform vec3 cloudLitColor;
        uniform float cloudDensity;
        uniform float horizonGlow;
        uniform float nightFactor;
        uniform float uTime;
        varying vec3 vWorldPos;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
          for (int i = 0; i < 4; i++) {
            v += a * noise2(p);
            p = rot * p * 2.04 + vec2(1.7, 9.2);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = dir.y;

          // Layered atmospheric gradient
          vec3 col = mix(bottomColor, midColor, smoothstep(-0.05, 0.22, h));
          col = mix(col, topColor, smoothstep(0.18, 0.72, h));

          // Warm golden-hour horizon scattering band concentrated toward the sun azimuth
          vec3 sDir = normalize(sunDir);
          float sunAmt = max(dot(dir, sDir), 0.0);
          vec2 dirXZ = vec2(dir.x, dir.z);
          vec2 sunXZ = vec2(sDir.x, sDir.z);
          vec2 dirXZNorm = dirXZ / max(length(dirXZ), 0.0001);
          vec2 sunXZNorm = sunXZ / max(length(sunXZ), 0.0001);
          float azimWrap = pow(max(dot(dirXZNorm, sunXZNorm), 0.0), 2.5);
          float horizonBand = exp(-max(h, 0.0) * 6.5) * smoothstep(-0.18, 0.04, h);
          col += sunColor * horizonBand * horizonGlow * (0.28 + 0.72 * azimWrap);

          // Mie scattering halo & crisp solar disc
          float mieWide = pow(sunAmt, 8.0) * 0.22 * (1.0 - nightFactor * 0.65);
          float mieTight = pow(sunAmt, 42.0) * 0.34;
          float disc = smoothstep(0.9968, 0.9990, sunAmt);
          col += sunColor * (mieWide + mieTight);
          col += mix(vec3(1.0, 0.95, 0.86), sunColor, 0.3) * disc * mix(1.4, 0.75, nightFactor);

          // Crescent shadow bite on moon at night
          if (nightFactor > 0.3) {
            vec3 crescentOffset = normalize(sDir + vec3(0.022, 0.018, 0.0));
            float bite = smoothstep(0.9972, 0.9986, max(dot(dir, crescentOffset), 0.0));
            col -= sunColor * bite * nightFactor * 0.55;
          }

          // Twinkling stars at night
          if (nightFactor > 0.05 && h > 0.04) {
            vec2 starUv = floor(dir.xz / (h + 0.28) * 145.0);
            float sVal = hash21(starUv);
            if (sVal > 0.992) {
              float twinkle = 0.55 + 0.45 * sin(uTime * 2.4 + sVal * 90.0);
              float starFade = smoothstep(0.04, 0.28, h);
              col += vec3(0.86, 0.92, 1.0) * nightFactor * starFade * twinkle * 0.75;
            }
          }

          // Layered drifting procedural clouds
          if (h > 0.02 && cloudDensity > 0.01) {
            vec2 cloudUv = dir.xz / (h + 0.20) * 1.45;
            vec2 drift1 = vec2(uTime * 0.012, uTime * 0.004);
            vec2 drift2 = vec2(uTime * 0.006, -uTime * 0.003);
            float c1 = fbm(cloudUv + drift1);
            float c2 = fbm(cloudUv * 2.1 + drift2 + vec2(3.1, 1.4));
            float density = smoothstep(0.46, 0.78, c1 * 0.68 + c2 * 0.32);
            float cloudMask = density * smoothstep(0.02, 0.22, h) * smoothstep(0.95, 0.45, h) * cloudDensity;

            // Sunlit rim on cloud undersides pointing toward sun
            float rim = smoothstep(0.15, 0.95, sunAmt) * 0.65 + (1.0 - c2) * 0.35;
            vec3 cShade = mix(cloudColor, cloudLitColor, clamp(rim * 0.85, 0.0, 1.0));
            col = mix(col, cShade, clamp(cloudMask, 0.0, 0.85));
          }

          // Subtle lower ground haze so horizon meets FogExp2 smoothly
          col = mix(bottomColor * mix(0.88, 0.72, nightFactor), col, smoothstep(-0.16, 0.03, h));

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyGeo = new THREE.SphereGeometry(250, 32, 20);
    this.skyMesh = new THREE.Mesh(this.skyGeo, this.skyMat);
    this.skyMesh.renderOrder = -10;
    this.scene.add(this.skyMesh);

    // Subtle volumetric-feel golden-hour light shafts (sunbeams) across plaza, gate & şadırvan
    this.shaftGeo = new THREE.PlaneGeometry(1, 1);
    this.shaftMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uColor: { value: new THREE.Color(0xffcfa0) },
        uOpacity: { value: 0.055 },
        uTime: { value: 0.0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float edgeX = sin(vUv.x * 3.14159265);
          edgeX = pow(max(edgeX, 0.0), 2.2);
          float vertFade = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.22, vUv.y);
          float shimmer = 0.82 + 0.18 * sin(uTime * 0.55 + vUv.x * 8.0 + vUv.y * 2.0);
          float alpha = edgeX * vertFade * shimmer * uOpacity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });
    this.buildLightShafts();
    this.scene.add(this.lightShaftGroup);

    // Classic late-afternoon Bosphorus lighting
    this.hemiLight = new THREE.HemisphereLight(0x88a6cc, 0x5c4a38, 0.76);
    this.scene.add(this.hemiLight);

    this.ambientLight = new THREE.AmbientLight(0xb89c80, 0.14);
    this.scene.add(this.ambientLight);

    this.sunLight = new THREE.DirectionalLight(0xffd29d, 2.2);
    this.sunLight.position.set(62, 38, -72);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 15;
    this.sunLight.shadow.camera.far = 225;
    const d = 74;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0003;
    this.sunLight.shadow.normalBias = 0.028;
    this.scene.add(this.sunLight);

    // Post-processing EffectComposer: RenderPass -> selective UnrealBloomPass -> OutputPass
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, width), Math.max(1, height)),
      0.48, // crisp selective strength
      0.40, // slightly softer halo radius
      0.90, // high threshold so sunlit stone/plaster buildings never blow out
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this.applyAtmosphere();
    this.setQuality('high');
  }

  private buildLightShafts(): void {
    // Tilted additive sunbeams framing the şadırvan, Kapalıçarşı gate & sunlit plaza edge
    const shafts: Array<{ pos: [number, number, number]; scale: [number, number]; rot: [number, number, number] }> = [
      { pos: [6.5, 13.0, -4.0], scale: [8.5, 27.0], rot: [0.12, 0.55, 0.52] },
      { pos: [2.2, 12.2, -19.5], scale: [7.2, 24.0], rot: [0.16, 0.42, 0.50] },
      { pos: [-11.0, 14.0, -8.5], scale: [9.0, 26.0], rot: [0.1, 0.62, 0.54] },
      { pos: [17.0, 15.0, -14.0], scale: [11.0, 29.0], rot: [0.08, 0.48, 0.53] },
    ];
    for (const s of shafts) {
      const m = new THREE.Mesh(this.shaftGeo, this.shaftMat);
      m.position.set(...s.pos);
      m.scale.set(s.scale[0], s.scale[1], 1);
      m.rotation.set(...s.rot);
      m.renderOrder = 2;
      this.lightShaftGroup.add(m);
    }
  }

  public registerTorchLight(
    light: THREE.PointLight,
    baseIntensity: number,
    flickerAmp = 0.24,
  ): void {
    this.torches.push({
      light,
      baseIntensity,
      phase: Math.random() * Math.PI * 2,
      flickerAmp,
    });
  }

  public clearTorches(): void {
    this.torches.length = 0;
  }

  public getQuality(): GraphicsQuality {
    return this.quality;
  }

  public setQuality(quality: GraphicsQuality): void {
    this.quality = quality;
    const dpr = window.devicePixelRatio || 1;
    if (quality === 'low') {
      this.renderer.setPixelRatio(1);
      this.sunLight.shadow.mapSize.set(512, 512);
      this.bloomPass.enabled = false;
    } else if (quality === 'medium') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.5));
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.bloomPass.enabled = true;
      this.bloomPass.strength = 0.36;
      this.bloomPass.radius = 0.36;
    } else {
      this.renderer.setPixelRatio(Math.min(dpr, 2));
      this.sunLight.shadow.mapSize.set(2048, 2048);
      this.bloomPass.enabled = true;
      this.bloomPass.strength = 0.48;
      this.bloomPass.radius = 0.40;
    }
    this.updateShaftVisibility();
    if (this.sunLight.shadow.map) {
      this.sunLight.shadow.map.dispose();
      this.sunLight.shadow.map = null;
    }
    this.sunLight.shadow.needsUpdate = true;
    const size = this.renderer.getSize(new THREE.Vector2());
    this.composer.setSize(Math.max(1, size.x), Math.max(1, size.y));
    this.bloomPass.resolution.set(Math.max(1, size.x), Math.max(1, size.y));
  }

  public getTimeOfDay(): TimeOfDay {
    return this.timeOfDay;
  }

  public setTimeOfDay(mode: TimeOfDay): void {
    this.timeOfDay = mode;
    this.activePreset = mode;
    this.applyAtmosphere();
  }

  /**
   * Optional extended lighting preset supporting rich day, golden-hour sunset, and misty night.
   */
  public setAtmospherePreset(preset: AtmospherePreset): void {
    this.activePreset = preset;
    if (preset === 'sunset' || preset === 'night') {
      this.timeOfDay = preset;
    } else {
      this.timeOfDay = 'sunset';
    }
    this.applyAtmosphere();
  }

  public toggleTimeOfDay(): TimeOfDay {
    this.timeOfDay = this.timeOfDay === 'sunset' ? 'night' : 'sunset';
    this.activePreset = this.timeOfDay;
    this.applyAtmosphere();
    return this.timeOfDay;
  }

  public setZone(zone: ZoneId, floor = 1): void {
    this.zone = zone;
    this.floor = floor;
    this.applyAtmosphere();
  }

  private updateShaftVisibility(): void {
    const show =
      this.quality !== 'low' &&
      this.zone === 'surici' &&
      this.activePreset !== 'night';
    this.lightShaftGroup.visible = show;
  }

  private applyAtmosphere(): void {
    const u = this.skyMat.uniforms;

    if (this.zone === 'yerebatan') {
      this.skyMesh.visible = false;
      this.lightShaftGroup.visible = false;
      const fogColor = this.floor === 9 ? 0x050b0a : 0x0a161c;
      const fogDensity = this.floor === 9 ? 0.0165 : 0.013 + this.floor * 0.001;
      this.scene.fog = new THREE.FogExp2(fogColor, fogDensity);
      this.scene.background = new THREE.Color(fogColor);
      this.sunLight.intensity = 0.42;
      this.sunLight.color.setHex(0x88b8c8);
      this.hemiLight.color.setHex(0x3a6e7c);
      this.hemiLight.groundColor.setHex(0x0b1216);
      this.hemiLight.intensity = this.floor === 9 ? 0.44 : 0.60;
      this.ambientLight.intensity = this.floor === 9 ? 0.22 : 0.26;
      this.renderer.toneMappingExposure = 1.12;
      return;
    }

    this.skyMesh.visible = true;
    this.scene.background = null;

    if (this.zone === 'belgrad_ormani') {
      // Dense crimson-amber autumn forest haze
      u.topColor.value.setHex(0x332022);
      u.midColor.value.setHex(0x6d392d);
      u.bottomColor.value.setHex(0x944d31);
      u.sunColor.value.setHex(0xffb176);
      u.cloudColor.value.setHex(0x4d2a24);
      u.cloudLitColor.value.setHex(0xdf8252);
      u.cloudDensity.value = 0.56;
      u.horizonGlow.value = 0.5;
      u.nightFactor.value = 0.0;
      this.sunLight.position.set(42, 38, -75);
      u.sunDir.value.copy(this.sunLight.position).normalize();
      this.scene.fog = new THREE.FogExp2(0x4f2c27, 0.014);
      this.sunLight.color.setHex(0xffa96d);
      this.sunLight.intensity = 1.75;
      this.hemiLight.color.setHex(0xba7862);
      this.hemiLight.groundColor.setHex(0x311b14);
      this.hemiLight.intensity = 0.64;
      this.ambientLight.color.setHex(0x7a4b40);
      this.ambientLight.intensity = 0.22;
      this.renderer.toneMappingExposure = 1.02;
      this.updateShaftVisibility();
      return;
    }

    if (this.zone === 'rumeli_vadisi') {
      // Crisp Bosphorus teal-gold strait atmosphere
      u.topColor.value.setHex(0x2f607d);
      u.midColor.value.setHex(0x739eb2);
      u.bottomColor.value.setHex(0xd0c2a4);
      u.sunColor.value.setHex(0xffe9c0);
      u.cloudColor.value.setHex(0x889da6);
      u.cloudLitColor.value.setHex(0xfff0d4);
      u.cloudDensity.value = 0.42;
      u.horizonGlow.value = 0.45;
      u.nightFactor.value = 0.0;
      this.sunLight.position.set(66, 54, -54);
      u.sunDir.value.copy(this.sunLight.position).normalize();
      this.scene.fog = new THREE.FogExp2(0xa4b8b8, 0.0064);
      this.sunLight.color.setHex(0xffe2b5);
      this.sunLight.intensity = 2.25;
      this.hemiLight.color.setHex(0x90c8de);
      this.hemiLight.groundColor.setHex(0x45584a);
      this.hemiLight.intensity = 0.78;
      this.ambientLight.color.setHex(0x9bb3bd);
      this.ambientLight.intensity = 0.16;
      this.renderer.toneMappingExposure = 1.04;
      this.updateShaftVisibility();
      return;
    }

    if (this.activePreset === 'day') {
      // Clear radiant Marmara afternoon preset
      u.topColor.value.setHex(0x2f6696);
      u.midColor.value.setHex(0x6e9db8);
      u.bottomColor.value.setHex(0xd8cbb2);
      u.sunColor.value.setHex(0xfff2d2);
      u.cloudColor.value.setHex(0xb4c2cc);
      u.cloudLitColor.value.setHex(0xfffaf0);
      u.cloudDensity.value = 0.36;
      u.horizonGlow.value = 0.32;
      u.nightFactor.value = 0.0;
      this.sunLight.position.set(48, 72, -52);
      u.sunDir.value.copy(this.sunLight.position).normalize();
      this.scene.fog = new THREE.FogExp2(0xc4ccd0, 0.0056);
      this.sunLight.color.setHex(0xfff0d4);
      this.sunLight.intensity = 2.4;
      this.hemiLight.color.setHex(0xa8cef0);
      this.hemiLight.groundColor.setHex(0x5c5242);
      this.hemiLight.intensity = 0.84;
      this.ambientLight.color.setHex(0xc8c0b4);
      this.ambientLight.intensity = 0.14;
      this.shaftMat.uniforms.uColor.value.setHex(0xfff2d0);
      this.shaftMat.uniforms.uOpacity.value = 0.036;
      this.renderer.toneMappingExposure = 1.0;
    } else if (this.activePreset === 'sunset') {
      // Rich golden-hour Istanbul sunset × classic Metin2 warm amber haze
      const isBakirkoy = this.zone === 'bakirkoy_yedikule';
      u.topColor.value.setHex(isBakirkoy ? 0x3b5875 : 0x344c6b);
      u.midColor.value.setHex(isBakirkoy ? 0x9f7f73 : 0x966f69);
      u.bottomColor.value.setHex(isBakirkoy ? 0xe0aa77 : 0xd99a64);
      u.sunColor.value.setHex(0xffd9a0);
      u.cloudColor.value.setHex(isBakirkoy ? 0x7c6870 : 0x6f5b66);
      u.cloudLitColor.value.setHex(0xffb56b);
      u.cloudDensity.value = 0.5;
      u.horizonGlow.value = 0.62;
      u.nightFactor.value = 0.0;
      this.sunLight.position.set(62, 34, -72);
      u.sunDir.value.copy(this.sunLight.position).normalize();
      this.scene.fog = new THREE.FogExp2(isBakirkoy ? 0xd9a87a : 0xd29768, isBakirkoy ? 0.0062 : 0.0068);
      this.sunLight.color.setHex(0xffcfa0);
      this.sunLight.intensity = isBakirkoy ? 2.25 : 2.2;
      this.hemiLight.color.setHex(0x88a4cb);
      this.hemiLight.groundColor.setHex(0x5c4734);
      this.hemiLight.intensity = 0.74;
      this.ambientLight.color.setHex(0xb89678);
      this.ambientLight.intensity = 0.14;
      this.shaftMat.uniforms.uColor.value.setHex(0xffc98e);
      this.shaftMat.uniforms.uOpacity.value = 0.055;
      this.renderer.toneMappingExposure = 1.04;
    } else {
      // Atmospheric Istanbul twilight-night mist with moonlight, twinkling stars & glowing lanterns
      u.topColor.value.setHex(0x060b18);
      u.midColor.value.setHex(0x142236);
      u.bottomColor.value.setHex(0x28364a);
      u.sunColor.value.setHex(0xc4d8f5);
      u.cloudColor.value.setHex(0x151e2c);
      u.cloudLitColor.value.setHex(0x4f688c);
      u.cloudDensity.value = 0.34;
      u.horizonGlow.value = 0.18;
      u.nightFactor.value = 1.0;
      this.sunLight.position.set(-52, 48, -42);
      u.sunDir.value.copy(this.sunLight.position).normalize();
      this.scene.fog = new THREE.FogExp2(0x172130, 0.0102);
      this.sunLight.color.setHex(0xa8c2e8);
      this.sunLight.intensity = 0.85;
      this.hemiLight.color.setHex(0x49628a);
      this.hemiLight.groundColor.setHex(0x1a1815);
      this.hemiLight.intensity = 0.46;
      this.ambientLight.color.setHex(0x364359);
      this.ambientLight.intensity = 0.14;
      this.renderer.toneMappingExposure = 1.08;
    }
    this.updateShaftVisibility();
  }

  public update(dt: number): void {
    this.elapsed += dt;
    this.skyMat.uniforms.uTime.value = this.elapsed;
    this.shaftMat.uniforms.uTime.value = this.elapsed;

    const isNight = this.activePreset === 'night';
    const mult = this.zone === 'surici' ? (isNight ? 2.25 : 1.05) : 1.0;

    for (const t of this.torches) {
      const wave =
        Math.sin(this.elapsed * 8.4 + t.phase) * 0.52 +
        Math.sin(this.elapsed * 15.7 + t.phase * 1.9) * 0.30 +
        Math.sin(this.elapsed * 23.1 + t.phase * 0.7) * 0.18;
      t.light.intensity = Math.max(0.2, t.baseIntensity * mult * (1 + wave * t.flickerAmp));
    }
  }

  public handleResize(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.composer.setSize(w, h);
    this.bloomPass.resolution.set(w, h);
  }

  public render(): void {
    if (this.quality === 'low') {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render();
    }
  }

  public dispose(): void {
    this.bloomPass.dispose();
    this.composer.dispose();
    this.skyGeo.dispose();
    this.skyMat.dispose();
    this.shaftGeo.dispose();
    this.shaftMat.dispose();
    this.scene.remove(this.skyMesh);
    this.scene.remove(this.lightShaftGroup);
  }
}
