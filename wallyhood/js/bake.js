// Merges pieces that share a joint and a material, so each body or piece of furniture costs only a few draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export function bake(root, keep = new Set()) {
  const parents = []; root.traverse((o) => { if (o.children.length) parents.push(o); });
  for (const p of parents) {
    const sets = new Map();
    for (const c of p.children) {
      if (!c.isMesh || c.children.length || keep.has(c) || !c.visible || !c.geometry.index) continue;
      const k = c.material.uuid + (c.castShadow ? '+' : '-');
      if (!sets.has(k)) sets.set(k, []); sets.get(k).push(c);
    }
    for (const list of sets.values()) {
      if (list.length < 2) continue;
      const geos = list.map((c) => { c.updateMatrix(); return c.geometry.clone().applyMatrix4(c.matrix); });
      const g = mergeGeometries(geos, false); for (const x of geos) x.dispose();
      if (!g) continue;
      const m = new THREE.Mesh(g, list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow; m.frustumCulled = list[0].frustumCulled;
      for (const c of list) p.remove(c);
      p.add(m);
    }
  }
}
