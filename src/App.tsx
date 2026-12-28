import { useEffect, useRef, useState } from 'react';
import { BuildingPanel } from './components/Building/BuildingPanel';
import { CustomizePanel } from './components/Building/CustomizePanel';
import { StoragePanel } from './components/Building/StoragePanel';
import { CraftingPanel } from './components/Crafting/CraftingPanel';
import { GameHUD } from './components/GameHUD/GameHUD';
import { AboutModal, ClueModal, ControlsModal } from './components/InfoModals/ControlsModal';
import { InventoryPanel } from './components/Inventory/InventoryPanel';
import { JournalPanel } from './components/Journal/JournalPanel';
import { MainMenu } from './components/MainMenu/MainMenu';
import { MapPanel } from './components/Map/MapPanel';
import { MultiplayerHUD } from './components/Multiplayer/MultiplayerHUD';
import { MultiplayerModal } from './components/Multiplayer/MultiplayerModal';
import { PauseMenu } from './components/PauseMenu/PauseMenu';
import { ProgressionHub } from './components/Progression/ProgressionHub';
import { ProgressionToasts } from './components/Progression/ProgressionToasts';
import { PuzzlePanel } from './components/Puzzles/PuzzlePanel';
import { QuestPanel } from './components/QuestPanel/QuestPanel';
import { SettingsPanel } from './components/Settings/SettingsPanel';
import { UI_TEXT } from './game/data';
import { GameEngine } from './game/engine/GameEngine';
import { progressionClient } from './game/progression/progressionClient';
import { getLastSlotId, loadGame } from './game/save/saveSystem';
import { BoatYardModal } from './components/Expansion/BoatYardModal';
import { RegionLoadingScreen } from './components/Expansion/RegionLoadingScreen';
import { UnderwaterHUD } from './components/Expansion/UnderwaterHUD';
import { WorldMapModal } from './components/Expansion/WorldMapModal';
import { useExpansionStore } from './stores/expansionStore';
import { useGameStore } from './stores/gameStore';
import { useMpStore } from './stores/mpStore';

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const {
    mode,
    activePanel,
    activePuzzleId,
    activeCinematic,
    setActivePanel,
    setActivePuzzleId,
    setMode,
    settings,
    customization,
  } = useGameStore();
  const t = UI_TEXT[settings.language];

  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const { inMultiplayerWorld, isLobbyOpen, setIsLobbyOpen } = useMpStore();
  const { worldMapOpen, boatYardOpen, setWorldMapOpen, setBoatYardOpen } = useExpansionStore();

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new GameEngine(el);
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const pathMatch = window.location.pathname.match(/^\/join\/([A-Za-z0-9-]+)$/);
    const queryCode = new URLSearchParams(window.location.search).get('join');
    const code = pathMatch?.[1] || queryCode;
    if (code) {
      setInviteCode(code.toUpperCase());
      setActivePanel('multiplayer');
      window.history.replaceState({}, '', '/');
    }
    progressionClient.syncMe();
  }, [setActivePanel]);

  const handleStartNew = (slotId: string) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.startNewGame(useGameStore.getState().customization, slotId);
  };

  const handleContinue = async () => {
    const slotId = getLastSlotId();
    const data = await loadGame(slotId);
    if (data && engineRef.current) {
      engineRef.current.loadFromSave(data);
    } else {
      setActivePanel('saves');
    }
  };

  const handleLoadSlot = async (slotId: string) => {
    const data = await loadGame(slotId);
    if (data && engineRef.current) {
      engineRef.current.loadFromSave(data);
    }
  };

  const handleSaveSlot = async (slotId: string) => {
    if (!engineRef.current) return;
    await engineRef.current.saveToSlot(slotId, false);
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#081520]">
      {/* Isolated full-screen 3D WebGL viewport */}
      <div ref={mountRef} className="h-full w-full" />

      {/* Main Menu */}
      {mode === 'menu' && (
        <MainMenu
          onStartNew={handleStartNew}
          onContinue={handleContinue}
          onHover={() => engineRef.current?.playUiHover()}
          onClick={() => engineRef.current?.playUiClick()}
          onAppearanceChange={() =>
            engineRef.current?.updateCharacterAppearance(useGameStore.getState().customization)
          }
        />
      )}

      {/* Cinematic Arrival Intro overlay */}
      {mode === 'intro' && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-end pb-12 px-6">
          <div className="mb-4 max-w-md rounded-xl border border-white/15 bg-[#091824]/82 px-6 py-3.5 text-center">
            <div className="font-display text-lg font-bold text-[#f4b942]">
              {customization.name}
            </div>
            <p className="mt-1 text-xs text-white/85">
              {settings.language === 'uz'
                ? 'Quyoshli Sohilga xush kelibsiz. Resurs yig‘ing, boshpana quring va orol sirini oching.'
                : 'Welcome to Sunny Beach. Gather supplies, build shelter, and uncover the island mystery.'}
            </p>
          </div>
          <button
            onClick={() => engineRef.current?.skipIntro()}
            className="pointer-events-auto rounded-lg border border-white/25 bg-[#091824]/85 px-4 py-2 text-xs font-semibold text-white hover:bg-[#122b3e] cursor-pointer"
          >
            {t.skipIntro}
          </button>
        </div>
      )}

      {/* Active Gameplay HUD (hidden during cinematic scenes) */}
      {mode === 'playing' && !activeCinematic && (
        <GameHUD
          onInteract={() => engineRef.current?.triggerInteract()}
          onJump={() => engineRef.current?.triggerJump()}
          onUseItem={(id) => engineRef.current?.useItem(id)}
          onMobileMove={(x, y, run) => engineRef.current?.setMobileMove(x, y, run)}
          onLookDrag={(dx, dy) => engineRef.current?.rotateCameraBy(dx, dy)}
          onRotateBuild={(dir) => engineRef.current?.rotateBuildPreview(dir)}
          onConfirmBuild={() => engineRef.current?.confirmBuildPlacement()}
          onCancelBuild={() => engineRef.current?.cancelBuildMode()}
          onOpenBuildCatalog={() => setActivePanel(activePanel === 'building' ? 'none' : 'building')}
          onOpenCustomize={() => engineRef.current?.openCustomizeNearest()}
          onPause={() => {
            setMode('paused');
            engineRef.current?.setPaused(true);
            engineRef.current?.playUiClick();
          }}
        />
      )}

      {/* Multiplayer Social HUD (network status, chat, emotes, storage, trade, admin) */}
      {mode === 'playing' && inMultiplayerWorld && !activeCinematic && (
        <MultiplayerHUD onLeaveWorld={() => engineRef.current?.leaveMultiplayerWorld()} />
      )}

      {/* Part 8 — Zone Badge, Underwater Oxygen HUD & Boat Pilot HUD */}
      {mode === 'playing' && !activeCinematic && (
        <UnderwaterHUD
          onDisembarkBoat={() => engineRef.current?.disembarkBoat()}
          onVerticalSwim={(dir) => engineRef.current?.setVerticalSwim(dir)}
          onSurface={() => engineRef.current?.surfaceFromUnderwater()}
        />
      )}

      {/* Pause Menu */}
      {mode === 'paused' && activePanel !== 'settings' && (
        <PauseMenu
          onResume={() => {
            setActivePanel('none');
            setMode('playing');
            engineRef.current?.setPaused(false);
            engineRef.current?.playUiClick();
          }}
          onSaveSlot={handleSaveSlot}
          onLoadSlot={handleLoadSlot}
          onMainMenu={() => {
            setActivePanel('none');
            setMode('menu');
            engineRef.current?.setPaused(false);
            engineRef.current?.playUiClick();
          }}
        />
      )}

      {/* In-game & Menu Shared Panels */}
      {activePanel === 'inventory' && mode === 'playing' && (
        <InventoryPanel
          onUseItem={(id) => engineRef.current?.useItem(id)}
          onDropSlot={(idx) => engineRef.current?.dropInventorySlot(idx)}
          onClose={() => setActivePanel('none')}
        />
      )}

      {activePanel === 'crafting' && mode === 'playing' && (
        <CraftingPanel
          onCraft={(recipeId) => engineRef.current?.triggerCraft(recipeId)}
          onSelectBuild={(type) => useGameStore.getState().setBuildMode(type)}
          onClose={() => setActivePanel('none')}
        />
      )}

      {activePanel === 'building' && mode === 'playing' && (
        <BuildingPanel
          onSelectForPlacement={(type) => {
            setActivePanel('none');
            useGameStore.getState().setMovingBuildingId(null);
            useGameStore.getState().setBuildMode(type);
          }}
          onClose={() => setActivePanel('none')}
        />
      )}

      {activePanel === 'storage' && mode === 'playing' && (
        <StoragePanel
          onClose={() => {
            useGameStore.getState().setActiveStorageId(null);
            setActivePanel('none');
          }}
        />
      )}

      {activePanel === 'customize' && mode === 'playing' && (
        <CustomizePanel
          onCustomize={(id, patch) => engineRef.current?.applyCustomizationToMesh(id, patch)}
          onMove={(id) => engineRef.current?.startMovingBuilding(id)}
          onDelete={(id) => engineRef.current?.deletePlacedBuilding(id)}
          onClose={() => {
            useGameStore.getState().setActiveCustomizeId(null);
            setActivePanel('none');
          }}
        />
      )}

      {activePanel === 'quests' && mode === 'playing' && (
        <QuestPanel onClose={() => setActivePanel('none')} />
      )}

      {activePanel === 'journal' && mode === 'playing' && (
        <JournalPanel onClose={() => setActivePanel('none')} />
      )}

      {activePanel === 'puzzle' && activePuzzleId && mode === 'playing' && (
        <PuzzlePanel
          puzzleId={activePuzzleId}
          onSolved={(id) => engineRef.current?.handlePuzzleSolved(id)}
          onError={() => engineRef.current?.handlePuzzleError()}
          onClose={() => {
            setActivePuzzleId(null);
            setActivePanel('none');
          }}
        />
      )}

      {activePanel === 'map' && mode === 'playing' && (
        <MapPanel onClose={() => setActivePanel('none')} />
      )}

      {activePanel === 'settings' && (
        <SettingsPanel
          onApply={() => engineRef.current?.applyGraphicsSettings(useGameStore.getState().settings)}
          onClose={() => setActivePanel('none')}
        />
      )}

      {activePanel === 'controls' && (
        <ControlsModal onClose={() => setActivePanel('none')} />
      )}

      {activePanel === 'about' && (
        <AboutModal onClose={() => setActivePanel('none')} />
      )}

      {mode === 'menu' && activePanel === 'saves' && (
        <PauseMenu
          onResume={() => setActivePanel('none')}
          onSaveSlot={handleSaveSlot}
          onLoadSlot={handleLoadSlot}
          onMainMenu={() => setActivePanel('none')}
        />
      )}

      {activePanel === 'progression' && (
        <ProgressionHub onClose={() => setActivePanel('none')} />
      )}

      {(activePanel === 'multiplayer' || isLobbyOpen) && (
        <MultiplayerModal
          initialInviteCode={inviteCode}
          onConsumeInvite={() => setInviteCode(null)}
          onEnterWorld={() => engineRef.current?.startMultiplayerWorld()}
          onClose={() => {
            setIsLobbyOpen(false);
            setActivePanel('none');
          }}
        />
      )}

      {/* Story Cinematic Letterbox Overlay */}
      {activeCinematic && (
        <div className="pointer-events-none absolute inset-0 z-50 flex flex-col justify-between">
          <div className="h-14 w-full bg-black/92" />
          <div className="flex flex-col items-center gap-3 px-6 pb-8">
            <div className="max-w-xl rounded-2xl border border-[#f4b942]/40 bg-[#081520]/90 px-6 py-4 text-center">
              <div className="font-display text-lg font-bold tracking-wide text-[#f4b942]">
                {activeCinematic.title[settings.language]}
              </div>
              <p className="mt-1 text-sm text-white/90">
                {activeCinematic.subtitle[settings.language]}
              </p>
              <div className="mx-auto mt-3 h-1 w-44 overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full bg-[#f4b942]"
                  style={{ width: `${Math.min(100, Math.round(activeCinematic.progress * 100))}%` }}
                />
              </div>
            </div>
            <button
              onClick={() => engineRef.current?.skipCinematic()}
              className="pointer-events-auto rounded-lg border border-white/25 bg-[#091824]/90 px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#143045] cursor-pointer"
            >
              {t.skipIntro}
            </button>
          </div>
        </div>
      )}

      {worldMapOpen && mode === 'playing' && (
        <WorldMapModal
          onTravel={(zone, opts) => engineRef.current?.travelToZone(zone, opts)}
          onOpenBoatYard={() => setBoatYardOpen(true)}
          onClose={() => setWorldMapOpen(false)}
        />
      )}

      {boatYardOpen && mode === 'playing' && (
        <BoatYardModal
          onSpawnActiveBoat={() => engineRef.current?.boardActiveBoat()}
          onRefreshMooredBoat={() => engineRef.current?.refreshMooredBoat()}
          onClose={() => setBoatYardOpen(false)}
        />
      )}

      <ClueModal />
      <ProgressionToasts />
      <RegionLoadingScreen />
    </div>
  );
}
