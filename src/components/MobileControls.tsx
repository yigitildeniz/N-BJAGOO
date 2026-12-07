import React, { useRef, useState } from 'react';
import { ArrowUp, Flame, Ghost, Sparkles, Swords, Wind } from 'lucide-react';
import { CHARACTER_MAP } from '../data/characters';
import { HudState } from '../types/game';

interface MobileControlsProps {
  hud: HudState;
  onJoystick: (x: number, y: number) => void;
  onMelee: () => void;
  onElementBall: () => void;
  onSpinjitzu: () => void;
  onRisingDragon: () => void;
  onJump: () => void;
  onToggleSpecialForm: () => void;
  onToggleMountRiyu: () => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  hud,
  onJoystick,
  onMelee,
  onElementBall,
  onSpinjitzu,
  onRisingDragon,
  onJump,
  onToggleSpecialForm,
  onToggleMountRiyu,
}) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  const MAX_DIST = 42;
  const activeChar = CHARACTER_MAP[hud.selectedCharacterId];
  const hasSpecial = Boolean(activeChar.hasDragonForm || activeChar.hasSpiritForm);
  const specialActive = hud.dragonFormActive || hud.spiritFormActive;

  const updateStick = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_DIST) {
      dx = (dx / dist) * MAX_DIST;
      dy = (dy / dist) * MAX_DIST;
    }
    setKnob({ x: dx, y: dy });
    onJoystick(dx / MAX_DIST, dy / MAX_DIST);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    pointerIdRef.current = e.pointerId;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    updateStick(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateStick(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0 });
    onJoystick(0, 0);
  };

  const dragonReady = hud.dragonCharge >= 100;

  return (
    <div className="fixed inset-x-0 bottom-4 px-4 flex items-end justify-between pointer-events-none z-30">
      {/* Virtual Thumbstick (Bottom-Left) */}
      <div
        ref={baseRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="pointer-events-auto w-28 h-28 rounded-full bg-slate-950/65 border-2 border-amber-400/50 backdrop-blur-md relative flex items-center justify-center touch-none shadow-xl mb-2"
      >
        <div className="w-10 h-10 rounded-full border border-white/15" />
        <div
          className="w-12 h-12 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 border-2 border-white/80 shadow-lg absolute"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
        <span className="absolute -bottom-5 text-[10px] font-bold text-amber-200/80">HAREKET</span>
      </div>

      {/* Ergonomic Non-Overlapping Right-Hand Combat Cluster */}
      <div className="pointer-events-auto flex items-end gap-3.5">
        {/* Secondary Abilities Column/Grid cleanly to the left of Weapon Combo */}
        <div className="grid grid-cols-2 gap-2.5 mb-1">
          <button
            onPointerDown={(e) => {
              e.stopPropagation();
              onRisingDragon();
            }}
            className={`w-14 h-14 rounded-2xl flex flex-col items-center justify-center border-2 transition active:scale-90 ${
              dragonReady || hud.dragonActive
                ? 'bg-gradient-to-br from-amber-400 to-rose-600 border-yellow-200 text-slate-950 shadow-lg shadow-amber-500/50 animate-pulse'
                : 'bg-slate-900/80 border-slate-600/60 text-slate-400'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span className="text-[8px] font-black mt-0.5">EJDERHA</span>
          </button>

          <button
            onPointerDown={(e) => {
              e.stopPropagation();
              onSpinjitzu();
            }}
            className={`w-14 h-14 rounded-2xl flex flex-col items-center justify-center border-2 transition active:scale-90 ${
              hud.spinjitzuActive
                ? 'bg-emerald-400 border-white text-slate-950'
                : 'bg-slate-900/85 border-emerald-400/60 text-emerald-300'
            }`}
          >
            <Wind className="w-4 h-4" />
            <span className="text-[8px] font-black mt-0.5">SPİNJİTZU</span>
          </button>

          <button
            onPointerDown={(e) => {
              e.stopPropagation();
              onElementBall();
            }}
            className="w-14 h-14 rounded-2xl flex flex-col items-center justify-center bg-slate-900/85 border-2 border-violet-400/70 text-violet-300 active:scale-90 transition"
          >
            <Flame className="w-4 h-4" />
            <span className="text-[8px] font-black mt-0.5">E. TOPU</span>
          </button>

          {hasSpecial ? (
            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                onToggleSpecialForm();
              }}
              className={`w-14 h-14 rounded-2xl flex flex-col items-center justify-center border-2 transition active:scale-90 ${
                specialActive
                  ? 'bg-amber-300 border-white text-slate-950 shadow-lg'
                  : 'bg-slate-900/85 border-amber-400/65 text-amber-300'
              }`}
            >
              {activeChar.hasSpiritForm ? <Ghost className="w-4 h-4" /> : <Flame className="w-4 h-4" />}
              <span className="text-[8px] font-black mt-0.5">
                {activeChar.hasSpiritForm ? 'RUH F.' : 'EJDER F.'}
              </span>
            </button>
          ) : (
            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                onJump();
              }}
              className="w-14 h-14 rounded-2xl flex flex-col items-center justify-center bg-slate-900/85 border-2 border-sky-400/60 text-sky-300 active:scale-90 transition"
            >
              <ArrowUp className="w-4 h-4" />
              <span className="text-[8px] font-black mt-0.5">ZIPLA</span>
            </button>
          )}
        </div>

        {/* Dedicated Large Ergonomic Primary Weapon Combo + Jump Stack on Far Right */}
        <div className="flex flex-col items-center gap-2.5">
          {hud.riyuRescued && hud.selectedCharacterId === 'wyldfyre' && (
            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                onToggleMountRiyu();
              }}
              className={`px-2.5 py-2 rounded-2xl flex flex-col items-center justify-center border-2 transition active:scale-90 ${
                hud.ridingRiyu
                  ? 'bg-sky-300 border-white text-slate-950 shadow-lg'
                  : 'bg-sky-900/90 border-sky-400 text-sky-200'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span className="text-[8px] font-black mt-0.5">
                {hud.ridingRiyu ? "RİYU'DAN İN" : "RİYU'YA BİN"}
              </span>
            </button>
          )}
          {hasSpecial && (
            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                onJump();
              }}
              className="w-14 h-12 rounded-2xl flex flex-col items-center justify-center bg-slate-900/85 border-2 border-sky-400/65 text-sky-300 active:scale-90 transition"
            >
              <ArrowUp className="w-4 h-4" />
              <span className="text-[8px] font-black">
                {hud.dragonFormActive ? 'UÇ / ZIPLA' : 'ZIPLA'}
              </span>
            </button>
          )}

          {/* LARGE ERGONOMIC WEAPON COMBO BUTTON */}
          <button
            onPointerDown={(e) => {
              e.stopPropagation();
              onMelee();
            }}
            className="w-24 h-24 rounded-full flex flex-col items-center justify-center gap-1 bg-gradient-to-br from-amber-400 via-orange-500 to-rose-600 border-4 border-amber-100/90 text-slate-950 font-black shadow-2xl shadow-orange-600/50 active:scale-90 transition"
          >
            <Swords className="w-8 h-8" />
            <span className="text-[11px] leading-none tracking-tight">SİLAH</span>
            <span className="text-[10px] leading-none opacity-90">KOMBO</span>
          </button>
        </div>
      </div>
    </div>
  );
};
