export interface TournamentMasterDef {
  id: string;
  name: string;
  element: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  hp: number;
  damage: number;
  speed: number;
}

export interface TournamentRoundDef {
  roundNumber: number;
  type: 'player_match' | 'spectator_match' | 'night_chaos';
  title: string;
  rubyLine: string;
  opponent?: TournamentMasterDef;
  fighterA?: TournamentMasterDef;
  fighterB?: TournamentMasterDef;
  nightEnemyCount?: number;
}

const MASTERS: Record<string, TournamentMasterDef> = {
  karlof: { id: 'karlof', name: 'Karlof', element: 'Metal', primaryColor: '#475569', secondaryColor: '#cbd5e1', accentColor: '#94a3b8', hp: 540, damage: 20, speed: 5.8 },
  tox: { id: 'tox', name: 'Tox', element: 'Zehir', primaryColor: '#14532d', secondaryColor: '#84cc16', accentColor: '#a3e635', hp: 460, damage: 19, speed: 6.8 },
  ash: { id: 'ash', name: 'Ash', element: 'Duman', primaryColor: '#374151', secondaryColor: '#9ca3af', accentColor: '#e5e7eb', hp: 580, damage: 21, speed: 7.0 },
  bolobo: { id: 'bolobo', name: 'Bolobo', element: 'Doğa', primaryColor: '#166534', secondaryColor: '#4ade80', accentColor: '#86efac', hp: 500, damage: 18, speed: 6.2 },
  gravis: { id: 'gravis', name: 'Gravis', element: 'Yerçekimi', primaryColor: '#7f1d1d', secondaryColor: '#f59e0b', accentColor: '#fde047', hp: 640, damage: 23, speed: 6.8 },
  turner: { id: 'turner', name: 'Turner', element: 'Hız', primaryColor: '#991b1b', secondaryColor: '#ffffff', accentColor: '#fb7185', hp: 620, damage: 22, speed: 8.8 },
  mr_pale: { id: 'mr_pale', name: 'Mr. Pale', element: 'Işık', primaryColor: '#e2e8f0', secondaryColor: '#fef08a', accentColor: '#ffffff', hp: 480, damage: 20, speed: 7.0 },
  shade: { id: 'shade', name: 'Shade', element: 'Gölge', primaryColor: '#18181b', secondaryColor: '#6d28d9', accentColor: '#a855f7', hp: 720, damage: 24, speed: 7.5 },
  neuro: { id: 'neuro', name: 'Neuro', element: 'Zihin', primaryColor: '#1e3a8a', secondaryColor: '#38bdf8', accentColor: '#7dd3fc', hp: 780, damage: 25, speed: 7.1 },
  euphrasia: { id: 'euphrasia', name: 'Euphrasia', element: 'Rüzgar', primaryColor: '#065f46', secondaryColor: '#34d399', accentColor: '#a7f3d0', hp: 860, damage: 26, speed: 7.8 },
  cinder: { id: 'cinder', name: 'Cinder', element: 'Karanlık Duman', primaryColor: '#1e1b4b', secondaryColor: '#f43f5e', accentColor: '#fb7185', hp: 1020, damage: 29, speed: 8.0 },
  yigit_ai: { id: 'yigit_ai', name: 'Yiğit (Bilişim)', element: 'Bilişim', primaryColor: '#0f172a', secondaryColor: '#10b981', accentColor: '#22d3ee', hp: 560, damage: 24, speed: 7.4 },
  selcuk_ai: { id: 'selcuk_ai', name: 'Selçuk (Kıvılcım)', element: 'Kıvılcım', primaryColor: '#9a3412', secondaryColor: '#facc15', accentColor: '#fb7185', hp: 560, damage: 25, speed: 7.6 },
  jayou_ai: { id: 'jayou_ai', name: 'Jayou (Fırtına Işığı)', element: 'Fırtına Işığı', primaryColor: '#312e81', secondaryColor: '#38bdf8', accentColor: '#818cf8', hp: 560, damage: 24, speed: 7.5 },
};

