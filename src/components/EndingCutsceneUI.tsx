import React from 'react';
import { Award, Building2, RotateCcw, Shield, Sparkles, Trophy } from 'lucide-react';
import { CHARACTER_MAP } from '../data/characters';
import { HudState } from '../types/game';

interface EndingCutsceneUIProps {
  hud: HudState;
  onEnterCity: () => void;
  onEnterTemple: () => void;
  onShowSummary: () => void;
  onPlayAgain: () => void;
}

export const EndingCutsceneUI: React.FC<EndingCutsceneUIProps> = ({
  hud,
  onEnterCity,
  onEnterTemple,
  onShowSummary,
  onPlayAgain,
}) => {
  const hero = CHARACTER_MAP[hud.selectedCharacterId];
  const mins = Math.floor(hud.stats.elapsedSeconds / 60);
  const secs = Math.floor(hud.stats.elapsedSeconds % 60);
  const formattedTime = `${mins} dk ${secs.toString().padStart(2, '0')} sn`;

  // ACT 2 FINAL DRAMATIC LLOYD & ARAS ENDING CUTSCENE + CREDITS!
  if (hud.mode === 'city_ending') {
    return (
      <div className="fixed inset-0 pointer-events-none z-50 flex flex-col justify-between">
        {/* Blinding White-Emerald Impact Flash */}
        {hud.cityEndingStep === 'flash' && (
          <div className="fixed inset-0 bg-gradient-to-br from-white via-emerald-100 to-teal-200 animate-pulse z-50" />
        )}

        {/* Cinematic Top Letterbox */}
        <div className="h-14 sm:h-16 bg-gradient-to-b from-black via-black/90 to-transparent flex items-center justify-center px-4">
          <div className="text-xs sm:text-sm font-epic tracking-[0.35em] text-emerald-300 uppercase">
            {hud.cityEndingStep === 'credits'
              ? 'NİNJAGO: EJDERHA YÜKSELİŞİ & ONİ SAVAŞLARI'
              : 'NİNJAGO ŞEHRİ — KRİTİK AN'}
          </div>
        </div>

        {/* DRAMATIC CREDITS SCREEN: "SON / OYUN BİTTİ" */}
        {hud.cityEndingStep === 'credits' && (
          <div className="pointer-events-auto flex-1 flex items-center justify-center p-4">
            <div className="ninjago-panel rounded-3xl p-6 sm:p-8 max-w-xl w-full border-emerald-400/75 text-center space-y-5 animate-slide-up shadow-2xl">
              <div className="w-20 h-20 mx-auto rounded-3xl bg-gradient-to-br from-emerald-400 via-teal-400 to-amber-400 flex items-center justify-center shadow-xl animate-float-slow">
                <Shield className="w-11 h-11 text-slate-950" />
              </div>

              <div>
                <div className="text-xs font-extrabold tracking-[0.35em] text-emerald-300 uppercase">
                  KAHRAMANCA FEDAKARLIK
                </div>
                <h2 className="font-epic text-3xl sm:text-5xl font-black bg-gradient-to-r from-amber-200 via-emerald-300 to-cyan-200 bg-clip-text text-transparent mt-1">
                  SON / OYUN BİTTİ
                </h2>
                <p className="text-xs sm:text-sm text-slate-200 mt-3 leading-relaxed">
                  Kontrolden çıkan yüksek hızlı enerji aracı patlamak üzereyken{' '}
                  <span className="font-black text-emerald-300">Aras</span>, son saniyede ağır çekimde{' '}
                  <span className="font-black text-green-300">Lloyd</span>’un yanına atlayarak Zümrüt Fırtına
                  kalkanıyla onu korudu. Göz kamaştıran ışığın ardından Ninjago’nun gerçek kahramanlığı efsanelere
                  yazıldı...
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-left">
                <SummaryStat label="Yenilen Bosslar" value="6 / 6" />
                <SummaryStat label="Şehir Görevleri" value="4 / 4" />
                <SummaryStat label="Toplam Süre" value={formattedTime} />
                <SummaryStat label="En Yüksek Kombo" value={`${hud.stats.maxCombo}x`} />
                <SummaryStat label="Saptırılan Atış" value={`${hud.stats.projectilesDeflected}`} />
                <SummaryStat label="Ejderha Dönüşümü" value={`${hud.stats.dragonsSummoned}`} />
              </div>

              <div className="rounded-xl bg-slate-900/85 border border-emerald-400/30 p-3 text-[11px] text-amber-200/90 space-y-1">
                <div className="font-black text-emerald-300 uppercase tracking-wider">Emeği Geçen Kahramanlar</div>
                <div>Emir • Aras • Lloyd • Kai • Nya • Zane • Cole • Jay • Usta Wu • Sora • Arin • Wyldfyre</div>
              </div>

              <div className="rounded-xl bg-purple-950/70 border border-purple-400/50 p-3.5 text-center space-y-1">
                <div className="text-[11px] font-black tracking-[0.25em] text-purple-300 uppercase">
                  BÖLÜM 3: KARANLIK ONİ TAPINAĞI
                </div>
                <div className="text-xs text-purple-100/90">
                  Genç ejderha <span className="font-bold text-sky-300">Riyu</span>, Rüzgar Ustası{' '}
                  <span className="font-bold text-emerald-300">Morro</span> tarafından Karanlık Oni Tapınağı’nda
                  esir tutuluyor!
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  onClick={onEnterTemple}
                  className="flex-1 py-3.5 px-6 rounded-2xl font-black text-base text-white bg-gradient-to-r from-purple-600 via-fuchsia-600 to-rose-600 hover:brightness-110 active:scale-95 transition shadow-xl shadow-purple-600/40 cursor-pointer flex items-center justify-center gap-2"
                >
                  <Sparkles className="w-5 h-5" />
                  Oni Tapınağı’na Gir
                </button>
                <button
                  onClick={onPlayAgain}
                  className="py-3.5 px-5 rounded-2xl font-bold text-sm text-emerald-200 bg-slate-800 hover:bg-slate-700 border border-emerald-400/35 transition cursor-pointer flex items-center justify-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" />
                  Tekrar Oyna
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Dramatic Slow-Motion Subtitles */}
        {(hud.cityEndingStep === 'approaching' || hud.cityEndingStep === 'slowmo_leap') && (
          <div className="px-4 pb-8 sm:pb-12 flex justify-center">
            <div className="ninjago-panel rounded-2xl px-6 py-4 max-w-2xl w-full border-2 border-rose-500/70 text-center animate-slide-up">
              {hud.cityEndingStep === 'approaching' ? (
                <>
                  <div className="text-xs font-black tracking-widest text-rose-400 uppercase mb-1">
                    TEHLİKE! ENERJİ ARACI KONTROLDEN ÇIKTI!
                  </div>
                  <div className="font-epic text-xl sm:text-2xl font-black text-white">
                    “LLOYD! YOLDAN ÇEKİL — ARAÇ PATLAMAK ÜZERE!”
                  </div>
                </>
              ) : (
                <>
                  <div className="text-xs font-black tracking-widest text-emerald-300 uppercase mb-1">
                    ARAS — AĞIR ÇEKİM KAHRAMANCA ATLAYIŞ
                  </div>
                  <div className="font-epic text-2xl sm:text-3xl font-black text-emerald-200">
                    “SENİ BIRAKMAYACAĞIM LLOYD! ZÜMRÜT KALKAN!”
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ACT 1 VICTORY (AFTER DEFEATING BOSS 6: YIKIM SİLAHLI ZİLVER)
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

      {/* OPTIONAL ACT 1 VICTORY SUMMARY MODAL */}
      {hud.endingStep === 'summary' && (
        <div className="pointer-events-auto flex-1 flex items-center justify-center p-4">
          <div className="ninjago-panel rounded-3xl p-6 sm:p-8 max-w-lg w-full border-amber-400/75 text-center space-y-5 animate-slide-up shadow-2xl">
            <div className="w-20 h-20 mx-auto rounded-3xl bg-gradient-to-br from-yellow-300 via-amber-400 to-orange-500 flex items-center justify-center shadow-xl animate-float-slow">
              <Trophy className="w-11 h-11 text-slate-950" />
            </div>

            <div>
              <div className="text-xs font-extrabold tracking-[0.3em] text-amber-300 uppercase">
                1. PERDE TAMAMLANDI
              </div>
              <h2 className="font-epic text-3xl sm:text-4xl font-black bg-gradient-to-r from-amber-200 via-yellow-400 to-orange-300 bg-clip-text text-transparent mt-1">
                Sen Bir Ninja Oldun!
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 mt-2">
                <span className="font-bold text-white">{hero.name}</span> ile tüm 6 bossu ve Yıkım Silahlı Zilver’i
                alt ettin! Şimdi Ninjago Şehri seni bekliyor!
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-left">
              <SummaryStat label="Seçilen Kahraman" value={hero.name} />
              <SummaryStat label="Yenilen Boss" value="6 / 6" />
              <SummaryStat label="Toplam Süre" value={formattedTime} />
              <SummaryStat label="En Yüksek Kombo" value={`${hud.stats.maxCombo}x`} />
              <SummaryStat label="Saptırılan Atış" value={`${hud.stats.projectilesDeflected}`} />
              <SummaryStat label="Ejderha Dönüşümü" value={`${hud.stats.dragonsSummoned}`} />
            </div>

            <div className="rounded-xl bg-slate-900/80 border border-amber-400/25 p-3 text-xs text-amber-200 flex items-center justify-center gap-3 flex-wrap">
              <Award className="w-4 h-4 text-amber-400" />
              <span>Can Sv.{hud.upgrades.hpLevel}</span>
              <span>•</span>
              <span>Silah Sv.{hud.upgrades.weaponLevel}</span>
              <span>•</span>
              <span>Element Sv.{hud.upgrades.elementLevel}</span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                onClick={onEnterCity}
                className="flex-1 py-3.5 px-5 rounded-2xl font-black text-sm text-slate-950 bg-gradient-to-r from-sky-300 via-cyan-300 to-emerald-300 hover:brightness-110 active:scale-95 transition shadow-xl cursor-pointer flex items-center justify-center gap-2"
              >
                <Building2 className="w-5 h-5" />
                Ninjago Şehri’ne Git
              </button>
              <button
                onClick={onPlayAgain}
                className="py-3.5 px-5 rounded-2xl font-bold text-sm text-amber-200 bg-slate-800 hover:bg-slate-700 border border-amber-400/40 transition cursor-pointer flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                Tekrar Oyna
              </button>
            </div>
          </div>
        </div>
      )}

      {/* USTA WU EPIC DIALOGUE BOX WITH "NİNJAGO ŞEHRİ'NE GİT" BUTTON */}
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
                  Yıkım Silahlı Zilver yenildi, ama Ninjago Şehri’nde yeni bir tehdit belirdi. Takımınla şehri
                  korumaya hazır mısın, {hero.name}?
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center sm:justify-end gap-2.5">
                  <button
                    onClick={onShowSummary}
                    className="px-4 py-2.5 rounded-xl font-bold text-xs text-amber-200 bg-slate-800/90 hover:bg-slate-700 border border-amber-400/35 transition cursor-pointer"
                  >
                    Zafer Özeti
                  </button>
                  <button
                    onClick={onEnterCity}
                    className="px-6 py-2.5 rounded-xl font-black text-sm text-slate-950 bg-gradient-to-r from-sky-300 via-emerald-300 to-amber-300 hover:brightness-110 active:scale-95 transition cursor-pointer shadow-lg flex items-center gap-2"
                  >
                    <Building2 className="w-4 h-4" />
                    Ninjago Şehri’ne Git
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cinematic Bottom Letterbox */}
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
