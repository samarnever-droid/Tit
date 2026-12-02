import React from 'react';
import type { AnimeExpressionId } from '../game/animeFaceShader';
import {
  PORTRAIT_CAMERA_MODES,
  PORTRAIT_MODE_CYCLE,
  type PortraitCameraMode,
} from '../game/animePortraitCast';
import { computeHunterRank } from '../game/physics';
import type { ChapterConfig, SaveData } from '../game/types';
import { AshenVowLockup } from './Emblems';

const EXPRESSION_CYCLE: AnimeExpressionId[] = [
  'focused',
  'smirk',
  'fierce',
  'calm',
  'awaken',
];

const EXPRESSION_LABELS: Record<AnimeExpressionId, string> = {
  calm: 'Calm',
  focused: 'Focused',
  fierce: 'Fierce',
  smirk: 'Smirk',
  awaken: 'Awaken',
  hurt: 'Wince',
};

interface TitleScreenProps {
  selectedChapter: ChapterConfig;
  save: SaveData;
  portraitMode: PortraitCameraMode;
  expression: AnimeExpressionId;
  onChangePortraitMode: (mode: PortraitCameraMode) => void;
  onChangeExpression: (expr: AnimeExpressionId) => void;
  onDeploy: () => void;
  onOpenTimeline: () => void;
  onOpenArmory: () => void;
}

export function TitleScreen({
  selectedChapter,
  save,
  portraitMode,
  expression,
  onChangePortraitMode,
  onChangeExpression,
  onDeploy,
  onOpenTimeline,
  onOpenArmory,
}: TitleScreenProps) {
  const rank = computeHunterRank(save.hunterXp);

  const cyclePortrait = () => {
    const idx = PORTRAIT_MODE_CYCLE.indexOf(portraitMode);
    const next = PORTRAIT_MODE_CYCLE[(idx + 1) % PORTRAIT_MODE_CYCLE.length];
    onChangePortraitMode(next);
  };

  const cycleExpression = () => {
    const idx = EXPRESSION_CYCLE.indexOf(expression);
    const next = EXPRESSION_CYCLE[(idx + 1) % EXPRESSION_CYCLE.length];
    onChangeExpression(next);
  };

  const nextPortraitMode =
    PORTRAIT_MODE_CYCLE[(PORTRAIT_MODE_CYCLE.indexOf(portraitMode) + 1) % PORTRAIT_MODE_CYCLE.length];

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between">
      {/* Sleek 2D Anime Movie Opening Letterbox Bars */}
      <div className="fixed top-0 inset-x-0 h-6 bg-[#090710] border-b border-[#d4bc8c]/35 z-30 pointer-events-none" />
      <div className="fixed bottom-0 inset-x-0 h-6 bg-[#090710] border-t border-[#d4bc8c]/35 z-30 pointer-events-none" />

      {/* Measured left-side dark scrim for WCAG contrast without hiding right-side 2D-in-3D hero Kael & Veilridge */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            portraitMode === 'face_closeup'
              ? 'linear-gradient(90deg, rgba(11,8,20,0.72) 0%, rgba(11,8,20,0.28) 32%, rgba(11,8,20,0.0) 58%)'
              : 'linear-gradient(90deg, rgba(11,8,20,0.88) 0%, rgba(11,8,20,0.54) 36%, rgba(11,8,20,0.06) 66%, rgba(11,8,20,0.0) 100%)',
        }}
      />

      {/* Main Left-Third Title & Action Stack */}
      <div className="relative z-10 flex-1 flex items-center px-8 sm:px-14 lg:px-20 pt-6">
        <div className="pointer-events-auto max-w-md flex flex-col items-start gap-7">
          <AshenVowLockup />

          {/* Clean unboxed active zone metadata */}
          <div className="flex flex-col gap-1.5 pl-1">
            <div className="flex items-center gap-2 text-xs font-medium text-[#e5cb98] tracking-wide">
              <span>{selectedChapter.era}</span>
              <span aria-hidden="true">·</span>
              <span>{selectedChapter.location}</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#fca5a5]">{rank.title}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#fdf8ee] hud-text-shadow">
              {selectedChapter.title}
            </h1>
          </div>

          {/* Primary & Secondary Menu Actions (<= 3 total, hand-inked 2D graphic frame) */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full">
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onDeploy();
              }}
              className="px-7 py-3.5 bg-[#a61c24] hover:bg-[#c8232d] active:bg-[#7f1d1d] text-[#fdfbf7] font-semibold text-sm tracking-wide rounded-sm border-2 border-[#fbbf24]/75 shadow-[4px_4px_0px_#080610] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f59e0b]"
            >
              {selectedChapter.isTutorial
                ? 'Enter Training Dojo'
                : selectedChapter.isFreeroam
                  ? 'Enter Freeroam'
                  : 'Deploy'}
            </button>

            <button
              type="button"
              onClick={onOpenTimeline}
              className="px-5 py-3.5 bg-[#121020]/94 hover:bg-[#1d1a30] text-[#ede4d4] font-medium text-sm rounded-sm border-2 border-[#d4bc8c]/45 shadow-[4px_4px_0px_#080610] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f59e0b]"
            >
              World & Dojo
            </button>

            <button
              type="button"
              onClick={onOpenArmory}
              className="px-5 py-3.5 bg-[#121020]/94 hover:bg-[#1d1a30] text-[#f0d295] font-medium text-sm rounded-sm border-2 border-[#d4bc8c]/45 shadow-[4px_4px_0px_#080610] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f59e0b]"
            >
              Academy Forge ({save.merit})
            </button>
          </div>
        </div>
      </div>

      {/* Minimal Bottom-Right Studio Camera & Expression Inspection Controls */}
      <div className="relative z-10 px-8 sm:px-14 lg:px-20 flex justify-end pb-2 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={cyclePortrait}
            className="px-3.5 py-1.5 bg-[#121020]/88 hover:bg-[#1e1a34] text-[#f3e6cf] text-xs font-medium rounded-sm border border-[#d4bc8c]/50 shadow-[2px_2px_0px_#080610] transition-colors cursor-pointer"
          >
            Camera: {PORTRAIT_CAMERA_MODES[portraitMode].label} → {PORTRAIT_CAMERA_MODES[nextPortraitMode].label}
          </button>
          <button
            type="button"
            onClick={cycleExpression}
            className="px-3 py-1.5 bg-[#121020]/88 hover:bg-[#1e1a34] text-[#fca5a5] text-xs font-medium rounded-sm border border-[#fca5a5]/45 shadow-[2px_2px_0px_#080610] transition-colors cursor-pointer"
          >
            Mood: {EXPRESSION_LABELS[expression]}
          </button>
        </div>
      </div>

      {/* Single flat borderless inline control hint cleanly seated above the bottom letterbox bar */}
      <div
        className="relative z-10 px-8 sm:px-14 lg:px-20 pt-3 pb-9 flex items-center justify-between text-xs text-[#ece6d9] hud-text-shadow"
        style={{
          background:
            'linear-gradient(0deg, rgba(9,7,16,0.82) 0%, rgba(9,7,16,0.36) 55%, rgba(9,7,16,0) 100%)',
        }}
      >
        <p className="tracking-wide">
          WASD Move · Q/E Grapple & Wall-Stand · Tab Tether-Sling → Gold Cut · 1/2/3 Spell-Cuts · G Colossus · P Controls
        </p>
        <span className="hidden md:inline font-mono-num text-[#f0d295]">
          Enter or Space to Deploy
        </span>
      </div>
    </div>
  );
}
