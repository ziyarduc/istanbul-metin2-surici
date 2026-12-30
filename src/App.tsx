import { useEffect, useRef, useState } from 'react';
import { GameEngine } from './entities/entityManager';
import type { ActiveModal, HudSnapshot, NpcInfo, NpcType } from './types/game';
import { AiStallModal } from './ui/AiStallModal';
import { AnimationShowcaseModal } from './ui/AnimationShowcaseModal';
import { ArchaeologistModal } from './ui/ArchaeologistModal';
import { BlacksmithModal } from './ui/BlacksmithModal';
import { ClassSelectModal } from './ui/ClassSelectModal';
import { DeathModal } from './ui/DeathModal';
import { DungeonGateModal } from './ui/DungeonGateModal';
import { DungeonHud } from './ui/DungeonHud';
import { FerryModal } from './ui/FerryModal';
import { FishermanModal } from './ui/FishermanModal';
import { HudOverlay } from './ui/HudOverlay';
import { InventoryModal } from './ui/InventoryModal';
import { MiniMap } from './ui/MiniMap';
import { PlayerStallModal } from './ui/PlayerStallModal';
import { QuestPanel } from './ui/QuestPanel';
import { ShopModal } from './ui/ShopModal';
import { SkillBar } from './ui/SkillBar';
import { SkillsModal } from './ui/SkillsModal';
import { StableModal } from './ui/StableModal';
import { SystemChatLog } from './ui/SystemChatLog';

