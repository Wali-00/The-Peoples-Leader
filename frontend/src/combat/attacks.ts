import type { ClipName } from '../engine/AssetLoader';

export type AttackName = 'jab' | 'cross' | 'hook' | 'kick';

/** Where the hit lands decides how the target reacts. */
export type HitReaction = 'head' | 'stomach' | 'knockdown';

export interface AttackInfo {
  clip: ClipName;
  /** Life taken from the target. */
  damage: number;
  /** How far it reaches, in metres (body centre to body centre). */
  range: number;
  /** The distance at which the fist or foot really touches him. */
  contact: number;
  /** Seconds into the animation (at normal speed) when the fist/foot lands. */
  hitTime: number;
  reaction: HitReaction;
}

/** Animations play this much faster in fights, so punches feel snappy. */
export const ATTACK_SPEED = 1.5;

/** Seconds (real time) after the hit before the attacker can act again. */
export const RECOVER_TIME = 0.28;

/** Blocking from the front lets only this part of the damage through. */
export const BLOCK_FACTOR = 0.2;

/** Seconds after the hit until the next blow of a combo begins, and until that one lands. */
export const COMBO = { recover: 0.13, lands: 0.5 };

/** Three punches and a kick; MouseFight says which one comes. hitTime values were measured from the Mixamo files. */
export const ATTACKS: Record<AttackName, AttackInfo> = {
  jab:   { clip: 'jab',   damage: 7,  range: 1.35, contact: 0.82, hitTime: 0.37, reaction: 'head' },
  cross: { clip: 'cross', damage: 11, range: 1.35, contact: 0.82, hitTime: 1.13, reaction: 'stomach' },
  hook:  { clip: 'hook',  damage: 15, range: 1.25, contact: 0.78, hitTime: 1.13, reaction: 'head' },
  kick:  { clip: 'kick',  damage: 20, range: 1.6, contact: 0.95,  hitTime: 1.07, reaction: 'knockdown' },
};
