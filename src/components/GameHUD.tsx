import React from 'react';
import {
  ArrowRight,
  Dumbbell,
  Flame,
  Gamepad2,
  Heart,
  Home,
  RotateCcw,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { CHARACTER_MAP, LLOYD_FORM_ORDER, LLOYD_FORMS } from '../data/characters';
import { BOSSES } from '../data/bosses';
import { HudState, LloydFormId } from '../types/game';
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
  onJoystick,
  onMelee,
  onElementBall,
  onSpinjitzu,
  onRisingDragon,
  onJump,
}) => {
  const activeChar = CHARACTER_MAP[hud.selectedCharacterId];
  const activeLloyd = activeChar.isLloyd ? LLOYD_FORMS[hud.lloydForm] : null;
  const accent = activeLloyd ? activeLloyd.colors.aura : activeChar.colors.aura;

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
                <div className="font-extrabold text-sm text-white truncate flex items-center gap-1.5">
                  {activeChar.name}
                  {activeLloyd && (
                    <span
                      className="text-[9px] px-1.5 py-0.5 rounded font-black text-slate-950"
                      style={{ backgroundColor: activeLloyd.colors.aura }}
                    >
                      {activeLloyd.shortName}
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-amber-300/90 font-semibold">
                  {hud.mode === 'dojo' ? 'Dojo Eğitimi' : `Boss Savaşı ${hud.currentBossIndex + 1}/6`}
                </div>
              </div>
            </div>
            {hud.comboCount > 1 && (
              <div className="px-2 py-0.5 rounded-lg bg-amber-400 text-slate-950 font-black text-xs animate-bounce">
                {hud.comboCount}x KOMBO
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
                {hud.playerHp} / {hud.playerMaxHp}
              </span>
            </div>
            <div className="h-2.5 bg-slate-800 rounded-full overflow-hidden border border-white/10">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-green-300 transition-all duration-150"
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
              <span className={dragonPct >= 100 ? 'text-yellow-300 font-black animate-pulse' : 'text-amber-200'}>
                {dragonPct >= 100 ? 'HAZIR! (4)' : `%${Math.floor(dragonPct)}`}
              </span>
            </div>
            <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-150 ${
                  dragonPct >= 100
                    ? 'bg-gradient-to-r from-yellow-300 via-amber-400 to-rose-500'
                    : 'bg-gradient-to-r from-amber-600 to-yellow-400'
                }`}
                style={{ width: `${dragonPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* TOP-CENTER: DRAMATIC BOSS HEALTH BAR (Boss Mode) */}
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

              {/* Yasaklı Beşli Trio Sub-Bars */}
              {hud.bossSubUnits.length > 0 && (
                <div className="grid grid-cols-3 gap-2 mt-2">
                  {hud.bossSubUnits.map((u) => (
                    <div key={u.name} className="text-[10px]">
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

            {/* Live Telegraph Attack Warning */}
            {hud.bossTelegraphWarning && (
              <div className="px-4 py-1.5 rounded-full bg-rose-600/90 border border-amber-300 text-white font-extrabold text-xs tracking-wide shadow-lg animate-pulse">
                ⚠ {hud.bossTelegraphWarning}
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

      {/* MIDDLE AREA: DOJO UPGRADE PANEL (Left) + FLOATING CALLOUTS (Center) + LLOYD TRANSFORM BAR (Right) */}
      <div className="flex-1 flex items-center justify-between gap-2 my-2 min-h-0">
        {/* DOJO TRAINING UPGRADE PANEL */}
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

        {/* LLOYD SPECIAL 4-FORM TRANSFORMATION PANEL */}
        {activeChar.isLloyd && (hud.mode === 'dojo' || hud.mode === 'boss') ? (
          <div className="pointer-events-auto ninjago-panel rounded-2xl p-2.5 sm:p-3 w-44 sm:w-52 space-y-2 self-start mt-1 border-amber-400/50">
            <div className="flex items-center justify-between text-[11px] font-black text-amber-300">
              <span>LLOYD DÖNÜŞÜM (Q)</span>
              <span>%{Math.floor(hud.lloydTransformEnergy)}</span>
            </div>
            <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-400 via-amber-400 to-purple-500 transition-all"
                style={{ width: `${hud.lloydTransformEnergy}%` }}
              />
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {LLOYD_FORM_ORDER.map((fId) => {
                const f = LLOYD_FORMS[fId];
                const isSelected = hud.lloydForm === fId;
                return (
                  <button
                    key={fId}
                    onClick={() => onSelectLloydForm(fId)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold transition text-left flex items-center justify-between cursor-pointer border ${
                      isSelected
                        ? 'text-slate-950 border-white shadow-md'
                        : 'bg-slate-900/80 text-slate-200 border-white/10 hover:border-amber-400/50'
                    }`}
                    style={isSelected ? { backgroundColor: f.colors.aura } : undefined}
                  >
                    <span>{f.name}</span>
                    <span className="text-[9px] opacity-85">
                      {Math.round(f.attackMultiplier * 100)}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div />
        )}
      </div>

      {/* BOTTOM ACTION HOTBAR (Desktop / Non-touch view) */}
      {(hud.mode === 'dojo' || hud.mode === 'boss') && !showTouchControls && (
        <div className="pointer-events-auto mx-auto ninjago-panel rounded-2xl px-3 py-2 flex items-center gap-2 sm:gap-3">
          <AbilityButton
            hotkey="1 / Sol Tık"
            label="Silah Kombo"
            icon={<Swords className="w-4 h-4" />}
            color="#fb923c"
            ready={hud.cooldowns.melee <= 0}
            onClick={onMelee}
          />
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
            label="Yükselen Ejderha"
            icon={<Sparkles className="w-4 h-4" />}
            color="#facc15"
            pulse={hud.dragonCharge >= 100}
            ready={hud.dragonCharge >= 100}
            onClick={onRisingDragon}
          />
          <AbilityButton
            hotkey="Boşluk"
            label="Zıpla / Atıl"
            icon={<Shield className="w-4 h-4" />}
            color="#c084fc"
            ready={true}
            onClick={onJump}
          />
        </div>
      )}

      {/* MOBILE / TABLET ON-SCREEN TOUCH CONTROLS */}
      {(hud.mode === 'dojo' || hud.mode === 'boss') && showTouchControls && (
        <MobileControls
          hud={hud}
          onJoystick={onJoystick}
          onMelee={onMelee}
          onElementBall={onElementBall}
          onSpinjitzu={onSpinjitzu}
          onRisingDragon={onRisingDragon}
          onJump={onJump}
        />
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
