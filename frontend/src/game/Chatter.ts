import * as THREE from "three";
import type { Character } from "../entities/Character";
import { Face, type Mood, Murmur } from "../entities/Face";
import { Gestures } from "./Gestures";
import type { Standing } from "./villagers";

/** People this near to each other who can see each other talk, in metres. */
const TALKING = 2.05;
/** Who sits beside somebody talks to him too. */
const BESIDE = 1.15;

/** What people talk about: what he feels who speaks, and how the others look. */
const LINES: [speaker: Mood, listener: Mood][] = [
  ["calm", "curious"],
  ["calm", "calm"],
  ["happy", "happy"],
  ["laughing", "laughing"],
  ["curious", "doubtful"],
  ["surprised", "curious"],
  ["worried", "worried"],
  ["sad", "worried"],
  ["angry", "surprised"],
  ["doubtful", "calm"],
  ["scornful", "laughing"],
];
/** Somebody who is alone with his thoughts. */
const ALONE: Mood[] = ["calm", "calm", "happy", "curious", "worried", "doubtful", "sad"];

/** Where the hands of somebody are who only listens. */
type Hands = "loose" | "behind" | "front" | "hip";
const HANDS: Hands[] = ["loose", "loose", "behind", "front", "hip"];

interface Person {
  body: Character;
  face: Face;
  murmur: Murmur;
  gestures: Gestures;
  /** He keeps this place; the others walk, drive or play. */
  stays: boolean;
  seated: boolean;
  /** The one who has most to say. */
  leads: boolean;
  /** He is on his way with Shanto. */
  gone: boolean;
  hands: Hands;
  /** How far the hands are there, 0 to 1. */
  held: number;
  speaking: boolean;
  /** Seconds until something changes for him. */
  left: number;
  /** He looks at somebody else for a moment. */
  away: number;
  nod: number;
}

interface Talk {
  people: Person[];
  speaker: Person | null;
  line: number;
  left: number;
}

const between = (a: number, b: number) => a + Math.random() * (b - a);
const oneOf = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/**
 * Lets the people of the village talk: one speaks and moves his hands, the others look
 * at him, listen and nod; then somebody else has something to say, in another mood.
 */
export class Chatter {
  private readonly people: Person[] = [];
  private readonly talks: Talk[] = [];
  private readonly eyes = new THREE.Vector3();
  private readonly tmp = new THREE.Vector3();

  /** home = what somebody does who keeps his place; null = he moves about. */
  add(body: Character, home: Standing["does"] | null): void {
    this.people.push({
      body,
      face: new Face(body),
      murmur: new Murmur(),
      gestures: new Gestures(body),
      stays: home !== null,
      seated: home === "sits",
      leads: home === "talks",
      gone: false,
      hands: "loose",
      held: 0,
      speaking: false,
      left: between(0, 6),
      away: 0,
      nod: 0,
    });
  }

  /** Somebody who walks about begins to talk, e.g. to a shopkeeper, or stops again. */
  speak(body: Character, on: boolean): void {
    const person = this.people.find((p) => p.body === body);
    if (person) person.speaking = on;
  }

  /**
   * Somebody goes away with Shanto: the others talk on without him. on = false: he is
   * back at his place, and joins them again.
   */
  leave(body: Character, on: boolean): void {
    const person = this.people.find((p) => p.body === body);
    if (!person || person.gone === on) return;
    person.gone = on;
    person.speaking = false;
    person.held = 0;
    for (const talk of this.talks) if (talk.speaker === person) talk.speaker = null;
  }

  /** Finds out who talks to whom. Call once, when everybody is there. */
  begin(): void {
    const free = new Set(this.people.filter(({ stays }) => stays));
    for (const first of free) {
      free.delete(first);
      const people = [first];
      for (const one of people)
        for (const other of free)
          if (this.together(one, other)) {
            free.delete(other);
            people.push(other);
          }
      if (people.length > 1 || first.leads)
        this.talks.push({ people, speaker: null, line: 0, left: between(0.2, 2) });
    }
  }

  private together(a: Person, b: Person): boolean {
    const d = this.tmp.subVectors(b.body.root.position, a.body.root.position);
    const far = Math.hypot(d.x, d.z);
    if (far > TALKING || Math.abs(d.y) > 1) return false;
    if (a.seated && b.seated && far < BESIDE) return true;
    const ahead = (p: Person, s: number) =>
      (s * (Math.sin(p.body.root.rotation.y) * d.x + Math.cos(p.body.root.rotation.y) * d.z)) / far;
    return ahead(a, 1) > 0.15 && ahead(b, -1) > 0.15;
  }

  /** Before the animations. */
  update(dt: number): void {
    for (const talk of this.talks) this.goOn(talk, dt);
    for (const p of this.people) {
      if (!p.gone && this.talks.some(({ people }) => people.includes(p))) continue;
      p.left -= dt;
      if (p.left > 0) continue;
      p.left = between(5, 12);
      p.face.feel(oneOf(ALONE));
      if (p.stays && !p.gone && !p.seated && !p.body.lying) this.wait(p);
    }
  }

