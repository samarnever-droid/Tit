import React from 'react';

/**
 * Bespoke inline SVG Title Lockup for ASHEN VOW — UMBRAL RIG.
 * Shattered crimson eclipse behind obsidian-gold heraldic crest and crossed Riftblades.
 */
export function AshenVowLockup() {
  return (
    <div className="flex flex-col items-start gap-3">
      <svg
        viewBox="0 0 380 116"
        className="w-[310px] sm:w-[380px] h-auto overflow-visible"
        role="img"
        aria-label="Ashen Vow: Umbral Rig"
      >
        <defs>
          <linearGradient id="riftBladeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f8fafc" />
            <stop offset="50%" stopColor="#7dd3fc" />
            <stop offset="100%" stopColor="#334155" />
          </linearGradient>
          <linearGradient id="crimsonEclipse" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f43f5e" />
            <stop offset="55%" stopColor="#b91c1c" />
            <stop offset="100%" stopColor="#450a0a" />
          </linearGradient>
          <linearGradient id="goldFiligree" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#d9a650" />
            <stop offset="50%" stopColor="#fef08a" />
            <stop offset="100%" stopColor="#a16207" />
          </linearGradient>
        </defs>

        {/* Crest emblem (left) */}
        <g transform="translate(8, 6)">
          {/* Obsidian & Gold Angular Shield */}
          <path
            d="M44 4 L82 18 L74 70 L44 96 L14 70 L6 18 Z"
            fill="#12141b"
            stroke="url(#goldFiligree)"
            strokeWidth="2.5"
          />
          {/* Crossed Glowing Riftblades */}
          <path
            d="M12 82 L74 14 L80 19 L18 87 Z"
            fill="url(#riftBladeGrad)"
            stroke="#090c10"
            strokeWidth="1.2"
          />
          <path
            d="M76 82 L14 14 L8 19 L70 87 Z"
            fill="url(#riftBladeGrad)"
            stroke="#090c10"
            strokeWidth="1.2"
          />
          {/* Shattered Crimson Eclipse */}
          <circle
            cx="44"
            cy="48"
            r="21"
            fill="url(#crimsonEclipse)"
            stroke="#facc15"
            strokeWidth="1.8"
          />
          {/* Dark Umbral Core Crescent */}
          <circle cx="48" cy="46" r="14" fill="#0d0f14" />
          {/* Slash Fracture Line */}
          <path
            d="M20 66 L68 28"
            stroke="#fde047"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </g>

        {/* Title Typography */}
        <g transform="translate(108, 47)">
          <text
            x="0"
            y="0"
            className="font-display"
            fill="#f8f3e9"
            stroke="#090b10"
            strokeWidth="4.2"
            paintOrder="stroke fill"
            fontSize="36"
            fontWeight="800"
            letterSpacing="2.5"
          >
            ASHEN VOW
          </text>
          <rect x="0" y="13" width="234" height="2.2" fill="url(#goldFiligree)" />
          <text
            x="2"
            y="34"
            fill="#e2c897"
            stroke="#090b10"
            strokeWidth="2.5"
            paintOrder="stroke fill"
            fontSize="13"
            fontWeight="700"
            letterSpacing="4.8"
          >
            UMBRAL RIG · REBELLION
          </text>
        </g>
      </svg>
    </div>
  );
}

/**
 * 3-state Vitality Shield Socket (Full / Damaged / Empty Hollow)
 */
export function VitalitySocketIcon({ state }: { state: 'full' | 'half' | 'empty' }) {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
      <path
        d="M12 2.5 L20 5.5 L18.5 15 L12 21.5 L5.5 15 L4 5.5 Z"
        fill={state === 'empty' ? 'rgba(15, 20, 28, 0.72)' : '#3b151e'}
        stroke="#0b0f14"
        strokeWidth="2"
      />
      {state === 'full' && (
        <>
          <path
            d="M12 4.5 L18 6.8 L16.8 14.2 L12 19.2 L7.2 14.2 L6 6.8 Z"
            fill="#f43f5e"
          />
          <path d="M12 4.5 L18 6.8 L12 11 L6 6.8 Z" fill="#fda4af" opacity="0.6" />
        </>
      )}
      {state === 'half' && (
        <>
          <path d="M12 4.5 L12 19.2 L7.2 14.2 L6 6.8 Z" fill="#f59e0b" />
          <path d="M12 5 L10 10 L13.5 13 L11 18" fill="none" stroke="#0b0f14" strokeWidth="1.6" />
        </>
      )}
      {state === 'empty' && (
        <path
          d="M12 5 L17.5 7 L16.3 13.8 L12 18.4 L7.7 13.8 L6.5 7 Z"
          fill="none"
          stroke="#475569"
          strokeWidth="1.2"
        />
      )}
    </svg>
  );
}

