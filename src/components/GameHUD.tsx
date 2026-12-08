import React, { useState } from 'react';
import {
  ArrowRight,
  Building2,
  Dumbbell,
  Flame,
  Gamepad2,
  Ghost,
  Heart,
  Home,
  MapPin,
  RotateCcw,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Users,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { CHARACTER_MAP, CHARACTERS, LLOYD_FORM_ORDER, LLOYD_FORMS } from '../data/characters';
import { BOSSES } from '../data/bosses';
import { CharacterId, HudState, LloydFormId } from '../types/game';
import { MobileControls } from './MobileControls';

interface GameHUDProps {
  hud: HudState;
  showTouchControls: boolean;
  onToggleTouchControls: () => void;
  onToggleMute: () => void;
  onReturnLobby: () => void;
  onStartDojo: () => void;
  onStartBossRush: (stage?: number) => void;
  onNextBoss: () => void;
  onRetryBoss: () => void;
  onUpgradeStat: (stat: 'hp' | 'weapon' | 'element') => void;
  getUpgradeCost: (stat: 'hp' | 'weapon' | 'element') => number;
  onSelectLloydForm: (form: LloydFormId) => void;
  onToggleSpecialForm: () => void;
  onSwitchCityCharacter: (id: CharacterId) => void;
  onToggleMountRiyu: () => void;
  onEnterCity: () => void;
  onEnterTemple: () => void;
  onEnterAdmin: () => void;
  onEnterTournament: () => void;
  onActivateLloydUltimate: () => void;
  onToggleSpectatorCam: () => void;
  onSkipSpectator: () => void;
  onTriggerSpiritBomb: () => void;
  onPlayAgain: () => void;
  onJoystick: (x: number, y: number) => void;
  onMelee: () => void;
  onElementBall: () => void;
  onSpinjitzu: () => void;
  onRisingDragon: () => void;
  onJump: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  showTouchControls,
  onToggleTouchControls,
  onToggleMute,
  onReturnLobby,
  onStartDojo,
  onStartBossRush,
  onNextBoss,
  onRetryBoss,
  onUpgradeStat,
  getUpgradeCost,
  onSelectLloydForm,
  onToggleSpecialForm,
  onSwitchCityCharacter,
  onToggleMountRiyu,
  onEnterCity,
  onEnterTemple,
  onEnterAdmin,
  onEnterTournament,
  onActivateLloydUltimate,
  onToggleSpectatorCam,
  onSkipSpectator,
  onTriggerSpiritBomb,
  onPlayAgain,
  onJoystick,
  onMelee,
  onElementBall,
  onSpinjitzu,
  onRisingDragon,
  onJump,
}) => {
  const [cityRosterOpen, setCityRosterOpen] = useState(false);

  const activeChar = CHARACTER_MAP[hud.selectedCharacterId];
  const activeLloyd = activeChar.isLloyd ? LLOYD_FORMS[hud.lloydForm] : null;
  const accent = activeLloyd ? activeLloyd.colors.aura : activeChar.colors.aura;
  const hasSpecialForm = Boolean(activeChar.hasDragonForm || activeChar.hasSpiritForm);

  const hpPct = Math.max(0, Math.min(100, (hud.playerHp / Math.max(1, hud.playerMaxHp)) * 100));
  const energyPct = Math.max(0, Math.min(100, hud.elementalEnergy));
  const dragonPct = Math.max(0, Math.min(100, hud.dragonCharge));
  const bossPct = Math.max(0, Math.min(100, (hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100));

  const nextBossCfg = BOSSES[hud.currentBossIndex + 1];

  return (
    <div className="fixed inset-0 pointer-events-none z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* TOP BAR: PLAYER STATUS | BOSS HP BAR | QUICK MENU */}
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        {/* TOP-LEFT: PLAYER VITALS */}
        <div className="pointer-events-auto ninjago-panel rounded-2xl p-3 w-56 sm:w-72 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border border-white/30"
                style={{ backgroundColor: accent }}
              >
                <Flame className="w-4 h-4 text-slate-950" />
              </div>
              <div className="min-w-0">
                <div className="font-extrabold text-sm text-white truncate flex items-center gap-1.5 flex-wrap">
                  {activeChar.name}
                  {activeLloyd && (
                    <span
                      className="text-[9px] px-1.5 py-0.5 rounded font-black text-slate-950"
                      style={{ backgroundColor: activeLloyd.colors.aura }}
                    >
                      {activeLloyd.shortName}
                    </span>
                  )}
                  {hud.dragonFormActive && (
                    <span className="text-[9px] px-1.5 py-0.5 rounded font-black bg-amber-400 text-slate-950">
                      EJDERHA F.
                    </span>
                  )}
                  {hud.spiritFormActive && (
                    <span className="text-[9px] px-1.5 py-0.5 rounded font-black bg-yellow-200 text-slate-950 animate-pulse">
                      DOKUNULMAZ
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-amber-300/90 font-semibold">
                  {hud.mode === 'dojo'
                    ? 'Dojo Eğitimi'
                    : hud.mode === 'city'
                    ? 'Ninjago Şehri — 2. Perde'
                    : hud.mode === 'temple' || hud.mode === 'temple_victory'
                    ? 'Oni Tapınağı — 3. Perde'
                    : hud.mode === 'admin' || hud.mode === 'admin_victory'
                    ? 'Yönetim Merkezi — 4. Perde'
                    : hud.mode === 'tournament' || hud.mode === 'tournament_victory'
                    ? 'Elementler Turnuvası — 5. Perde'
                    : `Boss Savaşı ${hud.currentBossIndex + 1}/6`}
                </div>
              </div>
            </div>
            {hud.comboCount > 1 && (
              <div className="px-2 py-0.5 rounded-lg bg-amber-400 text-slate-950 font-black text-xs animate-bounce shrink-0">
                {hud.comboCount}x
              </div>
            )}
          </div>

          {/* HP Bar */}
          <div>
            <div className="flex justify-between text-[10px] font-bold mb-0.5">
              <span className="text-emerald-300 flex items-center gap-1">
                <Heart className="w-3 h-3" /> Can
              </span>
              <span className="text-white">
                {hud.spiritFormActive ? '∞ DOKUNULMAZ' : `${hud.playerHp} / ${hud.playerMaxHp}`}
              </span>
            </div>
            <div className="h-2.5 bg-slate-800 rounded-full overflow-hidden border border-white/10">
              <div
                className={`h-full transition-all duration-150 ${
                  hud.spiritFormActive
                    ? 'bg-gradient-to-r from-yellow-200 via-white to-amber-300'
                    : 'bg-gradient-to-r from-emerald-500 to-green-300'
                }`}
                style={{ width: `${hpPct}%` }}
              />
            </div>
          </div>

          {/* Elemental Energy Bar */}
          <div>
            <div className="flex justify-between text-[10px] font-bold mb-0.5">
              <span className="text-sky-300 flex items-center gap-1">
                <Zap className="w-3 h-3" /> Element Enerjisi
              </span>
              <span className="text-sky-200">%{Math.floor(energyPct)}</span>
            </div>
            <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all duration-100"
                style={{ width: `${energyPct}%` }}
              />
            </div>
          </div>

          {/* Rising Dragon Ultimate Bar */}
          <div>
            <div className="flex justify-between text-[10px] font-bold mb-0.5">
              <span className="text-amber-300 flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> Yükselen Ejderha
              </span>
              <span className={dragonPct >= 100 || hud.dragonActive ? 'text-yellow-300 font-black animate-pulse' : 'text-amber-200'}>
                {hud.dragonActive
                  ? `EJDERHA! ${hud.dragonTimeLeft.toFixed(1)}sn`
                  : dragonPct >= 100
                  ? 'HAZIR! (4)'
                  : `%${Math.floor(dragonPct)}`}
              </span>
            </div>
            <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-150 ${
                  dragonPct >= 100 || hud.dragonActive
                    ? 'bg-gradient-to-r from-yellow-300 via-amber-400 to-rose-500'
                    : 'bg-gradient-to-r from-amber-600 to-yellow-400'
                }`}
                style={{ width: `${hud.dragonActive ? (hud.dragonTimeLeft / 4.6) * 100 : dragonPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* TOP-CENTER: DRAMATIC BOSS HEALTH BAR OR NINJAGO CITY BANNER */}
        {(hud.mode === 'boss' || hud.mode === 'boss_intro') && (
          <div className="flex-1 max-w-xl mx-auto hidden md:flex flex-col items-center gap-1.5">
            <div className="ninjago-panel rounded-2xl px-5 py-2.5 w-full border-rose-500/45">
              <div className="flex items-center justify-between gap-2 mb-1">
                <div className="flex items-center gap-2">
                  <Skull className="w-4 h-4 text-rose-400" />
                  <span className="font-epic font-black text-base text-white tracking-wide">
                    {hud.bossName}
                  </span>
                  <span className="text-xs text-rose-300/90 hidden lg:inline">— {hud.bossSubtitle}</span>
                </div>
                <div className="flex items-center gap-2">
                  {hud.bossPhase === 2 && (
                    <span className="text-[10px] font-black px-2 py-0.5 rounded bg-rose-600 text-white animate-pulse">
                      ÖFKE FAZI
                    </span>
                  )}
                  <span className="text-xs font-extrabold text-amber-200">
                    {hud.bossHp} / {hud.bossMaxHp}
                  </span>
                </div>
              </div>
              <div className="h-3.5 bg-slate-900 rounded-full overflow-hidden border border-rose-400/35 p-0.5">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-rose-700 via-red-500 to-amber-400 transition-all duration-150"
                  style={{ width: `${bossPct}%` }}
                />
              </div>

              {/* Trio / Summoned Minions Sub-Bars */}
              {hud.bossSubUnits.length > 0 && (
                <div className="grid grid-cols-3 gap-2 mt-2">
                  {hud.bossSubUnits.map((u, idx) => (
                    <div key={`${u.name}-${idx}`} className="text-[10px]">
                      <div className="flex justify-between text-slate-300 font-semibold truncate">
                        <span>{u.name}</span>
                        <span>{u.hp > 0 ? u.hp : 'Yenildi'}</span>
                      </div>
                      <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden mt-0.5">
                        <div
                          className="h-full bg-rose-400 transition-all"
                          style={{ width: `${Math.max(0, (u.hp / Math.max(1, u.maxHp)) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {hud.bossTelegraphWarning && (
              <div className="px-4 py-1.5 rounded-full bg-rose-600/90 border border-amber-300 text-white font-extrabold text-xs tracking-wide shadow-lg animate-pulse">
                ⚠ {hud.bossTelegraphWarning}
              </div>
            )}
          </div>
        )}

        {hud.mode === 'city' && (
          <div className="hidden md:flex flex-col items-center">
            <div className="ninjago-panel rounded-2xl px-5 py-2 border-sky-400/50 flex items-center gap-2.5">
              <Building2 className="w-5 h-5 text-sky-400" />
              <div>
                <div className="font-epic text-sm font-black text-sky-200 tracking-wider">NİNJAGO ŞEHRİ</div>
                <div className="text-[10px] text-amber-300 font-bold">
                  Görev {hud.cityMission.index + 1}/{hud.cityMission.total}: {hud.cityMission.title}
                </div>
              </div>
            </div>
          </div>
        )}

        {hud.mode === 'temple' && (
          <div className="hidden md:flex flex-col items-center gap-1.5 flex-1 max-w-xl mx-auto">
            {hud.templeProgress.morroActive ? (
              <div className="ninjago-panel rounded-2xl px-5 py-2.5 w-full border-emerald-400/60">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-2">
                    <Wind className="w-4 h-4 text-emerald-400" />
                    <span className="font-epic font-black text-base text-emerald-200">
                      Morro — Rüzgarın Ustası
                    </span>
                  </div>
                  <span className="text-xs font-extrabold text-amber-200">
                    {hud.templeProgress.morroHp} / {hud.templeProgress.morroMaxHp}
                  </span>
                </div>
                <div className="h-3.5 bg-slate-900 rounded-full overflow-hidden border border-emerald-400/40 p-0.5">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-600 via-teal-400 to-lime-300 transition-all duration-150"
                    style={{
                      width: `${Math.max(
                        0,
                        (hud.templeProgress.morroHp / Math.max(1, hud.templeProgress.morroMaxHp)) * 100
                      )}%`,
                    }}
                  />
                </div>
              </div>
            ) : (
              <div className="ninjago-panel rounded-2xl px-5 py-2 border-purple-400/50 flex items-center gap-2.5">
                <Skull className="w-5 h-5 text-purple-400" />
                <div>
                  <div className="font-epic text-sm font-black text-purple-200 tracking-wider">
                    KARANLIK ONİ TAPINAĞI
                  </div>
                  <div className="text-[10px] text-amber-300 font-bold">
                    {hud.templeProgress.stageName} • Elit Oni: {hud.templeProgress.eliteOnisRemaining}
                  </div>
                </div>
              </div>
            )}
            {hud.bossTelegraphWarning && (
              <div className="px-4 py-1.5 rounded-full bg-emerald-700/90 border border-amber-300 text-white font-extrabold text-xs tracking-wide shadow-lg animate-pulse">
                ⚠ {hud.bossTelegraphWarning}
              </div>
            )}
          </div>
        )}

        {hud.mode === 'admin' && !hud.adminProgress.cutsceneText && (
          <div className="hidden md:flex flex-col items-center gap-1.5 flex-1 max-w-xl mx-auto">
            {hud.adminProgress.bossName ? (
              <div className="ninjago-panel rounded-2xl px-5 py-2.5 w-full border-amber-400/65">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-2">
                    <Skull className="w-4 h-4 text-amber-400" />
                    <span className="font-epic font-black text-base text-amber-200">
                      {hud.adminProgress.bossName}
                    </span>
                  </div>
                  <span className="text-xs font-extrabold text-amber-200">
                    {hud.adminProgress.bossHp} / {hud.adminProgress.bossMaxHp}
                  </span>
                </div>
                <div className="h-3.5 bg-slate-900 rounded-full overflow-hidden border border-amber-400/40 p-0.5">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-500 via-fuchsia-500 to-cyan-400 transition-all duration-150"
                    style={{
                      width: `${Math.max(
                        0,
                        (hud.adminProgress.bossHp / Math.max(1, hud.adminProgress.bossMaxHp)) * 100
                      )}%`,
                    }}
                  />
                </div>
              </div>
            ) : (
              <div className="ninjago-panel rounded-2xl px-5 py-2 border-amber-400/50 flex items-center gap-2.5">
                <Building2 className="w-5 h-5 text-amber-400" />
                <div>
                  <div className="font-epic text-sm font-black text-amber-200 tracking-wider">YÖNETİM MERKEZİ</div>
                  <div className="text-[10px] text-sky-300 font-bold">
                    {hud.adminProgress.stageLabel} • Kalan: {hud.adminProgress.enemiesRemaining}
                  </div>
                </div>
              </div>
            )}
            {hud.bossTelegraphWarning && (
              <div className="px-4 py-1.5 rounded-full bg-amber-600/90 border border-white text-white font-extrabold text-xs tracking-wide shadow-lg animate-pulse">
                ⚠ {hud.bossTelegraphWarning}
              </div>
            )}
          </div>
        )}

        {hud.mode === 'tournament' && (
          <div className="hidden md:flex flex-col items-center gap-1.5 flex-1 max-w-xl mx-auto">
            <div
              className={`ninjago-panel rounded-2xl px-5 py-2.5 w-full ${
                hud.tournamentProgress.isNight ? 'border-rose-500/70' : 'border-amber-400/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-epic font-black text-sm text-amber-200 truncate">
                  {hud.tournamentProgress.title}
                </span>
                <span
                  className={`text-[10px] font-black px-2 py-0.5 rounded-full shrink-0 ${
                    hud.tournamentProgress.isNight
                      ? 'bg-rose-600 text-white'
                      : 'bg-sky-400 text-slate-950'
                  }`}
                >
                  {hud.tournamentProgress.isNight ? '🌙 GECE KAOSU' : '☀ GÜNDÜZ'} • {hud.tournamentProgress.roundNumber}/{hud.tournamentProgress.totalRounds}
                </span>
              </div>

              {hud.tournamentProgress.phase === 'spectator_match' ? (
                <div className="grid grid-cols-2 gap-3 text-[11px]">
                  <div>
                    <div className="flex justify-between font-bold text-sky-300">
                      <span>{hud.tournamentProgress.fighterAName}</span>
                      <span>{hud.tournamentProgress.fighterAHp}</span>
                    </div>
                    <div className="h-2 bg-slate-800 rounded-full overflow-hidden mt-0.5">
                      <div
                        className="h-full bg-sky-400 transition-all"
                        style={{
                          width: `${Math.max(0, (hud.tournamentProgress.fighterAHp / Math.max(1, hud.tournamentProgress.fighterAMaxHp)) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between font-bold text-rose-300">
                      <span>{hud.tournamentProgress.fighterBName}</span>
                      <span>{hud.tournamentProgress.fighterBHp}</span>
                    </div>
                    <div className="h-2 bg-slate-800 rounded-full overflow-hidden mt-0.5">
                      <div
                        className="h-full bg-rose-400 transition-all"
                        style={{
                          width: `${Math.max(0, (hud.tournamentProgress.fighterBHp / Math.max(1, hud.tournamentProgress.fighterBMaxHp)) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="flex justify-between text-[11px] font-bold mb-0.5">
                    <span className="text-rose-200">{hud.tournamentProgress.fighterBName}</span>
                    <span className="text-amber-200">
                      {hud.tournamentProgress.fighterBHp} / {hud.tournamentProgress.fighterBMaxHp}
                    </span>
                  </div>
                  <div className="h-3 bg-slate-900 rounded-full overflow-hidden border border-white/15">
                    <div
                      className="h-full bg-gradient-to-r from-rose-600 via-fuchsia-500 to-amber-400 transition-all duration-150"
                      style={{
                        width: `${Math.max(0, (hud.tournamentProgress.fighterBHp / Math.max(1, hud.tournamentProgress.fighterBMaxHp)) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            {hud.tournamentProgress.rubyAnnouncement && (
              <div className="px-4 py-1 rounded-full bg-slate-950/85 border border-amber-400/45 text-[11px] font-bold text-amber-200 text-center">
                {hud.tournamentProgress.rubyAnnouncement}
              </div>
            )}
          </div>
        )}

        {/* TOP-RIGHT: CHI & QUICK ACTION BUTTONS */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            <div className="ninjago-panel rounded-xl px-3 py-2 text-xs font-extrabold text-amber-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-yellow-400" />
              Chi: {hud.upgrades.chiPoints}
            </div>

            {(hud.mode === 'city' || hud.mode === 'temple' || hud.mode === 'admin' || hud.mode === 'tournament') && (
              <button
                onClick={() => setCityRosterOpen((v) => !v)}
                className="ninjago-panel rounded-xl px-3 py-2 text-xs font-extrabold text-sky-300 hover:bg-slate-800/90 border-sky-400/60 transition cursor-pointer flex items-center gap-1.5"
              >
                <Users className="w-4 h-4" />
                <span>Ninja Değiştir ({hud.rasUnlocked ? 16 : 15})</span>
              </button>
            )}

            <button
              onClick={onToggleTouchControls}
              className={`ninjago-panel rounded-xl p-2 transition cursor-pointer ${
                showTouchControls ? 'text-emerald-300 border-emerald-400/60' : 'text-slate-300'
              }`}
              title="Dokunmatik Kontrolleri Aç/Kapat"
            >
              <Gamepad2 className="w-4 h-4" />
            </button>

            <button
              onClick={onToggleMute}
              className="ninjago-panel rounded-xl p-2 text-amber-300 hover:bg-slate-800/80 transition cursor-pointer"
              title="Ses Aç/Kapat"
            >
              {hud.muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
            </button>

            {hud.mode === 'boss' && (
              <button
                onClick={onStartDojo}
                className="ninjago-panel rounded-xl px-2.5 py-2 text-xs font-bold text-emerald-300 hover:bg-slate-800/90 transition cursor-pointer flex items-center gap-1"
              >
                <Dumbbell className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Dojo</span>
              </button>
            )}

            <button
              onClick={onReturnLobby}
              className="ninjago-panel rounded-xl px-2.5 py-2 text-xs font-bold text-amber-200 hover:bg-slate-800/90 transition cursor-pointer flex items-center gap-1"
            >
              <Home className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Lobi</span>
            </button>
          </div>
        </div>
      </div>

      {/* MOBILE COMPACT BOSS BAR */}
      {(hud.mode === 'boss' || hud.mode === 'boss_intro') && (
        <div className="md:hidden mt-2 ninjago-panel rounded-xl px-3 py-2 border-rose-500/45">
          <div className="flex justify-between text-xs font-extrabold mb-1">
            <span className="text-white truncate">{hud.bossName}</span>
            <span className="text-amber-300">
              {hud.bossHp}/{hud.bossMaxHp}
            </span>
          </div>
          <div className="h-2.5 bg-slate-900 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-rose-600 to-amber-400" style={{ width: `${bossPct}%` }} />
          </div>
          {hud.bossTelegraphWarning && (
            <div className="text-[10px] font-bold text-amber-300 mt-1 text-center">⚠ {hud.bossTelegraphWarning}</div>
          )}
        </div>
      )}

      {/* MIDDLE AREA: DOJO/CITY MISSION PANEL (Left) + CALLOUTS (Center) + FORMS & CITY ROSTER (Right) */}
      <div className="flex-1 flex items-center justify-between gap-2 my-2 min-h-0">
        {/* LEFT PANEL: DOJO UPGRADES OR NINJAGO CITY MISSION TRACKER */}
        {hud.mode === 'dojo' ? (
          <div className="pointer-events-auto ninjago-panel rounded-2xl p-3 w-56 sm:w-64 space-y-2 self-start mt-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
                <Dumbbell className="w-4 h-4" /> Dojo Geliştirme
              </span>
              <span className="text-[10px] font-bold text-amber-300">{hud.upgrades.chiPoints} Chi</span>
            </div>

            <p className="text-[10px] text-slate-300 leading-snug">
              Dönen kuklalara ve element hedeflerine saldır, totem atışını Spinjitzu ile saptırarak Chi kazan!
            </p>

            <UpgradeRow
              label="Can Gücü"
              level={hud.upgrades.hpLevel}
              bonus="+45 Maks Can"
              cost={getUpgradeCost('hp')}
              canAfford={hud.upgrades.chiPoints >= getUpgradeCost('hp')}
              color="#4ade80"
              onClick={() => onUpgradeStat('hp')}
            />
            <UpgradeRow
              label="Silah Hasarı"
              level={hud.upgrades.weaponLevel}
              bonus="+8 Yakın Güç"
              cost={getUpgradeCost('weapon')}
              canAfford={hud.upgrades.chiPoints >= getUpgradeCost('weapon')}
              color="#fb923c"
              onClick={() => onUpgradeStat('weapon')}
            />
            <UpgradeRow
              label="Element Enerjisi"
              level={hud.upgrades.elementLevel}
              bonus="+9 Element"
              cost={getUpgradeCost('element')}
              canAfford={hud.upgrades.chiPoints >= getUpgradeCost('element')}
              color="#38bdf8"
              onClick={() => onUpgradeStat('element')}
            />

            <button
              onClick={() => onStartBossRush(hud.currentBossIndex)}
              className="w-full mt-1 py-2.5 px-3 rounded-xl font-extrabold text-xs text-white bg-gradient-to-r from-rose-600 via-orange-600 to-amber-500 hover:brightness-110 active:scale-95 transition shadow-lg cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Swords className="w-4 h-4" />
              Boss Savaşına Başla ({hud.currentBossIndex + 1}/6)
            </button>
          </div>
        ) : hud.mode === 'city' ? (
          <div className="pointer-events-auto ninjago-panel rounded-2xl p-3.5 w-60 sm:w-72 space-y-2.5 self-start mt-1 border-sky-400/50">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-sky-300 uppercase tracking-wider flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-amber-400" /> Şehir Görevi
              </span>
              <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-sky-500/25 text-sky-200">
                {hud.cityMission.index + 1} / {hud.cityMission.total}
              </span>
            </div>
            <div>
              <div className="font-extrabold text-sm text-white">{hud.cityMission.title}</div>
              <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">{hud.cityMission.objective}</p>
            </div>
            <div>
              <div className="flex justify-between text-[11px] font-bold mb-1">
                <span className="text-amber-300">İlerleme</span>
                <span className="text-white">
                  {hud.cityMission.progress} / {hud.cityMission.target}
                </span>
              </div>
              <div className="h-2.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-300"
                  style={{
                    width: `${Math.min(100, (hud.cityMission.progress / Math.max(1, hud.cityMission.target)) * 100)}%`,
                  }}
                />
              </div>
            </div>
            <div className="text-[10px] text-sky-200/80">
              İpucu: Parlayan ışık sütunlarını takip et! Sağ üstten istediğin 12 ninjaya anında geçebilirsin.
            </div>
          </div>
        ) : hud.mode === 'temple' ? (
          <div className="pointer-events-auto ninjago-panel rounded-2xl p-3.5 w-60 sm:w-72 space-y-2 self-start mt-1 border-purple-400/50">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-purple-300 uppercase tracking-wider flex items-center gap-1.5">
                <Skull className="w-4 h-4 text-rose-400" /> Tapınak Görevi
              </span>
              <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-purple-500/30 text-purple-200">
                KN {hud.templeProgress.checkpointIndex + 1}/3
              </span>
            </div>
            <div className="font-extrabold text-sm text-white">{hud.templeProgress.stageName}</div>
            <p className="text-[11px] text-slate-300 leading-snug">
              {hud.templeProgress.morroActive
                ? 'Rüzgar Ustası Morro’yu yen ve kafesteki genç ejderha Riyu’yu kurtar!'
                : 'Hareketli obsidyen taşları, lazer tuzaklarını ve çöken köprüleri aşarak İç Sunağa ulaş!'}
            </p>
            <div className="text-[11px] font-bold text-amber-300">
              Kalan Elit Oni Muhafızı: {hud.templeProgress.eliteOnisRemaining}
            </div>
          </div>
        ) : hud.mode === 'admin' && !hud.adminProgress.cutsceneText ? (
          <div className="pointer-events-auto ninjago-panel rounded-2xl p-3.5 w-60 sm:w-72 space-y-2 self-start mt-1 border-amber-400/55">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-sky-400" /> Yönetim Operasyonu
              </span>
            </div>
            <div className="font-extrabold text-sm text-white">{hud.adminProgress.stageLabel}</div>
            <p className="text-[11px] text-slate-300 leading-snug">{hud.adminProgress.objective}</p>
            {hud.soraArinCaptured && (
              <div className="rounded-lg bg-purple-950/80 border border-purple-400/60 px-2.5 py-1.5 text-[10px] font-bold text-purple-200">
                ⚠ Sora ve Arin mor enerji kafeslerinde esir!
              </div>
            )}
          </div>
        ) : (
          <div />
        )}

        {/* FLOATING COMBAT CALLOUTS */}
        <div className="flex flex-col items-center gap-1.5 pointer-events-none">
          {hud.callouts.map((c) => (
            <div
              key={c.id}
              className={`px-3.5 py-1 rounded-full bg-slate-950/80 border border-white/20 font-black tracking-wide shadow-lg animate-slide-up ${
                c.isBig ? 'text-sm sm:text-lg' : 'text-xs'
              }`}
              style={{ color: c.color }}
            >
              {c.text}
            </div>
          ))}
        </div>

        {/* RIGHT PANEL: SPECIAL FORMS (DRAGON FORM / SPIRIT FORM / LLOYD 4 FORMS) & CITY QUICK-SWITCH */}
        <div className="pointer-events-auto flex flex-col items-end gap-2 self-start mt-1">
          {/* City, Temple, Admin & Tournament Quick-Switch Drawer */}
          {(hud.mode === 'city' || hud.mode === 'temple' || hud.mode === 'admin' || hud.mode === 'tournament') && cityRosterOpen && (
            <div className="ninjago-panel rounded-2xl p-2.5 w-60 sm:w-68 border-sky-400/55 animate-slide-up">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-black text-sky-300 uppercase">Hızlı Ninja Değiştir</span>
                <button
                  onClick={() => setCityRosterOpen(false)}
                  className="text-[10px] text-slate-400 hover:text-white cursor-pointer font-bold"
                >
                  Kapat ✕
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {CHARACTERS.filter((c) => !c.unlockable || hud.rasUnlocked).map((c) => {
                  const sel = c.id === hud.selectedCharacterId;
                  const captured = hud.soraArinCaptured && (c.id === 'sora' || c.id === 'arin');
                  return (
                    <button
                      key={c.id}
                      disabled={captured}
                      onClick={() => {
                        onSwitchCityCharacter(c.id);
                        setCityRosterOpen(false);
                      }}
                      className={`px-2 py-1.5 rounded-lg text-[10px] font-extrabold transition border truncate ${
                        captured
                          ? 'bg-purple-950/60 text-purple-300/60 border-purple-500/30 cursor-not-allowed'
                          : sel
                          ? 'text-slate-950 border-white shadow cursor-pointer'
                          : 'bg-slate-900/80 text-slate-200 border-white/10 hover:border-sky-400/60 cursor-pointer'
                      }`}
                      style={sel && !captured ? { backgroundColor: c.colors.aura } : undefined}
                    >
                      {captured ? `${c.name} (ESİR)` : c.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* LLOYD ONE-TIME ULTIMATE MERGED FORM BUTTON (During Empowered Lord Ras Battle!) */}
          {hud.mode === 'admin' && hud.adminProgress.phase === 'ras_boss' && (
            <div className="ninjago-panel rounded-2xl p-3 w-54 sm:w-60 border-2 border-yellow-300/85 shadow-xl shadow-fuchsia-500/30">
              {hud.lloydUltimateActive ? (
                <div className="text-center space-y-1">
                  <div className="text-[10px] font-black tracking-widest text-yellow-300 uppercase">
                    NİHAİ AVATAR AKTİF!
                  </div>
                  <div className="text-xs font-extrabold text-fuchsia-200">
                    Tüm Formların Birleşimi — 3x Hasar &amp; Uçuş
                  </div>
                </div>
              ) : hud.lloydUltimateAvailable ? (
                <button
                  onClick={onActivateLloydUltimate}
                  className="w-full py-2.5 px-3 rounded-xl font-black text-xs text-slate-950 bg-gradient-to-r from-yellow-300 via-amber-400 to-fuchsia-400 hover:brightness-110 active:scale-95 transition cursor-pointer shadow-lg animate-pulse flex flex-col items-center gap-0.5"
                >
                  <span className="flex items-center gap-1">
                    <Sparkles className="w-4 h-4" /> Tüm Formları Birleştir
                  </span>
                  <span className="text-[9px] font-extrabold">(Nihai Form — Tuş: X)</span>
                </button>
              ) : hud.selectedCharacterId !== 'lloyd' ? (
                <button
                  onClick={() => onSwitchCityCharacter('lloyd')}
                  className="w-full py-2 px-3 rounded-xl font-black text-[11px] text-slate-950 bg-gradient-to-r from-emerald-400 to-yellow-300 hover:brightness-110 transition cursor-pointer"
                >
                  Lloyd’a Geç (Nihai Form İçin!)
                </button>
              ) : null}
            </div>
          )}

          {/* COMBINED ELEMENTAL SPIRIT BOMB BUTTON (During All-Out Assault vs Ultimate Zilver!) */}
          {hud.mode === 'tournament' && hud.tournamentProgress.phase === 'all_out_assault' && (
            <div className="ninjago-panel rounded-2xl p-3 w-56 sm:w-64 border-2 border-amber-300/85 shadow-xl space-y-2">
              <div className="flex justify-between text-[10px] font-black text-amber-300">
                <span>BİRLEŞİK ELEMENT ENERJİSİ</span>
                <span>%{Math.floor(hud.tournamentProgress.spiritBombCharge)}</span>
              </div>
              <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-red-500 via-yellow-300 via-emerald-400 to-sky-400 transition-all"
                  style={{ width: `${hud.tournamentProgress.spiritBombCharge}%` }}
                />
              </div>
              <button
                onClick={onTriggerSpiritBomb}
                className={`w-full py-2.5 px-3 rounded-xl font-black text-xs transition cursor-pointer flex items-center justify-center gap-1.5 border ${
                  hud.tournamentProgress.spiritBombReady
                    ? 'bg-gradient-to-r from-amber-300 via-emerald-300 to-sky-300 text-slate-950 border-white shadow-lg animate-pulse'
                    : 'bg-slate-900/85 text-slate-400 border-white/10'
                }`}
              >
                <Sparkles className="w-4 h-4" />
                {hud.tournamentProgress.spiritBombReady
                  ? 'BİRLEŞİK ENERJİ TOPU! (X)'
                  : 'Tüm Takımla Enerji Doldur...'}
              </button>
            </div>
          )}

          {/* WYLDFYRE EXCLUSIVE BUTTON: "Riyu'nun Üstüne Bin" (ONLY visible for Wyldfyre after Riyu is rescued!) */}
          {hud.riyuRescued &&
            hud.selectedCharacterId === 'wyldfyre' &&
            (hud.mode === 'dojo' || hud.mode === 'city' || hud.mode === 'temple' || hud.mode === 'boss' || hud.mode === 'admin' || hud.mode === 'tournament') && (
              <div className="ninjago-panel rounded-2xl p-2.5 w-48 sm:w-54 border-sky-400/75 shadow-lg shadow-sky-500/20">
                <div className="text-[10px] font-black text-sky-300 mb-1 flex items-center justify-between">
                  <span>WYLDFYRE &amp; RİYU (G)</span>
                  <span>{hud.ridingRiyu ? 'UÇUŞ AKTİF' : 'HAZIR'}</span>
                </div>
                <button
                  onClick={onToggleMountRiyu}
                  className={`w-full py-2 px-3 rounded-xl font-black text-xs transition cursor-pointer flex items-center justify-center gap-1.5 border ${
                    hud.ridingRiyu
                      ? 'bg-gradient-to-r from-amber-300 to-orange-400 text-slate-950 border-white shadow-md'
                      : 'bg-gradient-to-r from-sky-400 to-blue-600 text-white border-sky-200 hover:brightness-110'
                  }`}
                >
                  <Sparkles className="w-4 h-4" />
                  {hud.ridingRiyu ? "Riyu'dan İn" : "Riyu'nun Üstüne Bin"}
                </button>
              </div>
            )}

          {/* Dragon Form (8+ Ninjas) / Spirit Form (Usta Wu) Panel */}
          {hasSpecialForm && (hud.mode === 'dojo' || hud.mode === 'boss' || hud.mode === 'city' || hud.mode === 'temple' || hud.mode === 'admin' || hud.mode === 'tournament') && (
            <div className="ninjago-panel rounded-2xl p-2.5 w-48 sm:w-54 space-y-1.5 border-amber-400/55">
              <div className="flex items-center justify-between text-[10px] font-black text-amber-300">
                <span>{activeChar.hasSpiritForm ? 'RUH FORMU (F)' : 'EJDERHA FORMU (F)'}</span>
                <span>%{Math.floor(hud.specialFormEnergy)}</span>
              </div>
              <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    activeChar.hasSpiritForm
                      ? 'bg-gradient-to-r from-white to-yellow-300'
                      : 'bg-gradient-to-r from-amber-500 to-rose-400'
                  }`}
                  style={{ width: `${hud.specialFormEnergy}%` }}
                />
              </div>
              <button
                onClick={onToggleSpecialForm}
                className={`w-full py-2 px-2.5 rounded-xl font-black text-xs transition cursor-pointer flex items-center justify-center gap-1.5 border ${
                  hud.dragonFormActive || hud.spiritFormActive
                    ? 'bg-gradient-to-r from-yellow-300 to-amber-400 text-slate-950 border-white shadow-lg'
                    : 'bg-slate-900/85 text-amber-200 border-amber-400/45 hover:bg-slate-800'
                }`}
              >
                {activeChar.hasSpiritForm ? <Ghost className="w-4 h-4" /> : <Flame className="w-4 h-4" />}
                {activeChar.hasSpiritForm
                  ? hud.spiritFormActive
                    ? 'Ruh Formu Aktif (Dokunulmaz)'
                    : 'Ruh Formuna Geç'
                  : hud.dragonFormActive
                  ? 'Ejderha Formu Aktif'
                  : 'Ejderha Formuna Geç'}
              </button>
            </div>
          )}

          {/* Lloyd Special 4-Form Panel */}
          {activeChar.isLloyd && (hud.mode === 'dojo' || hud.mode === 'boss' || hud.mode === 'city' || hud.mode === 'temple' || hud.mode === 'admin' || hud.mode === 'tournament') && (
            <div className="ninjago-panel rounded-2xl p-2.5 w-48 sm:w-54 space-y-1.5 border-emerald-400/45">
              <div className="flex items-center justify-between text-[10px] font-black text-emerald-300">
                <span>LLOYD FORMLARI (Q)</span>
                <span>%{Math.floor(hud.lloydTransformEnergy)}</span>
              </div>
              <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-400 via-amber-400 to-purple-500 transition-all"
                  style={{ width: `${hud.lloydTransformEnergy}%` }}
                />
              </div>
              <div className="grid grid-cols-2 gap-1">
                {LLOYD_FORM_ORDER.map((fId) => {
                  const f = LLOYD_FORMS[fId];
                  const isSelected = hud.lloydForm === fId;
                  return (
                    <button
                      key={fId}
                      onClick={() => onSelectLloydForm(fId)}
                      className={`px-2 py-1.5 rounded-lg text-[10px] font-extrabold transition cursor-pointer border truncate ${
                        isSelected
                          ? 'text-slate-950 border-white shadow-md'
                          : 'bg-slate-900/80 text-slate-200 border-white/10 hover:border-amber-400/50'
                      }`}
                      style={isSelected ? { backgroundColor: f.colors.aura } : undefined}
                    >
                      {f.shortName}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* SPECTATOR MODE BOTTOM BAR (Live AI vs AI Match!) */}
      {hud.mode === 'tournament' && hud.tournamentProgress.phase === 'spectator_match' && (
        <div className="pointer-events-auto mx-auto ninjago-panel rounded-2xl px-4 py-3 flex flex-wrap items-center justify-center gap-3 border-sky-400/60 mb-2">
          <div className="text-xs font-extrabold text-sky-200">
            👁 TRİBÜN İZLEME MODU: {hud.tournamentProgress.fighterAName} vs {hud.tournamentProgress.fighterBName}
          </div>
          <button
            onClick={onToggleSpectatorCam}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 border border-sky-400/50 text-sky-200 cursor-pointer"
          >
            {hud.tournamentProgress.cinematicSpectatorCam ? 'Tribün Kamerası' : 'Sinematik Kamera'}
          </button>
          <button
            onClick={onSkipSpectator}
            className="px-4 py-2 rounded-xl text-xs font-black text-slate-950 bg-gradient-to-r from-amber-300 to-yellow-400 hover:brightness-110 cursor-pointer flex items-center gap-1.5"
          >
            Maçı Hızlandır / Sırama Geç
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* DESKTOP BOTTOM ACTION BAR (Center) + DEDICATED LARGE ERGONOMIC WEAPON COMBO BUTTON (Bottom-Right) */}
      {(hud.mode === 'dojo' ||
        hud.mode === 'boss' ||
        hud.mode === 'city' ||
        hud.mode === 'temple' ||
        (hud.mode === 'admin' && !hud.adminProgress.cutsceneText) ||
        (hud.mode === 'tournament' &&
          (hud.tournamentProgress.phase === 'player_match' ||
            hud.tournamentProgress.phase === 'night_chaos' ||
            hud.tournamentProgress.phase === 'all_out_assault'))) &&
        !showTouchControls && (
        <div className="relative flex items-end justify-center w-full pb-1">
          {/* Secondary Skills Centered Cleanly */}
          <div className="pointer-events-auto ninjago-panel rounded-2xl px-3 py-2 flex items-center gap-2 sm:gap-2.5">
            <AbilityButton
              hotkey="2 / Sağ Tık"
              label="Element Topu"
              icon={<Flame className="w-4 h-4" />}
              color="#38bdf8"
              ready={hud.cooldowns.ball <= 0 && hud.elementalEnergy >= 16}
              onClick={onElementBall}
            />
            <AbilityButton
              hotkey="3 / E"
              label="Spinjitzu"
              icon={<Wind className="w-4 h-4" />}
              color="#4ade80"
              active={hud.spinjitzuActive}
              ready={hud.cooldowns.spinjitzu <= 0 && hud.elementalEnergy >= 22}
              onClick={onSpinjitzu}
            />
            <AbilityButton
              hotkey="4 / R"
              label={hud.dragonActive ? `Ejderha (${hud.dragonTimeLeft.toFixed(1)}s)` : 'Yükselen Ejderha'}
              icon={<Sparkles className="w-4 h-4" />}
              color="#facc15"
              pulse={hud.dragonCharge >= 100 || hud.dragonActive}
              ready={hud.dragonCharge >= 100 || hud.dragonActive}
              onClick={onRisingDragon}
            />
            <AbilityButton
              hotkey="Boşluk"
              label={hud.ridingRiyu || hud.dragonFormActive ? 'Uç / Atıl' : 'Zıpla / Atıl'}
              icon={<Shield className="w-4 h-4" />}
              color="#c084fc"
              ready={true}
              onClick={onJump}
            />
          </div>

          {/* DEDICATED LARGE ERGONOMIC WEAPON COMBO BUTTON (Bottom-Right, Zero Overlap!) */}
          <button
            onClick={onMelee}
            className="pointer-events-auto fixed right-5 bottom-5 w-28 h-28 rounded-full bg-gradient-to-br from-amber-400 via-orange-500 to-rose-600 border-4 border-amber-100/90 text-slate-950 font-black shadow-2xl shadow-orange-500/45 hover:scale-105 active:scale-95 transition cursor-pointer flex flex-col items-center justify-center gap-0.5 z-30"
          >
            <Swords className="w-8 h-8" />
            <span className="text-xs font-black tracking-tight">SİLAH KOMBO</span>
            <span className="text-[10px] font-bold bg-slate-950/20 px-2 py-0.5 rounded-full">1 / Sol Tık</span>
          </button>
        </div>
      )}

      {/* MOBILE / TABLET ON-SCREEN TOUCH CONTROLS */}
      {(hud.mode === 'dojo' ||
        hud.mode === 'boss' ||
        hud.mode === 'city' ||
        hud.mode === 'temple' ||
        (hud.mode === 'admin' && !hud.adminProgress.cutsceneText) ||
        (hud.mode === 'tournament' &&
          (hud.tournamentProgress.phase === 'player_match' ||
            hud.tournamentProgress.phase === 'night_chaos' ||
            hud.tournamentProgress.phase === 'all_out_assault'))) &&
        showTouchControls && (
        <MobileControls
          hud={hud}
          onJoystick={onJoystick}
          onMelee={onMelee}
          onElementBall={onElementBall}
          onSpinjitzu={onSpinjitzu}
          onRisingDragon={onRisingDragon}
          onJump={onJump}
          onToggleSpecialForm={onToggleSpecialForm}
          onToggleMountRiyu={onToggleMountRiyu}
        />
      )}

      {/* TEMPLE VICTORY: MORRO DEFEATED & RIYU RESCUED! */}
      {hud.mode === 'temple_victory' && (
        <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 pointer-events-auto z-40">
          <div className="ninjago-panel rounded-3xl p-6 sm:p-8 max-w-lg w-full text-center space-y-4 border-sky-400/75 animate-slide-up">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-sky-400 to-amber-400 flex items-center justify-center shadow-lg">
              <Sparkles className="w-9 h-9 text-slate-950" />
            </div>
            <div>
              <div className="text-xs font-extrabold tracking-[0.25em] text-sky-300 uppercase">
                BÖLÜM 3 TAMAMLANDI!
              </div>
              <h2 className="font-epic text-2xl sm:text-3xl font-black text-amber-300 mt-1">
                Morro Yenildi &amp; Riyu Kurtarıldı!
              </h2>
              <p className="text-xs sm:text-sm text-slate-200 mt-2 leading-relaxed">
                Enerji kafesi parçalandı ve genç ejderha <span className="font-bold text-sky-300">Riyu</span> artık
                kalıcı yoldaşın! Özel İpucu: <span className="font-bold text-orange-300">Wyldfyre</span> karakterini
                seçtiğinde <span className="font-bold text-sky-300">“Riyu’nun Üstüne Bin”</span> butonuyla gökyüzünde
                özgürce uçabilirsin!
              </p>
            </div>
            <div className="rounded-xl bg-amber-950/65 border border-amber-400/60 p-3 text-center space-y-1">
              <div className="text-[11px] font-black tracking-[0.22em] text-amber-300 uppercase">
                BÖLÜM 4: YÖNETİM MERKEZİ OPERASYONU
              </div>
              <div className="text-xs text-amber-100/90">
                İmparatorluk Yönetim Merkezi’ne sız, Dev Savaş Robotunu durdur ve büyük sürprize hazırlan!
              </div>
            </div>
            <button
              onClick={onEnterAdmin}
              className="w-full py-3.5 px-5 rounded-2xl font-black text-base text-slate-950 bg-gradient-to-r from-yellow-300 via-amber-400 to-orange-400 hover:brightness-110 active:scale-95 transition shadow-xl shadow-amber-500/35 cursor-pointer flex items-center justify-center gap-2"
            >
              <Building2 className="w-5 h-5" />
              Yönetim’e Git
            </button>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              <button
                onClick={onEnterTemple}
                className="py-2.5 px-3 rounded-xl font-bold text-xs bg-purple-900/70 hover:bg-purple-800 border border-purple-400/50 text-purple-100 transition cursor-pointer"
              >
                Tapınakta Gez
              </button>
              <button
                onClick={onEnterCity}
                className="py-2.5 px-3 rounded-xl font-bold text-xs bg-slate-800 hover:bg-slate-700 border border-sky-400/40 text-sky-200 transition cursor-pointer"
              >
                Ninjago Şehri
              </button>
              <button
                onClick={onStartDojo}
                className="py-2.5 px-3 rounded-xl font-bold text-xs bg-slate-800 hover:bg-slate-700 border border-amber-400/40 text-amber-200 transition cursor-pointer"
              >
                Dojo’ya Dön
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ACT 4 CUTSCENE OVERLAY (Mega Mech / Empowered Ras Capture / Ras Redemption) */}
      {hud.mode === 'admin' && hud.adminProgress.cutsceneText && (
        <div className="fixed inset-x-0 bottom-8 px-4 flex justify-center pointer-events-none z-40">
          <div className="ninjago-panel rounded-3xl p-6 max-w-2xl w-full border-2 border-amber-400/80 text-center animate-slide-up shadow-2xl">
            <div className="inline-block px-3 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black text-xs tracking-widest uppercase mb-2">
              {hud.adminProgress.cutsceneSpeaker}
            </div>
            <div className="font-epic text-xl sm:text-3xl font-black text-white leading-snug">
              {hud.adminProgress.cutsceneText}
            </div>
          </div>
        </div>
      )}

      {/* ACT 4 VICTORY & 13TH PLAYABLE NINJA LORD RAS UNLOCKED! */}
      {hud.mode === 'admin_victory' && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 pointer-events-auto z-40">
          <div className="ninjago-panel rounded-3xl p-6 sm:p-8 max-w-lg w-full text-center space-y-4 border-amber-400/80 animate-slide-up shadow-2xl">
            <div className="w-18 h-18 mx-auto rounded-2xl bg-gradient-to-br from-amber-300 via-orange-500 to-purple-600 flex items-center justify-center shadow-xl">
              <Sparkles className="w-10 h-10 text-slate-950" />
            </div>
            <div>
              <div className="text-xs font-extrabold tracking-[0.28em] text-amber-300 uppercase">
                BÖLÜM 4 TAMAMLANDI — YENİ NİNJA AÇILDI!
              </div>
              <h2 className="font-epic text-2xl sm:text-4xl font-black bg-gradient-to-r from-amber-200 via-yellow-400 to-orange-300 bg-clip-text text-transparent mt-1">
                Ninja Lord Ras Takıma Katıldı!
              </h2>
              <p className="text-xs sm:text-sm text-slate-200 mt-2 leading-relaxed">
                <span className="font-bold text-pink-300">Sora</span> ve{' '}
                <span className="font-bold text-orange-300">Arin</span> özgür! Karanlık yolunu terk eden{' '}
                <span className="font-bold text-amber-300">Ninja Lord Ras</span> artık 13. oynanabilir ninja olarak
                Dojo, Ninjago Şehri, Oni Tapınağı ve Yönetim Merkezi’nde seninle!
              </p>
            </div>
            <div className="rounded-xl bg-rose-950/70 border border-rose-400/60 p-3 text-center space-y-1">
              <div className="text-[11px] font-black tracking-[0.22em] text-amber-300 uppercase">
                BÖLÜM 5: RUBY’NİN BÜYÜK ELEMENTLER TURNUVASI
              </div>
              <div className="text-xs text-rose-100/90">
                Yiğit (Bilişim), Selçuk (Kıvılcım), Jayou ve tüm Element Ustalarıyla dev turnuvaya katıl!
              </div>
            </div>
            <button
              onClick={onEnterTournament}
              className="w-full py-3.5 px-5 rounded-2xl font-black text-base text-white bg-gradient-to-r from-rose-600 via-amber-500 to-yellow-400 hover:brightness-110 active:scale-95 transition shadow-xl cursor-pointer flex items-center justify-center gap-2"
            >
              <Sparkles className="w-5 h-5" />
              Turnuvaya Git
            </button>
            <button
              onClick={() => {
                onSwitchCityCharacter('ras');
                onEnterCity();
              }}
              className="w-full py-2.5 px-5 rounded-xl font-bold text-xs text-slate-950 bg-gradient-to-r from-amber-300 to-orange-400 hover:brightness-110 transition cursor-pointer flex items-center justify-center gap-2"
            >
              <Swords className="w-4 h-4" />
              Ninja Lord Ras ile Ninjago Şehri’nde Oyna
            </button>
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={onEnterAdmin}
                className="py-2 px-2 rounded-xl font-bold text-xs bg-slate-800 hover:bg-slate-700 border border-amber-400/40 text-amber-200 transition cursor-pointer"
              >
                Yönetim
              </button>
              <button
                onClick={onEnterTemple}
                className="py-2 px-2 rounded-xl font-bold text-xs bg-slate-800 hover:bg-slate-700 border border-purple-400/40 text-purple-200 transition cursor-pointer"
              >
                Tapınak
              </button>
              <button
                onClick={onStartDojo}
                className="py-2 px-2 rounded-xl font-bold text-xs bg-slate-800 hover:bg-slate-700 border border-emerald-400/40 text-emerald-200 transition cursor-pointer"
              >
                Dojo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ACT 5 GRAND ULTIMATE VICTORY SCREEN (AFTER COMBINED ELEMENTAL SPIRIT BOMB!) */}
      {hud.mode === 'tournament_victory' && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 pointer-events-auto z-50">
          <div className="ninjago-panel rounded-3xl p-6 sm:p-8 max-w-xl w-full text-center space-y-4 border-2 border-amber-400/85 animate-slide-up shadow-2xl">
            <div className="w-20 h-20 mx-auto rounded-3xl bg-gradient-to-br from-yellow-300 via-emerald-400 to-sky-400 flex items-center justify-center shadow-xl animate-float-slow">
              <Sparkles className="w-11 h-11 text-slate-950" />
            </div>
            <div>
              <div className="text-xs font-extrabold tracking-[0.3em] text-amber-300 uppercase">
                BÖLÜM 5 TAMAMLANDI — EFSANEVİ FİNAL!
              </div>
              <h2 className="font-epic text-3xl sm:text-4xl font-black bg-gradient-to-r from-amber-200 via-emerald-300 to-sky-300 bg-clip-text text-transparent mt-1">
                Nihai Zilver Yenildi!
              </h2>
              <p className="text-xs sm:text-sm text-slate-200 mt-2 leading-relaxed">
                Tüm Ninjalar ve Element Ustaları (Emir, Aras, <span className="font-bold text-emerald-300">Yiğit</span>,{' '}
                <span className="font-bold text-amber-300">Selçuk</span>, Lloyd, Kai, Nya, Zane, Cole, Jay, Usta Wu,
                Sora, Arin, Wyldfyre, Ninja Lord Ras ve <span className="font-bold text-indigo-300">Jayou</span>)
                güçlerini birleştirerek <span className="font-bold text-yellow-300">Birleşik Element Enerji Topu</span>{' '}
                ile Nihai Zilver’in zırhını parçaladı ve tüm diyarlara sonsuz barışı getirdi!
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
              <button
                onClick={onEnterTournament}
                className="py-2.5 px-2 rounded-xl font-bold text-xs bg-rose-900/70 hover:bg-rose-800 border border-rose-400/50 text-rose-100 cursor-pointer"
              >
                Turnuva
              </button>
              <button
                onClick={onEnterAdmin}
                className="py-2.5 px-2 rounded-xl font-bold text-xs bg-slate-800 hover:bg-slate-700 border border-amber-400/40 text-amber-200 cursor-pointer"
              >
                Yönetim
              </button>
              <button
                onClick={onEnterTemple}
                className="py-2.5 px-2 rounded-xl font-bold text-xs bg-slate-800 hover:bg-slate-700 border border-purple-400/40 text-purple-200 cursor-pointer"
              >
                Tapınak
              </button>
              <button
                onClick={onEnterCity}
                className="py-2.5 px-2 rounded-xl font-bold text-xs bg-slate-800 hover:bg-slate-700 border border-sky-400/40 text-sky-200 cursor-pointer"
              >
                Şehir
              </button>
            </div>
            <button
              onClick={onPlayAgain}
              className="w-full py-3.5 px-6 rounded-2xl font-black text-base text-slate-950 bg-gradient-to-r from-yellow-300 via-amber-400 to-emerald-300 hover:brightness-110 active:scale-95 transition shadow-xl cursor-pointer flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-5 h-5" />
              Tekrar Oyna
            </button>
          </div>
        </div>
      )}

      {/* DRAMATIC BOSS INTRO BANNER */}
      {hud.mode === 'boss_intro' && (
        <div className="fixed inset-0 flex items-center justify-center pointer-events-none z-40 px-4">
          <div className="bg-slate-950/88 border-y-2 border-amber-400/80 py-7 px-10 text-center max-w-2xl w-full shadow-2xl animate-boss-banner backdrop-blur-md">
            <div className="text-xs sm:text-sm font-black tracking-[0.35em] text-rose-400 uppercase">
              BÖLÜM {hud.currentBossIndex + 1} / 6 — BOSS SAVAŞI
            </div>
            <h2 className="font-epic text-3xl sm:text-5xl font-black text-amber-300 mt-2 drop-shadow">
              {hud.bossName}
            </h2>
            <div className="text-sm sm:text-base font-bold text-white/90 mt-1">{hud.bossSubtitle}</div>
            <p className="text-xs sm:text-sm italic text-rose-200/90 mt-3">“{hud.bossQuote}”</p>
          </div>
        </div>
      )}

      {/* STAGE BOSS VICTORY OVERLAY (Bosses 1-5) */}
      {hud.mode === 'boss_victory' && (
        <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 pointer-events-auto z-40">
          <div className="ninjago-panel rounded-3xl p-6 sm:p-8 max-w-md w-full text-center space-y-4 border-amber-400/60 animate-slide-up">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-amber-400 to-emerald-500 flex items-center justify-center shadow-lg">
              <Sparkles className="w-9 h-9 text-slate-950" />
            </div>
            <div>
              <div className="text-xs font-extrabold tracking-[0.25em] text-emerald-300 uppercase">
                BÖLÜM {hud.currentBossIndex + 1} TAMAMLANDI!
              </div>
              <h2 className="font-epic text-2xl sm:text-3xl font-black text-amber-300 mt-1">
                {hud.bossName} Yenildi!
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 mt-2">
                Canın ve enerjin yenilendi. Sıradaki rakip:{' '}
                <span className="font-bold text-rose-300">{nextBossCfg?.name}</span>!
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <button
                onClick={onStartDojo}
                className="flex-1 py-3 px-4 rounded-xl font-bold text-sm bg-slate-800 hover:bg-slate-700 border border-emerald-400/40 text-emerald-300 transition cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Dumbbell className="w-4 h-4" />
                Dojo’da Güçlen
              </button>
              <button
                onClick={onNextBoss}
                className="flex-1 py-3 px-4 rounded-xl font-black text-sm text-slate-950 bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-110 transition cursor-pointer flex items-center justify-center gap-1.5 shadow-lg"
              >
                Sonraki Boss
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DEFEAT OVERLAY */}
      {hud.mode === 'defeat' && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 pointer-events-auto z-40">
          <div className="ninjago-panel rounded-3xl p-6 sm:p-8 max-w-md w-full text-center space-y-4 border-rose-500/60 animate-slide-up">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-rose-600 to-purple-900 flex items-center justify-center shadow-lg">
              <Skull className="w-9 h-9 text-rose-200" />
            </div>
            <div>
              <h2 className="font-epic text-3xl font-black text-rose-400">Yenildin!</h2>
              <p className="text-sm text-slate-300 mt-2">
                <span className="font-bold text-white">{hud.bossName}</span> çok güçlüydü. Dojo’da Chi kazanıp
                seviyeni yükseltebilir veya hemen tekrar deneyebilirsin!
              </p>
            </div>
            <div className="flex flex-col gap-2 pt-2">
              <button
                onClick={onRetryBoss}
                className="w-full py-3 px-4 rounded-xl font-black text-sm text-white bg-gradient-to-r from-rose-600 to-amber-500 hover:brightness-110 transition cursor-pointer flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                Tekrar Dene ({hud.bossName})
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={onStartDojo}
                  className="py-2.5 px-3 rounded-xl font-bold text-xs bg-slate-800 hover:bg-slate-700 border border-emerald-400/40 text-emerald-300 transition cursor-pointer"
                >
                  Dojo’da Güçlen
                </button>
                <button
                  onClick={onReturnLobby}
                  className="py-2.5 px-3 rounded-xl font-bold text-xs bg-slate-800 hover:bg-slate-700 border border-white/15 text-slate-200 transition cursor-pointer"
                >
                  Karakter Değiştir
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const UpgradeRow: React.FC<{
  label: string;
  level: number;
  bonus: string;
  cost: number;
  canAfford: boolean;
  color: string;
  onClick: () => void;
}> = ({ label, level, bonus, cost, canAfford, color, onClick }) => (
  <button
    onClick={onClick}
    className={`w-full rounded-xl p-2 text-left border transition flex items-center justify-between gap-2 cursor-pointer ${
      canAfford
        ? 'bg-slate-900/90 border-amber-400/50 hover:bg-slate-800 active:scale-98'
        : 'bg-slate-950/60 border-white/10 opacity-65'
    }`}
  >
    <div>
      <div className="text-xs font-extrabold text-white flex items-center gap-1.5">
        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
        {label} <span className="text-amber-300">Sv.{level}</span>
      </div>
      <div className="text-[10px] text-slate-400">{bonus}</div>
    </div>
    <span
      className={`text-[10px] font-black px-2 py-1 rounded-lg shrink-0 ${
        canAfford ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-400'
      }`}
    >
      {cost} Chi
    </span>
  </button>
);

const AbilityButton: React.FC<{
  hotkey: string;
  label: string;
  icon: React.ReactNode;
  color: string;
  ready: boolean;
  active?: boolean;
  pulse?: boolean;
  onClick: () => void;
}> = ({ hotkey, label, icon, color, ready, active, pulse, onClick }) => (
  <button
    onClick={onClick}
    className={`px-3 py-2 rounded-xl border transition flex items-center gap-2 cursor-pointer active:scale-95 ${
      pulse
        ? 'bg-gradient-to-r from-amber-400 to-rose-500 text-slate-950 border-yellow-200 animate-pulse shadow-lg shadow-amber-500/40'
        : active
        ? 'bg-emerald-400/25 border-emerald-300 text-white'
        : ready
        ? 'bg-slate-900/85 border-white/15 hover:border-amber-400/60 text-white'
        : 'bg-slate-950/60 border-white/5 text-slate-500'
    }`}
  >
    <span style={{ color: pulse ? '#0f172a' : color }}>{icon}</span>
    <div className="text-left">
      <div className="text-[11px] font-extrabold leading-tight">{label}</div>
      <div className={`text-[9px] font-bold ${pulse ? 'text-slate-900' : 'text-slate-400'}`}>{hotkey}</div>
    </div>
  </button>
);
