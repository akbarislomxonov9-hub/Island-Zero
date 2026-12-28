import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { AudioEngine } from '../audio/audioEngine';
import {
  CLUE_TEXTS,
  ISLAND_RADIUS,
  ITEMS,
  LAKE_CENTER,
  LAKE_RADIUS,
  LAKE_WATER_LEVEL,
  MAP_EXPLORE_GRID,
  QUESTS,
  UI_TEXT,
  WATER_LEVEL,
} from '../data';
import { createLivingWorldSystem, type LivingWorldSystem } from '../environment/livingWorld';
import { createWaterSystem, type WaterSystem } from '../environment/water';
import { createEnvironmentSystem, type EnvironmentSystem } from '../environment/weatherAndTime';
import { createCharacter, type RiggedCharacter } from '../player/character';
import { saveGame } from '../save/saveSystem';
import {
  DISCOVERIES,
  PUZZLE_TITLES,
  STORY_LANDMARKS,
} from '../story/storyData';
import { createStoryWorldSystem, type StoryWorldSystem } from '../story/storyWorld';
import type {
  BuildingType,
  CharacterAnimState,
  CharacterCustomization,
  GameMode,
  GameSettings,
  InteractPrompt,
  ItemId,
  PlacedBuilding,
  PlayerStats,
  PuzzleId,
  RegionId,
  SaveData,
  WeatherType,
  WorldEventType,
} from '../types';
import { createWildlifeSystem, type WildlifeSystem } from '../wildlife/animals';
import { buildBuildingMesh, buildWorldProps, type WorldPropsResult } from '../world/props';
import { applyBuildingCustomization, disposeObject3D } from '../buildings/buildingMeshes';
import { BUILDING_CATALOG, canAffordBuilding } from '../buildings/buildingDatabase';
import { CollectEffectsSystem } from '../resources/collectEffects';
import { canConsumeItem } from '../items/itemDatabase';
import { SURVIVAL_CONFIG, tickSurvival } from '../survival/survivalConfig';
import type { BuildingCustomization, DroppedItem } from '../types';
import {
  BEACH_SPAWN,
  buildDistantMountains,
  buildTerrainMesh,
  getRegionAt,
  getSurfaceType,
  getSurfaceWaterLevel,
  getTerrainHeight,
} from '../world/terrain';
import { mpClient } from '../multiplayer/mpClient';
import { RemotePlayersSystem } from '../multiplayer/remotePlayers';
import { progressionClient } from '../progression/progressionClient';
import { createBoatMesh, type BoatMeshHandle } from '../expansion/boatMeshes';
import {
  BOAT_DEFS,
  EXPANSION_RESOURCES,
  getIslandById,
  TRAVEL_TIPS_UZ,
  UNDERWATER_SITES,
} from '../expansion/expansionData';
import type { UnderwaterSiteId, WorldZoneId } from '../expansion/expansionTypes';
import { buildIslandScene, type IslandSceneHandle } from '../expansion/islandScenes';
import { useExpansionStore } from '../../stores/expansionStore';
import { useGameStore } from '../../stores/gameStore';
import { useMpStore } from '../../stores/mpStore';
import { useProgressionStore } from '../../stores/progressionStore';

const WEATHERS: WeatherType[] = ['sunny', 'cloudy', 'rainy', 'post_rain', 'sunny', 'foggy', 'cloudy'];

const SPECIES_NAMES: Record<string, Record<'uz' | 'en', string>> = {
  bird: { uz: 'Tropik qush', en: 'Tropical bird' },
  rare_bird: { uz: 'Noyob jungli qushi', en: 'Rare jungle bird' },
  butterfly: { uz: 'Kapalak', en: 'Butterfly' },
  rare_butterfly: { uz: 'Moviy kapalak', en: 'Blue morpho butterfly' },
  rabbit: { uz: 'Quyon', en: 'Rabbit' },
  turtle: { uz: 'Toshbaqa', en: 'Turtle' },
  crab: { uz: 'Qisqichbaqa', en: 'Crab' },
  fish: { uz: 'Baliq', en: 'Fish' },
};

