import React, { useEffect, useRef, useState } from 'react';
import { CHAPTERS, SPELL_CUT_CATALOG } from '../game/chapters';
import type { ChapterId, HudSnapshot, VirtualAction } from '../game/types';
import {
  BladeIcon,
  GasCanisterIcon,
  MuteIcon,
  PauseIcon,
  RestartIcon,
  SpellMedallionIcon,
  VitalitySocketIcon,
} from './Emblems';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
  onTransferZone: (chapterId: ChapterId) => void;
  onVirtualMove: (forward: number, right: number) => void;
  onVirtualHold: (action: 'boost' | 'swing', active: boolean) => void;
  onVirtualAction: (action: VirtualAction) => void;
}

export function GameHud({
  hud,
  muted,
  onToggleMute,
  onPause,
  onRestart,
  onTransferZone,
  onVirtualMove,
  onVirtualHold,
  onVirtualAction,
}: GameHudProps) {
  const ghostGasRef = useRef(hud.gas);
  const [zoneMenuOpen, setZoneMenuOpen] = useState(false);
  const [touchMode, setTouchMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < 900 || window.matchMedia('(pointer: coarse)').matches;
  });
  const [stickKnob, setStickKnob] = useState({ x: 0, y: 0 });
  const stickBaseRef = useRef<HTMLDivElement | null>(null);
  const stickPointerId = useRef<number | null>(null);

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth < 900 || window.matchMedia('(pointer: coarse)').matches) {
        setTouchMode(true);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyN') {
        setZoneMenuOpen((prev) => !prev);
      }
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const updateStickFromPoint = (clientX: number, clientY: number) => {
    const el = stickBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = rect.width * 0.38;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setStickKnob({ x: dx, y: dy });
    onVirtualMove(-dy / maxR, dx / maxR);
  };

  const resetStick = () => {
    stickPointerId.current = null;
    setStickKnob({ x: 0, y: 0 });
    onVirtualMove(0, 0);
  };
  useEffect(() => {
    const id = window.setTimeout(() => {
      ghostGasRef.current = hud.gas;
    }, 180);
    return () => window.clearTimeout(id);
  }, [hud.gas]);

  const gasPct = Math.max(0, Math.min(100, (hud.gas / Math.max(1, hud.maxGas)) * 100));
  const ghostGasPct = Math.max(
    gasPct,
    Math.min(100, (ghostGasRef.current / Math.max(1, hud.maxGas)) * 100),
  );
  const bladePct = Math.max(
    0,
    Math.min(100, (hud.bladeDurability / Math.max(1, hud.maxBladeDurability)) * 100),
  );
  const colossusReady = !hud.isColossus && hud.colossusCharge >= 100;

  const vitalityStates: Array<'full' | 'half' | 'empty'> = [];
  for (let i = 0; i < 5; i++) {
    const threshold = (i + 1) * 20;
    if (hud.hp >= threshold - 4) vitalityStates.push('full');
    else if (hud.hp > i * 20) vitalityStates.push('half');
    else vitalityStates.push('empty');
  }

  const lowHp = hud.hp <= 30;
  const lowGas = gasPct <= 22;
  const lowBlade = bladePct <= 20;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none overflow-hidden">
      {/* Peripheral critical HP or hit-damage vignette */}
      {(lowHp || hud.damageFlash > 0.02) && (
        <div
          className="fixed inset-0 pointer-events-none transition-opacity duration-150"
          style={{
            background:
              'radial-gradient(circle at center, rgba(185,28,28,0) 56%, rgba(185,28,28,0.52) 100%)',
            opacity: Math.max(lowHp ? 0.55 : 0, hud.damageFlash),
          }}
        />
      )}

      {/* Molten amber peripheral aura when Playable Ashen Colossus is active */}
      {hud.isColossus && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at center, rgba(249,115,22,0) 60%, rgba(234,88,12,0.22) 100%)',
          }}
        />
      )}

      {/* Subtle outer-edge motion speed vignette (keeps center ultra-crisp) */}
      {!hud.isColossus && hud.motionBlur > 0.08 && (
        <div
          data-testid="motion-blur-vignette"
          className="fixed inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at center, rgba(14,24,42,0) 64%, rgba(186,230,253,0.12) 88%, rgba(15,23,42,0.32) 100%)',
            opacity: Math.min(0.45, hud.motionBlur * 0.45),
          }}
        />
      )}

      {/* Cel-Shaded Anime Lightning Flash Screen Surge */}
      {hud.lightningFlash > 0.05 && (
        <div
          data-testid="cel-lightning-flash"
          className="fixed inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at center, rgba(255,252,214,0.34) 0%, rgba(250,204,21,0.16) 55%, rgba(124,58,237,0.22) 100%)',
            opacity: Math.min(0.75, hud.lightningFlash * 0.72),
          }}
        />
      )}

      {/* Crisp 2D Manga Radial Action Speedlines strictly in the outer 15% frame */}
      {!hud.isColossus && hud.speedLines > 0.05 && (
        <svg
          data-testid="manga-speedlines"
          viewBox="0 0 1440 900"
          preserveAspectRatio="none"
          className="fixed inset-0 w-full h-full pointer-events-none"
          style={{ opacity: Math.min(0.86, hud.speedLines) }}
          aria-hidden="true"
        >
          {Array.from({ length: 36 }).map((_, i) => {
            const ang = (i / 36) * Math.PI * 2 + 0.06;
            const innerR = 605 + (i % 3) * 42;
            const outerR = 960;
            const x1 = 720 + Math.cos(ang) * innerR;
            const y1 = 450 + Math.sin(ang) * innerR * 0.72;
            const x2 = 720 + Math.cos(ang) * outerR;
            const y2 = 450 + Math.sin(ang) * outerR * 0.72;
            const spread = 0.0085 + (i % 2) * 0.004;
            const x3 = 720 + Math.cos(ang + spread) * outerR;
            const y3 = 450 + Math.sin(ang + spread) * outerR * 0.72;
            return (
              <polygon
                key={i}
                points={`${x1},${y1} ${x2},${y2} ${x3},${y3}`}
                fill={i % 4 === 0 ? '#fef08a' : '#f8fafc'}
                opacity={i % 3 === 0 ? 0.68 : 0.42}
              />
            );
          })}
        </svg>
      )}

      {/* 2D Anime Impact-Frame Flash & Sleek Curved Manga Slash Cut */}
      {hud.impactFlash > 0.04 && (
        <div
          data-testid="anime-impact-flash"
          className="fixed inset-0 pointer-events-none"
          style={{ opacity: Math.min(0.88, hud.impactFlash) }}
        >
          <div
            className="absolute inset-0"
            style={{
              background:
                hud.impactColor === 'violet'
                  ? 'radial-gradient(circle at center, rgba(192,132,252,0) 42%, rgba(88,28,135,0.42) 100%)'
                  : hud.impactColor === 'crimson'
                    ? 'radial-gradient(circle at center, rgba(251,113,133,0) 42%, rgba(159,18,57,0.45) 100%)'
                    : 'radial-gradient(circle at center, rgba(254,240,138,0) 44%, rgba(180,83,9,0.4) 100%)',
            }}
          />
          {!hud.isColossus && (
            <svg
              viewBox="0 0 1440 900"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full"
              aria-hidden="true"
            >
              {/* Razor-thin curved anime katana crescent sweep along outer-mid diagonal */}
              <path
                d="M 180 730 Q 720 390 1290 165 Q 725 408 180 730 Z"
                fill={
                  hud.impactColor === 'violet'
                    ? '#e9d5ff'
                    : hud.impactColor === 'crimson'
                      ? '#fecdd3'
                      : '#fef08a'
                }
                opacity="0.82"
              />
              <path
                d="M 220 712 Q 720 396 1265 174 Q 722 403 220 712 Z"
                fill="#ffffff"
                opacity="0.95"
              />
            </svg>
          )}
        </div>
      )}

      {/* Animated 2D Anime Cinema Letterbox Bars (0px during calm roaming -> dramatic bars on Awakened/Sever beats!) */}
      {hud.cinemaLetterbox > 0.02 && (
        <>
          <div
            className="fixed top-0 inset-x-0 bg-[#090710] border-b border-[#d4bc8c]/45 origin-top pointer-events-none"
            style={{
              height: '44px',
              transform: `scaleY(${Math.min(1, hud.cinemaLetterbox)})`,
            }}
          />
          <div
            className="fixed bottom-0 inset-x-0 bg-[#090710] border-t border-[#d4bc8c]/45 origin-bottom pointer-events-none"
            style={{
              height: '44px',
              transform: `scaleY(${Math.min(1, hud.cinemaLetterbox)})`,
            }}
          />
        </>
      )}

      {/* Snappy Animated 3D Grapple Lock-On Diamond (exact wall/tower anchor point) */}
      {!hud.isColossus && hud.grappleLock && (
        <div
          data-testid="grapple-lock-diamond"
          className="fixed -translate-x-1/2 -translate-y-1/2 pointer-events-none flex flex-col items-center transition-transform duration-75"
          style={{
            left: `${hud.grappleLock.x * 100}%`,
            top: `${hud.grappleLock.y * 100}%`,
            opacity: hud.grappleLock.inRange ? 0.98 : 0.48,
          }}
        >
          <svg viewBox="0 0 40 40" className="w-8 h-8 overflow-visible" aria-hidden="true">
            <polygon
              points="20,4 36,20 20,36 4,20"
              fill={hud.grappleLock.inRange ? 'rgba(251,191,36,0.18)' : 'none'}
              stroke={hud.grappleLock.inRange ? '#fbbf24' : '#67e8f9'}
              strokeWidth={hud.grappleLock.inRange ? '2.4' : '1.4'}
            />
            <polygon
              points="20,12 28,20 20,28 12,20"
              fill={hud.grappleLock.inRange ? '#fef08a' : '#a5f3fc'}
              opacity={hud.grappleLock.inRange ? '0.95' : '0.6'}
            />
          </svg>
          <span
            className={`-mt-1 font-mono-num text-[9px] font-bold tracking-wider hud-text-shadow ${
              hud.grappleLock.inRange ? 'text-[#fef08a]' : 'text-[#a5f3fc]'
            }`}
          >
            {hud.grappleLock.inRange ? `HOOK · ${hud.grappleLock.distance}m` : `${hud.grappleLock.distance}m`}
          </span>
        </div>
      )}

      {/* World-projected Left Hook Lock Candidate (Q) */}
      {!hud.isColossus && hud.leftCandidate && !hud.leftHookActive && (
        <div
          className="fixed -translate-x-1/2 -translate-y-1/2 pointer-events-none flex flex-col items-center"
          style={{
            left: `${hud.leftCandidate.x * 100}%`,
            top: `${hud.leftCandidate.y * 100}%`,
          }}
        >
          <div className="w-4 h-4 border-2 border-[#38bdf8] rotate-45 shadow-[0_0_8px_rgba(56,189,248,0.55)]" />
          <span className="mt-0.5 font-mono-num text-[9px] font-bold text-[#bae6fd] hud-text-shadow">
            Q · {hud.leftCandidate.distance}m
          </span>
        </div>
      )}

      {/* World-projected Right Hook Lock Candidate (E) */}
      {!hud.isColossus && hud.rightCandidate && !hud.rightHookActive && (
        <div
          className="fixed -translate-x-1/2 -translate-y-1/2 pointer-events-none flex flex-col items-center"
          style={{
            left: `${hud.rightCandidate.x * 100}%`,
            top: `${hud.rightCandidate.y * 100}%`,
          }}
        >
          <div className="w-4 h-4 border-2 border-[#fbbf24] rotate-45 shadow-[0_0_8px_rgba(251,191,36,0.55)]" />
          <span className="mt-0.5 font-mono-num text-[9px] font-bold text-[#fde68a] hud-text-shadow">
            E · {hud.rightCandidate.distance}m
          </span>
        </div>
      )}

      {/* 3D World-Space Floating Damage & Score Numbers */}
      {hud.worldPopups.map((pop) => {
        const risePx = Math.max(0, Math.min(1, pop.progress)) * 38;
        const opacity = Math.max(0, Math.min(1, (1 - pop.progress) * 1.45));
        const colorCls =
          pop.tone === 'devastating'
            ? 'text-[#fde047] text-lg sm:text-xl'
            : pop.tone === 'crit'
              ? 'text-[#4ade80] text-base sm:text-lg'
              : pop.tone === 'score'
                ? 'text-[#e9d5ff] text-base'
                : 'text-[#f8fafc] text-base';
        return (
          <div
            key={pop.id}
            data-testid="world-damage-popup"
            className="fixed pointer-events-none flex flex-col items-center whitespace-nowrap"
            style={{
              left: `${pop.x * 100}%`,
              top: `${pop.y * 100}%`,
              transform: `translate(-50%, calc(-50% - ${risePx}px))`,
              opacity,
            }}
          >
            <span className={`font-display font-extrabold tracking-wider hud-stroke ${colorCls}`}>
              {pop.text}
            </span>
          </div>
        );
      })}

      {/* World-projected Enemy Core Weak-Point Diamond + Converging Strike Timing Ring */}
      {!hud.isColossus && hud.napeTarget && (() => {
        const ring = hud.strikeRing;
        const isPerfectFlank = Boolean(ring && ring.zone === 'perfect' && ring.isFlank);
        const isGoodFlank = Boolean(ring && ring.zone === 'good' && ring.isFlank);
        const needsFlank = Boolean(ring && !ring.isFlank);
        const ringRadius = ring ? 42 - ring.progress * 24 : 36;
        const ringStroke = isPerfectFlank
          ? '#fbbf24'
          : isGoodFlank
            ? '#4ade80'
            : needsFlank
              ? '#f97316'
              : '#cbd5e1';

        return (
          <div
            data-testid="nape-reticle"
            className="fixed -translate-x-1/2 -translate-y-1/2 pointer-events-none flex flex-col items-center"
            style={{
              left: `${hud.napeTarget.x * 100}%`,
              top: `${hud.napeTarget.y * 100}%`,
            }}
          >
            <svg viewBox="0 0 96 96" className="w-24 h-24 overflow-visible" aria-hidden="true">
              {ring && (
                <circle
                  cx="48"
                  cy="48"
                  r="18"
                  fill={isPerfectFlank ? 'rgba(251,191,36,0.16)' : 'none'}
                  stroke={isPerfectFlank ? '#fbbf24' : 'rgba(251,191,36,0.45)'}
                  strokeWidth={isPerfectFlank ? '2.8' : '1.4'}
                  strokeDasharray={isPerfectFlank ? undefined : '4 3'}
                />
              )}

              {ring && (
                <circle
                  data-testid="strike-timing-ring"
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  stroke={ringStroke}
                  strokeWidth={isPerfectFlank ? '3.4' : '2.4'}
                />
              )}

              <polygon
                points="48,31 65,48 48,65 31,48"
                fill={
                  isPerfectFlank
                    ? 'rgba(251,191,36,0.28)'
                    : hud.slingActive || hud.lockedOn
                      ? 'rgba(56,189,248,0.2)'
                      : 'rgba(220,38,38,0.16)'
                }
                stroke={
                  isPerfectFlank
                    ? '#fbbf24'
                    : isGoodFlank
                      ? '#4ade80'
                      : needsFlank
                        ? '#f97316'
                        : hud.slingActive || hud.lockedOn
                          ? '#7dd3fc'
                          : '#ef4444'
                }
                strokeWidth={isPerfectFlank ? '2.8' : '2.2'}
              />
              <circle cx="48" cy="48" r="2.6" fill="#fef08a" />
            </svg>
            <span
              className={`-mt-4 font-mono-num text-[10px] font-bold tracking-wider hud-text-shadow ${
                isPerfectFlank
                  ? 'text-[#fde047]'
                  : isGoodFlank
                    ? 'text-[#86efac]'
                    : needsFlank
                      ? 'text-[#fdba74]'
                      : hud.slingActive || hud.lockedOn
                        ? 'text-[#bae6fd]'
                        : 'text-[#fca5a5]'
              }`}
            >
              {hud.napeTarget.label} · {hud.napeTarget.distance}m
            </span>
          </div>
        );
      })()}

      {/* Sleek Anime Tactical Crosshair & Dual-Hook Tension Ticks */}
      <div
        data-testid="tactical-crosshair"
        className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none flex flex-col items-center"
      >
        <svg viewBox="0 0 64 64" className="w-12 h-12" aria-hidden="true">
          {/* Left hook crisp tactical corner bracket */}
          <path
            d="M21 19 L14 26 L14 38 L21 45"
            fill="none"
            stroke={
              hud.isColossus
                ? '#f97316'
                : hud.leftHookActive
                  ? '#38bdf8'
                  : hud.grappleLock?.inRange
                    ? '#fde047'
                    : 'rgba(248,250,252,0.62)'
            }
            strokeWidth={hud.leftHookActive || hud.isColossus ? '2.4' : '1.4'}
            strokeLinecap="square"
          />
          {/* Right hook crisp tactical corner bracket */}
          <path
            d="M43 19 L50 26 L50 38 L43 45"
            fill="none"
            stroke={
              hud.isColossus
                ? '#f97316'
                : hud.rightHookActive
                  ? '#fbbf24'
                  : hud.grappleLock?.inRange
                    ? '#fde047'
                    : 'rgba(248,250,252,0.62)'
            }
            strokeWidth={hud.rightHookActive || hud.isColossus ? '2.4' : '1.4'}
            strokeLinecap="square"
          />
          {/* Fine 4-way center hairlines */}
          <line x1="32" y1="21" x2="32" y2="26" stroke="#f8fafc" strokeWidth="1.2" opacity="0.88" />
          <line x1="32" y1="38" x2="32" y2="43" stroke="#f8fafc" strokeWidth="1.2" opacity="0.88" />
          <line x1="21" y1="32" x2="26" y2="32" stroke="#f8fafc" strokeWidth="1.2" opacity="0.72" />
          <line x1="38" y1="32" x2="43" y2="32" stroke="#f8fafc" strokeWidth="1.2" opacity="0.72" />
          {/* Precision center diamond pip */}
          <polygon
            points="32,29.5 34.5,32 32,34.5 29.5,32"
            fill={hud.grappleLock?.inRange ? '#fde047' : '#ffffff'}
            stroke="#090b12"
            strokeWidth="0.9"
          />
        </svg>
      </div>

      {/* Top-Left Compact Tactical Cluster: Rank, Objective, Relics & Vitality */}
      <div className="fixed top-3 left-2.5 sm:top-4 sm:left-5 flex flex-col gap-1.5 sm:gap-2 max-w-[49vw] sm:max-w-none">
        <div className="bg-[#0e101c]/92 border-2 border-[#d4bc8c]/45 px-2 py-1.5 sm:px-4 sm:py-2.5 rounded-sm shadow-[4px_4px_0px_#080610] sm:min-w-[248px]">
          <div className="flex items-center justify-between gap-2 sm:gap-4">
            <span className="font-display text-[11px] sm:text-xs font-bold tracking-wider text-[#e5cb98] truncate">
              {hud.chapterTitle}
            </span>
            <span
              data-testid="hud-score"
              className="font-mono-num text-xs sm:text-sm font-bold text-[#f8f5ec] shrink-0"
            >
              {hud.score.toLocaleString()}
            </span>
          </div>

          {/* Hunter Rank + Relics Metadata Row */}
          <div className="mt-0.5 sm:mt-1 flex items-center justify-between gap-2 text-[10px] sm:text-[11px]">
            <span className="font-semibold text-[#fca5a5] truncate">{hud.hunterRankTitle}</span>
            <span
              data-testid="hud-relics"
              className="font-mono-num font-semibold text-[#d8b4fe] shrink-0"
            >
              Relics {hud.relicsFound}/{hud.totalRelics}
            </span>
          </div>

          {/* Objective Progress */}
          <div className="mt-0.5 sm:mt-1 flex items-baseline justify-between gap-2 sm:gap-4">
            <span className="text-[10px] sm:text-[11px] font-medium text-[#b9c4cf] truncate">
              {hud.objectiveText}
            </span>
            <span
              data-testid="hud-kills"
              className="font-mono-num text-sm sm:text-lg font-bold text-[#fef3c7] hud-text-shadow shrink-0"
            >
              {hud.isFreeroam ? `${hud.kills} SLAIN` : `${hud.kills} / ${hud.totalTargets}`}
            </span>
          </div>

          {/* 5 Discrete Vitality Shield Sockets */}
          <div className="mt-1 sm:mt-1.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-0.5 sm:gap-1" aria-label={`Health ${hud.hp} of ${hud.maxHp}`}>
              {vitalityStates.map((st, idx) => (
                <VitalitySocketIcon key={idx} state={st} />
              ))}
            </div>
            <span className="font-mono-num text-[11px] sm:text-xs text-[#cbd5e1]">{hud.hp} HP</span>
          </div>
        </div>

        {/* Active COD-Style Killstreak */}
        {hud.combo >= 2 && (
          <div className="pl-1 flex items-baseline gap-2">
            <span className="font-display text-xl font-extrabold text-[#fbbf24] hud-stroke">
              {hud.combo}x
            </span>
            <span className="text-xs font-semibold text-[#fef3c7] tracking-wider hud-text-shadow">
              KILLSTREAK
            </span>
          </div>
        )}
      </div>

      {/* Top-Center Boss / Academy Master Health Bar */}
      {hud.bossHpRatio !== null && hud.bossName && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 w-[min(420px,56vw)]">
          <div className="bg-[#160d12]/90 border border-[#f43f5e]/50 px-4 py-2 rounded shadow-[0_4px_16px_rgba(0,0,0,0.55)]">
            <div className="flex items-center justify-between mb-1">
              <span className="font-display text-xs font-bold tracking-widest text-[#fda4af]">
                {hud.bossName}
              </span>
              <span className="font-mono-num text-xs font-bold text-[#fecaca]">
                {Math.ceil(hud.bossHpRatio * 100)}%
              </span>
            </div>
            <div className="h-2.5 bg-[#291319] rounded-sm overflow-hidden">
              <div
                className="h-full bg-[#e11d48] transition-transform duration-100 origin-left"
                style={{ transform: `scaleX(${Math.max(0, Math.min(1, hud.bossHpRatio))})` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Top-Right Compact Utility Controls + Zone Transfer Switcher + Radar */}
      <div className="fixed top-3 right-3 sm:top-4 sm:right-5 flex flex-col items-end gap-2">
        <div className="flex items-center gap-1 sm:gap-1.5 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-zones-btn"
            aria-label="Transfer Zone [N]"
            title="Transfer Places [N]"
            onClick={(e) => {
              e.currentTarget.blur();
              setZoneMenuOpen((prev) => !prev);
            }}
            className={`h-8 sm:h-9 px-2 sm:px-2.5 flex items-center justify-center rounded border cursor-pointer transition-colors text-[10px] sm:text-[11px] font-bold tracking-wider ${
              zoneMenuOpen
                ? 'bg-[#2c1a4a] border-[#c084fc] text-[#f3e8ff]'
                : 'bg-[#0e121a]/88 hover:bg-[#1c2333] border-[#c084fc]/45 text-[#e9d5ff]'
            }`}
          >
            ZONES
          </button>
          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-touch-toggle"
            aria-label="Toggle Touch Controls"
            title="Toggle Mobile Touch Pad"
            onClick={(e) => {
              e.currentTarget.blur();
              setTouchMode((prev) => !prev);
            }}
            className={`h-8 sm:h-9 px-2 flex items-center justify-center rounded border cursor-pointer transition-colors text-[10px] font-bold tracking-wider ${
              touchMode
                ? 'bg-[#173042] border-[#38bdf8] text-[#e0f2fe]'
                : 'bg-[#0e121a]/88 hover:bg-[#1c2333] border-[#d4bc8c]/30 text-[#cbd5e1]'
            }`}
          >
            PAD
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label={muted ? 'Unmute Audio [M]' : 'Mute Audio [M]'}
            title="Mute [M]"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded bg-[#0e121a]/86 hover:bg-[#1c2333] border border-[#d4bc8c]/30 cursor-pointer transition-colors"
          >
            <MuteIcon muted={muted} />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Restart Zone"
            title="Restart Zone"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="hidden sm:flex w-9 h-9 items-center justify-center rounded bg-[#0e121a]/86 hover:bg-[#1c2333] border border-[#d4bc8c]/30 cursor-pointer transition-colors"
          >
            <RestartIcon />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Pause Game [P]"
            title="Pause [P]"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded bg-[#0e121a]/86 hover:bg-[#1c2333] border border-[#d4bc8c]/30 cursor-pointer transition-colors"
          >
            <PauseIcon />
          </button>
        </div>

        {/* Seamless In-Game Zone Transfer Popover */}
        {zoneMenuOpen && (
          <div
            data-testid="zone-transfer-menu"
            className="pointer-events-auto w-[224px] bg-[#0e101c]/96 border-2 border-[#c084fc]/60 rounded-sm shadow-[4px_4px_0px_#080610] p-2 flex flex-col gap-1"
          >
            <div className="px-1.5 py-0.5 text-[10px] font-bold tracking-widest text-[#d8b4fe] uppercase">
              Aether Gate Transfer
            </div>
            {CHAPTERS.map((ch) => {
              const current = ch.id === hud.chapterId;
              return (
                <button
                  key={ch.id}
                  type="button"
                  data-testid={`zone-transfer-${ch.id}`}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setZoneMenuOpen(false);
                    if (!current) onTransferZone(ch.id);
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-xs border text-[11px] font-semibold cursor-pointer transition-colors flex items-center justify-between ${
                    current
                      ? 'bg-[#2a1c42] border-[#c084fc] text-[#fef08a]'
                      : 'bg-[#141826] hover:bg-[#222840] border-[#d4bc8c]/25 text-[#f1f5f9]'
                  }`}
                >
                  <span className="truncate">{ch.title}</span>
                  <span className="text-[9px] font-mono-num text-[#c084fc] ml-2 shrink-0">
                    {current ? 'HERE' : 'WARP'}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Tactical Radar (Red = Hollowborn · Magenta = Master · Gold = Sovereign · Violet Diamond = Relic) */}
        <div
          className="relative w-[68px] h-[68px] sm:w-[86px] sm:h-[86px] rounded-full bg-[#0d1118]/85 border border-[#d4bc8c]/35 shadow-[0_4px_12px_rgba(0,0,0,0.45)]"
          aria-hidden="true"
        >
          <div className="absolute inset-2 rounded-full border border-[#d4bc8c]/15" />
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 bg-[#4ade80] rotate-45" />
          {/* Uncollected Relic Diamonds */}
          {hud.relicRadar.map((r, i) => (
            <div
              key={`r-${i}`}
              className="absolute -translate-x-1/2 -translate-y-1/2 rotate-45 bg-[#c084fc] border border-[#f3e8ff]"
              style={{
                left: `${50 + r.dx * 40}%`,
                top: `${50 + r.dz * 40}%`,
                width: '6px',
                height: '6px',
              }}
            />
          ))}
          {/* Live Enemy Blips */}
          {hud.titanRadar.map((t, i) => (
            <div
              key={`t-${i}`}
              className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{
                left: `${50 + t.dx * 40}%`,
                top: `${50 + t.dz * 40}%`,
                width: t.isBoss || t.isMaster ? '9px' : '6px',
                height: t.isBoss || t.isMaster ? '9px' : '6px',
                backgroundColor: t.isBoss
                  ? '#fbbf24'
                  : t.isMaster
                    ? '#f43f5e'
                    : t.isDummy
                      ? '#f97316'
                      : '#ef4444',
                border: t.isMaster ? '1.5px solid #fde047' : undefined,
              }}
            />
          ))}
        </div>
      </div>

      {/* Interactive Dojo Training Checklist (top-right under radar, hidden when zone menu is open) */}
      {hud.isTutorial && hud.tutorialSteps.length > 0 && !zoneMenuOpen && (
        <div
          data-testid="dojo-tutorial-panel"
          className="fixed top-[148px] sm:top-[164px] right-3 sm:right-5 w-[224px] sm:w-[254px] bg-[#0e101c]/92 border-2 border-[#4ade80]/50 rounded-sm shadow-[4px_4px_0px_#080610] px-3 py-2.5"
        >
          <div className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-[#d4bc8c]/20">
            <span className="font-display text-[10px] sm:text-[11px] font-bold tracking-widest text-[#86efac]">
              DOJO DRILLS
            </span>
            <span className="font-mono-num text-[10px] font-bold text-[#fef08a]">
              {hud.tutorialSteps.filter((s) => s.completed).length}/{hud.tutorialSteps.length}
            </span>
          </div>
          <div className="flex flex-col gap-1.5">
            {hud.tutorialSteps.map((step) => (
              <div
                key={step.id}
                data-testid={`dojo-step-${step.id}`}
                data-done={step.completed ? 'true' : 'false'}
                className={`flex items-start gap-2 text-[10px] sm:text-[11px] leading-tight ${
                  step.completed ? 'text-[#86efac]' : 'text-[#e2e8f0]'
                }`}
              >
                <span
                  className={`mt-0.5 inline-flex items-center justify-center w-3.5 h-3.5 rounded-xs border text-[9px] font-bold shrink-0 ${
                    step.completed
                      ? 'bg-[#166534] border-[#4ade80] text-[#dcfce7]'
                      : 'bg-[#171d2c] border-[#d4bc8c]/40 text-[#94a3b8]'
                  }`}
                >
                  {step.completed ? '✓' : '·'}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className={`font-semibold truncate ${step.completed ? 'line-through opacity-85' : ''}`}>
                      {step.label}
                    </span>
                    <span className="font-mono-num text-[9px] font-bold text-[#fbbf24] shrink-0">
                      [{step.keyHint}]
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sleek Non-Stacking Combat / Relic Flash Callout (top-center, well clear of crosshair) */}
      {hud.callout && (
        <div
          key={`callout-${hud.callout.id}`}
          data-testid="hud-callout"
          className="fixed left-1/2 top-[19%] -translate-x-1/2 -translate-y-1/2 pointer-events-none text-center max-w-[72vw]"
        >
          <div
            className={`font-display text-sm sm:text-base font-extrabold tracking-widest hud-stroke ${
              hud.callout.tier === 'devastating'
                ? 'text-[#fbbf24]'
                : hud.callout.tier === 'crit'
                  ? 'text-[#4ade80]'
                  : 'text-[#f1f5f9]'
            }`}
          >
            {hud.callout.text}
          </div>
        </div>
      )}

      {/* Story Comms Radio Toast (Cleanly tucked below Top-Left tactical HUD — ZERO bottom overlap!) */}
      {hud.comms && (
        <div
          key={`comms-${hud.comms.id}`}
          data-testid="story-comms-toast"
          className={`fixed bg-[#0f131c]/92 border border-[#d4bc8c]/45 px-3 py-2 sm:px-3.5 sm:py-2 rounded-sm shadow-[3px_3px_0px_#080610] ${
            touchMode
              ? 'top-[132px] left-2.5 max-w-[min(248px,58vw)]'
              : 'top-[158px] left-5 max-w-[min(312px,30vw)]'
          }`}
        >
          <div className="text-[10px] font-bold tracking-wider text-[#f0c775]">
            {hud.comms.speaker}
          </div>
          <p className="mt-0.5 text-[11px] leading-snug text-[#ece7dc]">
            {hud.comms.text}
          </p>
        </div>
      )}

      {/* Wall-Standing Status Badge */}
      {!hud.isColossus && hud.wallStanding && !hud.nearPortal && (
        <div
          data-testid="wall-stand-badge"
          className={`fixed left-1/2 -translate-x-1/2 px-3 py-1 rounded-sm text-[10px] sm:text-[11px] font-bold tracking-widest shadow-md border bg-[#0e1c28]/92 border-[#38bdf8] text-[#e0f2fe] ${
            touchMode ? 'bottom-56 sm:bottom-[120px]' : 'bottom-[120px]'
          }`}
        >
          WALL-STAND · [SPACE] WALL-KICK
        </div>
      )}

      {/* Compact Two-Beat Hook-Sling & Timed Strike Prompt */}
      {!hud.isColossus && !hud.nearSupply && !hud.wallStanding && (hud.slingActive || hud.strikeRing) && (
        <div
          data-testid="sling-strike-prompt"
          className={`fixed left-1/2 -translate-x-1/2 px-3 py-1 rounded-sm text-[10px] sm:text-[11px] font-bold tracking-wider shadow-md border ${
            touchMode ? 'bottom-56 sm:bottom-[118px]' : 'bottom-[118px]'
          } ${
            hud.strikeRing?.zone === 'perfect' && hud.strikeRing.isFlank
              ? 'bg-[#2a1f08]/92 border-[#fbbf24] text-[#fef08a]'
              : hud.strikeRing && !hud.strikeRing.isFlank
                ? 'bg-[#28150b]/90 border-[#f97316]/75 text-[#fdba74]'
                : 'bg-[#0e1922]/88 border-[#7dd3fc]/55 text-[#e0f2fe]'
          }`}
        >
          {hud.strikeRing?.zone === 'perfect' && hud.strikeRing.isFlank
            ? 'GOLD RING · [TAB] OR CLICK TO SEVER'
            : hud.strikeRing && !hud.strikeRing.isFlank
              ? 'FLANK WITH [A/D] OR [2] ASH BLINK'
              : hud.strikeRing?.zone === 'good'
                ? 'WAIT FOR GOLD RING · [TAB] CUT'
                : 'SLINGING · [A/D] FLANK · [SPACE] VAULT'}
        </div>
      )}

      {/* Aether Zone Transfer Portal Proximity Prompt */}
      {hud.nearPortal && (
        <div className="fixed bottom-44 sm:bottom-36 left-1/2 -translate-x-1/2 pointer-events-auto">
          <button
            type="button"
            data-testid="portal-transfer-prompt"
            onClick={() => onVirtualAction('portal')}
            className="bg-[#23123d]/94 hover:bg-[#341c59] border-2 border-[#c084fc] px-4 py-1.5 rounded-sm text-xs font-bold tracking-wider text-[#f3e8ff] shadow-[4px_4px_0px_#080610] cursor-pointer"
          >
            AETHER GATE · PRESS [T] OR TAP TO WARP TO {hud.nearPortal.label.toUpperCase()}
          </button>
        </div>
      )}

      {/* Supply Depot Proximity Prompt */}
      {!hud.isColossus && hud.nearSupply && !hud.nearPortal && (
        <div className="fixed bottom-36 sm:bottom-32 left-1/2 -translate-x-1/2 bg-[#143324]/92 border border-[#4ade80]/55 px-4 py-1.5 rounded text-xs font-semibold text-[#bbf7d0] shadow-md">
          Supply Flare Active — Press T or fly through to refill Aether & Riftblades
        </div>
      )}

      {/* Bottom-Center Cluster: Playable Colossus Bar OR Umbral Rig + Spell-Cuts + Colossus Gauge */}
      {hud.isColossus ? (
        <div
          data-testid="colossus-hud"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 w-[min(540px,94vw)] bg-[#1c0f0a]/92 border border-[#f97316]/70 px-5 py-3 rounded shadow-[0_6px_24px_rgba(0,0,0,0.65)]"
        >
          <div className="flex items-center justify-between gap-3 mb-1.5">
            <span className="font-display text-sm font-extrabold tracking-widest text-[#fed7aa]">
              ASHEN COLOSSUS AWAKENED
            </span>
            <span className="font-mono-num text-xs font-bold text-[#fb923c]">
              {Math.ceil(hud.colossusTimeLeft * 24)}s · {hud.speedMs} M/S
            </span>
          </div>
          <div className="h-3 bg-[#36180c] rounded-sm overflow-hidden">
            <div
              className="h-full bg-[#f97316] origin-left transition-transform duration-100"
              style={{ transform: `scaleX(${hud.colossusTimeLeft})` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] font-medium text-[#fdba74]">
            <span>Click / Tab Haymaker Smash · Space Meteor Leap · Shift Charge</span>
            <span className="font-mono-num font-bold text-[#fef08a]">[G] Eject</span>
          </div>
        </div>
      ) : (
        <div
          className={`fixed left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 sm:gap-2 w-[min(676px,94vw)] ${
            touchMode ? 'bottom-2 sm:bottom-4' : 'bottom-4'
          }`}
        >
          {/* Compact Ornate Spell-Cut Medallion Slots (1/2/3) + Colossus Core Awakening Bar (G) */}
          <div className="w-full flex items-center justify-between gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-1 sm:gap-1.5">
              {SPELL_CUT_CATALOG.map((sp) => {
                const unlocked = hud.unlockedSpells.includes(sp.id);
                const active = hud.activeSpell === sp.id;
                const vAct: VirtualAction =
                  sp.keyBind === '1' ? 'spell1' : sp.keyBind === '2' ? 'spell2' : 'spell3';
                return (
                  <button
                    key={sp.id}
                    type="button"
                    tabIndex={-1}
                    data-testid={`spell-slot-${sp.keyBind}`}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onVirtualAction(vAct);
                    }}
                    className={`pointer-events-auto cursor-pointer pl-1.5 pr-2 sm:pr-2.5 py-1 rounded border text-[10px] font-semibold tracking-wide flex items-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0 ${
                      !unlocked
                        ? 'bg-[#0c1017]/78 border-[#334155]/45 text-[#64748b]'
                        : active
                          ? 'bg-[#171f2e]/96 border-[#facc15]/85 text-[#fef9c3] shadow-[0_0_12px_rgba(250,204,21,0.22)]'
                          : 'bg-[#0e131d]/88 border-[#d4bc8c]/30 text-[#cbd5e1]'
                    }`}
                  >
                    <SpellMedallionIcon spell={sp.id} unlocked={unlocked} />
                    <span
                      className="font-mono-num font-bold"
                      style={{ color: unlocked ? sp.accentHex : '#475569' }}
                    >
                      [{sp.keyBind}]
                    </span>
                    <span className="hidden sm:inline">{sp.name}</span>
                  </button>
                );
              })}
            </div>

            {/* Colossus Core Charge Bar */}
            <button
              type="button"
              tabIndex={-1}
              data-testid="colossus-charge"
              onClick={(e) => {
                e.currentTarget.blur();
                onVirtualAction('colossus');
              }}
              className={`pointer-events-auto cursor-pointer flex items-center gap-1.5 sm:gap-2 pl-1.5 pr-2.5 sm:pr-3 py-1 rounded border whitespace-nowrap shrink-0 ${
                colossusReady
                  ? 'bg-[#36160c]/95 border-[#fb923c] text-[#fef08a] shadow-[0_0_14px_rgba(249,115,22,0.3)]'
                  : 'bg-[#0e131d]/88 border-[#d4bc8c]/30 text-[#cbd5e1]'
              }`}
            >
              <SpellMedallionIcon spell="colossus" unlocked={colossusReady || hud.colossusCharge >= 20} />
              <span className="text-[10px] font-bold tracking-wider">
                {colossusReady ? '[G] AWAKEN!' : 'COLOSSUS'}
              </span>
              <div className="hidden sm:block w-12 h-2 bg-[#1e2634] rounded-xs overflow-hidden">
                <div
                  className={`h-full origin-left transition-transform duration-150 ${
                    colossusReady ? 'bg-[#f97316]' : 'bg-[#e11d48]'
                  }`}
                  style={{ transform: `scaleX(${Math.min(1, hud.colossusCharge / 100)})` }}
                />
              </div>
              <span className="font-mono-num text-[10px] font-bold">{hud.colossusCharge}%</span>
            </button>
          </div>

          {/* Diegetic Umbral Rig Twin Gauge Cluster (Aether | Velocity | Riftblades) */}
          <div className="w-full flex items-end gap-2 sm:gap-3">
            {/* Left Wing: Aether-Ash Gauge */}
            <div className="flex-1 bg-[#0e101c]/92 border-2 border-[#d4bc8c]/45 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-sm shadow-[4px_4px_0px_#080610]">
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-1">
                  <GasCanisterIcon />
                  <span className="text-[9px] sm:text-[10px] font-bold tracking-widest text-[#94a3b8]">
                    AETHER
                  </span>
                </div>
                <span
                  data-testid="hud-gas"
                  className={`font-mono-num text-[11px] sm:text-xs font-bold ${
                    lowGas ? 'text-[#f87171]' : 'text-[#bae6fd]'
                  }`}
                >
                  {hud.gas}
                </span>
              </div>
              <div className="relative h-2 sm:h-2.5 bg-[#1a2230] rounded-sm overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 bg-[#e0f2fe]/35 transition-transform duration-200 origin-left"
                  style={{ width: '100%', transform: `scaleX(${ghostGasPct / 100})` }}
                />
                <div
                  className={`absolute inset-y-0 left-0 origin-left transition-transform duration-75 ${
                    lowGas ? 'bg-[#ef4444]' : 'bg-[#38bdf8]'
                  }`}
                  style={{ width: '100%', transform: `scaleX(${gasPct / 100})` }}
                />
              </div>
            </div>

            {/* Center Readout: Velocity (m/s) & Altitude */}
            <div className="bg-[#0e101c]/95 border-2 border-[#d4bc8c]/60 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-sm shadow-[4px_4px_0px_#080610] flex flex-col items-center min-w-[74px] sm:min-w-[104px]">
              <span
                data-testid="hud-speed"
                className={`font-mono-num text-lg sm:text-2xl font-bold leading-none hud-text-shadow ${
                  hud.speedMs >= 42
                    ? 'text-[#fbbf24]'
                    : hud.speedMs >= 26
                      ? 'text-[#7dd3fc]'
                      : 'text-[#f8f5ec]'
                }`}
              >
                {hud.speedMs}
              </span>
              <span className="mt-0.5 sm:mt-1 text-[9px] sm:text-[10px] font-semibold tracking-widest text-[#d4bc8c]">
                M/S · {hud.altitude}M
              </span>
            </div>

            {/* Right Wing: Riftblade Edge & Spare Stock */}
            <div className="flex-1 bg-[#0e101c]/92 border-2 border-[#d4bc8c]/45 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-sm shadow-[4px_4px_0px_#080610]">
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-1">
                  <BladeIcon />
                  <span className="text-[9px] sm:text-[10px] font-bold tracking-widest text-[#94a3b8]">
                    {lowBlade ? 'RELOAD' : 'BLADE'}
                  </span>
                </div>
                <div className="flex items-center gap-1" aria-label={`${hud.spareBlades} spare blades`}>
                  {Array.from({ length: hud.maxSpareBlades }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`inline-block w-1.5 h-2.5 sm:h-3 rounded-[1px] ${
                        idx < hud.spareBlades ? 'bg-[#e2e8f0]' : 'bg-[#334155]'
                      }`}
                    />
                  ))}
                </div>
              </div>
              <div className="h-2 sm:h-2.5 bg-[#1a2230] rounded-sm overflow-hidden">
                <div
                  className={`h-full origin-left transition-transform duration-75 ${
                    lowBlade ? 'bg-[#f59e0b]' : 'bg-[#e2e8f0]'
                  }`}
                  style={{ transform: `scaleX(${bladePct / 100})` }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mobile-Friendly Virtual Analog Thumbstick + Ergonomic Comic Action Buttons */}
      {touchMode && (
        <div
          data-testid="mobile-touch-controls"
          className="fixed inset-x-0 bottom-24 sm:bottom-28 px-4 flex items-end justify-between pointer-events-none"
        >
          {/* Left Virtual Analog Move Stick */}
          <div
            ref={stickBaseRef}
            data-testid="mobile-joystick"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              stickPointerId.current = e.pointerId;
              updateStickFromPoint(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (stickPointerId.current === e.pointerId) {
                updateStickFromPoint(e.clientX, e.clientY);
              }
            }}
            onPointerUp={(e) => {
              if (stickPointerId.current === e.pointerId) resetStick();
            }}
            onPointerCancel={resetStick}
            className="pointer-events-auto touch-none relative w-28 h-28 rounded-full bg-[#0e101c]/72 border-2 border-[#d4bc8c]/55 shadow-[4px_4px_0px_#080610] flex items-center justify-center"
          >
            <div className="w-12 h-12 rounded-full border border-[#d4bc8c]/25" />
            <div
              className="absolute w-11 h-11 rounded-full bg-[#e5cb98]/90 border-2 border-[#0e101c] shadow-md"
              style={{
                transform: `translate(${stickKnob.x}px, ${stickKnob.y}px)`,
              }}
            />
          </div>

          {/* Right Ergonomic Anime Action Cluster */}
          <div className="pointer-events-auto touch-none grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="touch-btn-boost"
              onPointerDown={(e) => {
                e.preventDefault();
                onVirtualHold('boost', true);
              }}
              onPointerUp={() => onVirtualHold('boost', false)}
              onPointerLeave={() => onVirtualHold('boost', false)}
              onPointerCancel={() => onVirtualHold('boost', false)}
              className="w-14 h-12 rounded-sm bg-[#0f293a]/90 active:bg-[#0284c7] border-2 border-[#38bdf8] text-[#e0f2fe] font-display text-[11px] font-extrabold tracking-wider shadow-[3px_3px_0px_#080610]"
            >
              BOOST
            </button>
            <button
              type="button"
              data-testid="touch-btn-swing"
              onPointerDown={(e) => {
                e.preventDefault();
                onVirtualHold('swing', true);
              }}
              onPointerUp={() => onVirtualHold('swing', false)}
              onPointerLeave={() => onVirtualHold('swing', false)}
              onPointerCancel={() => onVirtualHold('swing', false)}
              className="w-14 h-12 rounded-sm bg-[#162b22]/90 active:bg-[#16a34a] border-2 border-[#4ade80] text-[#dcfce7] font-display text-[11px] font-extrabold tracking-wider shadow-[3px_3px_0px_#080610]"
            >
              SWING
            </button>
            <button
              type="button"
              data-testid="touch-btn-slash"
              onPointerDown={(e) => {
                e.preventDefault();
                onVirtualAction('slash');
              }}
              className="w-14 h-14 rounded-sm bg-[#3a1220]/92 active:bg-[#e11d48] border-2 border-[#fb7185] text-[#ffe4e6] font-display text-[11px] font-extrabold tracking-wider shadow-[3px_3px_0px_#080610]"
            >
              {hud.isColossus ? 'SLAM' : 'CUT'}
            </button>
            <button
              type="button"
              data-testid="touch-btn-tab"
              onPointerDown={(e) => {
                e.preventDefault();
                onVirtualAction('tab');
              }}
              className="w-16 h-14 rounded-sm bg-[#3d2b0a]/95 active:bg-[#eab308] border-2 border-[#fbbf24] text-[#fef08a] font-display text-xs font-extrabold tracking-wider shadow-[3px_3px_0px_#080610]"
            >
              {hud.isColossus ? 'SMASH' : hud.slingActive ? 'SEVER!' : 'SLING'}
            </button>
          </div>
        </div>
      )}

      {/* Subtle Bottom-Right Compact Control Reminder (2xl+ only so it never overlaps BLADE bar at 1280px) */}
      {!touchMode && (
        <div className="hidden 2xl:block fixed bottom-3 right-5 bg-[#0e121a]/80 border border-[#d4bc8c]/22 px-2.5 py-1 rounded text-[10px] tracking-wide text-[#e8e2d5]">
          Tab Sling/Cut · 1/2/3 Spells · N Zones · G Colossus · P Controls
        </div>
      )}
    </div>
  );
}
