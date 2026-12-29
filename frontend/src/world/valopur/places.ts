import type { Point } from "./plan";

/** Buildings that Blender has made: files in public/models/places. */
export type BuildingName =
  | "mosque"
  | "temple"
  | "health"
  | "parishad"
  | "school"
  | "school2"
  | "minar"
  | "home"
  | "mitu"
  | "dalan"
  | "khor"
  | "hut"
  | "mud";

/** Where a building stands. turns: 0 its front looks south, 1 east, 2 north, 3 west. */
export interface Site {
  model: BuildingName;
  at: Point;
  turns?: 0 | 1 | 2 | 3;
  /** Colour of its roof on the map. */
  roof: string;
  /** The same model with other colours: a tint for its tin and its walls. */
  tint?: { tin?: string; plaster?: string };
  /** At night somebody is still awake here and the lamps burn. */
  awake?: boolean;
}

const HUT = "#c9a58c";
const MUD = "#b5765a";
const STRAW = "#d8bd7c";

export const SITES: Site[] = [
  { model: "mosque", at: [10.7, 62.5], roof: "#3f9a6b", awake: true },
  { model: "temple", at: [48, -58], roof: "#d8662a", awake: true },
  { model: "health", at: [-64, -14], roof: "#e6ebe2", awake: true },
  { model: "parishad", at: [36, -37.4], roof: "#3f7fc0" },
  { model: "school", at: [-2, -79.6], roof: "#e9cf86" },
  { model: "school2", at: [-24.2, -57.5], roof: "#d9b9a4" },
  { model: "minar", at: [8.6, -35.6], turns: 2, roof: "#d85a48" },
  { model: "home", at: [-8, 42], roof: "#c4695a", awake: true },
  // kitchen and cowshed of Shanto's home
  { model: "mud", at: [-17, 54], turns: 1, roof: MUD },
  { model: "hut", at: [1, 53.5], turns: 3, roof: HUT },
  // Mitu's home at the lane behind the bazaar, and the brick house of the headman
  { model: "mitu", at: [-44.5, 25.8], turns: 3, roof: "#4f8f6d", awake: true },
  { model: "dalan", at: [3.6, 28.6], turns: 1, roof: "#d9b25e", awake: true },
  // the western hamlet
  { model: "hut", at: [-100.5, -60.5], turns: 1, roof: HUT, awake: true },
  { model: "mud", at: [-100.5, -49.2], turns: 1, roof: MUD },
  { model: "hut", at: [-78, -62], roof: HUT, awake: true },
  { model: "mud", at: [-66, -62], roof: MUD, awake: true },
  { model: "hut", at: [-72, -47.4], turns: 2, roof: HUT },
  { model: "hut", at: [-89, -61.5], roof: "#8fb0a0", tint: { tin: "#a9cbb4" } },
  // the southern hamlet
  { model: "mud", at: [-40, 38.6], roof: MUD, awake: true },
  { model: "hut", at: [-74.4, 38], turns: 1, roof: HUT, awake: true },
  { model: "mud", at: [-94, 41.6], roof: MUD },
  { model: "hut", at: [-64, 68], turns: 2, roof: HUT, awake: true },
  { model: "mud", at: [-29, 70], turns: 2, roof: MUD },
  { model: "khor", at: [-98.5, 62.5], turns: 2, roof: STRAW },
  { model: "hut", at: [-46.5, 62.6], turns: 2, roof: "#d8a07c", tint: { tin: "#ffc79c" } },
  // beyond the bridge, and the fishermen at the river
  { model: "hut", at: [112, 17.6], roof: HUT, awake: true },
  { model: "hut", at: [48, -87], roof: HUT, awake: true },
  { model: "mud", at: [50, -107], roof: MUD },
  { model: "khor", at: [129.5, 23], roof: STRAW },
  // an old store at the river that nobody uses any more
  { model: "hut", at: [59.5, -88.4], roof: "#8a6a52", tint: { tin: "#c9b3a2" } },
  // Rahim lives beside his fields
  { model: "khor", at: [37.5, -125], turns: 3, roof: STRAW },
];

/** The bed in which Shanto wakes up when the game begins. */
export const SHANTO_BED: Point = [-11.9, 40.25];
/** His bicycle stands in the yard: place of the hind wheel, and the way it looks. */
export const SHANTO_CYCLE: [x: number, z: number, turn: number] = [-3.4, 47.2, 0.75];

/** Places with a name, for the map and the way there. door = where one arrives. */
export interface Landmark {
  id: string;
  name: string;
  /** Picture on the round map. */
  icon: string;
  door: Point;
  /** Where its name stands on the big map, if not at the door. */
  label?: Point;
}

export const LANDMARKS: Landmark[] = [
  { id: "salon", name: "সেলুন", icon: "✂️", door: [0.4, 4.6], label: [4, 13] },
  { id: "cloth", name: "আশা বস্ত্রালয়", icon: "👕", door: [-9.6, 4.6], label: [-20, -4] },
  { id: "shoes", name: "জয়নাল সু স্টোর", icon: "👟", door: [-18.5, 4.6], label: [-47, 13] },
  { id: "market", name: "সবজি বাজার", icon: "🥬", door: [-11.5, -16.8], label: [-26, -21] },
  { id: "tea", name: "চা ঘর", icon: "☕", door: [24.7, 3.4], label: [26, -4] },
  { id: "press", name: "ছাপাখানা", icon: "🖨️", door: [38.8, 4.2], label: [50, -7] },
  { id: "school", name: "ভালোপুর উচ্চ বিদ্যালয়", icon: "🏫", door: [12.5, -52], label: [-4, -76] },
  { id: "health", name: "স্বাস্থ্য কেন্দ্র", icon: "🏥", door: [-64, -1], label: [-70, -8] },
  { id: "parishad", name: "ইউনিয়ন পরিষদ", icon: "🏛️", door: [36, -28], label: [47, -27] },
  { id: "mosque", name: "জামে মসজিদ", icon: "🕌", door: [18.4, 62.5], label: [26, 66] },
  { id: "temple", name: "শিব মন্দির", icon: "🛕", door: [48, -48.4], label: [52, -62] },
  { id: "home", name: "শান্তর বাড়ি", icon: "🏠", door: [-8, 48.6] },
  { id: "mitu", name: "মিতুর বাড়ি", icon: "🏡", door: [-52, 25.4], label: [-46, 29] },
  { id: "headman", name: "মাতব্বর বাড়ি", icon: "🏘️", door: [11, 28.6], label: [-2, 27] },
  { id: "rahim", name: "রহিম চাচার বাড়ি", icon: "🌾", door: [31.5, -125], label: [44, -131] },
  { id: "pond", name: "পুকুর ঘাট", icon: "🐟", door: [51, 25.5] },
  { id: "ghat", name: "নৌকা ঘাট", icon: "⛵", door: [83, -50], label: [92, -44] },
];
