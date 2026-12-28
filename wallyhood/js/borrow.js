// The neighbours borrow Wally's recordings, at a pitch of their own, until somebody records them. A line that has no recording is
// swapped for one of Wally's that does the same job; where none does, it keeps its words and is only shown in a bubble.
import { SAY, REPLY, OWN, ONCE, RAIN } from './data.js';
export const PITCH = { tam: 0.86, grimm: 0.79, dario: 1.09, priya: 1.15, morag: 1.21, senga: 1.33 }; // speed goes with it: Tam is slow, Senga never stops
const small = [...SAY.chat, ...SAY.moan, ...SAY.gossip], JOB = new Map(), set = (list, pool) => list.forEach((t) => JOB.set(t, pool));
for (const k in OWN) set(OWN[k], small); set(REPLY.chat, small); set(REPLY.gossip, SAY.gossip); set(REPLY.moan, SAY.moan); set(REPLY.joke, SAY.joke); set(REPLY.brag, SAY.brag); set(REPLY.deep, SAY.deep); set(REPLY.flirt, SAY.flirt); set(REPLY.slag, SAY.slag);
set(SAY.greet, [SAY.chat[1], RAIN[0], SAY.moan[0]]); set(SAY.bad, SAY.slag); set([ONCE.duvet, ONCE.enough, ONCE.sentoff], SAY.slag); set([ONCE.home, ONCE.party], SAY.tired.slice(0, 3));
set(OWN.grimm, [...SAY.brag, ...SAY.deep]);
export const covered = (text) => JOB.has(text); // one of Wally's lines can stand in for it
const last = [];
// has(text): is there a recording of Wally saying it? Returns the words to use, or null for "show it, but nobody speaks"
export function borrow(text, has) { if (has(text)) return text; const pool = (JOB.get(text) || []).filter(has), fresh = pool.filter((t) => !last.includes(t)), t = (fresh.length ? fresh : pool)[Math.floor(Math.random() * (fresh.length || pool.length))]; if (!t) return null; heard(t); return t; }
export function heard(t) { last.push(t); if (last.length > 7) last.shift(); } // so nobody says what has just been said
