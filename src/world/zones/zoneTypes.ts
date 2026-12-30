import * as THREE from 'three';
import type { NpcInfo, ZoneId } from '../../types/game';
import type { CircleCollider, RectCollider } from '../istanbulArchitecture';

export interface BuiltZoneScene {
  zoneId: ZoneId;
  group: THREE.Group;
  halfSize: number;
  npcs: NpcInfo[];
  circleColliders: CircleCollider[];
  rectColliders: RectCollider[];
  getHeight: (x: number, z: number) => number;
  clampPosition: (x: number, z: number, radius: number) => { x: number; z: number };
  update: (dt: number) => void;
  dispose: () => void;
}

/**
 * Recursively disposes every BufferGeometry, Material, and Texture inside an Object3D subtree.
 * Prevents WebGL memory leaks when switching across İstanbul zones.
 */
export function disposeObjectTree(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && typeof mesh.geometry.dispose === 'function') {
      geometries.add(mesh.geometry);
    }
    const matOrList = mesh.material;
    if (!matOrList) return;
    const list = Array.isArray(matOrList) ? matOrList : [matOrList];
    for (const mat of list) {
      materials.add(mat);
      const rec = mat as unknown as Record<string, unknown>;
      for (const val of Object.values(rec)) {
        if (val && typeof val === 'object' && 'isTexture' in val && (val as THREE.Texture).isTexture) {
          textures.add(val as THREE.Texture);
        }
      }
    }
  });

  textures.forEach((t) => t.dispose());
  materials.forEach((m) => m.dispose());
  geometries.forEach((g) => g.dispose());
}

export function buildFerryCaptainMesh(
  x: number,
  y: number,
  z: number,
  stoneTex: THREE.CanvasTexture,
  woodTex: THREE.CanvasTexture,
): THREE.Group {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);

  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.88 });
  const coatMat = new THREE.MeshStandardMaterial({ color: 0x163854, roughness: 0.72 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd9b343, metalness: 0.6, roughness: 0.35 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd2a47c, roughness: 0.78 });
  const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.9 });

  // Ticket booth / bollard
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.3, 0.42), stoneMat);
  post.position.set(-1.1, 0.65, 0.2);
  grp.add(post);

  const lantern = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.22, 0),
    new THREE.MeshStandardMaterial({ color: 0xffe49c, emissive: 0xffa726, emissiveIntensity: 1.9 }),
  );
  lantern.position.set(-1.1, 1.5, 0.2);
  grp.add(lantern);

  // Captain body
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.38, 0.52), coatMat);
  body.position.y = 1.25;
  body.castShadow = true;
  grp.add(body);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.14, 0.56), goldMat);
  stripe.position.y = 1.75;
  grp.add(stripe);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.54, 0.54), skinMat);
  head.position.y = 2.25;
  head.castShadow = true;
  grp.add(head);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.2, 8), coatMat);
  cap.position.y = 2.62;
  grp.add(cap);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.22), new THREE.MeshStandardMaterial({ color: 0x101820 }));
  visor.position.set(0, 2.54, 0.26);
  grp.add(visor);

  // Mini buoy sign / pole
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6), woodMat);
  pole.position.set(1.2, 1.3, 0.1);
  grp.add(pole);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.08, 6, 12),
    new THREE.MeshStandardMaterial({ color: 0xd64531, roughness: 0.75 }),
  );
  ring.position.set(1.2, 2.1, 0.18);
  grp.add(ring);

  return grp;
}
