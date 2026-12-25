// Every lit material is made here, so the Low setting can use a much cheaper kind of surface:
// plain matt light, without the reflections, sheen and clear coat that High and Ultra work out for
// every pixel and every light. setLow() must run before the world is built.
import * as THREE from 'three';
export const LOW = { on: false };
export const setLow = (on) => { LOW.on = on; };
const ONLY = ['roughness', 'metalness', 'roughnessMap', 'metalnessMap', 'envMapIntensity', 'sheen', 'sheenRoughness', 'sheenColor', 'clearcoat', 'clearcoatRoughness', 'ior', 'iridescence', 'specularIntensity', 'specularColor'];
// cloth and skin keep a little of the lighter tone their sheen gave them
function matt(o) { const p = { ...o }; if (o.sheen && o.color != null) p.color = new THREE.Color(o.color).lerp(new THREE.Color(o.sheenColor ?? 0xffffff), 0.12 * o.sheen); for (const k of ONLY) delete p[k]; return new THREE.MeshLambertMaterial(p); }
export const standard = (o = {}) => (LOW.on ? matt(o) : new THREE.MeshStandardMaterial(o));
export const physical = (o = {}) => (LOW.on ? matt(o) : new THREE.MeshPhysicalMaterial(o));
// water and ice are nothing without their shine
export const shiny = (o) => new THREE.MeshStandardMaterial(Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith('clearcoat'))));
export const gloss = (o) => (LOW.on ? shiny(o) : new THREE.MeshPhysicalMaterial(o));
