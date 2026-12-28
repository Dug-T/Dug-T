// Every lit material is made here, so the Low setting can use a much cheaper kind of surface:
// plain matt light, without the reflections, sheen and clear coat that High and Ultra work out for
// every pixel and every light. setLow() must run before the world is built.
import * as THREE from 'three';
// lights that are off, or too far away to reach, are skipped instead of worked out for every pixel
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replaceAll('RE_Direct( directLight', 'if ( directLight.visible ) RE_Direct( directLight');
// on: plain matt materials. lite (medium and high): no sheen or clear coat, which only show close up. Both are fixed when the page loads.
export const LOW = { on: false, lite: false };
export const setLow = (on, lite = on) => { LOW.on = on; LOW.lite = lite; };
const plain = (o) => { const p = { ...o }; if (o.clearcoat > 0.3 && o.roughness != null) p.roughness = Math.max(0.12, o.roughness * 0.75); if (o.sheen && o.color != null) p.color = new THREE.Color(o.color).lerp(new THREE.Color(o.sheenColor ?? 0xffffff), 0.08 * o.sheen); for (const k of ['sheen', 'sheenRoughness', 'sheenColor', 'clearcoat', 'clearcoatRoughness', 'ior', 'iridescence', 'specularIntensity', 'specularColor']) delete p[k]; return new THREE.MeshStandardMaterial(p); };
export const leafy = (o) => (LOW.lite ? matt(o) : new THREE.MeshStandardMaterial(o)); // grass and leaves
const ONLY = ['roughness', 'metalness', 'roughnessMap', 'metalnessMap', 'envMapIntensity', 'sheen', 'sheenRoughness', 'sheenColor', 'clearcoat', 'clearcoatRoughness', 'ior', 'iridescence', 'specularIntensity', 'specularColor'];
// cloth and skin keep a little of the lighter tone their sheen gave them
function matt(o) { const p = { ...o }; if (o.sheen && o.color != null) p.color = new THREE.Color(o.color).lerp(new THREE.Color(o.sheenColor ?? 0xffffff), 0.12 * o.sheen); for (const k of ONLY) delete p[k]; return new THREE.MeshLambertMaterial(p); }
export const standard = (o = {}) => (LOW.on ? matt(o) : new THREE.MeshStandardMaterial(o));
export const physical = (o = {}) => (LOW.on ? matt(o) : LOW.lite ? plain(o) : new THREE.MeshPhysicalMaterial(o));
// water and ice are nothing without their shine
export const shiny = (o) => new THREE.MeshStandardMaterial(Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith('clearcoat'))));
export const gloss = (o) => (LOW.on ? shiny(o) : LOW.lite ? plain(o) : new THREE.MeshPhysicalMaterial(o));
