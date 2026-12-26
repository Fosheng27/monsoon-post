// Builds the whole archipelago in the right order: land, roads, places, then plants around them.
import { buildFishingTown } from '../places/fishingTown.js';
import { buildHarbourYard } from '../places/harbourYard.js';
import { Landmarks } from '../places/landmarks.js';
import { Lighthouses } from '../places/lighthouses.js';
import { buildBoostPads } from '../places/boostPads.js';
import { buildRamps } from '../places/ramps.js';
import { buildShortcutSigns } from '../places/shortcutSigns.js';
import { buildRoadside } from '../places/roadside.js';
import { TownSpirit } from '../places/townSpirit.js';
import { buildWaysideStops } from '../places/waysideStops.js';
import { Discoveries } from '../quests/discoveries.js';
import { GlassFloats } from '../quests/glassFloats.js';
import { buildLookouts } from '../quests/surpriseLookouts.js';
import { CollisionWorld } from './collisionWorld.js';
import { Grass } from './grass.js';
import { GroundDecals } from './groundDecals.js';
import { GroundPaint } from './groundPaint.js';
import { HeightField } from './heightField.js';
import { levelLighthouseSites, rawHeight } from './islandShape.js';
import { buildRoadMeshes } from './roadMesh.js';
import { RoadNetwork } from './roadNetwork.js';
import { SeaLanes } from './seaLanes.js';
import { TerrainMesh } from './terrainMesh.js';
import { RoadsideFields } from '../places/roadsideFields.js';
import { Vegetation } from './vegetation.js';
import { Water } from './water.js';

export function buildIslandWorld(scene) {
  const field = new HeightField(rawHeight);
  levelLighthouseSites(field);
  const roads = new RoadNetwork(field);
  const paint = new GroundPaint(field, roads);
  const collision = new CollisionWorld(field, roads);
  const world = { scene, field, roads, paint, collision, spots: {}, docks: [], moorings: [], farHidden: [], footprints: [], lamps: [] };
  buildRamps(world);
  world.boostPads = buildBoostPads(world);
  buildShortcutSigns(world);
  world.landmarks = new Landmarks(world);
  world.lighthouses = new Lighthouses(world);
  buildFishingTown(world);
  buildHarbourYard(world);
  buildWaysideStops(world);
  world.discoveries = new Discoveries(world);
  world.floats = new GlassFloats(world);
  for (const [x, z, half, turn, y] of roads.highRails()) collision.addWall(x, z, 0.12, half, turn, y - 0.3, y + 1.1);
  buildLookouts(world);
  for (const d of world.docks) d.byRoad = roads.nearestAnywhere(d.headX, d.headZ).distance < 150;
  world.fields = new RoadsideFields(world);
  buildRoadside(world);
  world.spirit = new TownSpirit(world);
  world.decals = new GroundDecals(world);
  world.seaLanes = new SeaLanes(field);
  world.vegetation = new Vegetation(field, roads, collision);
  world.terrain = new TerrainMesh(field, paint);
  world.water = new Water(field, paint);
  world.grass = new Grass(paint);
  const roadMeshes = buildRoadMeshes(roads, field);
  world.roadMeshes = roadMeshes;
  scene.add(world.terrain.group, roadMeshes, world.vegetation.group, world.water.mesh, world.grass.mesh);
  for (const group of [world.terrain.group, roadMeshes, world.vegetation.group]) freeze(group);
  return world;
}

/** Thousands of tiles and trees never move: work out their placement once instead of every frame. */
function freeze(group) {
  group.updateMatrixWorld(true);
  group.updateMatrixWorld = () => {};
}