export function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const showcaseOpenRef = useRef(false);
  const showcaseOrbitRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });
  const [snapshot, setSnapshot] = useState<HudSnapshot | null>(null);
  const [activeModal, setActiveModal] = useState<ActiveModal>('class_select');
  const [hasPickedInitialClass, setHasPickedInitialClass] = useState(false);
  const [selectedAiStallId, setSelectedAiStallId] = useState<NpcType>('ai_stall_1');
  const [questScrollsVisible, setQuestScrollsVisible] = useState(true);
  const [showcaseOpen, setShowcaseOpen] = useState(false);

  const openNpc = (npc: NpcInfo) => {
    if (npc.id === 'blacksmith') setActiveModal('blacksmith');
    else if (npc.id === 'cistern_blacksmith') setActiveModal('cistern_blacksmith');
    else if (npc.id === 'cistern_keeper') setActiveModal('dungeon_gate');
    else if (npc.id === 'stable_boy') setActiveModal('stable');
    else if (npc.id === 'archaeologist') setActiveModal('archaeologist');
    else if (npc.id === 'fisherman') setActiveModal('fisherman');
    else if (npc.id === 'ferry_captain') setActiveModal('ferry');
    else if (npc.id.startsWith('ai_stall_')) {
      setSelectedAiStallId(npc.id);
      setActiveModal('ai_stall');
    } else setActiveModal('shop');
  };

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new GameEngine(
      el,
      (snap) => setSnapshot(snap),
      (npc) => openNpc(npc),
    );
    engine.onOpenPlayerStall = () => setActiveModal('player_stall');
    engineRef.current = engine;
    if (engine.loadedFromSave) {
      setHasPickedInitialClass(true);
      setActiveModal('none');
    }
    engine.start();

    const onResize = () => engine.world.handleResize();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'F5' || e.code === 'F7') e.preventDefault();
      const lower = e.key.toLowerCase();
      const isToggleKey =
        e.code === 'KeyI' ||
        lower === 'i' ||
        lower === 'ı' ||
        e.code === 'KeyK' ||
        lower === 'k' ||
        e.code === 'KeyH' ||
        lower === 'h' ||
        e.code === 'KeyN' ||
        lower === 'n' ||
        e.code === 'F5' ||
        e.code === 'F7';
      if (e.repeat && isToggleKey) return;
      if (e.code === 'F7') {
        setShowcaseOpen((prev) => {
          const next = !prev;
          if (next) {
            setHasPickedInitialClass(true);
            setActiveModal('none');
          }
          return next;
        });
        return;
      }
      if (e.code === 'Escape') {
        if (showcaseOpenRef.current) {
          setShowcaseOpen(false);
        } else {
          setActiveModal('none');
        }
        return;
      }
      if (showcaseOpenRef.current) {
        return;
      }
      if (e.code === 'KeyI' || lower === 'i' || lower === 'ı') {
        setActiveModal((prev) => (prev === 'inventory' ? 'none' : 'inventory'));
        return;
      }
      if (e.code === 'KeyK' || lower === 'k') {
        setActiveModal((prev) => (prev === 'skills' ? 'none' : 'skills'));
        return;
      }
      if (e.code === 'KeyN' || lower === 'n') {
        setQuestScrollsVisible((v) => !v);
        return;
      }
      engine.setKeyDown(e.code, e.key);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      engine.setKeyUp(e.code);
    };

    const canvas = engine.world.renderer.domElement;
    const onMouseDown = (e: MouseEvent) => {
      if (showcaseOpenRef.current) {
        if (e.button === 2) {
          showcaseOrbitRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
        }
        return;
      }
      if (e.button === 2) engine.world.startOrbitDrag(e.clientX, e.clientY);
      else if (e.button === 0) engine.setMouseAttack(true);
    };
    const onMouseMove = (e: MouseEvent) => {
      if (showcaseOpenRef.current) {
        if (showcaseOrbitRef.current.active) {
          const dx = e.clientX - showcaseOrbitRef.current.lastX;
          const dy = e.clientY - showcaseOrbitRef.current.lastY;
          showcaseOrbitRef.current.lastX = e.clientX;
          showcaseOrbitRef.current.lastY = e.clientY;
          engine.orbitShowcaseCamera(dx, dy);
        }
        return;
      }
      engine.world.moveOrbitDrag(e.clientX, e.clientY);
    };
    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 2) {
        showcaseOrbitRef.current.active = false;
        engine.world.endOrbitDrag();
      } else if (e.button === 0) {
        engine.setMouseAttack(false);
      }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (showcaseOpenRef.current) {
        engine.zoomShowcaseCamera(e.deltaY);
      } else {
        engine.world.zoomCamera(e.deltaY);
      }
    };
    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    canvas.addEventListener('mousedown', onMouseDown);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('contextmenu', onContextMenu);

    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      canvas.removeEventListener('mousedown', onMouseDown);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', onContextMenu);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const wasOpen = showcaseOpenRef.current;
    showcaseOpenRef.current = showcaseOpen;
    if (!showcaseOpen) {
      showcaseOrbitRef.current.active = false;
    }
    const engine = engineRef.current;
    if (!engine || wasOpen === showcaseOpen) return;
    engine.setShowcaseMode(showcaseOpen);
    engine.setMouseAttack(false);
  }, [showcaseOpen]);

  useEffect(() => {
    engineRef.current?.setUiBlocked(activeModal !== 'none');
  }, [activeModal]);

  const engine = engineRef.current;
  const activeAiStall =
    activeModal === 'ai_stall' && snapshot?.aiStalls
      ? snapshot.aiStalls.find((s) => s.id === selectedAiStallId) ?? null
      : null;

  return (
    <div className="game-root">
      <div ref={mountRef} className="canvas-host" />

      {snapshot && engine && (
        <>
          {showcaseOpen ? (
            <AnimationShowcaseModal
              engine={engine}
              onClose={() => setShowcaseOpen(false)}
            />
          ) : (
            <>
              <HudOverlay
                snapshot={snapshot}
                onInteractNpc={openNpc}
                onInteractDungeonPrompt={() => engine.tryInteractContext()}
                onOpenClassSelect={() => setActiveModal('class_select')}
                onOpenSkills={() => setActiveModal((prev) => (prev === 'skills' ? 'none' : 'skills'))}
                onOpenFerry={() => setActiveModal('ferry')}
                onOpenPlayerStall={() => setActiveModal('player_stall')}
                onOpenShowcase={() => {
                  setHasPickedInitialClass(true);
                  setActiveModal('none');
                  setShowcaseOpen(true);
                }}
                showcaseOpen={showcaseOpen}
                onToggleQuests={() => setQuestScrollsVisible((v) => !v)}
                onManualSave={() => engine.manualSave(false)}
                onResetSave={() => {
                  engine.resetSave();
                  setShowcaseOpen(false);
                  setHasPickedInitialClass(false);
                  setActiveModal('class_select');
                }}
                onCycleQuality={() => engine.cycleGraphicsQuality()}
                onToggleTimeOfDay={() => engine.world.toggleTimeOfDay()}
                onToggleMute={() => engine.audio.toggleMute()}
              />

              <QuestPanel
                quests={snapshot.quests ?? []}
                visible={questScrollsVisible}
                onAccept={(qid, choice) => engine.acceptQuestById(qid, choice)}
                onClaim={(qid) => engine.claimQuestById(qid)}
              />

              {snapshot.zone === 'yerebatan' && snapshot.dungeon && (
                <DungeonHud
                  dungeon={snapshot.dungeon}
                  bossTarget={snapshot.bossTarget}
                  onExit={() => engine.exitYerebatan()}
                  onDescendFloor6={() => engine.descendFromFloor6()}
                  onSkipFloor={import.meta.env.DEV ? () => engine.devSkipFloor() : undefined}
                />
              )}

              <MiniMap
                playerX={snapshot.player.position.x}
                playerZ={snapshot.player.position.z}
                playerRotationY={snapshot.player.rotationY}
                entities={snapshot.minimapEntities}
                inSafeZone={snapshot.inSafeZone}
                zone={snapshot.zone}
                zoneTitle={snapshot.zoneTitle}
                zoneHalfSize={snapshot.zoneHalfSize}
                floor={snapshot.dungeon?.floor}
              />

              <SystemChatLog entries={snapshot.chatLog ?? []} />

              <SkillBar
                snapshot={snapshot}
                onTriggerSkill={(id) => engine.triggerSkill(id)}
                onUseConsumable={(type) => engine.useConsumable(type)}
                onPickupLoot={() => engine.pickupNearbyLoot()}
                onToggleInventory={() =>
                  setActiveModal((prev) => (prev === 'inventory' ? 'none' : 'inventory'))
                }
                onToggleMount={() => engine.toggleMount()}
                onHorseCharge={() => engine.triggerHorseCharge()}
                onHorseStomp={() => engine.triggerHorseStomp()}
              />

              <DeathModal
                snapshot={snapshot}
                onRespawnHere={() => engine.respawnHere()}
                onRespawnInCity={() => engine.respawnInCity()}
              />
            </>
          )}

          {!showcaseOpen && activeModal === 'class_select' && (
            <ClassSelectModal
              currentClassId={snapshot.classId}
              isStartup={!hasPickedInitialClass}
              onSelectClass={(cid) => {
                engine.setPlayerClass(cid);
                setHasPickedInitialClass(true);
                setActiveModal('none');
              }}
              onOpenShowcase={() => {
                setHasPickedInitialClass(true);
                setActiveModal('none');
                setShowcaseOpen(true);
              }}
              onClose={() => {
                setHasPickedInitialClass(true);
                setActiveModal('none');
              }}
            />
          )}

          {activeModal === 'dungeon_gate' && (
            <DungeonGateModal
              zone={snapshot.zone}
              onEnter={() => engine.enterYerebatan()}
              onExit={() => engine.exitYerebatan()}
              onClose={() => setActiveModal('none')}
            />
          )}

          {activeModal === 'ferry' && (
            <FerryModal
              snapshot={snapshot}
              onClose={() => setActiveModal('none')}
              onTravel={(z) => engine.travelToZone(z)}
            />
          )}

          {activeModal === 'player_stall' && (
            <PlayerStallModal
              snapshot={snapshot}
              onClose={() => setActiveModal('none')}
              onOpenStall={(title, draft) => engine.openPlayerStall(title, draft)}
              onCloseStall={() => engine.closePlayerStall()}
              onToggleSpeed={() => engine.toggleStallSpeed()}
            />
          )}

          {activeModal === 'ai_stall' && activeAiStall && (
            <AiStallModal
              stall={activeAiStall}
              snapshot={snapshot}
              onClose={() => setActiveModal('none')}
              onBuy={(stallId, listingId) => engine.buyFromAiStall(stallId, listingId)}
            />
          )}

          {activeModal === 'skills' && (
            <SkillsModal
              snapshot={snapshot}
              onClose={() => setActiveModal('none')}
              onSpendPoint={(skillId) => engine.spendSkillPointOnSkill(skillId)}
              onReadSoulStone={(skillId) => engine.readSoulStone(skillId)}
            />
          )}

          {activeModal === 'stable' && (
            <StableModal
              snapshot={snapshot}
              onClose={() => setActiveModal('none')}
              onUnlockHorse={() => engine.unlockHorse()}
              onToggleMount={() => engine.toggleMount()}
            />
          )}

          {activeModal === 'archaeologist' && (
            <ArchaeologistModal
              snapshot={snapshot}
              onClose={() => setActiveModal('none')}
              onDeliver={() => engine.deliverBiologistSample()}
            />
          )}

          {activeModal === 'fisherman' && (
            <FishermanModal
              snapshot={snapshot}
              onClose={() => setActiveModal('none')}
              onBuy={(type) => engine.buyShopItem(type)}
              onToggleFishing={() => engine.toggleFishingMode()}
            />
          )}

          {activeModal === 'inventory' && (
            <InventoryModal
              snapshot={snapshot}
              onClose={() => setActiveModal('none')}
              onEquipSlot={(idx) => engine.equipItem(idx)}
              onRerollEfsun={(weaponId) => engine.rerollWeaponEfsun(weaponId)}
              onInsertStone={(stoneSlotIndex, target) => engine.insertStoneIntoItem(stoneSlotIndex, target)}
              onCleanSockets={(target) => engine.cleanItemBrokenSockets(target)}
            />
          )}

          {(activeModal === 'blacksmith' || activeModal === 'cistern_blacksmith') && (
            <BlacksmithModal
              snapshot={snapshot}
              weapons={engine.getAllWeapons()}
              isCisternSmith={activeModal === 'cistern_blacksmith'}
              onClose={() => setActiveModal('none')}
              onUpgrade={(weaponId, useScroll, isCistern, usePearlBoost) =>
                engine.upgradeWeaponAtBlacksmith(weaponId, useScroll, isCistern, usePearlBoost)
              }
              onDescendFloor6={
                activeModal === 'cistern_blacksmith'
                  ? () => engine.descendFromFloor6()
                  : undefined
              }
            />
          )}

          {activeModal === 'shop' && (
            <ShopModal
              snapshot={snapshot}
              onClose={() => setActiveModal('none')}
              onBuy={(type) => engine.buyShopItem(type)}
            />
          )}
        </>
      )}
    </div>
  );
}

export default App;
