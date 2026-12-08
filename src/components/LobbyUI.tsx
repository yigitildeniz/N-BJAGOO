import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Flame,
  Ghost,
  Shield,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { CHARACTER_MAP, CHARACTERS, LLOYD_FORM_ORDER, LLOYD_FORMS } from '../data/characters';
import { CharacterId, HudState, LloydFormId } from '../types/game';

interface LobbyUIProps {
  hud: HudState;
  onSelectCharacter: (id: CharacterId) => void;
  onSelectLloydForm: (form: LloydFormId) => void;
  onToggleSpecialForm: () => void;
  onStartDojo: () => void;
  onStartBossRush: () => void;
  onToggleMute: () => void;
}

export const LobbyUI: React.FC<LobbyUIProps> = ({
  hud,
  onSelectCharacter,
  onSelectLloydForm,
  onToggleSpecialForm,
  onStartDojo,
  onStartBossRush,
  onToggleMute,
}) => {
  const visibleCharacters = CHARACTERS.filter((c) => !c.unlockable || hud.rasUnlocked);
  const activeChar = CHARACTER_MAP[hud.selectedCharacterId];
  const currentIdx = visibleCharacters.findIndex((c) => c.id === hud.selectedCharacterId);
  const activeLloydForm = activeChar.isLloyd ? LLOYD_FORMS[hud.lloydForm] : null;
  const accentColor = activeLloydForm ? activeLloydForm.colors.aura : activeChar.colors.aura;

  const handlePrev = () => {
    const nextIdx = (currentIdx - 1 + visibleCharacters.length) % visibleCharacters.length;
    onSelectCharacter(visibleCharacters[nextIdx].id);
  };

  const handleNext = () => {
    const nextIdx = (currentIdx + 1) % visibleCharacters.length;
    onSelectCharacter(visibleCharacters[nextIdx].id);
  };

  return (
    <div className="fixed inset-0 pointer-events-none flex flex-col justify-between p-3 sm:p-5 z-20">
      {/* TOP BAR: EPIC GAME TITLE LOGO & AUDIO TOGGLE */}
      <div className="flex items-start justify-between gap-3">
        <div className="pointer-events-auto flex items-center gap-3">
          <div className="ninjago-panel rounded-2xl px-4 py-2.5 sm:px-6 sm:py-3 border-amber-400/50 relative overflow-hidden">
            <div className="flex items-center gap-3">
              {/* Stylized Dragon Crest SVG */}
              <div className="w-11 h-11 sm:w-13 sm:h-13 rounded-xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-700 p-0.5 shadow-lg animate-pulse-glow shrink-0">
                <div className="w-full h-full rounded-[10px] bg-slate-950/90 flex items-center justify-center">
                  <svg viewBox="0 0 64 64" className="w-8 h-8 text-amber-400" fill="currentColor">
                    <path d="M52 14c-6 0-11 3-14 7l-6-9-4 8-8-4 3 10c-5 4-9 10-9 18 0 6 4 10 10 10 4 0 8-2 11-5l5 5 4-7c6-2 12-7 14-15l4-2-5-4c2-4 3-8 1-12zm-24 22c-2.5 0-4.5-2-4.5-4.5S25.5 27 28 27s4.5 2 4.5 4.5S30.5 36 28 36z" />
                  </svg>
                </div>
              </div>
              <div>
                <div className="text-[10px] sm:text-xs font-bold tracking-[0.28em] text-amber-300/90 uppercase">
                  3D AKSİYON &amp; DÖVÜŞ ARENASI
                </div>
                <h1 className="font-epic text-base sm:text-2xl lg:text-3xl font-black tracking-wider bg-gradient-to-r from-amber-200 via-yellow-400 to-rose-400 bg-clip-text text-transparent drop-shadow">
                  NİNJAGO: EJDERHA YÜKSELİŞİ &amp; ONİ SAVAŞLARI
                </h1>
              </div>
            </div>
          </div>
        </div>

        {/* Audio Toggle */}
        <button
          onClick={onToggleMute}
          className="pointer-events-auto ninjago-panel hover:bg-slate-800/90 active:scale-95 transition rounded-xl px-3.5 py-2.5 flex items-center gap-2 text-xs sm:text-sm font-bold text-amber-200 cursor-pointer"
          title="Müziği Aç/Kapat"
        >
          {hud.muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-amber-400" />}
          <span className="hidden sm:inline">{hud.muted ? 'Ses Kapalı' : 'Ses Açık'}</span>
        </button>
      </div>

      {/* MIDDLE ROW: DRAG HINT ON LEFT, CHARACTER INFO & CTA PANEL ON RIGHT */}
      <div className="flex-1 flex flex-col lg:flex-row items-end lg:items-center justify-end lg:justify-between my-2 gap-3 min-h-0">
        {/* Subtle interactive 3D Dojo hint */}
        <div className="hidden lg:flex flex-col gap-2 self-end mb-2">
          <div className="ninjago-panel rounded-xl px-3.5 py-2 text-xs text-amber-100/80 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
            <span>3D Dojo Avlusu — Ninjanı döndürmek için sahneyi sürükle</span>
          </div>
        </div>

        {/* Selected Character Details & Action Panel */}
        <div className="pointer-events-auto ninjago-panel rounded-2xl p-4 sm:p-5 w-full max-w-sm lg:w-96 flex flex-col gap-3 max-h-[54vh] lg:max-h-[68vh] overflow-y-auto custom-scroll">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className="text-[10px] font-extrabold tracking-widest uppercase px-2 py-0.5 rounded-full text-slate-950"
                  style={{ backgroundColor: accentColor }}
                >
                  {activeChar.badgeText}
                </span>
                <span className="text-xs font-semibold text-amber-200/80">{activeChar.elementName}</span>
              </div>
              <h2 className="font-epic text-2xl sm:text-3xl font-black text-white mt-1 leading-tight">
                {activeChar.name}
              </h2>
              <p className="text-xs font-medium text-amber-300/90">{activeChar.title}</p>
            </div>
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center border border-white/20 shrink-0"
              style={{
                background: `radial-gradient(circle, ${accentColor}55, #0f172a)`,
                boxShadow: `0 0 16px ${accentColor}66`,
              }}
            >
              <Flame className="w-5 h-5" style={{ color: accentColor }} />
            </div>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">{activeChar.description}</p>

          {/* SPECIAL DRAGON FORM (8 Ninjas) / SPIRIT FORM (Usta Wu) LOBBY PREVIEW */}
          {(activeChar.hasDragonForm || activeChar.hasSpiritForm) && (
            <button
              onClick={onToggleSpecialForm}
              className={`w-full rounded-xl py-2 px-3 text-xs font-black transition cursor-pointer flex items-center justify-center gap-2 border ${
                hud.dragonFormActive || hud.spiritFormActive
                  ? 'bg-gradient-to-r from-amber-300 to-yellow-400 text-slate-950 border-white shadow-lg'
                  : 'bg-slate-900/80 text-amber-300 border-amber-400/40 hover:bg-slate-800'
              }`}
            >
              {activeChar.hasSpiritForm ? <Ghost className="w-4 h-4" /> : <Flame className="w-4 h-4" />}
              {activeChar.hasSpiritForm
                ? hud.spiritFormActive
                  ? 'Ruh Formu Önizlemesi Aktif (Dokunulmaz)'
                  : 'Usta Wu: Ruh Formu Önizle (F)'
                : hud.dragonFormActive
                ? 'Ejderha Formu Önizlemesi Aktif (Kanat & Uçuş)'
                : 'Ejderha Formu Önizle (F)'}
            </button>
          )}

          {/* SPECIAL LLOYD 4-FORM PREVIEW SELECTOR */}
          {activeChar.isLloyd && (
            <div className="rounded-xl bg-slate-900/80 border border-amber-400/35 p-2.5">
              <div className="text-[11px] font-bold text-amber-300 mb-1.5 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Lloyd Özel Dönüşüm Önizleme (4 Form):
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {LLOYD_FORM_ORDER.map((formId) => {
                  const f = LLOYD_FORMS[formId];
                  const selected = hud.lloydForm === formId;
                  return (
                    <button
                      key={formId}
                      onClick={() => onSelectLloydForm(formId)}
                      className={`px-2 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer border ${
                        selected
                          ? 'text-slate-950 border-white shadow-md scale-[1.02]'
                          : 'bg-slate-800/80 text-slate-200 border-slate-700 hover:border-amber-400/50'
                      }`}
                      style={selected ? { backgroundColor: f.colors.aura } : undefined}
                    >
                      {f.name}
                    </button>
                  );
                })}
              </div>
              {activeLloydForm && (
                <div className="text-[10px] text-amber-200/85 mt-1.5">{activeLloydForm.description}</div>
              )}
            </div>
          )}

          {/* Signature Loadout Grid */}
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="rounded-lg bg-slate-900/70 border border-white/10 p-2">
              <div className="text-slate-400 flex items-center gap-1">
                <Swords className="w-3 h-3 text-amber-400" /> Silah
              </div>
              <div className="font-bold text-white truncate mt-0.5">{activeChar.weaponName}</div>
            </div>
            <div className="rounded-lg bg-slate-900/70 border border-white/10 p-2">
              <div className="text-slate-400 flex items-center gap-1">
                <Zap className="w-3 h-3 text-sky-400" /> Element Topu
              </div>
              <div className="font-bold text-white truncate mt-0.5">{activeChar.elementBallName}</div>
            </div>
            <div className="rounded-lg bg-slate-900/70 border border-white/10 p-2">
              <div className="text-slate-400 flex items-center gap-1">
                <Wind className="w-3 h-3 text-emerald-400" /> Spinjitzu
              </div>
              <div className="font-bold text-white truncate mt-0.5">{activeChar.spinjitzuName}</div>
            </div>
            <div className="rounded-lg bg-slate-900/70 border border-white/10 p-2">
              <div className="text-slate-400 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-rose-400" /> Yükselen Ejderha
              </div>
              <div className="font-bold text-white truncate mt-0.5">{activeChar.dragonName}</div>
            </div>
          </div>

          {/* Character Stat Bars */}
          <div className="space-y-1.5 text-[11px]">
            <StatBar label="Can" value={activeChar.stats.hp} max={300} color="#4ade80" />
            <StatBar label="Saldırı" value={activeChar.stats.attack} max={35} color="#fb923c" />
            <StatBar label="Element" value={activeChar.stats.element} max={35} color="#38bdf8" />
          </div>

          {/* Primary Play CTAs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            <button
              onClick={onStartDojo}
              className="rounded-xl py-2.5 px-3 font-extrabold text-xs sm:text-sm text-slate-950 bg-gradient-to-r from-emerald-400 to-teal-300 hover:brightness-110 active:scale-95 transition shadow-lg shadow-emerald-500/25 cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Shield className="w-4 h-4" />
              Dojo Eğitimi
            </button>
            <button
              onClick={onStartBossRush}
              className="rounded-xl py-2.5 px-3 font-extrabold text-xs sm:text-sm text-white bg-gradient-to-r from-rose-600 via-orange-600 to-amber-500 hover:brightness-110 active:scale-95 transition shadow-lg shadow-rose-600/35 cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Swords className="w-4 h-4" />
              Boss Savaşı (6)
            </button>
          </div>
        </div>
      </div>

      {/* BOTTOM 12-CHARACTER CAROUSEL */}
      <div className="pointer-events-auto ninjago-panel rounded-2xl p-2 sm:p-3 flex items-center gap-2">
        <button
          onClick={handlePrev}
          aria-label="Önceki Ninja"
          className="w-9 h-12 sm:w-10 sm:h-14 rounded-xl bg-slate-800/80 hover:bg-amber-500/25 border border-amber-400/30 flex items-center justify-center text-amber-300 transition active:scale-90 shrink-0 cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <div className="flex-1 flex items-center gap-2 overflow-x-auto custom-scroll pb-1 px-1">
          {visibleCharacters.map((char, idx) => {
            const selected = char.id === hud.selectedCharacterId;
            return (
              <button
                key={char.id}
                onClick={() => onSelectCharacter(char.id)}
                className={`shrink-0 w-24 sm:w-28 rounded-xl p-2 text-left transition cursor-pointer border relative overflow-hidden ${
                  selected
                    ? 'bg-slate-800/95 border-amber-400 shadow-lg scale-[1.03]'
                    : 'bg-slate-900/75 border-white/10 hover:border-amber-300/40 opacity-85 hover:opacity-100'
                }`}
                style={selected ? { boxShadow: `0 0 18px ${char.colors.aura}66` } : undefined}
              >
                <div className="flex items-center justify-between mb-1">
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-white/40"
                    style={{
                      background: `linear-gradient(135deg, ${char.colors.primary}, ${char.colors.aura})`,
                    }}
                  />
                  <span className="text-[9px] font-bold text-slate-400">#{idx + 1}</span>
                </div>
                <div className="font-extrabold text-xs text-white truncate">{char.name}</div>
                <div className="text-[10px] truncate" style={{ color: char.colors.aura }}>
                  {char.elementName}
                </div>
                {char.isLloyd && (
                  <div className="text-[8px] font-bold text-amber-300 mt-0.5">★ 4 Form</div>
                )}
              </button>
            );
          })}
        </div>

        <button
          onClick={handleNext}
          aria-label="Sonraki Ninja"
          className="w-9 h-12 sm:w-10 sm:h-14 rounded-xl bg-slate-800/80 hover:bg-amber-500/25 border border-amber-400/30 flex items-center justify-center text-amber-300 transition active:scale-90 shrink-0 cursor-pointer"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};

const StatBar: React.FC<{ label: string; value: number; max: number; color: string }> = ({
  label,
  value,
  max,
  color,
}) => {
  const pct = Math.min(100, Math.round((value / max) * 100));
  return (
    <div className="flex items-center gap-2">
      <span className="w-14 text-slate-300 font-semibold">{label}</span>
      <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
      <span className="w-7 text-right font-bold text-white">{value}</span>
    </div>
  );
};
