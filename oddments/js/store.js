// What is remembered on this device
import { cleanLevel } from './format.js';
const KEY = 'oddments'; let d; try { d = JSON.parse(localStorage.getItem(KEY)); } catch { /* nothing kept */ }
export const save = { best: {}, mine: [], hat: 'none', scarf: 0, mute: false, fancy: true, ...(d && typeof d === 'object' ? d : {}) };
if (!save.best || typeof save.best !== 'object') save.best = {}; save.scarf = Math.abs(Math.round(+save.scarf || 0)) % 8;
save.mine = (Array.isArray(save.mine) ? save.mine : []).map((l) => { try { return cleanLevel(l); } catch { return null; } }).filter(Boolean);
export function keep() { try { localStorage.setItem(KEY, JSON.stringify(save)); return true; } catch { return false; } }
export const marbles = () => Object.values(save.best).reduce((n, b) => n + (+b.got || 0), 0);
