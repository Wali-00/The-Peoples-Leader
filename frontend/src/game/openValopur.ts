import * as THREE from "three";
import type { Game } from "../engine/Game";
import { BedsideShoes } from "./BedsideShoes";
import { HeroClothes } from "../entities/HeroClothes";
import { HeroLook } from "../entities/HeroLook";
import { Player } from "../entities/Player";
import { useUi } from "../ui/uiStore";
import { Bicycle } from "../world/valopur/Bicycle";
import { SHANTO_BED, SHANTO_CYCLE } from "../world/valopur/places";
import { ValopurWorld } from "../world/valopur/ValopurWorld";
import { FalsePosters } from "../world/props/FalsePoster";
import { Barber } from "./Barber";
import { ClothVisit } from "./ClothVisit";
import { Cycling } from "./Cycling";
import { Resting } from "./Resting";
import { SalonVisit } from "./SalonVisit";
import { ShoeVisit } from "./ShoeVisit";
import { HASEM, JOYNAL, Shopkeeper } from "./Shopkeeper";
import { TeaVisit } from "./TeaVisit";
import type { VisitView } from "./ShopVisit";
import { Townsfolk } from "./Townsfolk";
import { VillageLife, VillageScreen } from "./VillageLife";
import { VillageSound } from "./VillageSound";
import { useHero } from "./heroStore";
import { useMissions } from "./missionStore";
import { BazaarMission } from "./missions/BazaarMission";
import { Family } from "./missions/Family";
import { FreshMission } from "./missions/FreshMission";
import { LandMission } from "./missions/LandMission";
import { MeetingMission } from "./missions/MeetingMission";
import { NightMission } from "./missions/NightMission";
import { PapersMission } from "./missions/PapersMission";
import { PeaceMission } from "./missions/PeaceMission";
import { PollMission } from "./missions/PollMission";
import { PosterMission } from "./missions/PosterMission";
import { ReliefMission } from "./missions/ReliefMission";
import { RoofMission } from "./missions/RoofMission";
import { SirMission } from "./missions/SirMission";
import { StormMission } from "./missions/StormMission";
import { TraitorMission } from "./missions/TraitorMission";
import { BribeMission } from "./missions/BribeMission";
import { DamMission } from "./missions/DamMission";
import { BigVoteMission } from "./missions/BigVoteMission";
import { LeaderMission } from "./missions/LeaderMission";
import { FileMission } from "./missions/FileMission";
import { ChoiceMission } from "./missions/ChoiceMission";
import { VoteMission } from "./missions/VoteMission";
import { POSTER_SITES } from "./missions/posterSites";

/**
 * Fills an empty game with ভালোপুর and its people, and lets the player walk.
 * Shanto lies in his bed at home and wakes up.
 * progress = how far the last step is (0..1): everything goes to the graphics card.
 */