export const TOURNAMENT_ROUNDS: TournamentRoundDef[] = [
  {
    roundNumber: 1,
    type: 'player_match',
    title: '1. Tur — Açılış Maçı: Karlof (Metal)',
    rubyLine: 'Ruby: “Elementler Turnuvası başlıyor! İlk rakibin Metal Ustası Karlof!”',
    opponent: MASTERS.karlof,
  },
  {
    roundNumber: 2,
    type: 'spectator_match',
    title: '2. Tur — Maçı İzle: Yiğit vs Tox',
    rubyLine: 'Ruby: “Sıradaki maçta yeni Bilişim Ustası Yiğit, Zehir Ustası Tox’a karşı! Tribünden izle!”',
    fighterA: MASTERS.yigit_ai,
    fighterB: MASTERS.tox,
  },
  {
    roundNumber: 3,
    type: 'player_match',
    title: '3. Tur — Senin Maçın: Ash (Duman)',
    rubyLine: 'Ruby: “Dumanların arasından Ash çıkıyor! Arenaya in, ninja!”',
    opponent: MASTERS.ash,
  },
  {
    roundNumber: 4,
    type: 'night_chaos',
    title: 'GECE KAOSU 1 — Karanlık Baskın!',
    rubyLine: 'Işıklar söndü! Gölge suikastçıları ve kaçak savaşçılar saraya saldırdı — şafağa kadar dayan!',
    nightEnemyCount: 4,
  },
  {
    roundNumber: 5,
    type: 'spectator_match',
    title: '4. Tur — Maçı İzle: Selçuk vs Bolobo',
    rubyLine: 'Ruby: “Gün doğdu! Kıvılcım Ustası Selçuk, Doğa Ustası Bolobo ile karşılaşıyor!”',
    fighterA: MASTERS.selcuk_ai,
    fighterB: MASTERS.bolobo,
  },
  {
    roundNumber: 6,
    type: 'player_match',
    title: '5. Tur — Senin Maçın: Gravis (Yerçekimi)',
    rubyLine: 'Ruby: “Yerçekimi Ustası Gravis seni bekliyor! Ayaklarını yerden kesmesine izin verme!”',
    opponent: MASTERS.gravis,
  },
  {
    roundNumber: 7,
    type: 'player_match',
    title: '6. Tur — Senin Maçın: Turner (Hız)',
    rubyLine: 'Ruby: “Göz açıp kapayıncaya kadar vurabilen Hız Ustası Turner sahnede!”',
    opponent: MASTERS.turner,
  },
  {
    roundNumber: 8,
    type: 'night_chaos',
    title: 'GECE KAOSU 2 — Saray Koridoru Pususu!',
    rubyLine: 'Karanlık yeniden çöktü! 5 gölge suikastçısı ve karanlık şok dalgaları stadyumu sarıyor!',
    nightEnemyCount: 5,
  },
  {
    roundNumber: 9,
    type: 'spectator_match',
    title: '7. Tur — Maçı İzle: Jayou vs Mr. Pale',
    rubyLine: 'Ruby: “Fırtına Işığı Ustası Jayou, Işık Ustası Mr. Pale ile kozlarını paylaşıyor!”',
    fighterA: MASTERS.jayou_ai,
    fighterB: MASTERS.mr_pale,
  },
  {
    roundNumber: 10,
    type: 'player_match',
    title: '8. Tur — Çeyrek Final: Shade (Gölge)',
    rubyLine: 'Ruby: “Gölgelerin efendisi Shade çeyrek finalde karşına çıkıyor!”',
    opponent: MASTERS.shade,
  },
  {
    roundNumber: 11,
    type: 'player_match',
    title: '9. Tur — Çeyrek Final: Neuro (Zihin)',
    rubyLine: 'Ruby: “Zihin Ustası Neuro hamlelerini okumaya çalışacak — dikkatli ol!”',
    opponent: MASTERS.neuro,
  },
  {
    roundNumber: 12,
    type: 'player_match',
    title: '10. Tur — Yarı Final: Euphrasia (Rüzgar)',
    rubyLine: 'Ruby: “Yarı Final! Rüzgar Ustası Euphrasia fırtına gibi esiyor!”',
    opponent: MASTERS.euphrasia,
  },
  {
    roundNumber: 13,
    type: 'player_match',
    title: '11. Tur — Büyük Turnuva Finali: Cinder!',
    rubyLine: 'Ruby: “Büyük Final! Karanlık Duman Ustası Cinder’ı yen ve Turnuva Şampiyonu ol!”',
    opponent: MASTERS.cinder,
  },
];
