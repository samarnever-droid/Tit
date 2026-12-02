/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import {
  ArmoryModal,
  OutcomeModal,
  PauseModal,
  StoryTimelineModal,
} from './components/Overlays';
import { TitleScreen } from './components/TitleScreen';
import {
  CHAPTERS,
  getChapterById,
  loadSaveData,
  persistSaveData,
  purchaseUpgradeInSave,
  unlockSpellInSave,
} from './game/chapters';
import { type LiveProgressEvent, OdmGameEngine } from './game/engine';
import type { AnimeExpressionId } from './game/animeFaceShader';
import { PORTRAIT_CAMERA_MODES, type PortraitCameraMode } from './game/animePortraitCast';
import type {
  ChapterId,
  ControlSettings,
  GamePhase,
  HudSnapshot,
  RunSummary,
  SaveData,
  SpellCutId,
  UpgradeKey,
  VirtualAction,
} from './game/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<OdmGameEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const saveRef = useRef(save);
  saveRef.current = save;

  const [selectedChapterId, setSelectedChapterId] = useState<ChapterId>(() =>
    save.completedChapters.includes('umbral_dojo') ? 'veilridge_academy' : 'umbral_dojo',
  );
  const selectedChapterRef = useRef(selectedChapterId);
  selectedChapterRef.current = selectedChapterId;

  const [phase, setPhase] = useState<GamePhase>('title');
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [summary, setSummary] = useState<RunSummary | null>(null);
  const [muted, setMuted] = useState(false);
  const [activeSubModal, setActiveSubModal] = useState<'none' | 'timeline' | 'armory'>('none');
  const [portraitMode, setPortraitMode] = useState<PortraitCameraMode>('hero_full');
  const [expression, setExpression] = useState<AnimeExpressionId>('focused');

  const handleProgressEvent = useCallback((ev: LiveProgressEvent) => {
    setSave((prev) => {
      const updated: SaveData = {
        ...prev,
        merit: prev.merit + ev.meritDelta,
        hunterXp: prev.hunterXp + ev.xpDelta,
        relicsCollected: prev.relicsCollected + (ev.relicFound ? 1 : 0),
        mastersSlain: prev.mastersSlain + (ev.masterSlain ? 1 : 0),
      };
      persistSaveData(updated);
      return updated;
    });
  }, []);

  const handleProgressEventRef = useRef(handleProgressEvent);
  handleProgressEventRef.current = handleProgressEvent;

  const handleRunComplete = useCallback((run: RunSummary) => {
    setSummary(run);
    setSave((prev) => {
      const ch = getChapterById(run.chapterId);
      const nextUnlocked =
        run.outcome === 'victory'
          ? Math.min(CHAPTERS.length - 1, Math.max(prev.highestUnlockedChapter, ch.index + 1))
          : prev.highestUnlockedChapter;
      const completed =
        run.outcome === 'victory' && !prev.completedChapters.includes(run.chapterId)
          ? [...prev.completedChapters, run.chapterId]
          : prev.completedChapters;
      const updated: SaveData = {
        ...prev,
        highestUnlockedChapter: nextUnlocked,
        merit: prev.merit + run.meritEarned,
        bestScores: {
          ...prev.bestScores,
          [run.chapterId]: Math.max(prev.bestScores[run.chapterId] ?? 0, run.score),
        },
        completedChapters: completed,
      };
      persistSaveData(updated);
      return updated;
    });
  }, []);

  const handleRunCompleteRef = useRef(handleRunComplete);
  handleRunCompleteRef.current = handleRunComplete;

  // Mount Three.js WebGLRenderer & OdmGameEngine ONCE
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    document.body.dataset.state = 'title';
    const initialSave = saveRef.current;
    const engine = new OdmGameEngine(
      el,
      selectedChapterRef.current,
      initialSave.upgrades,
      {
        onHudUpdate: (snap) => setHud(snap),
        onPhaseChange: (nextPhase) => setPhase(nextPhase),
        onRunComplete: (run) => handleRunCompleteRef.current(run),
        onProgressEvent: (ev) => handleProgressEventRef.current(ev),
        onZoneTransfer: (chapterId) => setSelectedChapterId(chapterId),
      },
      initialSave.controls,
      {
        hunterXp: initialSave.hunterXp,
        mastersSlain: initialSave.mastersSlain,
        unlockedSpells: initialSave.unlockedSpells,
      },
    );
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    const chapterParam = params.get('chapter') as ChapterId | null;
    const startId: ChapterId =
      chapterParam && CHAPTERS.some((c) => c.id === chapterParam)
        ? chapterParam
        : selectedChapterRef.current;

    if (params.get('closeup') === '1') {
      setPortraitMode('face_closeup');
      setExpression(PORTRAIT_CAMERA_MODES.face_closeup.recommendedExpression);
      engine.setTitleCameraMode('face_closeup');
    } else if (params.get('profile') === '1') {
      setPortraitMode('side_profile');
      setExpression(PORTRAIT_CAMERA_MODES.side_profile.recommendedExpression);
      engine.setTitleCameraMode('side_profile');
    }

    if (params.get('autostart') === '1') {
      setSelectedChapterId(startId);
      const best = initialSave.bestScores[startId] ?? 0;
      engine.startChapter(startId, best);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setUpgrades(save.upgrades);
  }, [save.upgrades]);

  useEffect(() => {
    engineRef.current?.setUnlockedSpells(save.unlockedSpells);
  }, [save.unlockedSpells]);

  useEffect(() => {
    engineRef.current?.setControlSettings(save.controls);
  }, [save.controls]);

  useEffect(() => {
    engineRef.current?.setBaseProgression(save.hunterXp, save.mastersSlain);
  }, [save.hunterXp, save.mastersSlain]);

  const handleDeploy = useCallback((chapterId?: ChapterId) => {
    const id = chapterId ?? selectedChapterRef.current;
    setSelectedChapterId(id);
    setActiveSubModal('none');
    setSummary(null);
    const best = saveRef.current.bestScores[id] ?? 0;
    engineRef.current?.startChapter(id, best);
  }, []);

  // Title-to-Start Keyboard Handshake (Enter or Space launches directly from title)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phase === 'title' && activeSubModal === 'none') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          handleDeploy();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, activeSubModal, handleDeploy]);

  const handleSelectChapter = useCallback((id: ChapterId) => {
    setSelectedChapterId(id);
    const best = saveRef.current.bestScores[id] ?? 0;
    engineRef.current?.loadChapterWorld(id, best);
  }, []);

  const handlePurchaseUpgrade = useCallback((key: UpgradeKey) => {
    setSave((prev) => {
      const next = purchaseUpgradeInSave(prev, key);
      if (!next) return prev;
      persistSaveData(next);
      return next;
    });
  }, []);

  const handleUnlockSpell = useCallback((spellId: SpellCutId) => {
    setSave((prev) => {
      const next = unlockSpellInSave(prev, spellId);
      if (!next) return prev;
      persistSaveData(next);
      return next;
    });
  }, []);

  const handleChangeControls = useCallback((controls: ControlSettings) => {
    setSave((prev) => {
      const next: SaveData = { ...prev, controls };
      persistSaveData(next);
      return next;
    });
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      engineRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.pause();
  }, []);

  const handleResume = useCallback(() => {
    setActiveSubModal('none');
    engineRef.current?.resume();
  }, []);

  const handleRestart = useCallback(() => {
    setActiveSubModal('none');
    setSummary(null);
    const id = selectedChapterRef.current;
    const best = saveRef.current.bestScores[id] ?? 0;
    engineRef.current?.restartCurrentChapter(best);
  }, []);

  const handleReturnTitle = useCallback(() => {
    setActiveSubModal('none');
    setSummary(null);
    engineRef.current?.returnToTitle();
  }, []);

  const selectedChapter = getChapterById(selectedChapterId);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0c0f16]">
      {/* Dedicated isolated WebGL canvas mount */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full" />

      {/* Title Screen Overlay */}
      {phase === 'title' && activeSubModal === 'none' && (
        <TitleScreen
          selectedChapter={selectedChapter}
          save={save}
          portraitMode={portraitMode}
          expression={expression}
          onChangePortraitMode={(mode) => {
            setPortraitMode(mode);
            setExpression(PORTRAIT_CAMERA_MODES[mode].recommendedExpression);
            engineRef.current?.setTitleCameraMode(mode);
          }}
          onChangeExpression={(expr) => {
            setExpression(expr);
            engineRef.current?.setTitleExpression(expr);
          }}
          onDeploy={() => handleDeploy()}
          onOpenTimeline={() => setActiveSubModal('timeline')}
          onOpenArmory={() => setActiveSubModal('armory')}
        />
      )}

      {/* Active Gameplay HUD */}
      {phase === 'playing' && hud && (
        <GameHud
          hud={hud}
          muted={muted}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
          onRestart={handleRestart}
          onTransferZone={(id) => {
            const best = saveRef.current.bestScores[id] ?? 0;
            engineRef.current?.transferToChapter(id, best);
          }}
          onVirtualMove={(fwd, right) => engineRef.current?.setVirtualMove(fwd, right)}
          onVirtualHold={(action, active) => engineRef.current?.setVirtualHold(action, active)}
          onVirtualAction={(action: VirtualAction) => engineRef.current?.triggerVirtualAction(action)}
        />
      )}

      {/* Pause Modal */}
      {phase === 'paused' && activeSubModal === 'none' && hud && (
        <PauseModal
          chapterTitle={hud.chapterTitle}
          isFreeroam={hud.isFreeroam}
          kills={hud.kills}
          totalTargets={hud.totalTargets}
          relicsFound={hud.relicsFound}
          totalRelics={hud.totalRelics}
          elapsedSeconds={hud.elapsedSeconds}
          controls={save.controls}
          onChangeControls={handleChangeControls}
          onResume={handleResume}
          onRestart={handleRestart}
          onOpenWorldMap={() => setActiveSubModal('timeline')}
          onOpenArmory={() => setActiveSubModal('armory')}
          onReturnTitle={handleReturnTitle}
        />
      )}

      {/* Victory / Defeat Outcome Modal */}
      {(phase === 'victory' || phase === 'defeat') && activeSubModal === 'none' && summary && (
        <OutcomeModal
          summary={summary}
          onPrimaryAction={() => {
            if (summary.outcome === 'victory' && summary.nextChapterId) {
              handleDeploy(summary.nextChapterId);
            } else {
              handleRestart();
            }
          }}
          onReplay={handleRestart}
          onOpenArmory={() => setActiveSubModal('armory')}
          onReturnTitle={handleReturnTitle}
        />
      )}

      {/* World Map & Freeroam Selector Modal */}
      {activeSubModal === 'timeline' && (
        <StoryTimelineModal
          save={save}
          selectedChapterId={selectedChapterId}
          onSelectChapter={handleSelectChapter}
          onDeployChapter={(id) => handleDeploy(id)}
          onClose={() => setActiveSubModal('none')}
        />
      )}

      {/* Academy Forge Modal (Spell-Cuts & Umbral Rig Upgrades) */}
      {activeSubModal === 'armory' && (
        <ArmoryModal
          save={save}
          onPurchase={handlePurchaseUpgrade}
          onUnlockSpell={handleUnlockSpell}
          onClose={() => setActiveSubModal('none')}
        />
      )}
    </main>
  );
}