export async function openValopur(
  game: Game,
  show: (view: VisitView) => void,
  progress: (part: number) => void = () => {},
): Promise<{ life: VillageLife; world: ValopurWorld }> {
  game.chapter = 2;
  const world = await game.loadWorld(ValopurWorld.create);
  const save = useUi.getState().pendingSave;
  if (save) {
    game.loadSaveState(save);
    if (save.hero) useHero.getState().restore(save.hero);
    // the server knows only the number of the mission
    useMissions.getState().restore(save.missions ?? { now: save.mission - 1, shown: true });
  }
  const hero = new Player({
    model: "shanto",
    name: "Shanto",
    height: 1.77,
    maxHealth: 100,
    death: "front",
    position: new THREE.Vector3(SHANTO_BED[0], 0, SHANTO_BED[1]),
  });
  const barber = new Barber();
  const hasem = new Shopkeeper(HASEM, world.cloth);
  const joynal = new Shopkeeper(JOYNAL, world.shoes);
  const [folk] = await Promise.all([
    Townsfolk.gather(game, world),
    game.addCharacter(barber.body),
    game.addCharacter(hasem.body),
    game.addCharacter(joynal.body),
    game.addPlayer(hero, ["sit", "swim", "tread", "pickup", "crouch", "death_backward"]),
  ]);
  world.animals.people = folk.people;
  const bike = new Bicycle(world.surfaces);
  const [bx, bz, turn] = SHANTO_CYCLE;
  bike.root.position.set(bx, world.ground(bx, bz), bz);
  bike.root.rotation.y = turn;
  bike.root.userData.moves = true;
  game.scene.add(bike.root);
  game.world.addObstacle(bike);
  barber.equip();
  game.scene.add(barber.bits);
  const [look, clothes] = await Promise.all([
    HeroLook.dress(hero),
    HeroClothes.dress(hero),
  ]);
  // from here on everybody has his own copy of his materials
  for (const { root } of [hero, barber.body, hasem.body, joynal.body])
    world.air.follow(root);
  const state = useHero.getState();
  await Promise.all([look.prepare(), clothes.prepare()]);
  await Promise.all([look.show(state.look), clothes.show(state.wears)]);
  game.extraState = () => ({
    mission: useMissions.getState().now + 1,
    hero: useHero.getState().toSave(),
    missions: useMissions.getState().toSave(),
  });
  const nightThings = NightMission.prepare(game, world);
  const [things, letter, landThings, bazaarThings, meetingThings, reliefThings] = await Promise.all([
    PapersMission.prepare(game, world),
    FreshMission.prepare(game, world),
    LandMission.prepare(game, world),
    BazaarMission.prepare(game, world, nightThings.camera),
    MeetingMission.prepare(game, world, nightThings.fire),
    ReliefMission.prepare(game, world, hero),
  ]);
  const stormThings = StormMission.prepare(game, world, nightThings.fire);
  const posters = await FalsePosters.print(POSTER_SITES.map(({ pasted }) => pasted));
  const roofThings = RoofMission.prepare(game, world, bazaarThings.money, posters);
  const posterThings = await PosterMission.prepare(game, world, posters);
  const traitorThings = TraitorMission.prepare(game, world);
  const peaceThings = PeaceMission.prepare(game, world);
  const pen = SirMission.prepare(game, world);
  const pollThings = PollMission.prepare(game, world);
  const voteThings = await VoteMission.prepare(game, world);
  const choiceThings = await ChoiceMission.prepare(game, world);
  const bribeThings = await BribeMission.prepare(game, world);
  const riverDam = DamMission.prepare(game, world);
  const fileThings = FileMission.prepare(game, world, reliefThings.van);
  const endThings = LeaderMission.prepare(game, world, nightThings.camera);
  // everybody can also be lit by the lamps of the night
  world.lightBy(game.scene);
  await game.warmUp(progress);
  const screen = new VillageScreen(show);
  const rest = new Resting(
    game,
    hero,
    folk,
    world.rests,
    screen,
    new BedsideShoes(game.scene, clothes),
  );
  const land = {
    ground: (x: number, z: number, feet: number) => world.ground(x, z, feet),
    depth: (x: number, z: number) => world.depth(x, z),
    get surface() {
      return world.surface;
    },
    ripple: (x: number, z: number, strength: number) => world.ripple(x, z, strength),
    rolls: (x: number, z: number) => world.rolls(x, z),
    closed: (x: number, z: number) => world.indoors(x, z),
    onRoad: (z: number) => world.onRoad(z),
    get flooded() {
      return world.tempest.on;
    },
    dust: (x: number, z: number, strength: number) => {
      if (world.dusty(x, z)) world.dust.puff(x, z, strength);
    },
  };
  const cycling = new Cycling(game, hero, bike, land, folk, screen);
  folk.parked = [cycling.middle, reliefThings.van.root.position, roofThings.van.root.position, pollThings.van.root.position];
  const sound = new VillageSound(world.animals, (x, z) => world.indoors(x, z), () => world.tempest.on);
  const family = new Family(folk);
  const shops = {
    salon: new SalonVisit(game, hero, look, barber, screen),
    cloth: new ClothVisit(game, hero, clothes, hasem, world.cloth, screen),
    shoes: new ShoeVisit(game, hero, clothes, joynal, world.shoes, screen),
    tea: new TeaVisit(game, hero, screen),
  };
  const papers = new PapersMission(game, hero, folk, family, things, screen);
  const fresh = new FreshMission(game, hero, folk, family, letter, screen, rest, shops);
  const field = new LandMission(game, hero, folk, world, landThings, screen);
  const night = new NightMission(game, hero, folk, family, world, nightThings, screen, rest, cycling);
  const bazaar = new BazaarMission(game, hero, folk, family, world, bazaarThings, screen, rest);
  const meeting = new MeetingMission(
    game, hero, folk, family, world, meetingThings, nightThings.camera, screen, rest, cycling,
  );
  const relief = new ReliefMission(
    game, hero, folk, family, world, reliefThings, nightThings.camera, screen, rest, cycling,
  );
  const storm = new StormMission(game, hero, folk, family, world, stormThings, screen, cycling);
  const roof = new RoofMission(game, hero, folk, family, world, roofThings, screen, cycling, land);
  const poster = new PosterMission(
    game, hero, folk, family, world, posterThings, nightThings.camera, screen, rest, cycling,
  );
  const traitor = new TraitorMission(game, hero, folk, family, world, traitorThings, screen, cycling);
  const peace = new PeaceMission(game, hero, folk, family, world, peaceThings, screen, rest, cycling);
  const sir = new SirMission(game, hero, folk, world, pen, bazaarThings.money, screen, cycling);
  const poll = new PollMission(game, hero, folk, world, pollThings, screen, cycling, land);
  const vote = new VoteMission(game, hero, folk, family, world, voteThings, screen, rest, cycling);
  const choice = new ChoiceMission(game, hero, folk, world, choiceThings, reliefThings.van, screen, cycling);
  const bribe = new BribeMission(
    game, hero, folk, family, world, bribeThings, choiceThings.site, reliefThings.van, nightThings.camera, screen, cycling,
  );
  const dam = new DamMission(game, hero, folk, family, world, riverDam, nightThings.fire, screen, rest, cycling);
  const file = new FileMission(
    game, hero, folk, family, world, fileThings, reliefThings.van, screen, rest, cycling,
  );
  const bigVote = new BigVoteMission(
    game, hero, folk, family, world,
    { ...voteThings, phone: traitorThings.phone, camera: nightThings.camera, fire: nightThings.fire, van: reliefThings.van },
    screen, cycling, land,
  );
  const leader = new LeaderMission(
    game, hero, folk, family, world, endThings,
    {
      camera: nightThings.camera,
      fire: nightThings.fire,
      van: reliefThings.van,
      light: { key: stormThings.key, tempest: world.tempest, lantern: stormThings.lantern },
    },
    screen, rest, cycling,
  );
  night.morning = () => bazaar.load();
  meeting.morning = () => relief.load();
  const later = [bazaar, relief, roof, poster, traitor, peace, sir, poll, vote, choice, bribe, dam, file, bigVote, leader];
  await Promise.all([night.load(), ...later.map((mission) => mission.resume())]);
  const awake = await storm.resume();
  const missions = [papers, fresh, field, night, bazaar, meeting, relief, storm, roof, poster, traitor, peace, sir, poll, vote, choice, bribe, dam, file, bigVote, leader];
  const life = new VillageLife(hero, folk, screen, rest, cycling, sound, missions, shops);
  const [x, z] = SHANTO_BED;
  const bed = world.rests.find(({ at }) => Math.hypot(at.x - x, at.z - z) < 0.6);
  if (awake) {
    const [ax, az, turned] = awake.hero;
    hero.root.position.set(ax, game.groundAt(ax, az), az);
    hero.root.rotation.y = turned;
    cycling.parkAt(...awake.cycle);
    game.cameraRig.height = hero.eyeHeight;
    game.cameraBehindHero();
  } else if (bed) rest.begin(bed);
  game.director = life;
  return { life, world };
}