  private goOn(talk: Talk, dt: number): void {
    talk.left -= dt;
    if (talk.left > 0) return;
    const people = talk.people.filter(({ gone }) => !gone);
    if (people.length === 0) return;
    if (talk.speaker) {
      // a moment of silence
      talk.speaker.speaking = false;
      if (!talk.speaker.seated) this.wait(talk.speaker);
      talk.speaker = null;
      talk.left = between(0.3, people.length > 1 ? 1.1 : 4);
      return;
    }
    const last = talk.line;
    while (talk.line === last) talk.line = Math.floor(Math.random() * LINES.length);
    const [mood, others] = LINES[talk.line];
    const turns = people.flatMap((p) => (p.leads ? [p, p, p] : [p]));
    const speaker = oneOf(turns);
    talk.speaker = speaker;
    talk.left = between(2.8, 7);
    speaker.speaking = true;
    speaker.face.feel(mood);
    speaker.hands = "loose";
    for (const p of people) {
      if (p === speaker) continue;
      // not everybody agrees
      p.face.feel(Math.random() < 0.7 ? others : oneOf(ALONE));
      if (!p.seated && Math.random() < 0.6) this.wait(p);
    }
  }

  /** He stands and does nothing special. */
  private wait(p: Person): void {
    p.body.setAnimationSpeed(between(0.85, 1.1));
    p.hands = oneOf(HANDS);
  }

  /** After the animations. attention = how much somebody looks at Shanto, 0 to 1. */
  finish(dt: number, attention: Map<Character, number>): void {
    for (const p of this.people) {
      const { body, face } = p;
      if (body.resting || body.detail === "far") continue;
      const voice = p.speaking ? p.murmur.next(dt) : null;
      const noticed = attention.get(body) ?? 0;
      if (body.detail === "near") {
        if (!p.seated && !p.gone) p.gestures.update(dt, voice?.open ?? null, face.mood);
        this.lookAtOthers(p, dt, 1 - noticed);
        this.hold(p, dt);
        this.nodding(p, dt, voice?.open ?? 0);
        // a friendly face for Shanto
        if (noticed > 0.6 && !p.speaking && face.mood === "calm") face.feel("happy");
      }
      face.update(dt, voice);
    }
  }

  /** Listeners look at the one who speaks, he looks from one to the other. */
  private lookAtOthers(p: Person, dt: number, weight: number): void {
    const talk = this.talks.find(({ people }) => people.includes(p));
    if (!talk || p.gone) return;
    const others = talk.people.filter((o) => o !== p && !o.gone);
    if (others.length === 0) return;
    const { speaker } = talk;
    const to =
      speaker && speaker !== p
        ? speaker
        : others[Math.floor(talk.left * 0.45 + 9) % others.length];
    // now and then the eyes go somewhere else
    p.away -= dt;
    if (p.away < -between(3, 9)) p.away = between(0.5, 1.4);
    const { root, pose } = p.body;
    to.body.pose.worldPosition("Head", this.eyes);
    this.eyes.y += 0.06;
    pose.lookAt(this.eyes, root.rotation.y, weight * (p.away > 0 ? 0.3 : 0.8));
  }

  /** Who listens nods; who speaks moves his head with his words. */
  private nodding(p: Person, dt: number, open: number): void {
    if (p.speaking) {
      p.nod = THREE.MathUtils.damp(p.nod, open * 0.12, 9, dt);
      p.body.pose.nod(p.nod - 0.03);
      return;
    }
    p.nod -= dt;
    if (p.nod < -between(2.5, 7)) p.nod = 0.9;
    if (p.nod > 0) p.body.pose.nod(Math.sin(p.nod * 14) * 0.09 * Math.min(1, p.nod * 3));
  }

  /** Hands behind the back, folded in front, or one on the hip. */
  private hold(p: Person, dt: number): void {
    const quiet = p.stays && !p.gone && !p.seated && !p.speaking && !p.gestures.active;
    p.held = THREE.MathUtils.damp(p.held, quiet && p.hands !== "loose" ? 1 : 0, 4, dt);
    if (p.held < 0.02) return;
    const { pose, root } = p.body;
    root.updateMatrixWorld(true);
    const { y } = root.rotation;
    const ahead = new THREE.Vector3(Math.sin(y), 0, Math.cos(y));
    const left = new THREE.Vector3(ahead.z, 0, -ahead.x);
    const hips = pose.worldPosition("Hips", this.tmp);
    const mix = (out: number, up: number, front: number) =>
      new THREE.Vector3(0, up, 0).addScaledVector(left, out).addScaledVector(ahead, front);
    for (const [side, s] of [
      ["Left", 1],
      ["Right", -1],
    ] as const) {
      if (p.hands === "hip") {
        if (s === 1) continue;
        pose.reach(side, mix(s * 0.215, 0.1, 0.05).add(hips), mix(s, -0.1, -0.45).normalize(), p.held);
        pose.aimHand(side, { fingers: mix(-s * 0.35, -0.55, 0.75).normalize(), palm: mix(-s, -0.1, -0.35).normalize() }, p.held);
      } else if (p.hands === "behind") {
        pose.reach(side, mix(s * 0.09, 0.05 + s * 0.015, -0.19).add(hips), mix(s, -0.2, -0.6).normalize(), p.held);
        pose.aimHand(side, { fingers: mix(-s, -0.35, 0).normalize(), palm: mix(0, 0, -1) }, p.held);
      } else {
        pose.reach(side, mix(s * 0.09, 0.02 + s * 0.012, 0.215).add(hips), mix(s, -0.45, -0.35).normalize(), p.held);
        pose.aimHand(side, { fingers: mix(-s, -0.4, 0.12).normalize(), palm: mix(0, 0, -1) }, p.held);
      }
      pose.curlFingers(side, 0.35, p.held);
    }
  }
}
