import React from 'react';
import { Award, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { CHARACTER_MAP } from '../data/characters';
import { HudState } from '../types/game';

interface EndingCutsceneUIProps {
  hud: HudState;
  onShowSummary: () => void;
  onPlayAgain: () => void;
}

export const EndingCutsceneUI: React.FC<EndingCutsceneUIProps> = ({
  hud,
  onShowSummary,
  onPlayAgain,
}) => {
  const hero = CHARACTER_MAP[hud.selectedCharacterId];
  const mins = Math.floor(hud.stats.elapsedSeconds / 60);
  const secs = Math.floor(hud.stats.elapsedSeconds % 60);
  const formattedTime = `${mins} dk ${secs.toString().padStart(2, '0')} sn`;

  return (
    <div className="fixed inset-0 pointer-events-none z-40 flex flex-col justify-between">
      {/* Cinematic Top Letterbox */}
      <div className="h-12 sm:h-16 bg-gradient-to-b from-black via-black/90 to-transparent flex items-center justify-center px-4">
        <div className="text-xs sm:text-sm font-epic tracking-[0.35em] text-amber-300/90 uppercase">
          {hud.endingStep === 'shower'
            ? 'YIKIM SİLAHLI ZİLVER YENİLDİ!'
            : 'NİNJAGO MANASTIRI — ZAFER TÖRENİ'}
        </div>
      </div>

      {/* VICTORY SUMMARY MODAL */}
      {hud.endingStep === 'summary' && (
        <div className="pointer-events-auto flex-1 flex items-center justify-center p-4">
          <div className="ninjago-panel rounded-3xl p-6 sm:p-8 max-w-lg w-full border-amber-400/75 text-center space-y-5 animate-slide-up shadow-2xl">
            <div className="w-20 h-20 mx-auto rounded-3xl bg-gradient-to-br from-yellow-300 via-amber-400 to-orange-500 flex items-center justify-center shadow-xl animate-float-slow">
              <Trophy className="w-11 h-11 text-slate-950" />
            </div>

            <div>
              <div className="text-xs font-extrabold tracking-[0.3em] text-amber-300 uppercase">
                NİHAİ ZAFER ÖZETİ
              </div>
              <h2 className="font-epic text-3xl sm:text-4xl font-black bg-gradient-to-r from-amber-200 via-yellow-400 to-orange-300 bg-clip-text text-transparent mt-1">
                Sen Bir Ninja Oldun!
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 mt-2">
                <span className="font-bold text-white">{hero.name}</span> ile tüm 6 efsanevi bossu ve Yıkım Silahlı
                Zilver’i alt ederek Ninjago’yu kurtardın!
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-left">
              <SummaryStat label="Seçilen Kahraman" value={hero.name} />
              <SummaryStat label="Yenilen Boss" value="6 / 6" />
              <SummaryStat label="Toplam Süre" value={formattedTime} />
              <SummaryStat label="En Yüksek Kombo" value={`${hud.stats.maxCombo}x`} />
              <SummaryStat label="Saptırılan Atış" value={`${hud.stats.projectilesDeflected}`} />
              <SummaryStat label="Çağrılan Ejderha" value={`${hud.stats.dragonsSummoned}`} />
            </div>

            <div className="rounded-xl bg-slate-900/80 border border-amber-400/25 p-3 text-xs text-amber-200 flex items-center justify-center gap-3 flex-wrap">
              <Award className="w-4 h-4 text-amber-400" />
              <span>Can Sv.{hud.upgrades.hpLevel}</span>
              <span>•</span>
              <span>Silah Sv.{hud.upgrades.weaponLevel}</span>
              <span>•</span>
              <span>Element Sv.{hud.upgrades.elementLevel}</span>
            </div>

            <button
              onClick={onPlayAgain}
              className="w-full py-3.5 px-6 rounded-2xl font-black text-base text-slate-950 bg-gradient-to-r from-yellow-300 via-amber-400 to-orange-400 hover:brightness-110 active:scale-95 transition shadow-xl shadow-amber-500/35 cursor-pointer flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-5 h-5" />
              Tekrar Oyna
            </button>
          </div>
        </div>
      )}

      {/* USTA WU EPIC DIALOGUE BOX */}
      {hud.endingStep === 'wu_dialogue' && (
        <div className="pointer-events-auto px-4 pb-8 sm:pb-12 flex justify-center">
          <div className="ninjago-panel rounded-3xl p-6 sm:p-8 max-w-2xl w-full border-2 border-amber-400/85 shadow-2xl shadow-amber-500/30 animate-slide-up relative overflow-hidden">
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-6">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-amber-200 via-yellow-400 to-amber-600 flex items-center justify-center shrink-0 shadow-lg border-2 border-white/70">
                <Sparkles className="w-9 h-9 text-slate-950" />
              </div>
              <div className="flex-1 text-center sm:text-left">
                <div className="inline-block px-3 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black text-xs tracking-widest uppercase mb-2">
                  USTA WU
                </div>
                <div className="font-epic text-3xl sm:text-5xl font-black text-amber-200 drop-shadow leading-tight">
                  “Sen bir ninja oldun!”
                </div>
                <p className="text-xs sm:text-sm text-amber-100/85 mt-2.5">
                  Cesaretin, sabrın ve elementlerin uyumu karanlığı yendi. Ninjago seninle gurur duyuyor, {hero.name}.
                </p>
                <div className="mt-4 flex justify-center sm:justify-end">
                  <button
                    onClick={onShowSummary}
                    className="px-6 py-2.5 rounded-xl font-black text-sm text-slate-950 bg-gradient-to-r from-amber-300 to-yellow-500 hover:brightness-110 active:scale-95 transition cursor-pointer shadow-lg"
                  >
                    Zafer Özetini Gör
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cinematic Bottom Letterbox (during shower & approach) */}
      {(hud.endingStep === 'shower' || hud.endingStep === 'wu_approach') && (
        <div className="h-14 sm:h-16 bg-gradient-to-t from-black via-black/90 to-transparent flex items-center justify-center">
          <div className="text-xs sm:text-sm font-bold text-amber-200/90 animate-pulse">
            {hud.endingStep === 'shower'
              ? 'Altın ışıklar arenayı aydınlatıyor...'
              : 'Usta Wu ve Ninja Takımı seni selamlıyor...'}
          </div>
        </div>
      )}
    </div>
  );
};

const SummaryStat: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="rounded-xl bg-slate-900/85 border border-white/10 p-2.5">
    <div className="text-[10px] text-slate-400 font-semibold">{label}</div>
    <div className="text-sm font-black text-white mt-0.5 truncate">{value}</div>
  </div>
);