export function GasCanisterIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      <rect x="7" y="5" width="10" height="15" rx="3" fill="#38bdf8" stroke="#0b0f14" strokeWidth="2" />
      <rect x="9.5" y="2" width="5" height="3.5" rx="1" fill="#e2e8f0" stroke="#0b0f14" strokeWidth="1.5" />
      <line x1="10" y1="9" x2="10" y2="17" stroke="#e0f2fe" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function BladeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      <path
        d="M19 3 L21 5 L9 17 L6 14 Z"
        fill="#e2e8f0"
        stroke="#0b0f14"
        strokeWidth="1.8"
      />
      <path d="M6 14 L9 17 L5 21 L3 19 Z" fill="#64748b" stroke="#0b0f14" strokeWidth="1.6" />
      <line x1="11" y1="11" x2="17" y2="5" stroke="#ffffff" strokeWidth="1.2" />
    </svg>
  );
}

export function MuteIcon({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
      <path
        d="M4 9 H8 L13 4.5 V19.5 L8 15 H4 Z"
        fill="#e2e8f0"
        stroke="#0b0f14"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {muted ? (
        <path d="M16 9 L21 15 M21 9 L16 15" stroke="#f87171" strokeWidth="2.2" strokeLinecap="round" />
      ) : (
        <path
          d="M16.5 8.5 C18.2 10.2, 18.2 13.8, 16.5 15.5 M19 6 C21.8 9.2, 21.8 14.8, 19 18"
          fill="none"
          stroke="#cbd5e1"
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
      <rect x="6" y="4" width="4.5" height="16" rx="1" fill="#e2e8f0" stroke="#0b0f14" strokeWidth="1.4" />
      <rect x="13.5" y="4" width="4.5" height="16" rx="1" fill="#e2e8f0" stroke="#0b0f14" strokeWidth="1.4" />
    </svg>
  );
}

export function RestartIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
      <path
        d="M19 12 A7 7 0 1 1 16.5 6.6"
        fill="none"
        stroke="#e2e8f0"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path d="M16.5 3.5 V7.5 H20.5" fill="none" stroke="#e2e8f0" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Ornate gilded dark-fantasy circular spell medallions for the bottom Spell-Cut & Colossus hotbar.
 */
export function SpellMedallionIcon({
  spell,
  unlocked = true,
}: {
  spell: 'rift_spiral' | 'ash_blink' | 'crimson_arc' | 'colossus';
  unlocked?: boolean;
}) {
  const ringStroke = !unlocked
    ? '#475569'
    : spell === 'rift_spiral'
      ? '#38bdf8'
      : spell === 'ash_blink'
        ? '#c084fc'
        : spell === 'crimson_arc'
          ? '#fb7185'
          : '#fb923c';

  const bgFill = !unlocked
    ? '#111622'
    : spell === 'rift_spiral'
      ? '#0b2236'
      : spell === 'ash_blink'
        ? '#221036'
        : spell === 'crimson_arc'
          ? '#350d19'
          : '#381509';

  return (
    <svg viewBox="0 0 32 32" className="w-5 h-5 shrink-0" aria-hidden="true">
      <circle cx="16" cy="16" r="14" fill={bgFill} stroke={ringStroke} strokeWidth="1.9" />
      <circle cx="16" cy="16" r="11.2" fill="none" stroke="#d4bc8c" strokeOpacity={unlocked ? 0.5 : 0.2} strokeWidth="0.9" />

      {spell === 'rift_spiral' && (
        <g opacity={unlocked ? 1 : 0.45}>
          <path
            d="M8.5 20.5 C7.5 13, 14 7.5, 22 9.5 C25 14.5, 20.5 23.5, 12.5 22.5"
            fill="none"
            stroke="#7dd3fc"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path d="M11 21 L22 10" stroke="#f8fafc" strokeWidth="2.1" strokeLinecap="round" />
          <circle cx="16.5" cy="15.5" r="2.1" fill="#e0f2fe" />
        </g>
      )}

      {spell === 'ash_blink' && (
        <g opacity={unlocked ? 1 : 0.45}>
          <path
            d="M19.5 8 A8 8 0 1 0 19.5 24 A6 6 0 1 1 19.5 8 Z"
            fill="#d8b4fe"
          />
          <path d="M16 9 L17.6 14.4 L23 16 L17.6 17.6 L16 23 L14.4 17.6 L9 16 L14.4 14.4 Z" fill="#f5d0fe" />
        </g>
      )}

      {spell === 'crimson_arc' && (
        <g opacity={unlocked ? 1 : 0.45}>
          <path
            d="M7.5 21 C10 11.5, 18.5 8.5, 25 10.5 C21.5 15, 15.5 19, 9.5 22.5 Z"
            fill="#f43f5e"
          />
          <path
            d="M9 19.5 C12.5 13.5, 18 11.2, 23.5 11.5"
            fill="none"
            stroke="#fef08a"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </g>
      )}

      {spell === 'colossus' && (
        <g opacity={unlocked ? 1 : 0.45}>
          <path
            d="M16 6.5 L22.5 13.5 L20 23.5 L12 23.5 L9.5 13.5 Z"
            fill="#f97316"
            stroke="#fef08a"
            strokeWidth="1.2"
          />
          <path d="M12.5 14.5 L15 15.6 L12.5 16.5 Z M19.5 14.5 L17 15.6 L19.5 16.5 Z" fill="#fef08a" />
          <path d="M13.5 19.8 H18.5" stroke="#450a0a" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

