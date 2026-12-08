import React, { useEffect, useRef, useState } from 'react';
import { GameEngine } from './game/GameEngine';
import { HudState } from './types/game';
import { LobbyUI } from './components/LobbyUI';
import { GameHUD } from './components/GameHUD';
import { EndingCutsceneUI } from './components/EndingCutsceneUI';

const INITIAL_HUD: HudState = {
  mode: 'lobby',
  selectedCharacterId: 'emir',
  lloydForm: 'normal',
  lloydTransformEnergy: 100,
  dragonFormActive: false,
  spiritFormActive: false,
  specialFormEnergy: 100,
  playerHp: 230,
  playerMaxHp: 230,
  elementalEnergy: 100,
  dragonCharge: 50,
  comboCount: 0,
  spinjitzuActive: false,
  dragonActive: false,
  dragonTimeLeft: 0,
  cooldowns: { melee: 0, ball: 0, spinjitzu: 0, dragon: 0, dash: 0 },
  upgrades: { hpLevel: 1, weaponLevel: 1, elementLevel: 1, chiPoints: 0, totalTrainingHits: 0 },
  currentBossIndex: 0,
  bossName: 'Normal Oni',
  bossSubtitle: 'Karanlık Gölge Savaşçısı',
  bossQuote: '',
  bossHp: 560,
  bossMaxHp: 560,
  bossPhase: 1,
  bossSubUnits: [],
  bossTelegraphWarning: null,
  endingStep: 'shower',
  cityMission: {
    index: 0,
    total: 4,
    title: 'Oni Sokak Baskını',
    objective: 'Neon Meydanı’ndaki 4 Oni Sokak Akıncısını durdur!',
    progress: 0,
    target: 4,
    completedAll: false,
  },
  cityEndingStep: 'approaching',
  templeProgress: {
    stageName: 'Tapınak Giriş Avlusu',
    checkpointIndex: 0,
    eliteOnisRemaining: 4,
    morroActive: false,
    morroHp: 1550,
    morroMaxHp: 1550,
    riyuRescued: false,
  },
  adminProgress: {
    phase: 'wave1',
    stageLabel: 'Dalga 1/2 — Yönetim Muhafızları',
    objective: 'İmparatorluk Yönetim Muhafızlarını durdur!',
    enemiesRemaining: 4,
    bossName: null,
    bossHp: 0,
    bossMaxHp: 1,
    cutsceneSpeaker: null,
    cutsceneText: null,
  },
  tournamentProgress: {
    roundNumber: 1,
    totalRounds: 14,
    phase: 'player_match',
    isNight: false,
    title: '1. Tur — Açılış Maçı',
    subtitle: 'Ruby’nin Elementler Turnuvası',
    fighterAName: 'Emir',
    fighterAHp: 230,
    fighterAMaxHp: 230,
    fighterBName: 'Karlof',
    fighterBHp: 540,
    fighterBMaxHp: 540,
    nightEnemiesRemaining: 0,
    cinematicSpectatorCam: false,
    spiritBombCharge: 0,
    spiritBombReady: false,
    rubyAnnouncement: null,
  },
  riyuRescued: false,
  ridingRiyu: false,
  soraArinCaptured: false,
  lloydUltimateAvailable: false,
  lloydUltimateActive: false,
  rasUnlocked: false,
  stats: {
    elapsedSeconds: 0,
    bossesDefeated: 0,
    maxCombo: 0,
    projectilesDeflected: 0,
    dragonsSummoned: 0,
    cityMissionsCompleted: 0,
  },
  muted: false,
  callouts: [],
};

export const App: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudState>(INITIAL_HUD);
  const [showTouchControls, setShowTouchControls] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 860;
  });

  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new GameEngine(mountRef.current, (nextState) => {
      setHud(nextState);
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 select-none">
      {/* Three.js 3D Viewport */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* UI Layer per Game Mode */}
      {hud.mode === 'lobby' && (
        <LobbyUI
          hud={hud}
          onSelectCharacter={(id) => engineRef.current?.selectCharacter(id)}
          onSelectLloydForm={(form) => engineRef.current?.setLloydForm(form)}
          onToggleSpecialForm={() => engineRef.current?.toggleSpecialForm()}
          onStartDojo={() => engineRef.current?.startDojoTraining()}
          onStartBossRush={() => engineRef.current?.startBossRush(0)}
          onToggleMute={() => engineRef.current?.toggleMute()}
        />
      )}

      {(hud.mode === 'dojo' ||
        hud.mode === 'boss_intro' ||
        hud.mode === 'boss' ||
        hud.mode === 'boss_victory' ||
        hud.mode === 'defeat' ||
        hud.mode === 'city' ||
        hud.mode === 'temple' ||
        hud.mode === 'temple_victory' ||
        hud.mode === 'admin' ||
        hud.mode === 'admin_victory' ||
        hud.mode === 'tournament' ||
        hud.mode === 'tournament_victory') && (
        <GameHUD
          hud={hud}
          showTouchControls={showTouchControls}
          onToggleTouchControls={() => setShowTouchControls((v) => !v)}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onReturnLobby={() => engineRef.current?.returnToLobby()}
          onStartDojo={() => engineRef.current?.startDojoTraining()}
          onStartBossRush={(stage) => engineRef.current?.startBossRush(stage ?? 0)}
          onNextBoss={() => engineRef.current?.nextBossStage()}
          onRetryBoss={() => engineRef.current?.retryCurrentBoss()}
          onUpgradeStat={(stat) => engineRef.current?.upgradeStat(stat)}
          getUpgradeCost={(stat) => engineRef.current?.getUpgradeCost(stat) ?? 30}
          onSelectLloydForm={(form) => engineRef.current?.setLloydForm(form)}
          onToggleSpecialForm={() => engineRef.current?.toggleSpecialForm()}
          onSwitchCityCharacter={(id) => engineRef.current?.selectCharacter(id)}
          onToggleMountRiyu={() => engineRef.current?.toggleMountRiyu()}
          onEnterCity={() => engineRef.current?.enterNinjagoCity()}
          onEnterTemple={() => engineRef.current?.enterOniTemple()}
          onEnterAdmin={() => engineRef.current?.enterAdminHQ()}
          onEnterTournament={() => engineRef.current?.enterTournament()}
          onActivateLloydUltimate={() => engineRef.current?.activateLloydUltimate()}
          onToggleSpectatorCam={() => engineRef.current?.toggleSpectatorCamera()}
          onSkipSpectator={() => engineRef.current?.skipSpectatorMatch()}
          onTriggerSpiritBomb={() => engineRef.current?.triggerSpiritBombFinale()}
          onPlayAgain={() => engineRef.current?.restartFullGame()}
          onJoystick={(x, y) => engineRef.current?.setJoystick(x, y)}
          onMelee={() => engineRef.current?.triggerMelee()}
          onElementBall={() => engineRef.current?.triggerElementBall()}
          onSpinjitzu={() => engineRef.current?.triggerSpinjitzu()}
          onRisingDragon={() => engineRef.current?.triggerRisingDragon()}
          onJump={() => engineRef.current?.triggerJumpOrDash()}
        />
      )}

      {(hud.mode === 'ending' || hud.mode === 'city_ending') && (
        <EndingCutsceneUI
          hud={hud}
          onEnterCity={() => engineRef.current?.enterNinjagoCity()}
          onEnterTemple={() => engineRef.current?.enterOniTemple()}
          onShowSummary={() => engineRef.current?.advanceEndingToSummary()}
          onPlayAgain={() => engineRef.current?.restartFullGame()}
        />
      )}
    </div>
  );
};

export default App;