// Reusable scratch vectors to avoid GC inside loop
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;

  private terrainMesh: THREE.Mesh;
  private distantPeaks: THREE.Group;
  private water: WaterSystem;
  private env: EnvironmentSystem;
  private livingWorld: LivingWorldSystem;
  private storyWorld: StoryWorldSystem;
  private wildlife: WildlifeSystem;
  private remotePlayers: RemotePlayersSystem;
  private props: WorldPropsResult;
  private character: RiggedCharacter;
  private audio = new AudioEngine();

  private placedBuildingMeshes = new Map<string, THREE.Group>();
  private buildingPopTimers = new Map<string, number>();
  private droppedItemMeshes = new Map<string, THREE.Group>();
  private collectEffects = new CollectEffectsSystem();
  private buildPreviewMesh: THREE.Group | null = null;
  private buildPreviewType: BuildingType | null = null;
  private buildRotationY = 0;

  // Part 8 — Expanded World, Boats & Underwater runtime state
  private activeZone: WorldZoneId = 'main_island';
  private expansionCache = new Map<WorldZoneId, IslandSceneHandle>();
  private activeExpansionScene: IslandSceneHandle | null = null;
  private activeBoatHandle: BoatMeshHandle | null = null;
  private diveLamp: THREE.PointLight | null = null;
  private boatX = 8;
  private boatZ = 76;
  private boatYaw = 0;
  private boatSpeed = 0;
  private verticalSwimInput: -1 | 0 | 1 = 0;
  private travelTimer: number | null = null;
  private lowOxygenWarnTimer = 0;
  private boatSyncTimer = 0;

  private frameId = 0;
  private isDisposed = false;
  private lastTime = 0;
  private elapsed = 0;
  private hudTimer = 0;
  private autoSaveTimer = 0;
  private stepTimer = 0;
  private weatherTimer = 95;
  private weatherIdx = 0;
  private collectCooldown = 0;
  private warningTimers: Record<keyof PlayerStats, number> = {
    health: 0,
    energy: 0,
    hunger: 0,
    thirst: 0,
    stamina: 0,
  };

  // Player physics state
  private px = BEACH_SPAWN.x;
  private py = 2;
  private pz = BEACH_SPAWN.z;
  private vx = 0;
  private vy = 0;
  private vz = 0;
  private playerYaw = Math.PI;
  private grounded = true;
  private isSwimming = false;
  private landTimer = 0;
  private actionAnimTimer = 0;
  private actionAnimState: CharacterAnimState = 'idle';

  // Camera state
  private camYaw = 0;
  private camPitch = 0.36;
  private camDist = 9.5;
  private menuOrbitAngle = 0.45;
  private introProgress = 0;

  // Game clock & weather
  private timeOfDay = 8.8;
  private day = 1;
  private weather: WeatherType = 'sunny';
  private temperatureC = 26;
  private stats: PlayerStats = { health: 100, energy: 100, hunger: 92, thirst: 90, stamina: 100 };
  private currentRegion: RegionId = 'sunny_beach';
  private currentPrompt: InteractPrompt | null = null;
  private lastPromptTargetId: string | null = null;

  // Inputs
  private keys = new Set<string>();
  private mobileMove = { x: 0, y: 0 };
  private mobileRun = false;
  private isDraggingCamera = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerDownPos = { x: 0, y: 0 };

  constructor(container: HTMLElement) {
    this.container = container;

    // Detect software WebGL strictly for rendering cost tuning (same scene content)
    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    const settings = useGameStore.getState().settings;
    this.applyGraphicsSettings(settings);

    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      56,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.2,
      580
    );

    // Studio procedural environment map for PBR metals & water clarity
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Build 3D world
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.terrainMesh = buildTerrainMesh(maxAniso);
    this.scene.add(this.terrainMesh);

    this.distantPeaks = buildDistantMountains();
    this.scene.add(this.distantPeaks);

    this.water = createWaterSystem();
    this.scene.add(this.water.group);

    this.env = createEnvironmentSystem(this.scene, !this.isSoftwareGl && settings.shadowsEnabled);
    this.scene.add(this.env.group);

    this.props = buildWorldProps();
    this.scene.add(this.props.staticGroup);

    this.livingWorld = createLivingWorldSystem();
    this.scene.add(this.livingWorld.group);

    this.storyWorld = createStoryWorldSystem();
    this.scene.add(this.storyWorld.group);

    this.wildlife = createWildlifeSystem();
    this.scene.add(this.wildlife.group);
    this.remotePlayers = new RemotePlayersSystem();
    this.scene.add(this.remotePlayers.group);
    this.scene.add(this.collectEffects.group);

    this.applyGraphicsSettings(settings);

    const customization = useGameStore.getState().customization;
    this.character = createCharacter(customization);
    this.py = Math.max(0.2, getTerrainHeight(this.px, this.pz));
    this.character.root.position.set(this.px, this.py, this.pz);
    this.character.root.rotation.y = this.playerYaw;
    this.scene.add(this.character.root);

    // Real underwater diving headlamp (activated when player crafts underwater_light)
    this.diveLamp = new THREE.PointLight('#7dd3fc', 0, 26);
    this.diveLamp.position.set(0, 1.5, 0.9);
    this.character.root.add(this.diveLamp);

    // Spawn the player's real moored boat waiting along Sunny Beach
    this.refreshMooredBoat();

    this.audio.applySettings(settings);

    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>).__ISLAND_ZERO_DEBUG__ = {
        setWeather: (w: WeatherType) => {
          this.weather = w;
          this.weatherTimer = 180;
          this.pushHudSnapshot();
        },
        setTime: (h: number) => {
          this.timeOfDay = ((h % 24) + 24) % 24;
          this.pushHudSnapshot();
        },
      };
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    mpClient.setHooks({
      onWorldEntered: (world) => {
        if (!useMpStore.getState().inMultiplayerWorld) return;
        this.applyMultiplayerWorldState(world.buildings, world.depletedResources);
      },
      onBuildingAdded: (b) => {
        if (!useMpStore.getState().inMultiplayerWorld) return;
        const gs = useGameStore.getState();
        if (gs.buildings.some((it) => it.id === b.id)) return;
        useGameStore.setState((s) => ({ buildings: [...s.buildings, b] }));
        this.spawnBuildingMesh(b, true);
      },
      onBuildingRemoved: (id) => {
        if (!useMpStore.getState().inMultiplayerWorld) return;
        useGameStore.setState((s) => ({ buildings: s.buildings.filter((it) => it.id !== id) }));
        const mesh = this.placedBuildingMeshes.get(id);
        if (mesh) {
          this.scene.remove(mesh);
          disposeObject3D(mesh);
          this.placedBuildingMeshes.delete(id);
        }
      },
      onResourceDepleted: (nodeId, respawnAt) => {
        if (!useMpStore.getState().inMultiplayerWorld) return;
        const node = this.props.resourceNodes.find((n) => n.id === nodeId);
        if (node) {
          node.depleted = true;
          node.respawnAt = respawnAt;
        }
        const m = this.props.resourceMeshes.get(nodeId);
        if (m) m.visible = false;
      },
      onKicked: () => {
        this.remotePlayers.clear();
        useGameStore.getState().setMode('menu');
        useGameStore.getState().setActivePanel('none');
      },
    });

    this.bindEvents();
    this.lastTime = performance.now();
    this.tick();
  }

  public unlockAudio(): void {
    this.audio.unlock();
  }

  public playUiHover(): void {
    this.audio.playHover();
  }

  public playUiClick(): void {
    this.audio.unlock();
    this.audio.playClick();
  }

  public setPaused(paused: boolean): void {
    this.audio.setPaused(paused);
  }

  public applyGraphicsSettings(settings: GameSettings): void {
    const q = settings.graphicsQuality;
    let dprCap = 1.5;
    if (q === 'low') dprCap = 0.8;
    else if (q === 'medium') dprCap = 1.0;
    else if (q === 'high') dprCap = 1.5;
    else if (q === 'ultra') dprCap = 2.0;

    const targetDpr = this.isSoftwareGl
      ? 1
      : Math.min(window.devicePixelRatio || 1, dprCap) * Math.max(0.6, Math.min(1.25, settings.resolutionScale));
    this.renderer.setPixelRatio(targetDpr);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && settings.shadowsEnabled && q !== 'low';
    if (this.env) {
      this.env.sunLight.castShadow = this.renderer.shadowMap.enabled;
      const mapSize = q === 'ultra' ? 2048 : q === 'high' ? 1024 : 512;
      if (this.env.sunLight.shadow.mapSize.x !== mapSize) {
        this.env.sunLight.shadow.mapSize.set(mapSize, mapSize);
        this.env.sunLight.shadow.map?.dispose();
        this.env.sunLight.shadow.map = null;
      }
      this.env.setQuality(settings.weatherQuality || 'high', settings.particleQuality || 'high');
    }
    if (this.livingWorld) {
      this.livingWorld.setParticleQuality(settings.particleQuality || 'high');
    }
    if (this.wildlife) {
      this.wildlife.setDensity(settings.animalDensity || 'high');
    }
    this.audio.applySettings(settings);
  }

  public updateCharacterAppearance(c: CharacterCustomization): void {
    this.character.updateAppearance(c);
  }

  public startNewGame(customization: CharacterCustomization, slotId: string): void {
    this.audio.unlock();
    this.audio.playClick();
    useGameStore.getState().resetForNewGame(customization, slotId);
    this.character.updateAppearance(customization);
    this.clearPlacedBuildings();
    this.resetAllNodes();

    this.px = BEACH_SPAWN.x;
    this.pz = BEACH_SPAWN.z;
    this.py = Math.max(0.25, getTerrainHeight(this.px, this.pz));
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.playerYaw = Math.PI;
    this.camYaw = 0;
    this.camPitch = 0.34;
    this.timeOfDay = 8.8;
    this.day = 1;
    this.weather = 'sunny';
    this.stats = { health: 100, energy: 100, hunger: 92, thirst: 90, stamina: 100 };
    this.currentRegion = 'sunny_beach';
    this.introProgress = 0;
    if (this.props.vaultDoor) this.props.vaultDoor.position.y = 2.1;

    useGameStore.getState().setMode('intro');
    this.pushHudSnapshot();
  }

  public skipIntro(): void {
    this.introProgress = 1;
    useGameStore.getState().setMode('playing');
    this.audio.setPaused(false);
    this.pushHudSnapshot();
  }

  private applyMultiplayerWorldState(
    buildings: PlacedBuilding[],
    depletedResources: Record<string, number>
  ): void {
    this.clearPlacedBuildings();
    useGameStore.setState({ buildings: [...buildings] });
    for (const b of buildings) {
      this.spawnBuildingMesh(b, false);
    }
    this.resetAllNodes();
    for (const n of this.props.resourceNodes) {
      if (depletedResources[n.id]) {
        n.depleted = true;
        n.respawnAt = depletedResources[n.id];
        const m = this.props.resourceMeshes.get(n.id);
        if (m) m.visible = false;
      }
    }
  }

  public startMultiplayerWorld(): void {
    const world = useMpStore.getState().activeWorld;
    if (!world) return;
    this.audio.unlock();
    mpClient.enterWorld();
    this.applyMultiplayerWorldState(world.buildings, world.depletedResources);
    this.px = BEACH_SPAWN.x + (Math.random() - 0.5) * 4;
    this.pz = BEACH_SPAWN.z + (Math.random() - 0.5) * 4;
    this.py = Math.max(0.25, getTerrainHeight(this.px, this.pz));
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.playerYaw = Math.PI;
    this.character.root.position.set(this.px, this.py, this.pz);
    this.character.root.rotation.y = this.playerYaw;
    useGameStore.getState().setActivePanel('none');
    useGameStore.getState().setMode('playing');
    this.audio.setPaused(false);
    this.pushHudSnapshot();
  }

  public leaveMultiplayerWorld(): void {
    mpClient.leaveWorld();
    this.remotePlayers.clear();
    useGameStore.getState().setActivePanel('none');
    useGameStore.getState().setMode('menu');
    this.audio.setPaused(true);
  }

  public loadFromSave(data: SaveData): void {
    this.audio.unlock();
    useGameStore.getState().applyLoadedSave(data);
    if (data.progression && !useProgressionStore.getState().syncedWithServer) {
      useProgressionStore.getState().setState(data.progression, false);
    }
    this.character.updateAppearance(useGameStore.getState().customization);
    this.clearPlacedBuildings();
    this.clearDroppedItemMeshes();
    for (const b of data.buildings || []) {
      this.spawnBuildingMesh(b);
    }
    for (const d of data.droppedItems || []) {
      this.spawnDroppedItemMesh(d);
    }
    this.resetAllNodes();
    const depleted = data.depletedNodeIds || {};
    for (const n of this.props.resourceNodes) {
      if (depleted[n.id]) {
        n.depleted = true;
        n.respawnAt = depleted[n.id];
        const m = this.props.resourceMeshes.get(n.id);
        if (m) m.visible = false;
      }
    }
    if (data.vaultUnlocked && this.props.vaultDoor) {
      this.props.vaultDoor.position.y = 6.2;
    }

    this.px = data.playerPos[0];
    this.py = data.playerPos[1];
    this.pz = data.playerPos[2];
    this.playerYaw = data.playerYaw ?? Math.PI;
    this.stats = { ...data.stats };
    this.timeOfDay = data.timeOfDay ?? 8.8;
    this.day = data.day ?? 1;
    this.weather = data.weather ?? 'sunny';
    this.currentRegion = getRegionAt(this.px, this.pz);
    this.character.root.position.set(this.px, this.py, this.pz);
    this.character.root.rotation.y = this.playerYaw;
    useGameStore.getState().setMode('playing');
    this.audio.setPaused(false);
    this.pushHudSnapshot();
  }

  public async saveToSlot(slotId: string, silent = false): Promise<boolean> {
    const s = useGameStore.getState();
    const payload: SaveData = {
      version: 5,
      slotId,
      savedAt: Date.now(),
      customization: s.customization,
      playerPos: [this.px, this.py, this.pz],
      playerYaw: this.playerYaw,
      stats: { ...this.stats },
      inventory: s.inventory,
      quickbarSelected: s.quickbarSelected,
      depletedNodeIds: s.depletedNodeIds,
      droppedItems: s.droppedItems,
      buildings: s.buildings,
      quests: s.quests,
      discoveredRegions: s.discoveredRegions,
      discoveredWildlife: s.discoveredWildlife,
      discoveriesFound: s.discoveriesFound,
      solvedPuzzles: s.solvedPuzzles,
      seenCinematics: s.seenCinematics,
      radioActivated: s.radioActivated,
      caveDoorOpen: s.caveDoorOpen,
      basePowerOn: s.basePowerOn,
      terminalActivated: s.terminalActivated,
      adventureQuests: s.adventureQuests,
      trackedQuestId: s.trackedQuestId,
      storyStage: s.storyStage,
      unlockedRecipes: s.unlockedRecipes,
      exploredCells: s.exploredCells,
      cluesFound: s.cluesFound,
      vaultUnlocked: s.vaultUnlocked,
      day: this.day,
      timeOfDay: this.timeOfDay,
      weather: this.weather,
      woodCollectedTotal: s.woodCollectedTotal,
      beachExploredDistance: s.beachExploredDistance,
      storyComplete: s.storyComplete,
      progression: useProgressionStore.getState().state,
    };
    const ok = await saveGame(payload);
    if (!silent && ok) {
      s.pushToast(UI_TEXT[s.settings.language].savedOk, 'success');
      this.audio.playClick();
    }
    return ok;
  }

  public setMobileMove(x: number, y: number, run = false): void {
    this.mobileMove.x = x;
    this.mobileMove.y = y;
    this.mobileRun = run;
  }

  public rotateCameraBy(dx: number, dy: number): void {
    const sens = useGameStore.getState().settings.cameraSensitivity * 0.0055;
    this.camYaw -= dx * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens, 0.14, 1.08);
  }

  public triggerJump(): void {
    if (useGameStore.getState().mode !== 'playing') return;
    if (useExpansionStore.getState().pilotingBoat) return;
    if (this.grounded && !this.isSwimming) {
      if (this.stats.stamina < SURVIVAL_CONFIG.staminaJumpCost * 0.5) return;
      this.stats.stamina = Math.max(0, this.stats.stamina - SURVIVAL_CONFIG.staminaJumpCost);
      this.vy = 8.4;
      this.grounded = false;
      this.audio.playJump();
    } else if (this.isSwimming || this.activeZone === 'underwater') {
      this.vy = 4.2;
    }
  }

  public setVerticalSwim(dir: -1 | 0 | 1): void {
    this.verticalSwimInput = dir;
  }

  private setMainIslandVisible(visible: boolean): void {
    this.terrainMesh.visible = visible;
    this.distantPeaks.visible = visible;
    this.props.staticGroup.visible = visible;
    this.livingWorld.group.visible = visible;
    this.storyWorld.group.visible = visible;
    this.wildlife.group.visible = visible;
    this.placedBuildingMeshes.forEach((m) => {
      m.visible = visible;
    });
    this.droppedItemMeshes.forEach((m) => {
      m.visible = visible;
    });
  }

  private applyZoneEnvironment(zone: WorldZoneId): void {
    const def = getIslandById(zone);
    this.water.group.visible = zone !== 'sky_island';
    this.water.setOceanStyle(
      def.waterDeep,
      def.waterShallow,
      zone === 'volcanic_island' ? 1.35 : zone === 'frozen_island' ? 1.15 : 1.0
    );
    if (zone === 'main_island') {
      this.env.setBiomeOverride(null);
    } else {
      this.env.setBiomeOverride({
        top: def.skyTop,
        horizon: def.skyHorizon,
        fogColor: def.fogColor,
        fogDensity: def.fogDensity,
        hideClouds: zone === 'underwater',
        hideRain: zone === 'underwater' || zone === 'frozen_island' || zone === 'volcanic_island' || zone === 'sky_island',
        hideFireflies: zone === 'underwater',
      });
    }
    this.scene.background = new THREE.Color(def.skyHorizon);
  }

  public travelToZone(
    zone: WorldZoneId,
    opts?: { fastTravel?: boolean; siteId?: UnderwaterSiteId }
  ): void {
    const exp = useExpansionStore.getState();
    const gStore = useGameStore.getState();
    const lang = gStore.settings.language;
    const def = getIslandById(zone);

    if (opts?.fastTravel && !exp.fastTravelEnabled) {
      gStore.pushToast(
        lang === 'uz' ? 'Dunyo egasi Fast Travel ni o‘chirgan' : 'Fast Travel disabled by host',
        'warning'
      );
      return;
    }
    if (opts?.fastTravel && !exp.discoveredZones.includes(zone)) {
      gStore.pushToast(
        lang === 'uz' ? 'Avval bu orolni qayiq bilan kashf qiling' : 'Discover this island by boat first',
        'warning'
      );
      return;
    }

    if (exp.pilotingBoat) this.disembarkBoat();
    exp.setWorldMapOpen(false);
    exp.setBoatYardOpen(false);
    gStore.setActivePanel('none');

    const tip = TRAVEL_TIPS_UZ[Math.floor(Math.random() * TRAVEL_TIPS_UZ.length)];
    exp.setTravelState({
      active: true,
      targetZone: zone,
      progress: 0.12,
      label: def.name[lang],
      tip,
    });

    if (this.travelTimer) clearInterval(this.travelTimer);
    let progress = 0.12;
    this.travelTimer = window.setInterval(() => {
      progress = Math.min(1, progress + 0.22);
      if (progress >= 1) {
        if (this.travelTimer) {
          clearInterval(this.travelTimer);
          this.travelTimer = null;
        }
        this.finishZoneTravel(zone, opts?.siteId, Boolean(opts?.fastTravel));
      } else {
        useExpansionStore.getState().setTravelState({
          active: true,
          targetZone: zone,
          progress,
          label: def.name[lang],
          tip,
        });
      }
    }, 180);
  }

  private finishZoneTravel(
    zone: WorldZoneId,
    siteId: UnderwaterSiteId | undefined,
    fastTravel: boolean
  ): void {
    const exp = useExpansionStore.getState();
    const gStore = useGameStore.getState();
    const lang = gStore.settings.language;

    if (this.activeExpansionScene) {
      this.activeExpansionScene.group.visible = false;
      this.activeExpansionScene = null;
    }

    this.activeZone = zone;
    if (zone === 'main_island') {
      this.setMainIslandVisible(true);
      this.px = BEACH_SPAWN.x;
      this.pz = BEACH_SPAWN.z;
      this.py = Math.max(WATER_LEVEL + 0.2, getTerrainHeight(this.px, this.pz));
      this.vy = 0;
      this.isSwimming = false;
      exp.setUnderwaterState(false, 0, exp.maxOxygen);
    } else {
      this.setMainIslandVisible(false);
      let handle = this.expansionCache.get(zone);
      if (!handle) {
        handle = buildIslandScene(zone);
        this.expansionCache.set(zone, handle);
        this.scene.add(handle.group);
      }
      handle.group.visible = true;
      this.activeExpansionScene = handle;

      let sx = handle.spawnPoint[0];
      let sy = handle.spawnPoint[1];
      let sz = handle.spawnPoint[2];
      if (zone === 'underwater' && siteId) {
        const site = UNDERWATER_SITES.find((s) => s.id === siteId);
        if (site) {
          sx = site.pos[0];
          sz = site.pos[2];
          sy = handle.getHeightAt(sx, sz) + 3.0;
          exp.markSiteDiscovered(site.id);
        }
      }
      this.px = sx;
      this.py = sy;
      this.pz = sz;
      this.vy = 0;
      this.isSwimming = zone === 'underwater';
      if (zone === 'underwater') {
        exp.setUnderwaterState(true, Math.max(4, Math.abs(sy - WATER_LEVEL)), exp.maxOxygen);
      } else {
        exp.setUnderwaterState(false, 0, exp.maxOxygen);
      }
    }

    this.applyZoneEnvironment(zone);
    this.refreshMooredBoat();
    this.vx = 0;
    this.vz = 0;
    this.grounded = zone !== 'underwater';
    exp.setActiveZone(zone);
    exp.setTravelState(null);
    this.audio.playDiscovery();
    progressionClient.recordEvent('region_discover', { eventKey: `exp_${zone}`, metaId: zone });
    gStore.pushToast(
      lang === 'uz'
        ? `${getIslandById(zone).name.uz} hududiga yetib keldingiz!`
        : `Arrived at ${getIslandById(zone).name.en}!`,
      'quest'
    );

    const mp = useMpStore.getState();
    if (mp.inMultiplayerWorld && mp.activeWorld && mp.token) {
      fetch('/api/exp/travel', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${mp.token}`,
        },
        body: JSON.stringify({
          worldId: mp.activeWorld.worldId,
          zone,
          fastTravel,
          boatId: exp.activeBoatId,
        }),
      }).catch(() => {
        // non-blocking sync
      });
    }
  }

  public surfaceFromUnderwater(): void {
    this.verticalSwimInput = 0;
    this.travelToZone('main_island');
  }

  public refreshMooredBoat(): void {
    const exp = useExpansionStore.getState();
    if (this.activeBoatHandle) {
      this.scene.remove(this.activeBoatHandle.group);
      this.activeBoatHandle.dispose();
      this.activeBoatHandle = null;
    }
    if (this.activeZone === 'underwater' || this.activeZone === 'sky_island') return;
    const boat = exp.ownedBoats.find((b) => b.id === exp.activeBoatId) || exp.ownedBoats[0];
    if (!boat) return;
    this.activeBoatHandle = createBoatMesh(boat.type, boat.customization);
    if (boat.zone === this.activeZone && Number.isFinite(boat.x) && Number.isFinite(boat.z)) {
      this.boatX = boat.x;
      this.boatZ = boat.z;
      this.boatYaw = boat.yaw || 0;
    } else {
      this.boatX = this.activeZone === 'main_island' ? 8 : 0;
      this.boatZ = this.activeZone === 'main_island' ? 76 : 44;
      this.boatYaw = 0;
    }
    this.activeBoatHandle.group.position.set(this.boatX, WATER_LEVEL + 0.14, this.boatZ);
    this.activeBoatHandle.group.rotation.y = this.boatYaw;
    this.scene.add(this.activeBoatHandle.group);
  }

  public boardActiveBoat(): void {
    const exp = useExpansionStore.getState();
    const gStore = useGameStore.getState();
    const lang = gStore.settings.language;
    if (this.activeZone === 'underwater' || this.activeZone === 'sky_island') {
      gStore.pushToast(
        lang === 'uz' ? 'Bu hududda qayiqdan foydalanib bo‘lmaydi' : 'Boats cannot be used in this zone',
        'warning'
      );
      return;
    }
    const boat = exp.ownedBoats.find((b) => b.id === exp.activeBoatId) || exp.ownedBoats[0];
    if (!boat) {
      gStore.pushToast(lang === 'uz' ? 'Avval qayiq yasang!' : 'Craft a boat first!', 'warning');
      return;
    }
    if (!this.activeBoatHandle) {
      this.refreshMooredBoat();
    }
    this.boatSpeed = 0;
    this.px = this.boatX;
    this.pz = this.boatZ;
    this.py = WATER_LEVEL + 1.05;
    this.vy = 0;
    this.grounded = true;
    exp.setActiveBoatId(boat.id);
    exp.setBoatYardOpen(false);
    exp.setWorldMapOpen(false);
    exp.setPilotingBoat(true, 0);
    gStore.setActivePanel('none');
    this.audio.playClick();
    gStore.pushToast(
      lang === 'uz'
        ? `${boat.customization.name} boshqaruvidasiz (WASD · Space tezlashtirish · E tushish)`
        : `Piloting ${boat.customization.name} (WASD · Space boost · E exit)`,
      'info'
    );
  }

  public disembarkBoat(): void {
    const exp = useExpansionStore.getState();
    if (!exp.pilotingBoat) return;
    exp.setPilotingBoat(false, 0);
    this.boatSpeed = 0;
    // Keep the real 3D boat physically moored where the player parked it
    exp.updateBoatTransform(
      exp.activeBoatId || '',
      this.boatX,
      this.boatZ,
      this.boatYaw,
      this.activeZone
    );
    if (this.activeZone === 'main_island') {
      this.px = BEACH_SPAWN.x;
      this.pz = BEACH_SPAWN.z;
      this.py = Math.max(WATER_LEVEL + 0.2, getTerrainHeight(this.px, this.pz));
    } else if (this.activeExpansionScene) {
      const sp = this.activeExpansionScene.spawnPoint;
      this.px = sp[0];
      this.py = sp[1];
      this.pz = sp[2];
    }
    this.vy = 0;
    this.grounded = true;
    this.audio.playClick();
  }

  public dropInventorySlot(index: number): void {
    const store = useGameStore.getState();
    const removed = store.dropSlot(index);
    if (!removed) return;
    const dx = this.px + Math.sin(this.playerYaw) * 1.8;
    const dz = this.pz + Math.cos(this.playerYaw) * 1.8;
    const dy = Math.max(0.15, getTerrainHeight(dx, dz));
    const dropped: DroppedItem = {
      id: `drop_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      itemId: removed.itemId,
      quantity: removed.quantity,
      x: dx,
      y: dy,
      z: dz,
    };
    store.addDroppedItem(dropped);
    this.spawnDroppedItemMesh(dropped);
    this.audio.playClick();
    store.pushToast(`${UI_TEXT[store.settings.language].itemDropped}: ${ITEMS[removed.itemId].name[store.settings.language]}`, 'info');
  }

  private spawnDroppedItemMesh(d: DroppedItem): void {
    const g = new THREE.Group();
    const col = ITEMS[d.itemId]?.color || '#f4b942';
    const gem = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.32, 0.42),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.4, metalness: 0.2 })
    );
    gem.position.y = 0.35;
    gem.castShadow = true;
    gem.name = 'bob';
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.44, 16),
      new THREE.MeshBasicMaterial({ color: '#f4b942', side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    g.add(gem, ring);
    g.position.set(d.x, d.y, d.z);
    this.scene.add(g);
    this.droppedItemMeshes.set(d.id, g);
  }

  private clearDroppedItemMeshes(): void {
    this.droppedItemMeshes.forEach((m) => this.scene.remove(m));
    this.droppedItemMeshes.clear();
  }

  public triggerInteract(): void {
    const store = useGameStore.getState();
    if (store.mode !== 'playing') return;
    if (useExpansionStore.getState().pilotingBoat) {
      this.disembarkBoat();
      return;
    }
    if (store.buildModeType) {
      this.confirmBuildPlacement();
      return;
    }
    if (this.collectCooldown > 0) return;
    if (!this.currentPrompt) return;
    const lang = store.settings.language;

    if (this.currentPrompt.type === 'board_boat') {
      this.boardActiveBoat();
      return;
    }

    if (this.currentPrompt.type === 'expansion_node' && this.activeExpansionScene && this.lastPromptTargetId) {
      const node = this.activeExpansionScene.nodes.find((n) => n.id === this.lastPromptTargetId);
      if (!node || node.depleted) return;
      node.depleted = true;
      node.mesh.visible = false;
      const rDef = EXPANSION_RESOURCES[node.resourceId];
      const { completedQuestIds } = useExpansionStore.getState().addExpansionResource(node.resourceId, 1);
      this.collectCooldown = SURVIVAL_CONFIG.collectCooldownSec;
      this.collectEffects.spawnBurst(node.x, node.y + 0.5, node.z, rDef.color, 10);
      this.audio.playCollect();
      this.actionAnimState = 'collect';
      this.actionAnimTimer = 0.4;
      store.pushToast(`+1 ${rDef.name[lang]}`, 'success');
      progressionClient.recordEvent('resource_collect', { eventKey: node.id, metaId: node.resourceId });
      for (const qid of completedQuestIds) {
        progressionClient.recordEvent('quest_complete', { eventKey: qid, metaId: qid });
        store.pushToast(
          lang === 'uz' ? 'Yangi ekspeditsiya topshirig‘i bajarildi!' : 'Expansion quest completed!',
          'quest'
        );
      }
      return;
    }

    if (this.currentPrompt.type === 'discovery' && this.lastPromptTargetId) {
      const def = DISCOVERIES.find((d) => d.id === this.lastPromptTargetId);
      if (!def) return;
      const isNew = store.recordDiscovery(def.id);
      this.audio.playDiscovery();
      store.setSelectedDiscoveryId(def.id);
      store.setActivePanel('journal');
      this.actionAnimState = 'collect';
      this.actionAnimTimer = 0.45;
      if (isNew) {
        progressionClient.recordEvent('discovery_found', {
          eventKey: def.id,
          metaId: def.id,
        });
        store.pushToast(
          lang === 'uz' ? `Kashfiyot topildi: ${def.name.uz}` : `Discovery found: ${def.name.en}`,
          'quest'
        );
      }
      return;
    }

    if (this.currentPrompt.type === 'radio') {
      if (store.activateRadio()) {
        this.audio.playTerminalActivate();
        store.pushToast(
          lang === 'uz' ? 'Eski radio ishga tushdi!' : 'Old radio activated!',
          'quest'
        );
      } else {
        this.audio.playClick();
        store.pushToast(
          lang === 'uz' ? 'Radio faol — shimoli-sharqdan signal kelmoqda.' : 'Radio active — signal locked northeast.',
          'info'
        );
      }
      return;
    }

    if (this.currentPrompt.type === 'puzzle' && this.lastPromptTargetId) {
      const pid = this.lastPromptTargetId as PuzzleId;
      if (pid === 'terminal_puzzle' && !store.basePowerOn) {
        this.audio.playPuzzleError();
        store.pushToast(
          lang === 'uz' ? 'Avval tashqi elektr tizimini (Energiya jumboq) ulang!' : 'Restore exterior Power Relay first!',
          'warning'
        );
        return;
      }
      store.setActivePuzzleId(pid);
      store.setActivePanel('puzzle');
      this.audio.playClick();
      return;
    }

    if (this.currentPrompt.type === 'dropped') {
      const dropped = store.droppedItems.find((d) => d.id === this.lastPromptTargetId);
      if (!dropped) return;
      const added = store.addItem(dropped.itemId, dropped.quantity);
      if (added <= 0) {
        this.audio.playWarning();
        store.pushToast(UI_TEXT[lang].inventoryFull, 'warning');
        return;
      }
      store.removeDroppedItem(dropped.id);
      const mesh = this.droppedItemMeshes.get(dropped.id);
      if (mesh) {
        this.scene.remove(mesh);
        this.droppedItemMeshes.delete(dropped.id);
      }
      this.collectCooldown = SURVIVAL_CONFIG.collectCooldownSec;
      this.collectEffects.spawnBurst(dropped.x, dropped.y, dropped.z, ITEMS[dropped.itemId].color, 8);
      this.audio.playCollect();
      store.pushFloatingFeedback(dropped.itemId, `+${added} ${ITEMS[dropped.itemId].name[lang]}`);
      this.actionAnimState = 'collect';
      this.actionAnimTimer = 0.4;
      return;
    }

    if (this.currentPrompt.type === 'resource' || this.currentPrompt.type === 'clue' || this.currentPrompt.type === 'door') {
      const node = this.props.resourceNodes.find((n) => n.id === this.lastPromptTargetId);
      if (!node || node.depleted) return;

      if (node.kind === 'door_lock') {
        if (store.vaultUnlocked) {
          store.pushToast(UI_TEXT[lang].unlockedVault, 'success');
          return;
        }
        if (store.countItem('signal_chip') > 0) {
          store.unlockVault();
          this.audio.playQuestComplete();
          store.pushToast(UI_TEXT[lang].unlockedVault, 'quest');
        } else {
          this.audio.playError();
          store.pushToast(UI_TEXT[lang].lockedVault, 'warning');
        }
        return;
      }

      if (node.kind === 'clue_mountain' || node.kind === 'clue_base_1' || node.kind === 'clue_base_2') {
        const isNew = store.addClueFound(node.kind);
        store.addItem('research_note', 1);
        store.setActiveClueModal(CLUE_TEXTS[node.kind][lang]);
        this.audio.playDiscovery();
        if (isNew) {
          progressionClient.recordEvent('discovery_found', {
            eventKey: node.kind,
            metaId: node.kind,
          });
          const completed = store.setQuestProgress('q8_island_zero', 1, true);
          if (completed) {
            this.handleQuestComplete(completed);
          }
        }
        this.actionAnimState = 'collect';
        this.actionAnimTimer = 0.5;
        return;
      }

      if (node.kind === 'signal_object') {
        node.depleted = true;
        const m = this.props.resourceMeshes.get(node.id);
        if (m) m.visible = false;
        store.addItem('signal_chip', 1);
        store.setDepletedNode(node.id, Date.now() + 99999999);
        const completed = store.setQuestProgress('q6_mysterious_signal', 1);
        this.audio.playQuestComplete();
        store.pushToast(
          lang === 'uz' ? 'Signal kaliti topildi! Endi Yo‘qolgan Bazaga boring.' : 'Signal Key found! Head to the Lost Base.',
          'quest'
        );
        if (completed) this.handleQuestComplete(completed);
        this.actionAnimState = 'collect';
        this.actionAnimTimer = 0.6;
        return;
      }

      // Standard harvestable resource with capacity & cooldown guard
      const hasAxe = store.countItem('stone_axe') > 0;
      const bonus = hasAxe && (node.kind === 'wood' || node.kind === 'stone') ? 2 : 0;
      const total = node.amount + bonus;
      const added = store.addItem(node.itemId, total);
      if (added <= 0) {
        this.audio.playWarning();
        store.pushToast(UI_TEXT[lang].inventoryFull, 'warning');
        return;
      }
      this.collectCooldown = SURVIVAL_CONFIG.collectCooldownSec;
      this.collectEffects.spawnBurst(node.x, node.y, node.z, ITEMS[node.itemId].color, 10);
      this.audio.playCollect(node.kind);
      this.actionAnimState = 'collect';
      this.actionAnimTimer = 0.45;
      store.pushFloatingFeedback(node.itemId, `+${added} ${ITEMS[node.itemId].name[lang]}`);
      store.pushToast(`+${added} ${ITEMS[node.itemId].name[lang]}`, 'success');
      progressionClient.recordEvent('resource_collect', { amount: Math.min(5, added) });

      if (node.kind === 'wood') {
        store.addWoodTotal(added);
        store.advanceAdventureQuest('mq1_first_steps', 1, false);
        const c = store.setQuestProgress('q2_first_resources', added, true);
        if (c) this.handleQuestComplete(c);
      }
      if (node.kind === 'fresh_water') {
        this.stats.thirst = Math.min(100, this.stats.thirst + 28);
        const c = store.setQuestProgress('q3_find_water', 1);
        if (c) this.handleQuestComplete(c);
      }

      node.depleted = true;
      const respawnAt = Date.now() + (node.maxRespawnSec ?? 65) * 1000;
      node.respawnAt = respawnAt;
      store.setDepletedNode(node.id, respawnAt);
      const mesh = this.props.resourceMeshes.get(node.id);
      if (mesh) mesh.visible = false;
      if (useMpStore.getState().inMultiplayerWorld) {
        mpClient.claimResource(node.id);
      }
    } else if (this.currentPrompt.type === 'water') {
      store.addItem('fresh_water', 1);
      this.stats.thirst = Math.min(100, this.stats.thirst + 32);
      this.actionAnimState = 'drink';
      this.actionAnimTimer = 0.65;
      this.audio.playCollect('water');
      store.pushToast(`+1 ${ITEMS.fresh_water.name[lang]}`, 'success');
      const c = store.setQuestProgress('q3_find_water', 1);
      if (c) this.handleQuestComplete(c);
    } else if (
      this.currentPrompt.type === 'building' ||
      this.currentPrompt.type === 'workbench' ||
      this.currentPrompt.type === 'storage' ||
      this.currentPrompt.type === 'door_toggle' ||
      this.currentPrompt.type === 'water_container' ||
      this.currentPrompt.type === 'bed'
    ) {
      const b = store.buildings.find((it) => it.id === this.lastPromptTargetId);
      if (!b) return;
      const spec = BUILDING_CATALOG[b.type];
      if (spec.interactive === 'sleep') {
        this.stats.energy = 100;
        this.stats.health = Math.min(100, this.stats.health + 35);
        this.stats.stamina = 100;
        this.timeOfDay = 7.2;
        this.day += 1;
        this.actionAnimState = 'sleep';
        this.actionAnimTimer = 1.6;
        this.audio.playDiscovery();
        store.pushToast(UI_TEXT[lang].sleepMsg, 'success');
        this.saveToSlot(store.currentSlotId, true);
      } else if (spec.interactive === 'sit') {
        this.stats.stamina = 100;
        this.stats.energy = Math.min(100, this.stats.energy + 18);
        this.actionAnimState = 'sit';
        this.actionAnimTimer = 1.8;
        this.audio.playClick();
      } else if (spec.interactive === 'storage') {
        store.setActiveStorageId(b.id);
        store.setActivePanel('storage');
        this.audio.playClick();
      } else if (spec.interactive === 'workbench') {
        store.setCraftingAtWorkbench(true);
        store.setActivePanel('crafting');
        this.audio.playClick();
      } else if (spec.interactive === 'door_toggle') {
        const opened = store.toggleDoorState(b.id);
        this.audio.playClick();
        store.pushToast(opened ? UI_TEXT[lang].openDoor : UI_TEXT[lang].closeDoor, 'info');
      } else if (spec.interactive === 'water_container') {
        this.stats.thirst = Math.min(100, this.stats.thirst + 45);
        this.stats.energy = Math.min(100, this.stats.energy + 8);
        const added = store.addItem('fresh_water', 1);
        this.actionAnimState = 'drink';
        this.actionAnimTimer = 0.65;
        this.audio.playCollect('water');
        store.pushToast(added > 0 ? UI_TEXT[lang].waterRefillMsg : UI_TEXT[lang].inventoryFull, added > 0 ? 'success' : 'warning');
      } else if (spec.interactive === 'warm') {
        this.stats.health = Math.min(100, this.stats.health + 12);
        this.stats.energy = Math.min(100, this.stats.energy + 14);
        this.actionAnimState = 'sit';
        this.actionAnimTimer = 1.2;
        this.audio.playClick();
      }
    }
  }

  public useItem(itemId: ItemId): void {
    const store = useGameStore.getState();
    const lang = store.settings.language;
    const def = ITEMS[itemId];
    if (store.countItem(itemId) <= 0) return;

    if (def.usable === 'eat' || def.usable === 'drink') {
      const check = canConsumeItem(itemId, this.stats);
      if (!check.ok) {
        this.audio.playError();
        if (check.reason) store.pushToast(check.reason[lang], 'info');
        return;
      }
      store.removeItem(itemId, 1);
      if (def.restoreHunger) this.stats.hunger = Math.min(100, this.stats.hunger + def.restoreHunger);
      if (def.restoreThirst) this.stats.thirst = Math.min(100, this.stats.thirst + def.restoreThirst);
      if (def.restoreHealth) this.stats.health = Math.min(100, this.stats.health + def.restoreHealth);
      if (def.restoreEnergy) this.stats.energy = Math.min(100, this.stats.energy + def.restoreEnergy);
      this.actionAnimState = def.usable === 'drink' ? 'drink' : 'eat';
      this.actionAnimTimer = 0.7;
      this.audio.playClick();
      store.pushToast(
        `${def.usable === 'drink' ? UI_TEXT[lang].drinkMsg : UI_TEXT[lang].eatMsg}: ${def.name[lang]}`,
        'success'
      );
    } else if (def.usable === 'build' && def.buildingType) {
      store.setActivePanel('none');
      store.setBuildMode(def.buildingType);
      this.audio.playClick();
    } else if (def.usable === 'read') {
      store.setActiveClueModal({
        title: def.name[lang],
        body: def.description[lang],
      });
    }
  }

  public rotateBuildPreview(dir: 1 | -1 = 1): void {
    const step = useGameStore.getState().gridSnap ? Math.PI / 4 : Math.PI / 12;
    this.buildRotationY += step * dir;
    this.audio.playHover();
  }

  public startMovingBuilding(buildingId: string): void {
    const store = useGameStore.getState();
    const b = store.buildings.find((it) => it.id === buildingId);
    if (!b) return;
    this.buildRotationY = b.rotationY;
    store.setActiveCustomizeId(null);
    store.setActivePanel('none');
    store.setMovingBuildingId(buildingId);
    store.setBuildMode(b.type);
    const mesh = this.placedBuildingMeshes.get(buildingId);
    if (mesh) mesh.visible = false;
    this.audio.playClick();
  }

  public applyCustomizationToMesh(id: string, patch: Partial<BuildingCustomization>): void {
    const store = useGameStore.getState();
    store.updateBuildingCustomization(id, patch);
    const b = store.buildings.find((it) => it.id === id);
    const mesh = this.placedBuildingMeshes.get(id);
    if (b && mesh) {
      applyBuildingCustomization(mesh, { ...(b.customization || {}), ...patch });
    }
    this.audio.playClick();
  }

  public deletePlacedBuilding(id: string): void {
    const store = useGameStore.getState();
    const removed = store.removeBuilding(id);
    if (!removed) return;
    const mesh = this.placedBuildingMeshes.get(id);
    if (mesh) {
      this.scene.remove(mesh);
      disposeObject3D(mesh);
      this.placedBuildingMeshes.delete(id);
    }
    this.collectEffects.spawnBurst(removed.x, removed.y + 0.8, removed.z, '#d99a56', 10);
    if (useMpStore.getState().inMultiplayerWorld) {
      mpClient.syncBuildingRemove(id);
    }
    store.setActivePanel('none');
    store.pushToast(UI_TEXT[store.settings.language].buildingRemoved, 'info');
    this.audio.playClick();
  }

  public openCustomizeNearest(): boolean {
    const store = useGameStore.getState();
    let bestId: string | null = null;
    let bestDist = 6.5;
    for (const b of store.buildings) {
      const d = Math.hypot(this.px - b.x, this.pz - b.z);
      if (d < bestDist) {
        bestDist = d;
        bestId = b.id;
      }
    }
    if (!bestId) return false;
    store.setActiveCustomizeId(bestId);
    store.setActivePanel('customize');
    this.audio.playClick();
    return true;
  }

  public cancelBuildMode(): void {
    const store = useGameStore.getState();
    if (store.movingBuildingId) {
      const mesh = this.placedBuildingMeshes.get(store.movingBuildingId);
      if (mesh) mesh.visible = true;
      store.setMovingBuildingId(null);
    }
    store.setBuildMode(null);
    if (this.buildPreviewMesh) {
      this.scene.remove(this.buildPreviewMesh);
      disposeObject3D(this.buildPreviewMesh);
      this.buildPreviewMesh = null;
      this.buildPreviewType = null;
    }
  }

  public confirmBuildPlacement(): void {
    const store = useGameStore.getState();
    const type = store.buildModeType;
    if (!type || !this.buildPreviewMesh) return;
    const lang = store.settings.language;

    if (!store.buildValid) {
      this.audio.playError();
      store.pushToast(UI_TEXT[lang].invalidPlace, 'warning');
      return;
    }

    const pos = this.buildPreviewMesh.position;

    // Moving existing building (no material cost)
    if (store.movingBuildingId) {
      const id = store.movingBuildingId;
      store.movePlacedBuilding(id, pos.x, pos.y, pos.z, this.buildRotationY);
      const mesh = this.placedBuildingMeshes.get(id);
      if (mesh) {
        mesh.position.set(pos.x, pos.y, pos.z);
        mesh.rotation.y = this.buildRotationY;
        mesh.visible = true;
        this.buildingPopTimers.set(id, 0.01);
      }
      this.collectEffects.spawnBurst(pos.x, pos.y + 0.5, pos.z, '#d8a24a', 10);
      this.audio.playBuild();
      store.setMovingBuildingId(null);
      this.cancelBuildMode();
      return;
    }

    // Check materials or crafted item (never free!)
    const spec = BUILDING_CATALOG[type];
    if (!canAffordBuilding(type, store.countItem)) {
      this.audio.playError();
      store.pushToast(UI_TEXT[lang].notEnough, 'warning');
      return;
    }

    const b: PlacedBuilding = {
      id: `b_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      type,
      x: pos.x,
      y: pos.y,
      z: pos.z,
      rotationY: this.buildRotationY,
      scale: 1,
      customization: {},
      state: {
        isOpen: false,
        ...(spec.storageCapacity ? { storageSlots: Array(spec.storageCapacity).fill(null) } : {}),
      },
    };
    store.addBuilding(b);
    this.spawnBuildingMesh(b, true);
    if (useMpStore.getState().inMultiplayerWorld) {
      mpClient.syncBuildingAdd(b);
    }
    progressionClient.recordEvent('building_placed', { metaId: b.type });
    this.collectEffects.spawnBurst(b.x, b.y + 0.6, b.z, '#e8b85a', 14);
    this.actionAnimState = 'build';
    this.actionAnimTimer = 0.55;
    this.audio.playBuild();
    store.pushToast(`${spec.name[lang]} +`, 'success');

    if (
      type === 'shelter' ||
      type === 'campfire' ||
      type === 'small_hut' ||
      type === 'medium_house' ||
      type === 'large_house'
    ) {
      store.advanceAdventureQuest('mq1_first_steps', 2, false);
      const c = store.setQuestProgress('q4_first_shelter', 1);
      if (c) this.handleQuestComplete(c);
    }

    // Keep build mode only if user can still afford another one
    if (!canAffordBuilding(type, store.countItem)) {
      this.cancelBuildMode();
    }
  }

  public triggerCraft(recipeId: string): void {
    const res = useGameStore.getState().craftRecipe(recipeId);
    if (res.ok) {
      this.audio.playCraft();
      this.actionAnimState = 'build';
      this.actionAnimTimer = 0.45;
      useGameStore.getState().pushToast(res.message, 'success');
      progressionClient.recordEvent('item_craft', { metaId: recipeId });
    } else {
      this.audio.playError();
      useGameStore.getState().pushToast(res.message, 'warning');
    }
  }

  public setWeatherDebug(w: WeatherType): void {
    this.weather = w;
    this.pushHudSnapshot();
  }

  private handleWorldEvent(ev: WorldEventType): void {
    const store = useGameStore.getState();
    const t = UI_TEXT[store.settings.language];
    let msg: string | null = null;
    if (ev === 'rainbow') msg = t.eventRainbow;
    else if (ev === 'shooting_star') msg = t.eventShootingStar;
    else if (ev === 'bird_flock') msg = t.eventBirdFlock;
    else if (ev === 'butterflies') msg = t.eventButterflies;
    else if (ev === 'turtle_group') msg = t.eventTurtles;
    else if (ev === 'sunset_glow') msg = t.eventSunset;
    if (msg) {
      store.pushToast(msg, 'info');
    }
  }

  public skipCinematic(): void {
    useGameStore.getState().finishCinematic();
    this.audio.playClick();
  }

  public handlePuzzleSolved(id: PuzzleId): void {
    const store = useGameStore.getState();
    const isNew = store.markPuzzleSolved(id);
    if (!isNew) return;
    if (id === 'ancient_door_puzzle') this.audio.playAncientDoor();
    else if (id === 'terminal_puzzle') this.audio.playTerminalActivate();
    else this.audio.playPuzzleSolved();
    this.collectEffects.spawnBurst(this.px, this.py + 1.0, this.pz, '#34e8c9', 16);
    progressionClient.recordEvent('puzzle_solved', { eventKey: id, metaId: id });
  }

  public handlePuzzleError(): void {
    this.audio.playPuzzleError();
  }

  private handleWildlifeDiscovery(speciesId: string): void {
    const store = useGameStore.getState();
    if (!store.markWildlifeDiscovered(speciesId)) return;
    const lang = store.settings.language;
    const label = SPECIES_NAMES[speciesId]?.[lang] || speciesId;
    this.audio.playDiscovery();
    store.pushToast(`${UI_TEXT[lang].wildlifeDiscovered}: ${label}`, 'success');
    progressionClient.recordEvent('wildlife_found', { eventKey: speciesId, metaId: speciesId });
  }

  private handleQuestComplete(questId: string): void {
    const store = useGameStore.getState();
    const lang = store.settings.language;
    const def = QUESTS.find((q) => q.id === questId);
    this.audio.playQuestComplete();
    store.showQuestBanner(questId as (typeof QUESTS)[number]['id']);
    if (def) {
      store.pushToast(`${UI_TEXT[lang].questDone}: ${def.title[lang]}`, 'quest');
    }
    progressionClient.recordEvent('quest_complete', { eventKey: questId, metaId: questId });
  }

  private spawnBuildingMesh(b: PlacedBuilding, animatePop = false): void {
    const existing = this.placedBuildingMeshes.get(b.id);
    if (existing) {
      this.scene.remove(existing);
      disposeObject3D(existing);
    }
    const mesh = buildBuildingMesh(b.type, false, b.customization);
    mesh.position.set(b.x, b.y, b.z);
    mesh.rotation.y = b.rotationY;
    if (animatePop) {
      mesh.scale.setScalar(0.15);
      this.buildingPopTimers.set(b.id, 0.01);
    } else {
      mesh.scale.setScalar(b.scale ?? 1);
    }
    this.scene.add(mesh);
    this.placedBuildingMeshes.set(b.id, mesh);
  }

  private clearPlacedBuildings(): void {
    this.placedBuildingMeshes.forEach((m) => {
      this.scene.remove(m);
      disposeObject3D(m);
    });
    this.placedBuildingMeshes.clear();
    this.buildingPopTimers.clear();
  }

  private resetAllNodes(): void {
    for (const n of this.props.resourceNodes) {
      n.depleted = false;
      n.respawnAt = undefined;
      const m = this.props.resourceMeshes.get(n.id);
      if (m) m.visible = true;
    }
  }

  private getPlacementSurfaceY(x: number, z: number, type: BuildingType): number {
    const store = useGameStore.getState();
    const spec = BUILDING_CATALOG[type];
    let surfaceY = getTerrainHeight(x, z);

    // Allow placing walls/doors/furniture/roofs onto floors or elevated platforms
    if (spec.allowOnPlatform) {
      for (const b of store.buildings) {
        if (b.id === store.movingBuildingId) continue;
        const bSpec = BUILDING_CATALOG[b.type];
        if (!bSpec.isPlatform) continue;
        const halfW = bSpec.size[0] * 0.56;
        const halfD = bSpec.size[2] * 0.56;
        if (Math.abs(x - b.x) <= halfW && Math.abs(z - b.z) <= halfD) {
          const topY = b.y + (bSpec.platformHeight ?? 0.24);
          if (topY > surfaceY) surfaceY = topY;
        }
      }
    }

    // Snap roofs onto wall top height when close
    if (spec.snapMode === 'roof') {
      for (const b of store.buildings) {
        if (b.id === store.movingBuildingId) continue;
        const bSpec = BUILDING_CATALOG[b.type];
        if (bSpec.category === 'walls' || bSpec.category === 'doors_windows') {
          if (Math.hypot(x - b.x, z - b.z) < 2.6) {
            const wallTop = b.y + bSpec.size[1];
            if (wallTop > surfaceY) surfaceY = wallTop;
          }
        }
      }
    }

    return surfaceY;
  }

  private updateBuildPreview(): void {
    const store = useGameStore.getState();
    const type = store.buildModeType;
    if (!type || store.mode !== 'playing' || store.activePanel !== 'none') {
      if (this.buildPreviewMesh) {
        this.scene.remove(this.buildPreviewMesh);
        disposeObject3D(this.buildPreviewMesh);
        this.buildPreviewMesh = null;
        this.buildPreviewType = null;
      }
      return;
    }

    if (this.buildPreviewType !== type) {
      if (this.buildPreviewMesh) {
        this.scene.remove(this.buildPreviewMesh);
        disposeObject3D(this.buildPreviewMesh);
      }
      this.buildPreviewMesh = buildBuildingMesh(type, true);
      this.buildPreviewType = type;
      this.buildPreviewMesh.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.castShadow = false;
          m.receiveShadow = false;
          m.material = new THREE.MeshBasicMaterial({
            color: '#4ade80',
            transparent: true,
            opacity: 0.48,
            depthWrite: false,
          });
        }
      });
      this.scene.add(this.buildPreviewMesh);
    }

    const spec = BUILDING_CATALOG[type];
    const forwardDist = store.buildDistance;
    let tx = this.px + Math.sin(this.playerYaw) * forwardDist;
    let tz = this.pz + Math.cos(this.playerYaw) * forwardDist;

    // Grid snapping (3.2m structural grid for floors/walls/roofs, 1.6m for homes, free for decor/furniture)
    if (store.gridSnap && spec.snapMode !== 'free') {
      const cell = spec.category === 'homes' ? 1.6 : 1.6;
      tx = Math.round(tx / cell) * cell;
      tz = Math.round(tz / cell) * cell;
    }

    const ty = this.getPlacementSurfaceY(tx, tz, type);
    this.buildPreviewMesh!.position.set(tx, ty, tz);
    this.buildPreviewMesh!.rotation.y = this.buildRotationY;

    const waterLvl = getSurfaceWaterLevel(tx, tz);
    let valid = ty > waterLvl + 0.12 && Math.hypot(tx, tz) < ISLAND_RADIUS - 5;

    // Affordability check (unless merely moving an already placed building)
    if (valid && !store.movingBuildingId && !canAffordBuilding(type, store.countItem)) {
      valid = false;
    }

    // Overlap check against existing solid buildings (allow intentional stacking/roofs/doors)
    if (valid && spec.snapMode !== 'roof' && spec.snapMode !== 'wall' && !spec.isPlatform) {
      const myR = Math.max(spec.size[0], spec.size[2]) * 0.34;
      for (const b of store.buildings) {
        if (b.id === store.movingBuildingId) continue;
        const bSpec = BUILDING_CATALOG[b.type];
        if (bSpec.isPlatform) continue;
        const otherR = Math.max(bSpec.size[0], bSpec.size[2]) * 0.34;
        if (Math.hypot(tx - b.x, tz - b.z) < myR + otherR - 0.35 && Math.abs(ty - b.y) < 1.2) {
          valid = false;
          break;
        }
      }
    }

    // World prop boulder/tree overlap check
    if (valid && (spec.category === 'homes' || spec.isSolid)) {
      const myR = Math.max(spec.size[0], spec.size[2]) * 0.28;
      for (const c of this.props.colliders) {
        if (Math.hypot(tx - c.x, tz - c.z) < c.radius + myR) {
          valid = false;
          break;
        }
      }
    }

    if (store.buildValid !== valid) store.setBuildValid(valid);
    this.buildPreviewMesh!.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mat = (obj as THREE.Mesh).material as THREE.MeshBasicMaterial;
        mat.color.set(valid ? '#4ade80' : '#f87171');
      }
    });
  }

  private updatePlayer(dt: number): void {
    const store = useGameStore.getState();
    const exp = useExpansionStore.getState();
    const isMenuLocked =
      store.activePanel !== 'none' ||
      Boolean(store.activeClueModal) ||
      Boolean(store.activeCinematic) ||
      exp.worldMapOpen ||
      exp.boatYardOpen;

    // Boat piloting controller
    if (exp.pilotingBoat && this.activeBoatHandle) {
      let throttle = 0;
      let steer = 0;
      if (!isMenuLocked) {
        if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) throttle += 1;
        if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) throttle -= 0.6;
        if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steer += 1;
        if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steer -= 1;
        throttle += this.mobileMove.y;
        steer -= this.mobileMove.x;
      }
      throttle = THREE.MathUtils.clamp(throttle, -0.6, 1);
      steer = THREE.MathUtils.clamp(steer, -1, 1);
      const boat = exp.ownedBoats.find((b) => b.id === exp.activeBoatId);
      const bDef = boat ? BOAT_DEFS.find((d) => d.id === boat.type) : BOAT_DEFS[0];
      const boosting = !isMenuLocked && this.keys.has('Space');
      const maxSpd = (bDef?.speed || 11) * (boosting ? 1.4 : 1.0);
      this.boatSpeed = THREE.MathUtils.damp(this.boatSpeed, throttle * maxSpd, 3.2, dt);
      this.boatYaw += steer * 1.45 * dt * (0.4 + Math.min(0.6, Math.abs(this.boatSpeed) / 10));
      this.boatX += Math.sin(this.boatYaw) * this.boatSpeed * dt;
      this.boatZ += Math.cos(this.boatYaw) * this.boatSpeed * dt;
      const distC = Math.hypot(this.boatX, this.boatZ);
      if (distC > 132) {
        const s = 132 / distC;
        this.boatX *= s;
        this.boatZ *= s;
      }
      const bobY = WATER_LEVEL + 0.14 + Math.sin(this.elapsed * 2.1 + this.boatX * 0.1) * 0.12;
      this.activeBoatHandle.group.position.set(this.boatX, bobY, this.boatZ);
      this.activeBoatHandle.group.rotation.set(
        Math.sin(this.elapsed * 1.7) * 0.025,
        this.boatYaw,
        Math.cos(this.elapsed * 1.4) * 0.03
      );
      this.px = this.boatX;
      this.pz = this.boatZ;
      this.py = bobY + 0.85;
      this.playerYaw = this.boatYaw;
      this.character.root.position.set(this.px, this.py, this.pz);
      this.character.root.rotation.y = this.playerYaw;
      this.character.updateAnimation('idle', dt, 0, this.elapsed);
      exp.setPilotingBoat(true, Math.abs(this.boatSpeed));
      this.boatSyncTimer += dt;
      if (this.boatSyncTimer >= 1.2) {
        this.boatSyncTimer = 0;
        const mp = useMpStore.getState();
        if (mp.inMultiplayerWorld && mp.activeWorld && mp.token && boat) {
          fetch('/api/exp/boat', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${mp.token}`,
            },
            body: JSON.stringify({
              worldId: mp.activeWorld.worldId,
              boat: {
                id: boat.id,
                type: boat.type,
                name: boat.customization.name,
                zone: this.activeZone,
                x: this.boatX,
                z: this.boatZ,
                yaw: this.boatYaw,
                hullColor: boat.customization.hullColor,
                sailColor: boat.customization.sailColor,
                flagColor: boat.customization.flagColor,
              },
            }),
          }).catch(() => {});
        }
      }
      this.currentPrompt = null;
      this.lastPromptTargetId = null;
      return;
    }

    // Input direction
    let ix = this.mobileMove.x;
    let iz = this.mobileMove.y;
    if (!isMenuLocked) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iz += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iz -= 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;
    }

    const inputLen = Math.hypot(ix, iz);
    if (inputLen > 1) {
      ix /= inputLen;
      iz /= inputLen;
    }

    // Camera-relative movement vectors
    _forward.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    _right.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
    _moveDir.set(0, 0, 0);
    _moveDir.addScaledVector(_forward, iz);
    _moveDir.addScaledVector(_right, ix);
    if (_moveDir.lengthSq() > 0.0001) _moveDir.normalize();

    const wantsRun =
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.mobileRun) &&
      inputLen > 0.2 &&
      !this.isSwimming &&
      this.stats.stamina > 6;

    const finsBoost = exp.divingGear.includes('diving_fins') ? 1.45 : 1.0;
    const maxSpeed = this.isSwimming ? 4.4 * finsBoost : wantsRun ? 10.2 : 6.0;
    const accel = this.grounded ? 14 : 6;
    this.vx = THREE.MathUtils.damp(this.vx, _moveDir.x * maxSpeed, accel, dt);
    this.vz = THREE.MathUtils.damp(this.vz, _moveDir.z * maxSpeed, accel, dt);

    const prevX = this.px;
    const prevZ = this.pz;
    let nx = this.px + this.vx * dt;
    let nz = this.pz + this.vz * dt;

    // Keep inside island perimeter
    const maxRadius = this.activeZone === 'main_island' ? ISLAND_RADIUS + 4 : 62;
    const distCenter = Math.hypot(nx, nz);
    if (distCenter > maxRadius) {
      const s = maxRadius / distCenter;
      nx *= s;
      nz *= s;
    }

    // Main Island prop collision push-out
    if (this.activeZone === 'main_island') {
      for (const c of this.props.colliders) {
        const dx = nx - c.x;
        const dz = nz - c.z;
        const d = Math.hypot(dx, dz);
        const minD = c.radius + 0.45;
        if (d < minD && d > 0.001) {
          nx = c.x + (dx / d) * minD;
          nz = c.z + (dz / d) * minD;
        }
      }
    }

    this.px = nx;
    this.pz = nz;

    // Ground & water detection (isolated per active world zone)
    if (this.activeZone === 'underwater' && this.activeExpansionScene) {
      this.isSwimming = true;
      this.grounded = false;
      const bedY = this.activeExpansionScene.getHeightAt(this.px, this.pz) + 0.8;
      let vInput = this.verticalSwimInput;
      if (!isMenuLocked) {
        if (this.keys.has('Space')) vInput = 1;
        else if (this.keys.has('ControlLeft') || this.keys.has('ControlRight')) vInput = -1;
      }
      this.vy = THREE.MathUtils.damp(this.vy, vInput * 5.2, 6, dt);
      this.py = THREE.MathUtils.clamp(this.py + this.vy * dt, bedY, WATER_LEVEL - 1.2);
      const depth = Math.max(2, WATER_LEVEL - this.py);
      const drainRate = exp.divingGear.includes('diving_suit') ? 1.4 : exp.divingGear.includes('diving_goggles') ? 2.4 : 3.8;
      const nextOx = Math.max(0, exp.oxygen - drainRate * dt);
      exp.setUnderwaterState(true, depth, nextOx);
      if (nextOx < exp.maxOxygen * 0.25) {
        this.lowOxygenWarnTimer -= dt;
        if (this.lowOxygenWarnTimer <= 0) {
          this.lowOxygenWarnTimer = 4.0;
          this.audio.playWarning();
          store.pushToast(
            store.settings.language === 'uz' ? 'Kislorod kamayib bormoqda!' : 'Low oxygen!',
            'warning'
          );
        }
      }
      if (nextOx <= 0.1) {
        store.pushToast(
          store.settings.language === 'uz'
            ? 'Kislorod tugadi! Sirtga olib chiqilmoqdasiz.'
            : 'Out of oxygen! Surfacing.',
          'warning'
        );
        this.surfaceFromUnderwater();
        return;
      }
      for (const site of UNDERWATER_SITES) {
        if (Math.hypot(this.px - site.pos[0], this.pz - site.pos[2]) < 10) {
          exp.markSiteDiscovered(site.id);
        }
      }
    } else if (this.activeZone !== 'main_island' && this.activeExpansionScene) {
      const terrainY = this.activeExpansionScene.getHeightAt(this.px, this.pz);
      this.isSwimming = this.activeZone !== 'sky_island' && terrainY < WATER_LEVEL - 0.55;
      const floorY = this.isSwimming ? WATER_LEVEL - 0.45 : terrainY;
      if (!this.grounded || this.py > floorY + 0.08) {
        this.vy -= (this.isSwimming ? 8 : 22) * dt;
        this.py += this.vy * dt;
        if (this.py <= floorY) {
          if (this.vy < -5) this.landTimer = 0.16;
          this.py = floorY;
          this.vy = 0;
          this.grounded = true;
        }
      } else {
        this.py = THREE.MathUtils.damp(this.py, floorY, 20, dt);
        this.grounded = true;
        this.vy = 0;
      }
      if (exp.oxygen < exp.maxOxygen || exp.isUnderwater) {
        exp.setUnderwaterState(false, 0, Math.min(exp.maxOxygen, exp.oxygen + 18 * dt));
      }
    } else {
      const terrainY = getTerrainHeight(this.px, this.pz);
      const waterY = getSurfaceWaterLevel(this.px, this.pz);
      const inDeepWater = terrainY < waterY - 0.55;
      this.isSwimming = inDeepWater;

      const floorY = inDeepWater ? waterY - 0.5 : terrainY;
      if (!this.grounded || this.py > floorY + 0.08) {
        this.vy -= (inDeepWater ? 8 : 22) * dt;
        this.py += this.vy * dt;
        if (this.py <= floorY) {
          if (this.vy < -5) this.landTimer = 0.16;
          this.py = floorY;
          this.vy = 0;
          this.grounded = true;
        }
      } else {
        this.py = THREE.MathUtils.damp(this.py, floorY, 20, dt);
        this.grounded = true;
        this.vy = 0;
      }
      if (exp.oxygen < exp.maxOxygen || exp.isUnderwater) {
        exp.setUnderwaterState(false, 0, Math.min(exp.maxOxygen, exp.oxygen + 20 * dt));
      }
    }

    const horizSpeed = Math.hypot(this.vx, this.vz);
    if (horizSpeed > 0.45) {
      const targetYaw = Math.atan2(this.vx, this.vz);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * Math.min(1, dt * 11);

      this.stepTimer -= dt * (wantsRun ? 1.45 : 1);
      if (this.stepTimer <= 0 && (this.grounded || this.isSwimming)) {
        this.audio.playStep(getSurfaceType(this.px, this.pz));
        this.stepTimer = 0.36;
      }
    }

    // Track beach distance for Quest 01
    const moved = Math.hypot(this.px - prevX, this.pz - prevZ);
    if (moved > 0.001 && moved < 3) {
      store.addBeachDistance(moved);
      const c1 = store.setQuestProgress('q1_wake_up', moved, true);
      if (c1) this.handleQuestComplete(c1);
    }

    // Update cooldown & centralized balanced survival system
    this.collectCooldown = Math.max(0, this.collectCooldown - dt);
    const nearCampfire = store.buildings.some(
      (b) => b.type === 'campfire' && Math.hypot(b.x - this.px, b.z - this.pz) < 6.5
    );
    const nearShelter = store.buildings.some(
      (b) => b.type === 'shelter' && Math.hypot(b.x - this.px, b.z - this.pz) < 6.5
    );
    const warnings = tickSurvival(this.stats, {
      dt,
      isRunning: wantsRun && horizSpeed > 1.2,
      isMoving: horizSpeed > 0.55,
      isSwimming: this.isSwimming,
      nearCampfire,
      nearShelter,
      language: store.settings.language,
      warningTimers: this.warningTimers,
    });
    for (const w of warnings) {
      this.audio.playWarning();
      store.pushToast(w.message, 'warning');
    }

    // Region discovery & map fog reveal
    const reg = getRegionAt(this.px, this.pz);
    this.currentRegion = reg;
    if (store.markRegionDiscovered(reg)) {
      this.audio.playDiscovery();
      store.showRegionBanner(reg);
      if (useMpStore.getState().inMultiplayerWorld) {
        mpClient.syncRegionDiscovered(reg);
      }
      progressionClient.recordEvent('region_discover', { eventKey: reg, metaId: reg });
      store.advanceAdventureQuest('eq_full_island', store.discoveredRegions.length, false);
      if (reg === 'crystal_lake') {
        const c = store.setQuestProgress('q3_find_water', 1);
        if (c) this.handleQuestComplete(c);
      } else if (reg === 'green_forest') {
        const c = store.setQuestProgress('q5_explore_forest', 1);
        if (c) this.handleQuestComplete(c);
      } else if (reg === 'lost_base') {
        store.startCinematic('lost_base_enter');
        const c = store.setQuestProgress('q7_lost_base', 1);
        if (c) this.handleQuestComplete(c);
      }
    }

    const gx = Math.floor(((this.px + 105) / 210) * MAP_EXPLORE_GRID);
    const gz = Math.floor(((this.pz + 105) / 210) * MAP_EXPLORE_GRID);
    if (gx >= 0 && gx < MAP_EXPLORE_GRID && gz >= 0 && gz < MAP_EXPLORE_GRID) {
      store.markExploredCell(gz * MAP_EXPLORE_GRID + gx);
    }

    // Determine character animation
    let anim: CharacterAnimState = 'idle';
    if (this.actionAnimTimer > 0) {
      this.actionAnimTimer -= dt;
      anim = this.actionAnimState;
    } else if (this.landTimer > 0) {
      this.landTimer -= dt;
      anim = 'land';
    } else if (this.isSwimming) {
      anim = 'swim';
    } else if (!this.grounded) {
      anim = 'jump';
    } else if (store.buildModeType) {
      anim = 'carry';
    } else if (wantsRun && horizSpeed > 1.2) {
      anim = 'run';
    } else if (horizSpeed > 0.55) {
      anim = 'walk';
    }

    this.character.root.position.set(this.px, this.py, this.pz);
    this.character.root.rotation.y = this.playerYaw;
    this.character.updateAnimation(anim, dt, horizSpeed, this.elapsed);

    // Real diving headlamp glow when player owns underwater_light
    if (this.diveLamp) {
      const targetLamp =
        (this.activeZone === 'underwater' || this.isSwimming) &&
        exp.divingGear.includes('underwater_light')
          ? 24
          : 0;
      this.diveLamp.intensity = THREE.MathUtils.damp(this.diveLamp.intensity, targetLamp, 6, dt);
    }

    if (useMpStore.getState().inMultiplayerWorld) {
      mpClient.sendMove(this.px, this.py, this.pz, this.playerYaw, anim);
    }

    // Subtle FOV widening when running
    const targetFov = wantsRun ? 62 : 56;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }

    // Update audio ambience distances, day-night, and underwater low-pass
    const distLake = Math.hypot(this.px - LAKE_CENTER.x, this.pz - LAKE_CENTER.z);
    const distOcean = Math.max(0, ISLAND_RADIUS - Math.hypot(this.px, this.pz));
    this.audio.updateAmbience(this.currentRegion, this.weather, distLake, distOcean, this.timeOfDay, this.isSwimming);

    this.updateInteractPrompt();
  }

  private updateInteractPrompt(): void {
    const store = useGameStore.getState();
    const lang = store.settings.language;
    let bestDist = 4.4;
    let prompt: InteractPrompt | null = null;
    let bestId: string | null = null;

    // Shoreline boarding prompt for the real moored 3D boat
    const expState = useExpansionStore.getState();
    if (
      this.activeBoatHandle &&
      !expState.pilotingBoat &&
      this.activeZone !== 'underwater' &&
      this.activeZone !== 'sky_island'
    ) {
      const dBoat = Math.hypot(this.px - this.boatX, this.pz - this.boatZ);
      if (dBoat < 6.4) {
        const b = expState.ownedBoats.find((it) => it.id === expState.activeBoatId) || expState.ownedBoats[0];
        bestDist = dBoat;
        bestId = 'moored_boat';
        prompt = {
          id: 'moored_boat',
          title: b?.customization.name || (lang === 'uz' ? 'Qayiq' : 'Boat'),
          subtitle: lang === 'uz' ? 'Qayiqqa chiqish va suzish' : 'Board & sail',
          key: 'E',
          type: 'board_boat',
        };
      }
    }

    // Non-main expansion island / underwater resource nodes
    if (this.activeZone !== 'main_island' && this.activeExpansionScene) {
      for (const node of this.activeExpansionScene.nodes) {
        if (node.depleted) continue;
        const d = this.activeZone === 'underwater'
          ? Math.hypot(this.px - node.x, this.py - node.y, this.pz - node.z)
          : Math.hypot(this.px - node.x, this.pz - node.z);
        if (d < Math.min(bestDist, 5.2)) {
          bestDist = d;
          bestId = node.id;
          const rDef = EXPANSION_RESOURCES[node.resourceId];
          prompt = {
            id: node.id,
            title: rDef.name[lang],
            subtitle: lang === 'uz' ? 'Yig‘ish (+1)' : 'Collect (+1)',
            key: 'E',
            type: 'expansion_node',
          };
        }
      }
      this.currentPrompt = prompt;
      this.lastPromptTargetId = bestId;
      return;
    }

    // Resource nodes & clues
    for (const node of this.props.resourceNodes) {
      if (node.depleted) continue;
      const d = Math.hypot(this.px - node.x, this.pz - node.z);
      if (d < bestDist) {
        bestDist = d;
        bestId = node.id;
        if (node.kind === 'door_lock') {
          prompt = {
            id: node.id,
            title: store.vaultUnlocked
              ? (lang === 'uz' ? 'Baza eshigi ochiq' : 'Vault unlocked')
              : node.promptLabel![lang],
            subtitle: store.vaultUnlocked ? '' : (lang === 'uz' ? 'Signal kaliti kerak' : 'Signal Key needed'),
            key: 'E',
            type: 'door',
          };
        } else if (node.kind === 'clue_mountain' || node.kind === 'clue_base_1' || node.kind === 'clue_base_2') {
          prompt = {
            id: node.id,
            title: node.promptLabel![lang],
            subtitle: lang === 'uz' ? 'O‘qish va yozib olish' : 'Inspect clue',
            key: 'E',
            type: 'clue',
          };
        } else {
          prompt = {
            id: node.id,
            title: node.promptLabel ? node.promptLabel[lang] : ITEMS[node.itemId].name[lang],
            subtitle: `+${node.amount}`,
            key: 'E',
            type: 'resource',
          };
        }
      }
    }

    // Placed interactive buildings
    for (const b of store.buildings) {
      const spec = BUILDING_CATALOG[b.type];
      if (!spec.interactive) continue;
      const d = Math.hypot(this.px - b.x, this.pz - b.z);
      if (d < Math.min(bestDist, 4.4)) {
        bestDist = d;
        bestId = b.id;
        let sub = '';
        let pType: InteractPrompt['type'] = 'building';
        switch (spec.interactive) {
          case 'sleep':
            sub = lang === 'uz' ? 'Uxlash (energiyani tiklash)' : 'Sleep & restore';
            pType = 'bed';
            break;
          case 'warm':
            sub = lang === 'uz' ? 'Isinish va dam olish' : 'Warm up';
            break;
          case 'sit':
            sub = lang === 'uz' ? 'O‘tirish' : 'Sit & rest';
            break;
          case 'storage':
            sub = lang === 'uz' ? `Ochish (${spec.storageCapacity ?? 12} katak)` : `Open (${spec.storageCapacity ?? 12} slots)`;
            pType = 'storage';
            break;
          case 'workbench':
            sub = lang === 'uz' ? 'Dastgohda yasash' : 'Open Workbench';
            pType = 'workbench';
            break;
          case 'door_toggle':
            sub = b.state?.isOpen ? UI_TEXT[lang].closeDoor : UI_TEXT[lang].openDoor;
            pType = 'door_toggle';
            break;
          case 'water_container':
            sub = lang === 'uz' ? 'Toza suv olish / ichish' : 'Drink & refill water';
            pType = 'water_container';
            break;
        }
        prompt = {
          id: b.id,
          title: spec.name[lang],
          subtitle: sub,
          key: 'E',
          type: pType,
          canCustomize: true,
        };
      }
    }

    // Dropped world items check
    for (const d of store.droppedItems) {
      const dist = Math.hypot(this.px - d.x, this.pz - d.z);
      if (dist < bestDist) {
        bestDist = dist;
        bestId = d.id;
        prompt = {
          id: d.id,
          title: ITEMS[d.itemId].name[lang],
          subtitle: `${UI_TEXT[lang].pickupItem} (×${d.quantity})`,
          key: 'E',
          type: 'dropped',
        };
      }
    }

    // Story Discoveries (18 hidden lore spots across all 6 regions)
    for (const def of DISCOVERIES) {
      const dist = Math.hypot(this.px - def.x, this.pz - def.z);
      if (dist < Math.min(bestDist, 3.8)) {
        bestDist = dist;
        bestId = def.id;
        const already = store.discoveriesFound.some((d) => d.id === def.id);
        prompt = {
          id: def.id,
          title: def.name[lang],
          subtitle: already
            ? lang === 'uz' ? 'Kundalikda ko‘rish' : 'Read in Journal'
            : lang === 'uz' ? 'O‘rganish va saqlash' : 'Inspect discovery',
          key: 'E',
          type: 'discovery',
        };
      }
    }

    // Old Radio Station (Quest 02)
    if (Math.hypot(this.px - STORY_LANDMARKS.oldRadio.x, this.pz - STORY_LANDMARKS.oldRadio.z) < Math.min(bestDist, 3.8)) {
      bestId = 'old_radio';
      prompt = {
        id: 'old_radio',
        title: lang === 'uz' ? 'Eski radio qurilmasi' : 'Old Radio Station',
        subtitle: store.radioActivated
          ? lang === 'uz' ? 'Signal faol' : 'Signal online'
          : lang === 'uz' ? 'Radioni ishga tushirish' : 'Activate radio',
        key: 'E',
        type: 'radio',
      };
    }

    // Ancient Arch — Symbol Sequence Puzzle
    if (Math.hypot(this.px - STORY_LANDMARKS.ancientArchPuzzle.x, this.pz - STORY_LANDMARKS.ancientArchPuzzle.z) < 4.2) {
      bestId = 'symbol_puzzle';
      prompt = {
        id: 'symbol_puzzle',
        title: PUZZLE_TITLES.symbol_puzzle[lang],
        subtitle: store.solvedPuzzles.includes('symbol_puzzle')
          ? lang === 'uz' ? 'Yechilgan' : 'Solved'
          : lang === 'uz' ? 'Jumboqni ochish' : 'Open puzzle',
        key: 'E',
        type: 'puzzle',
      };
    }

    // Hidden Cave Ancient Door Puzzle
    if (Math.hypot(this.px - STORY_LANDMARKS.hiddenCave.x, this.pz - STORY_LANDMARKS.hiddenCave.z) < 4.6) {
      bestId = 'ancient_door_puzzle';
      prompt = {
        id: 'ancient_door_puzzle',
        title: PUZZLE_TITLES.ancient_door_puzzle[lang],
        subtitle: store.caveDoorOpen
          ? lang === 'uz' ? 'Eshik ochiq' : 'Door unlocked'
          : lang === 'uz' ? 'Eshik jumboqini yechish' : 'Unlock ancient door',
        key: 'E',
        type: 'puzzle',
      };
    }

    // Lost Base Exterior Power Relay Puzzle
    if (Math.hypot(this.px - STORY_LANDMARKS.basePowerRelay.x, this.pz - STORY_LANDMARKS.basePowerRelay.z) < 3.6) {
      bestId = 'energy_puzzle';
      prompt = {
        id: 'energy_puzzle',
        title: PUZZLE_TITLES.energy_puzzle[lang],
        subtitle: store.basePowerOn
          ? lang === 'uz' ? 'Quvvat yoqilgan' : 'Power online'
          : lang === 'uz' ? 'Elektr tizimini ulash' : 'Restore power',
        key: 'E',
        type: 'puzzle',
      };
    }

    // Lost Base Main Story Terminal Puzzle
    if (Math.hypot(this.px - STORY_LANDMARKS.baseMainTerminal.x, this.pz - STORY_LANDMARKS.baseMainTerminal.z) < 3.6) {
      bestId = 'terminal_puzzle';
      prompt = {
        id: 'terminal_puzzle',
        title: PUZZLE_TITLES.terminal_puzzle[lang],
        subtitle: store.terminalActivated
          ? lang === 'uz' ? 'Baza faol' : 'Terminal active'
          : lang === 'uz' ? 'Terminalni tiklash' : 'Restore terminal',
        key: 'E',
        type: 'puzzle',
      };
    }

    // Fresh water edge check near Crystal Lake
    if (!prompt) {
      const dl = Math.hypot(this.px - LAKE_CENTER.x, this.pz - LAKE_CENTER.z);
      if (dl < LAKE_RADIUS + 2.8 && dl > LAKE_RADIUS - 3.5) {
        prompt = {
          id: 'lake_drink',
          title: lang === 'uz' ? 'Billur Ko‘l suvi' : 'Crystal Lake water',
          subtitle: lang === 'uz' ? 'Ichish va to‘plash' : 'Drink & gather',
          key: 'E',
          type: 'water',
        };
        bestId = 'lake_drink';
      }
    }

    this.currentPrompt = prompt;
    this.lastPromptTargetId = bestId;
  }

  private updateCamera(mode: GameMode, dt: number): void {
    if (mode === 'menu') {
      this.menuOrbitAngle += dt * 0.085;
      const r = 104;
      this.camera.position.set(
        Math.sin(this.menuOrbitAngle) * r,
        34 + Math.sin(this.menuOrbitAngle * 2) * 5,
        Math.cos(this.menuOrbitAngle) * r + 8
      );
      this.camera.lookAt(2, 5, -4);
      return;
    }

    const cin = useGameStore.getState().activeCinematic;
    if (cin) {
      const angle = this.elapsed * 0.25;
      const dist = cin.id === 'lost_base_enter' ? 18 : 11.5;
      const focusX =
        cin.id === 'ancient_door_open'
          ? STORY_LANDMARKS.hiddenCave.x
          : cin.id === 'signal_found'
            ? STORY_LANDMARKS.oldRadio.x
            : cin.id === 'lost_base_enter' || cin.id === 'terminal_activated'
              ? 48
              : this.px;
      const focusZ =
        cin.id === 'ancient_door_open'
          ? STORY_LANDMARKS.hiddenCave.z
          : cin.id === 'signal_found'
            ? STORY_LANDMARKS.oldRadio.z
            : cin.id === 'lost_base_enter' || cin.id === 'terminal_activated'
              ? -44
              : this.pz;
      const fy = Math.max(1.5, getTerrainHeight(focusX, focusZ));
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, focusX + Math.sin(angle) * dist, 3.2, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, fy + 6.2, 3.2, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, focusZ + Math.cos(angle) * dist, 3.2, dt);
      this.camera.lookAt(focusX, fy + 1.8, focusZ);
      return;
    }

    if (mode === 'intro') {
      this.introProgress = Math.min(1, this.introProgress + dt * 0.3);
      const t = 1 - Math.pow(1 - this.introProgress, 3);
      const startPos = new THREE.Vector3(24, 34, 96);
      const endPos = new THREE.Vector3(this.px, this.py + 4.8, this.pz + 9.2);
      this.camera.position.lerpVectors(startPos, endPos, t);
      this.camera.lookAt(this.px, this.py + 1.6, this.pz - 6 * (1 - t));
      if (this.introProgress >= 1) {
        useGameStore.getState().setMode('playing');
      }
      return;
    }

    // Third-person smooth follow camera with terrain collision avoidance
    _camTarget.set(this.px, this.py + 1.85, this.pz);
    const cosP = Math.cos(this.camPitch);
    const sinP = Math.sin(this.camPitch);
    _camDesired.set(
      _camTarget.x + Math.sin(this.camYaw) * cosP * this.camDist,
      _camTarget.y + sinP * this.camDist,
      _camTarget.z + Math.cos(this.camYaw) * cosP * this.camDist
    );

    const camGround =
      this.activeZone !== 'main_island' && this.activeExpansionScene
        ? this.activeExpansionScene.getHeightAt(_camDesired.x, _camDesired.z) + 1.2
        : getTerrainHeight(_camDesired.x, _camDesired.z) + 1.3;
    const minWaterCam =
      this.activeZone === 'underwater' || this.activeZone === 'sky_island'
        ? -999
        : Math.max(WATER_LEVEL, getSurfaceWaterLevel(_camDesired.x, _camDesired.z)) + 1.2;
    _camDesired.y = Math.max(_camDesired.y, camGround, minWaterCam);

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, 12, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, 12, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, 12, dt);
    this.camera.lookAt(_camTarget);
  }

  private pushHudSnapshot(): void {
    const store = useGameStore.getState();
    const nearCampfire = store.buildings.some(
      (b) => b.type === 'campfire' && Math.hypot(b.x - this.px, b.z - this.pz) < 6.5
    );
    const nearShelter = store.buildings.some(
      (b) => b.type === 'shelter' && Math.hypot(b.x - this.px, b.z - this.pz) < 6.5
    );
    const timePhase =
      this.timeOfDay >= 5 && this.timeOfDay < 11
        ? 'morning'
        : this.timeOfDay >= 11 && this.timeOfDay < 17
          ? 'afternoon'
          : this.timeOfDay >= 17 && this.timeOfDay < 20.5
            ? 'evening'
            : 'night';

    store.setHud({
      playerX: this.px,
      playerY: this.py,
      playerZ: this.pz,
      playerYaw: this.playerYaw,
      currentRegion: this.currentRegion,
      isSwimming: this.isSwimming,
      isMoving: Math.hypot(this.vx, this.vz) > 0.5,
      animState: this.actionAnimTimer > 0 ? this.actionAnimState : 'idle',
      timeOfDay: this.timeOfDay,
      day: this.day,
      timePhase,
      weather: this.weather,
      nearCampfire,
      nearShelter,
      windIntensity: this.livingWorld.wind.intensity,
      temperatureC: this.temperatureC,
      isUnderwater: this.isSwimming,
      activeWorldEvent: this.livingWorld.activeEvent,
      stats: { ...this.stats },
      prompt: this.currentPrompt,
    });
  }

  private animateWorldProps(time: number, dt: number): void {
    // Wind-reactive swaying palms & trees
    const windMul = 0.7 + this.livingWorld.wind.intensity * 1.3;
    for (let i = 0; i < this.props.swayingTrees.length; i++) {
      const t = this.props.swayingTrees[i];
      t.rotation.z = Math.sin(time * (0.85 + this.livingWorld.wind.intensity * 0.5) + i * 0.7) * 0.024 * windMul;
    }

    // Lost Base radar dish slowly rotates
    if (this.props.radarDish) {
      this.props.radarDish.rotation.y += dt * 0.45;
    }

    // Smoothly slide vault door open once unlocked
    if (this.props.vaultDoor) {
      const targetY = useGameStore.getState().vaultUnlocked ? 6.2 : 2.1;
      this.props.vaultDoor.position.y = THREE.MathUtils.damp(this.props.vaultDoor.position.y, targetY, 3, dt);
    }

    // Bobbing collectibles (clues, signal beacon, fresh water indicators)
    for (const [, mesh] of this.props.resourceMeshes) {
      if (!mesh.visible) continue;
      const bob = mesh.getObjectByName('bob');
      if (bob) {
        if (bob.userData.baseY === undefined) bob.userData.baseY = bob.position.y;
        bob.rotation.y += dt * 1.4;
        bob.position.y = bob.userData.baseY + Math.sin(time * 2.5) * 0.12;
      }
    }

    // Campfire/torch flames flicker, night lamps glow, hinged doors swing, flags sway, pop-in builds
    const isNightish = this.timeOfDay < 6.5 || this.timeOfDay > 18.0;
    const buildingsById = new Map(useGameStore.getState().buildings.map((b) => [b.id, b]));
    this.placedBuildingMeshes.forEach((group, id) => {
      const b = buildingsById.get(id);

      // Construction pop-in scale animation
      const popT = this.buildingPopTimers.get(id);
      if (popT !== undefined) {
        const nextT = popT + dt * 3.1;
        if (nextT >= 1) {
          group.scale.setScalar(b?.scale ?? 1);
          this.buildingPopTimers.delete(id);
        } else {
          // Springy ease-out overshoot
          const s = 1 - Math.pow(1 - nextT, 3) + Math.sin(nextT * Math.PI) * 0.14;
          group.scale.setScalar(Math.max(0.15, s * (b?.scale ?? 1)));
          this.buildingPopTimers.set(id, nextT);
        }
      }

      // Smooth hinged door animations
      const openAngle = b?.state?.isOpen ? -Math.PI * 0.56 : 0;
      const singlePivot = group.getObjectByName('door_pivot');
      if (singlePivot) {
        singlePivot.rotation.y = THREE.MathUtils.damp(singlePivot.rotation.y, openAngle, 9, dt);
      }
      const leftPivot = group.getObjectByName('door_pivot_l');
      const rightPivot = group.getObjectByName('door_pivot_r');
      if (leftPivot && rightPivot) {
        const target = b?.state?.isOpen ? -Math.PI * 0.54 : 0;
        leftPivot.rotation.y = THREE.MathUtils.damp(leftPivot.rotation.y, target, 9, dt);
        rightPivot.rotation.y = THREE.MathUtils.damp(rightPivot.rotation.y, -target, 9, dt);
      }

      // Flag breeze wave
      const flag = group.getObjectByName('flag_cloth');
      if (flag) {
        flag.rotation.y = Math.sin(time * 2.8 + id.length) * 0.18;
      }

      // Night-responsive camp lamp light
      const lampLight = group.getObjectByName('lamp_light') as THREE.PointLight | undefined;
      if (lampLight) {
        lampLight.intensity = isNightish ? 14 + Math.sin(time * 3) * 0.8 : 2.0;
      }

      const flame = group.getObjectByName('flame');
      if (flame) {
        flame.scale.set(
          1 + Math.sin(time * 14) * 0.1,
          1 + Math.cos(time * 11) * 0.16,
          1 + Math.sin(time * 13) * 0.1
        );
      }
      const light = group.getObjectByName('fire_light') as THREE.PointLight | undefined;
      if (light) {
        light.intensity = 11 + Math.sin(time * 16) * 2.2;
      }
    });

    // Respawn depleted nodes whose timers expired
    const now = Date.now();
    const store = useGameStore.getState();
    for (const n of this.props.resourceNodes) {
      if (n.depleted && n.respawnAt && now >= n.respawnAt) {
        n.depleted = false;
        n.respawnAt = undefined;
        store.clearDepletedNode(n.id);
        const m = this.props.resourceMeshes.get(n.id);
        if (m) m.visible = true;
      }
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.isDisposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.isDisposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    const store = useGameStore.getState();
    const mode = store.mode;

    if (mode !== 'paused') {
      this.elapsed += dt;

      if (mode === 'playing') {
        // Configurable day-night clock (default 1.0 = 1 real min per in-game hour)
        const speed = Math.max(0.1, store.settings.dayNightSpeed ?? 1);
        this.timeOfDay += dt * (1 / 60) * speed;
        if (this.timeOfDay >= 24) {
          this.timeOfDay -= 24;
          this.day += 1;
        }
        // Smooth, unhurried weather shifts including post-rain rainbows
        this.weatherTimer -= dt;
        if (this.weatherTimer <= 0) {
          this.weatherIdx = (this.weatherIdx + 1) % WEATHERS.length;
          this.weather = WEATHERS[this.weatherIdx];
          this.weatherTimer = this.weather === 'post_rain' ? 55 + Math.random() * 25 : 90 + Math.random() * 65;
        }

        this.updatePlayer(dt);
        this.updateBuildPreview();

        progressionClient.recordEvent('playtime_tick', { amount: 60 });
        // Auto-save every 45 seconds (single-player only so MP never overwrites local save)
        if (!useMpStore.getState().inMultiplayerWorld) {
          this.autoSaveTimer += dt;
          if (this.autoSaveTimer >= 45) {
            this.autoSaveTimer = 0;
            this.saveToSlot(store.currentSlotId, true);
          }
        }
      } else if (mode === 'menu') {
        this.character.updateAnimation('idle', dt, 0, this.elapsed);
      }

      const activeTime = mode === 'menu' ? 10.2 : this.timeOfDay;
      const activeWeather: WeatherType = mode === 'menu' ? 'sunny' : this.weather;
      const lwState = this.livingWorld.update(
        this.elapsed,
        dt,
        activeTime,
        activeWeather,
        this.currentRegion,
        this.px,
        this.pz,
        mode === 'playing' ? (ev) => this.handleWorldEvent(ev) : undefined
      );
      this.temperatureC = lwState.temperatureC;

      const envState = this.env.update(
        activeTime,
        activeWeather,
        this.elapsed,
        dt,
        this.character.root.position,
        this.currentRegion,
        this.livingWorld.wind.dirX,
        this.livingWorld.wind.dirZ,
        lwState.activeEvent === 'shooting_star'
      );
      this.water.update(this.elapsed, dt, envState.skyBrightness, activeWeather === 'rainy');
      if (this.activeBoatHandle) {
        const expTick = useExpansionStore.getState();
        if (!expTick.pilotingBoat) {
          this.activeBoatHandle.group.position.y =
            WATER_LEVEL + 0.14 + Math.sin(this.elapsed * 1.9 + this.boatX * 0.1) * 0.1;
          this.activeBoatHandle.group.rotation.z = Math.cos(this.elapsed * 1.3) * 0.028;
        }
        this.activeBoatHandle.update(this.elapsed, dt, expTick.pilotingBoat ? Math.abs(this.boatSpeed) : 0);
      }
      if (this.activeExpansionScene) {
        this.activeExpansionScene.update(this.elapsed, dt);
      }
      this.storyWorld.update(this.elapsed, dt, {
        foundIds: new Set(store.discoveriesFound.map((d) => d.id)),
        radioActivated: store.radioActivated,
        caveDoorOpen: store.caveDoorOpen,
        basePowerOn: store.basePowerOn,
        terminalActivated: store.terminalActivated,
      });
      if (store.activeCinematic) {
        const nextP = store.activeCinematic.progress + dt / store.activeCinematic.duration;
        if (nextP >= 1) store.finishCinematic();
        else store.updateCinematicProgress(nextP);
      }
      this.wildlife.update(
        this.elapsed,
        dt,
        this.px,
        this.pz,
        activeWeather,
        store.buildings,
        mode === 'playing' ? (sp) => this.handleWildlifeDiscovery(sp) : undefined
      );
      this.collectEffects.update(dt);
      this.droppedItemMeshes.forEach((m) => {
        const bob = m.getObjectByName('bob');
        if (bob) {
          bob.rotation.y += dt * 1.8;
          bob.position.y = 0.35 + Math.sin(this.elapsed * 3.0) * 0.09;
        }
      });
      const mpState = useMpStore.getState();
      if (mpState.inMultiplayerWorld && mode === 'playing') {
        this.remotePlayers.update(
          mpState.remotePlayers,
          mpState.profile?.playerId,
          this.px,
          this.pz,
          this.elapsed,
          dt
        );
      } else {
        this.remotePlayers.clear();
      }

      this.animateWorldProps(this.elapsed, dt);
      this.updateCamera(mode, dt);

      this.hudTimer += dt;
      if (this.hudTimer >= 0.14 && mode === 'playing') {
        this.hudTimer = 0;
        this.pushHudSnapshot();
      }
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) this.afterDraw(this.tick);
    else this.frameId = requestAnimationFrame(this.tick);
  };

  private onKeyDown = (e: KeyboardEvent) => {
    // Ignore typing inside input fields
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    this.keys.add(e.code);

    const store = useGameStore.getState();
    if (store.mode === 'menu' || store.mode === 'intro') return;

    if (e.code === 'Escape') {
      if (store.buildModeType) {
        this.cancelBuildMode();
        return;
      }
      if (store.activeClueModal) {
        store.setActiveClueModal(null);
        return;
      }
      const expStore = useExpansionStore.getState();
      if (expStore.worldMapOpen || expStore.boatYardOpen) {
        expStore.setWorldMapOpen(false);
        expStore.setBoatYardOpen(false);
        return;
      }
      if (store.activePanel !== 'none') {
        store.setActivePanel('none');
        return;
      }
      const next = store.mode === 'paused' ? 'playing' : 'paused';
      store.setMode(next);
      this.audio.setPaused(next === 'paused');
      this.audio.playClick();
      return;
    }

    if (e.code === 'Tab') {
      e.preventDefault();
      if (store.mode === 'playing') {
        store.setActivePanel(store.activePanel === 'inventory' ? 'none' : 'inventory');
        this.audio.playClick();
      }
      return;
    }

    if (e.code === 'KeyM' && store.mode === 'playing') {
      store.setActivePanel(store.activePanel === 'map' ? 'none' : 'map');
      this.audio.playClick();
      return;
    }

    if (e.code === 'KeyC' && store.mode === 'playing') {
      const next = store.activePanel === 'crafting' ? 'none' : 'crafting';
      if (next === 'crafting') store.setCraftingAtWorkbench(false);
      store.setActivePanel(next);
      this.audio.playClick();
      return;
    }

    if (e.code === 'KeyB' && store.mode === 'playing') {
      if (store.buildModeType) {
        this.cancelBuildMode();
      } else {
        store.setActivePanel(store.activePanel === 'building' ? 'none' : 'building');
      }
      this.audio.playClick();
      return;
    }

    if (e.code === 'KeyK' && store.mode === 'playing' && store.activePanel === 'none' && !store.buildModeType) {
      this.openCustomizeNearest();
      return;
    }

    if (e.code === 'KeyQ' && store.mode === 'playing' && !store.buildModeType) {
      store.setActivePanel(store.activePanel === 'quests' ? 'none' : 'quests');
      this.audio.playClick();
      return;
    }

    if (e.code === 'KeyJ' && store.mode === 'playing' && !store.buildModeType) {
      store.setActivePanel(store.activePanel === 'journal' ? 'none' : 'journal');
      this.audio.playJournalFlip();
      return;
    }

    if (e.code === 'KeyP' && store.mode === 'playing' && !store.buildModeType) {
      store.setActivePanel(store.activePanel === 'progression' ? 'none' : 'progression');
      this.audio.playClick();
      return;
    }

    if (e.code === 'KeyO' && store.mode === 'playing' && !store.buildModeType) {
      const expStore = useExpansionStore.getState();
      expStore.setWorldMapOpen(!expStore.worldMapOpen);
      this.audio.playClick();
      return;
    }

    if (e.code === 'KeyV' && store.mode === 'playing' && !store.buildModeType) {
      const expStore = useExpansionStore.getState();
      expStore.setBoatYardOpen(!expStore.boatYardOpen);
      this.audio.playClick();
      return;
    }

    if (e.code === 'KeyR' && store.buildModeType) {
      this.rotateBuildPreview(1);
      return;
    }

    if (e.code === 'Enter' && store.buildModeType) {
      this.confirmBuildPlacement();
      return;
    }

    if (e.code === 'KeyE' && store.mode === 'playing' && store.activePanel === 'none') {
      this.triggerInteract();
      return;
    }

    if (e.code === 'Space' && store.mode === 'playing' && store.activePanel === 'none') {
      e.preventDefault();
      this.triggerJump();
    }

    // Number keys 1..8 select hotbar slots
    if (e.code.startsWith('Digit')) {
      const idx = parseInt(e.code.replace('Digit', ''), 10) - 1;
      if (idx >= 0 && idx < 8) {
        store.setQuickbarSelected(idx);
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent) => {
    const store = useGameStore.getState();
    if (store.mode !== 'playing') return;
    if (store.activePanel !== 'none') return;
    if (e.button === 2 && store.buildModeType) {
      this.cancelBuildMode();
      return;
    }
    this.audio.unlock();
    this.isDraggingCamera = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.isDraggingCamera) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.rotateCameraBy(dx, dy);
  };

  private onPointerUp = (e: PointerEvent) => {
    if (this.isDraggingCamera && useGameStore.getState().buildModeType && e.button === 0) {
      const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      if (dist < 6) {
        this.confirmBuildPlacement();
      }
    }
    this.isDraggingCamera = false;
  };

  private onWheel = (e: WheelEvent) => {
    const store = useGameStore.getState();
    if (store.mode !== 'playing') return;
    if (store.buildModeType) {
      store.setBuildDistance(store.buildDistance - e.deltaY * 0.0045);
      return;
    }
    this.camDist = THREE.MathUtils.clamp(this.camDist + e.deltaY * 0.008, 4.8, 17.5);
  };

  private onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
  };

  private onContextMenu = (e: MouseEvent) => {
    if (useGameStore.getState().buildModeType) {
      e.preventDefault();
    }
  };

  private bindEvents(): void {
    const canvas = this.renderer.domElement;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('wheel', this.onWheel, { passive: true });
    canvas.addEventListener('webglcontextlost', this.onContextLost);
    canvas.addEventListener('contextmenu', this.onContextMenu);
  }

  public dispose(): void {
    this.isDisposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const canvas = this.renderer.domElement;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResize);
    canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    canvas.removeEventListener('wheel', this.onWheel);
    canvas.removeEventListener('webglcontextlost', this.onContextLost);
    canvas.removeEventListener('contextmenu', this.onContextMenu);

    if (import.meta.env.DEV) {
      delete (window as unknown as Record<string, unknown>).__ISLAND_ZERO_DEBUG__;
    }
    if (this.travelTimer) clearInterval(this.travelTimer);
    if (this.activeBoatHandle) {
      this.scene.remove(this.activeBoatHandle.group);
      this.activeBoatHandle.dispose();
      this.activeBoatHandle = null;
    }
    this.expansionCache.forEach((h) => {
      this.scene.remove(h.group);
      h.dispose();
    });
    this.expansionCache.clear();
    this.audio.dispose();
    this.water.dispose();
    this.env.dispose();
    this.livingWorld.dispose();
    this.storyWorld.dispose();
    this.wildlife.dispose();
    this.remotePlayers.dispose();
    this.collectEffects.dispose();
    this.clearDroppedItemMeshes();
    this.props.dispose();
    this.character.dispose();
    this.terrainMesh.geometry.dispose();
    (this.terrainMesh.material as THREE.Material).dispose();
    this.renderer.dispose();
  }
}

export { LAKE_WATER_LEVEL };
