import React from 'react';
import {
  CHAPTERS,
  getUpgradeCost,
  MAX_UPGRADE_LEVEL,
  SPELL_CUT_CATALOG,
  UPGRADE_SPECS,
} from '../game/chapters';
import { computeHunterRank } from '../game/physics';
import type {
  ChapterId,
  ControlSettings,
  RunSummary,
  SaveData,
  SpellCutId,
  UpgradeKey,
} from '../game/types';

interface TimelineModalProps {
  save: SaveData;
  selectedChapterId: ChapterId;
  onSelectChapter: (id: ChapterId) => void;
  onDeployChapter: (id: ChapterId) => void;
  onClose: () => void;
}

export function StoryTimelineModal({
  save,
  selectedChapterId,
  onSelectChapter,
  onDeployChapter,
  onClose,
}: TimelineModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#090b10]/84 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="World Map and Freeroam"
    >
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-[#11151f] border border-[#d4bc8c]/40 rounded-md shadow-[0_20px_60px_rgba(0,0,0,0.75)] p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#d4bc8c]/20">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#f7f2e7]">
              World Map & Freeroam
            </h2>
            <p className="mt-1 text-xs text-[#b7c0ca]">
              Follow Kael&apos;s rebellion from Veilridge Academy to hunting your own Masters — or drop straight into open Freeroam with Colossus Form charged.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-medium text-[#e2e8f0] bg-[#1c2333] hover:bg-[#273147] rounded border border-[#d4bc8c]/25 cursor-pointer whitespace-nowrap shrink-0"
          >
            Close
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          {CHAPTERS.map((ch) => {
            const completed = save.completedChapters.includes(ch.id);
            const selected = ch.id === selectedChapterId;
            const best = save.bestScores[ch.id] ?? 0;

            return (
              <div
                key={ch.id}
                className={`p-4 rounded border transition-colors ${
                  ch.isTutorial ? 'md:col-span-2 ' : ''
                }${
                  selected
                    ? 'bg-[#1d1722] border-[#f59e0b]'
                    : ch.isTutorial
                      ? 'bg-[#12201b] border-[#4ade80]/50'
                      : ch.isFreeroam
                        ? 'bg-[#1a131c] border-[#f43f5e]/45'
                        : 'bg-[#141a26] border-[#d4bc8c]/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-[#d4bc8c]">
                  <span>{ch.era}</span>
                  <span className="font-mono-num text-[#d8b4fe]">
                    {ch.relics.length} Relics ·{' '}
                    {ch.isTutorial
                      ? 'Interactive Dojo · All Powers Ready'
                      : ch.isFreeroam
                        ? 'Endless'
                        : completed
                          ? `Best ${best}`
                          : `${ch.titans.length} Targets`}
                  </span>
                </div>
                <h3 className="mt-1 font-display text-lg font-bold text-[#f7f2e7]">{ch.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#b9c4cf]">{ch.briefing}</p>

                <div className="mt-4 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono-num text-[#fbbf24]">
                    {ch.isTutorial
                      ? 'WASD · Q/E · Wall-Stand · 1/2/3 · G Ready'
                      : ch.isFreeroam
                        ? 'Colossus [G] Ready'
                        : `+${ch.meritReward} Merit`}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectChapter(ch.id)}
                      className="px-3 py-1.5 text-xs font-medium rounded border border-[#d4bc8c]/30 bg-[#1b2232] text-[#e8e1d1] hover:bg-[#253046] cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {selected ? 'Selected' : 'Preview'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeployChapter(ch.id)}
                      className="px-3.5 py-1.5 text-xs font-semibold rounded bg-[#991b1b] hover:bg-[#b91c1c] text-[#fdfbf7] cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {ch.isTutorial ? 'Train Now' : ch.isFreeroam ? 'Freeroam' : 'Deploy'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface ArmoryModalProps {
  save: SaveData;
  onPurchase: (key: UpgradeKey) => void;
  onUnlockSpell: (spellId: SpellCutId) => void;
  onClose: () => void;
}

export function ArmoryModal({ save, onPurchase, onUnlockSpell, onClose }: ArmoryModalProps) {
  const rank = computeHunterRank(save.hunterXp);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#090b10]/84 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Academy Forge"
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-[#11151f] border border-[#d4bc8c]/40 rounded-md shadow-[0_20px_60px_rgba(0,0,0,0.75)] p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#d4bc8c]/20">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#f7f2e7]">Academy Forge</h2>
            <p className="mt-1 text-xs text-[#b7c0ca]">
              {rank.title} · {save.mastersSlain} Masters Slain · {save.relicsCollected} Relics Recovered
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-[10px] tracking-widest text-[#d4bc8c]">MERIT</div>
              <div
                data-testid="armory-merit"
                className="font-mono-num text-xl font-bold text-[#fbbf24]"
              >
                {save.merit}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-[#e2e8f0] bg-[#1c2333] hover:bg-[#273147] rounded border border-[#d4bc8c]/25 cursor-pointer whitespace-nowrap shrink-0"
            >
              Close
            </button>
          </div>
        </div>

        {/* Forbidden Spell-Cutting Arts */}
        <div className="mt-5">
          <div className="text-[11px] font-bold tracking-widest text-[#d8b4fe] mb-2.5">
            SPELL-CUTTING TECHNIQUES (KEYS 1 / 2 / 3)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {SPELL_CUT_CATALOG.map((sp) => {
              const unlocked = save.unlockedSpells.includes(sp.id);
              const canAfford = !unlocked && save.merit >= sp.cost;
              return (
                <div
                  key={sp.id}
                  className="p-3.5 rounded bg-[#161c2a] border border-[#d4bc8c]/22 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-[#f7f2e7]">
                        [{sp.keyBind}] {sp.name}
                      </span>
                      <span
                        className="text-[10px] font-semibold"
                        style={{ color: sp.accentHex }}
                      >
                        {sp.shortTag}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#a8b3c2]">
                      {sp.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={unlocked || !canAfford}
                    onClick={() => onUnlockSpell(sp.id)}
                    className={`w-full py-1.5 text-xs font-semibold rounded cursor-pointer disabled:cursor-default ${
                      unlocked
                        ? 'bg-[#1c2d25] text-[#86efac] border border-[#4ade80]/40'
                        : canAfford
                          ? 'bg-[#7e22ce] hover:bg-[#9333ea] text-[#faf5ff]'
                          : 'bg-[#1e2636] text-[#64748b]'
                    }`}
                  >
                    {unlocked ? 'Mastered' : `Unlock (${sp.cost} Merit)`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Umbral Rig Hardware Upgrades */}
        <div className="mt-6">
          <div className="text-[11px] font-bold tracking-widest text-[#d4bc8c] mb-2.5">
            UMBRAL RIG HARDWARE
          </div>
          <div className="flex flex-col gap-3">
            {UPGRADE_SPECS.map((spec) => {
              const lvl = save.upgrades[spec.key];
              const maxed = lvl >= MAX_UPGRADE_LEVEL;
              const cost = getUpgradeCost(spec.key, lvl);
              const canAfford = !maxed && save.merit >= cost;

              return (
                <div
                  key={spec.key}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded bg-[#151b28] border border-[#d4bc8c]/20"
                >
                  <div className="flex-1">
                    <div className="flex items-baseline gap-2.5">
                      <h3 className="text-sm font-semibold text-[#f7f2e7]">{spec.name}</h3>
                      <span className="font-mono-num text-xs text-[#7dd3fc]">
                        {spec.statLabel(lvl)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#a5b2c0]">{spec.role}</p>

                    <div className="mt-2 flex items-center gap-1.5">
                      {Array.from({ length: MAX_UPGRADE_LEVEL }).map((_, idx) => (
                        <span
                          key={idx}
                          className={`h-1.5 w-7 rounded-xs ${
                            idx < lvl ? 'bg-[#f59e0b]' : 'bg-[#283145]'
                          }`}
                        />
                      ))}
                      <span className="ml-2 font-mono-num text-[11px] text-[#94a3b8]">
                        Lv {lvl}/{MAX_UPGRADE_LEVEL}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onPurchase(spec.key)}
                    className="px-4 py-2 text-xs font-semibold rounded bg-[#991b1b] hover:bg-[#b91c1c] text-[#fdfbf7] disabled:bg-[#1e2636] disabled:text-[#64748b] disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {maxed ? 'Max Level' : `Upgrade (${cost} Merit)`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

interface PauseModalProps {
  chapterTitle: string;
  isFreeroam: boolean;
  kills: number;
  totalTargets: number;
  relicsFound: number;
  totalRelics: number;
  elapsedSeconds: number;
  controls: ControlSettings;
  onChangeControls: (next: ControlSettings) => void;
  onResume: () => void;
  onRestart: () => void;
  onOpenWorldMap: () => void;
  onOpenArmory: () => void;
  onReturnTitle: () => void;
}

export function PauseModal({
  chapterTitle,
  isFreeroam,
  kills,
  totalTargets,
  relicsFound,
  totalRelics,
  elapsedSeconds,
  controls,
  onChangeControls,
  onResume,
  onRestart,
  onOpenWorldMap,
  onOpenArmory,
  onReturnTitle,
}: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#090b10]/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Game Paused"
    >
      <div className="w-full max-w-md bg-[#11151f] border border-[#d4bc8c]/40 rounded-md shadow-[0_20px_60px_rgba(0,0,0,0.75)] p-6 sm:p-7">
        <div className="text-xs text-[#d4bc8c] tracking-wider">{chapterTitle}</div>
        <h2 className="mt-1 font-display text-2xl font-bold text-[#f7f2e7]">Hunt Paused</h2>

        <div className="mt-4 grid grid-cols-3 gap-2.5">
          <div className="p-2.5 rounded bg-[#161c2a] border border-[#d4bc8c]/15">
            <div className="text-[10px] text-[#94a3b8]">Slain</div>
            <div className="mt-1 font-mono-num text-lg font-bold text-[#f8f5ec]">
              {isFreeroam ? kills : `${kills}/${totalTargets}`}
            </div>
          </div>
          <div className="p-2.5 rounded bg-[#161c2a] border border-[#d4bc8c]/15">
            <div className="text-[10px] text-[#94a3b8]">Relics</div>
            <div className="mt-1 font-mono-num text-lg font-bold text-[#d8b4fe]">
              {relicsFound}/{totalRelics}
            </div>
          </div>
          <div className="p-2.5 rounded bg-[#161c2a] border border-[#d4bc8c]/15">
            <div className="text-[10px] text-[#94a3b8]">Time</div>
            <div className="mt-1 font-mono-num text-lg font-bold text-[#f8f5ec]">
              {Math.round(elapsedSeconds)}s
            </div>
          </div>
        </div>

        {/* Camera & Touchpad Tuning (Sensitivity + Invert X/Y) */}
        <div className="mt-4 p-3.5 rounded bg-[#141a27] border border-[#d4bc8c]/25">
          <div className="flex items-center justify-between">
            <label
              htmlFor="look-sensitivity"
              className="text-xs font-semibold text-[#e8e1d1] tracking-wide"
            >
              Look Sensitivity
            </label>
            <span
              data-testid="sensitivity-value"
              className="font-mono-num text-xs font-bold text-[#7dd3fc]"
            >
              {controls.sensitivity.toFixed(2)}x
            </span>
          </div>
          <input
            id="look-sensitivity"
            data-testid="sensitivity-slider"
            type="range"
            min={0.25}
            max={2.5}
            step={0.05}
            value={controls.sensitivity}
            onChange={(e) =>
              onChangeControls({
                ...controls,
                sensitivity: Number(e.target.value),
              })
            }
            className="mt-2 w-full accent-[#f59e0b] cursor-pointer"
          />

          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="toggle-invert-x"
              onClick={() =>
                onChangeControls({ ...controls, invertX: !controls.invertX })
              }
              className={`py-2 px-2.5 text-xs font-medium rounded border transition-colors cursor-pointer ${
                controls.invertX
                  ? 'bg-[#7f1d1d] border-[#f59e0b]/70 text-[#fef2f2]'
                  : 'bg-[#1a2232] border-[#d4bc8c]/20 text-[#cbd5e1] hover:bg-[#232d42]'
              }`}
            >
              Invert X: {controls.invertX ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              data-testid="toggle-invert-y"
              onClick={() =>
                onChangeControls({ ...controls, invertY: !controls.invertY })
              }
              className={`py-2 px-2.5 text-xs font-medium rounded border transition-colors cursor-pointer ${
                controls.invertY
                  ? 'bg-[#7f1d1d] border-[#f59e0b]/70 text-[#fef2f2]'
                  : 'bg-[#1a2232] border-[#d4bc8c]/20 text-[#cbd5e1] hover:bg-[#232d42]'
              }`}
            >
              Invert Y: {controls.invertY ? 'ON' : 'OFF'}
            </button>
          </div>

          <p className="mt-2.5 text-[11px] text-[#94a3b8]">
            Tab: Sling→Gold Cut · 1/2/3: Spell-Cuts · G: Colossus Form · Space: Swing/Vault
          </p>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 text-sm font-semibold rounded bg-[#991b1b] hover:bg-[#b91c1c] text-[#fdfbf7] cursor-pointer"
          >
            Resume Hunt
          </button>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={onRestart}
              className="py-2.5 text-xs font-medium rounded bg-[#1b2232] hover:bg-[#242e44] text-[#e8e1d1] border border-[#d4bc8c]/25 cursor-pointer"
            >
              Restart
            </button>
            <button
              type="button"
              onClick={onOpenWorldMap}
              className="py-2.5 text-xs font-medium rounded bg-[#1b2232] hover:bg-[#242e44] text-[#d8b4fe] border border-[#d4bc8c]/25 cursor-pointer"
            >
              World Map
            </button>
            <button
              type="button"
              onClick={onOpenArmory}
              className="py-2.5 text-xs font-medium rounded bg-[#1b2232] hover:bg-[#242e44] text-[#e5cb98] border border-[#d4bc8c]/25 cursor-pointer"
            >
              Forge
            </button>
          </div>
          <button
            type="button"
            onClick={onReturnTitle}
            className="w-full py-2.5 text-xs font-medium rounded bg-transparent hover:bg-[#1a212e] text-[#94a3b8] hover:text-[#e2e8f0] cursor-pointer"
          >
            Return to Title
          </button>
        </div>
      </div>
    </div>
  );
}

interface OutcomeModalProps {
  summary: RunSummary;
  onPrimaryAction: () => void;
  onReplay: () => void;
  onOpenArmory: () => void;
  onReturnTitle: () => void;
}

export function OutcomeModal({
  summary,
  onPrimaryAction,
  onReplay,
  onOpenArmory,
  onReturnTitle,
}: OutcomeModalProps) {
  const isVictory = summary.outcome === 'victory';

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#090b10]/84 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isVictory ? 'Stage Clear' : 'Defeat'}
    >
      <div className="w-full max-w-lg bg-[#11151f] border border-[#d4bc8c]/45 rounded-md shadow-[0_24px_70px_rgba(0,0,0,0.82)] p-7 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-xs text-[#d4bc8c] tracking-wider">{summary.chapterTitle}</div>
            <h2
              className={`mt-1 font-display text-3xl font-extrabold ${
                isVictory ? 'text-[#fbbf24]' : 'text-[#f87171]'
              }`}
            >
              {isVictory ? 'Vow Fulfilled' : 'Fallen in the Rift'}
            </h2>
          </div>

          {isVictory && (
            <div className="flex flex-col items-center px-4 py-2 rounded bg-[#1c1722] border border-[#f59e0b]/45">
              <span className="text-[10px] tracking-widest text-[#d4bc8c]">RANK</span>
              <span className="font-display text-3xl font-extrabold text-[#fbbf24]">
                {summary.rank}
              </span>
            </div>
          )}
        </div>

        {/* 3 Mastery / Progress Stat Tiles */}
        <div className="mt-6 grid grid-cols-3 gap-3">
          <div className="p-3 rounded bg-[#161c2a] border border-[#d4bc8c]/15">
            <div className="text-[11px] text-[#94a3b8]">
              {isVictory ? 'Clear Time' : 'Targets Slain'}
            </div>
            <div className="mt-1 font-mono-num text-xl font-bold text-[#f8f5ec]">
              {isVictory
                ? `${Math.round(summary.clearTimeSeconds)}s`
                : `${summary.kills} / ${summary.totalTargets}`}
            </div>
            <div className="font-mono-num text-[11px] text-[#d8b4fe]">
              Relics {summary.relicsFound}/{summary.totalRelics}
            </div>
          </div>

          <div className="p-3 rounded bg-[#161c2a] border border-[#d4bc8c]/15">
            <div className="text-[11px] text-[#94a3b8]">Score / Best</div>
            <div className="mt-1 font-mono-num text-xl font-bold text-[#f8f5ec]">
              {summary.score.toLocaleString()}
            </div>
            <div className="font-mono-num text-[11px] text-[#94a3b8]">
              Best {summary.bestScore.toLocaleString()}
            </div>
          </div>

          <div className="p-3 rounded bg-[#161c2a] border border-[#d4bc8c]/15">
            <div className="text-[11px] text-[#94a3b8]">Rewards</div>
            <div className="mt-1 font-mono-num text-xl font-bold text-[#fbbf24]">
              +{summary.meritEarned}
            </div>
            <div className="font-mono-num text-[11px] text-[#7dd3fc]">
              +{summary.xpEarned} Hunter XP
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onPrimaryAction}
            className="w-full py-3 text-sm font-semibold rounded bg-[#991b1b] hover:bg-[#b91c1c] text-[#fdfbf7] cursor-pointer"
          >
            {isVictory && summary.nextChapterId
              ? summary.nextChapterId === 'veilridge_freeroam'
                ? 'Enter Veilridge Freeroam'
                : 'Next Story Act'
              : isVictory
                ? 'Play Again'
                : 'Try Again'}
          </button>

          <div className="grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={onReplay}
              className="py-2.5 text-xs font-medium rounded bg-[#1b2232] hover:bg-[#242e44] text-[#e8e1d1] border border-[#d4bc8c]/25 cursor-pointer"
            >
              Replay
            </button>
            <button
              type="button"
              onClick={onOpenArmory}
              className="py-2.5 text-xs font-medium rounded bg-[#1b2232] hover:bg-[#242e44] text-[#e5cb98] border border-[#d4bc8c]/25 cursor-pointer"
            >
              Academy Forge
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="py-2.5 text-xs font-medium rounded bg-[#1b2232] hover:bg-[#242e44] text-[#94a3b8] hover:text-[#e2e8f0] border border-[#d4bc8c]/20 cursor-pointer"
            >
              Title
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
