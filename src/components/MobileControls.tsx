import React, { useRef, useState } from 'react';
import { ArrowUp, Flame, Sparkles, Swords, Wind } from 'lucide-react';
import { HudState } from '../types/game';

interface MobileControlsProps {
  hud: HudState;
  onJoystick: (x: number, y: number) => void;
  onMelee: () => void;
  onElementBall: () => void;
  onSpinjitzu: () => void;
  onRisingDragon: () => void;
  onJump: () => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  hud,
  onJoystick,
  onMelee,
  onElementBall,
  onSpinjitzu,
  onRisingDragon,
  onJump,
}) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  const MAX_DIST = 42;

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
    <div className="fixed inset-x-0 bottom-3 px-4 flex items-end justify-between pointer-events-none z-30">
      {/* Virtual Thumbstick (Bottom-Left) */}
      <div
        ref={baseRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="pointer-events-auto w-28 h-28 rounded-full bg-slate-950/60 border-2 border-amber-400/45 backdrop-blur-md relative flex items-center justify-center touch-none shadow-xl"
      >
        <div className="w-10 h-10 rounded-full border border-white/15" />
        <div
          className="w-12 h-12 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 border-2 border-white/80 shadow-lg absolute"
          style={{
            transform: `translate(${knob.x}px, ${knob.y}px)`,
          }}
        />
        <span className="absolute -bottom-5 text-[10px] font-bold text-amber-200/80">HAREKET</span>
      </div>

      {/* Tactile Combat Buttons (Bottom-Right) */}
      <div className="pointer-events-auto grid grid-cols-3 gap-2 items-center">
        {/* Top Row: Dragon & Spinjitzu & Jump */}
        <button
          onPointerDown={(e) => {
            e.stopPropagation();
            onRisingDragon();
          }}
          className={`w-15 h-15 rounded-2xl flex flex-col items-center justify-center border-2 transition active:scale-90 ${
            dragonReady
              ? 'bg-gradient-to-br from-amber-400 to-rose-600 border-yellow-200 text-slate-950 shadow-lg shadow-amber-500/50 animate-pulse'
              : 'bg-slate-900/75 border-slate-600/60 text-slate-400'
          }`}
        >
          <Sparkles className="w-5 h-5" />
          <span className="text-[9px] font-extrabold mt-0.5">EJDERHA</span>
        </button>

        <button
          onPointerDown={(e) => {
            e.stopPropagation();
            onSpinjitzu();
          }}
          className={`w-15 h-15 rounded-2xl flex flex-col items-center justify-center border-2 transition active:scale-90 ${
            hud.spinjitzuActive
              ? 'bg-emerald-400 border-white text-slate-950'
              : 'bg-slate-900/80 border-emerald-400/60 text-emerald-300'
          }`}
        >
          <Wind className="w-5 h-5" />
          <span className="text-[9px] font-extrabold mt-0.5">SPİNJİTZU</span>
        </button>

        <button
          onPointerDown={(e) => {
            e.stopPropagation();
            onJump();
          }}
          className="w-15 h-15 rounded-2xl flex flex-col items-center justify-center bg-slate-900/80 border-2 border-sky-400/60 text-sky-300 active:scale-90 transition"
        >
          <ArrowUp className="w-5 h-5" />
          <span className="text-[9px] font-extrabold mt-0.5">ZIPLA</span>
        </button>

        {/* Bottom Row: Element Ball & BIG Melee Combo */}
        <button
          onPointerDown={(e) => {
            e.stopPropagation();
            onElementBall();
          }}
          className="w-15 h-15 rounded-2xl flex flex-col items-center justify-center bg-slate-900/80 border-2 border-violet-400/70 text-violet-300 active:scale-90 transition"
        >
          <Flame className="w-5 h-5" />
          <span className="text-[9px] font-extrabold mt-0.5">E. TOPU</span>
        </button>

        <button
          onPointerDown={(e) => {
            e.stopPropagation();
            onMelee();
          }}
          className="col-span-2 h-15 rounded-2xl flex items-center justify-center gap-2 bg-gradient-to-r from-amber-500 to-orange-600 border-2 border-amber-200 text-slate-950 font-black text-sm shadow-lg active:scale-95 transition"
        >
          <Swords className="w-6 h-6" />
          SİLAH KOMBO
        </button>
      </div>
    </div>
  );
};
