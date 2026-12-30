import type { MobType, QuestEntry, QuestSaveState, ZoneId } from '../types/game';

export const HUNT_BRACKETS = [5, 10, 15, 20, 25, 30, 40, 50] as const;

export function createMainStoryQuests(): QuestEntry[] {
  return [
    {
      id: 'main_1',
      kind: 'main',
      title: 'Suriçi’nin Çağrısı',
      npcName: 'Suriçi Muhafız Başı',
      minLevel: 1,
      storyText:
        'Yedikule surları dışındaki kurtlar sürüleşti ve gökten düşen Fay Metini meydanı tehdit ediyor. İlk sınavın burada başlıyor!',
      status: 'available',
      objectives: [
        { id: 'm1_wolf', label: 'Sokak Kurdu Kes', kind: 'kill_mob', targetType: 'wolf', current: 0, required: 6 },
        { id: 'm1_metin', label: 'Fay Metini Kır', kind: 'kill_metin', targetType: 'normal', current: 0, required: 1 },
      ],
      reward: {
        yang: 2000,
        items: [
          { type: 'tea', count: 10 },
          { type: 'simit', count: 2 },
        ],
      },
    },
    {
      id: 'main_2',
      kind: 'main',
      title: 'Yedikule Yolculuğu',
      npcName: 'Vapur Kaptanı',
      minLevel: 15,
      storyText:
        'Suriçi iskelesinden kalkan vapurla Bakırköy–Yedikule’ye geç. Siyah Rüzgâr çetesi sahili haraca bağladı!',
      status: 'available',
      objectives: [
        { id: 'm2_visit', label: 'Bakırköy–Yedikule’ye Geç', kind: 'visit_zone', targetType: 'bakirkoy_yedikule', current: 0, required: 1 },
        { id: 'm2_gang', label: 'Siyah Rüzgâr Çetesi Temizle', kind: 'kill_mob', targetType: 'black_wind_any', current: 0, required: 15 },
      ],
      reward: {
        yang: 8000,
        items: [{ type: 'efsun', count: 2 }],
      },
    },
    {
      id: 'main_3',
      kind: 'main',
      title: 'Otuzuncu Seviye Efsanesi',
      npcName: 'Kapalıçarşı Demircisi',
      minLevel: 22,
      storyText:
        'Vahşi Kabadayıların kadim Boğaz Dolunayı ve diğer 30 Lv silahları taşıdığı söylenir. Birini yen ve efsanevi silahı kuşan!',
      status: 'available',
      objectives: [
        { id: 'm3_boss', label: 'Vahşi Kabadayı Yen', kind: 'kill_mob', targetType: 'savage_kabadayi', current: 0, required: 1 },
        { id: 'm3_wpn', label: '30 Lv Özel Silah Edin', kind: 'own_lv30', current: 0, required: 1 },
      ],
      reward: {
        yang: 15000,
        items: [
          { type: 'blessing_scroll', count: 2 },
          { type: 'efsun', count: 3 },
        ],
      },
    },
    {
      id: 'main_4',
      kind: 'main',
      title: 'Rumeli Hisarı Kuşatması',
      npcName: 'Boğaz Gözcüsü',
      minLevel: 32,
      storyText:
        'Rumeli Hisarı’nın dört adası karanlık yeniçerilerle doldu. Adaları aş, merkez kaledeki Hisar Reisi’ne meydan oku!',
      status: 'available',
      objectives: [
        { id: 'm4_jan', label: 'Siyah Hisar Yeniçerisi Kes', kind: 'kill_mob', targetType: 'black_hisar_janissary', current: 0, required: 20 },
        { id: 'm4_boss', label: 'Hisar Reisi Yen', kind: 'kill_mob', targetType: 'hisar_chieftain', current: 0, required: 1 },
      ],
      reward: {
        yang: 35000,
        items: [
          { type: 'soul_stone', count: 1 },
          { type: 'hermit_advice', count: 1 },
        ],
      },
    },
    {
      id: 'main_5',
      kind: 'main',
      title: 'Belgrad’ın Kızıl Laneti',
      npcName: 'Suriçi Arkeoloğu',
      minLevel: 50,
      storyText:
        'Belgrad Ormanı’nın yaprakları kızıla büründü. Antik su kemeri altındaki Kızıl Kök Metinlerini parçala!',
      status: 'available',
      objectives: [
        { id: 'm5_metin', label: 'Kızıl Kök Metini Kır', kind: 'kill_metin', targetType: 'red_root', current: 0, required: 2 },
      ],
      reward: {
        yang: 75000,
        items: [{ type: 'soul_stone', count: 2 }],
        randomPearl: true,
      },
    },
    {
      id: 'main_6',
      kind: 'main',
      title: 'İstanbul’un Muhafızı',
      npcName: 'Sarnıç Bekçisi',
      minLevel: 60,
      storyText:
        'Tüm İstanbul kadim kötülüğün kaynağına hazır. Yerebatan Sarnıcı 9. Kat’ta Ters Medusa’yı devir ve şehrin muhafızı ol!',
      status: 'available',
      objectives: [
        { id: 'm6_medusa', label: 'Ters Medusa’yı Yen', kind: 'kill_medusa', current: 0, required: 1 },
      ],
      reward: {
        yang: 150000,
        items: [{ type: 'efsun', count: 5 }],
        title: 'İstanbul Muhafızı',
      },
    },
  ];
}

function buildHuntQuest(bracketLevel: number): QuestEntry {
  const configs: Record<number, { a: [string, MobType, number]; b: [string, MobType, number]; yang: number }> = {
    5: { a: ['Sokak Kurdu', 'wolf', 10], b: ['Sur Muhafızı Hayaleti', 'ghost_guard', 8], yang: 1200 },
    10: { a: ['Sur Muhafızı Hayaleti', 'ghost_guard', 14], b: ['Karanlık Yeniçeri', 'dark_janissary', 10], yang: 2500 },
    15: { a: ['Karanlık Yeniçeri', 'dark_janissary', 14], b: ['Boğulmuş Asker', 'drowned_soldier', 12], yang: 4000 },
    20: { a: ['Siyah Rüzgâr Delisi', 'black_wind_maniac', 16], b: ['Siyah Rüzgâr Okçusu', 'black_wind_archer', 14], yang: 6500 },
    25: { a: ['Siyah Rüzgâr Okçusu', 'black_wind_archer', 18], b: ['Vahşi Piyade', 'savage_infantry', 16], yang: 9000 },
    30: { a: ['Hisar Gölge Okçusu', 'hisar_shadow_archer', 20], b: ['Siyah Hisar Yeniçerisi', 'black_hisar_janissary', 18], yang: 14000 },
    40: { a: ['Siyah Hisar Yeniçerisi', 'black_hisar_janissary', 28], b: ['Taşlaşmış Muhafız', 'petrified_guard', 24], yang: 22000 },
    50: { a: ['Kızıl Hayalet Söğüt', 'red_ghost_willow', 20], b: ['Yozlaşmış Orman Dryadı', 'corrupted_dryad', 18], yang: 35000 },
  };
  const cfg = configs[bracketLevel] ?? configs[5];
  return {
    id: `hunt_${bracketLevel}`,
    kind: 'hunt',
    title: `Av Görevi — Lv.${bracketLevel}`,
    npcName: 'Av Kâhyası',
    minLevel: bracketLevel,
    storyText: `Lv.${bracketLevel} seviyesine ulaştın! İki av hedefinden birini seç ve temizle. Ödül olarak seviye XP’sinin %25’i ve Yang kazanacaksın.`,
    status: 'available',
    objectives: [],
    huntChoices: [
      { label: `${cfg.a[2]}x ${cfg.a[0]}`, mobType: cfg.a[1], required: cfg.a[2] },
      { label: `${cfg.b[2]}x ${cfg.b[0]}`, mobType: cfg.b[1], required: cfg.b[2] },
    ],
    reward: {
      yang: cfg.yang,
      xpPct: 0.25,
      items: [{ type: 'tea', count: 5 }],
      randomBk: true,
    },
  };
}

export function createInitialQuestState(): QuestSaveState {
  return {
    entries: createMainStoryQuests(),
    unlockedHuntBrackets: [],
  };
}

function updateReadyStatus(q: QuestEntry): QuestEntry {
  if (q.status === 'active' && q.objectives.length > 0 && q.objectives.every((o) => o.current >= o.required)) {
    return { ...q, status: 'ready' };
  }
  return q;
}

export function syncAvailableQuests(
  state: QuestSaveState,
  playerLevel: number,
  hasLv30Weapon = false,
): QuestSaveState {
  let entries = state.entries.map((q) => {
    if (q.id === 'main_3' && hasLv30Weapon && (q.status === 'active' || q.status === 'ready')) {
      const updated = {
        ...q,
        objectives: q.objectives.map((o) =>
          o.kind === 'own_lv30' ? { ...o, current: o.required } : o,
        ),
      };
      return updateReadyStatus(updated);
    }
    return q;
  });

  const unlocked = [...state.unlockedHuntBrackets];
  for (const br of HUNT_BRACKETS) {
    if (playerLevel >= br && !unlocked.includes(br)) {
      unlocked.push(br);
      entries.push(buildHuntQuest(br));
    }
  }
  return { entries, unlockedHuntBrackets: unlocked };
}

export function acceptQuest(
  state: QuestSaveState,
  questId: string,
  choiceIndex = 0,
  hasLv30Weapon = false,
): QuestSaveState {
  const entries = state.entries.map((q) => {
    if (q.id !== questId || q.status !== 'available') return q;
    if (q.kind === 'hunt' && q.huntChoices) {
      const pick = q.huntChoices[choiceIndex === 1 ? 1 : 0];
      return {
        ...q,
        status: 'active' as const,
        chosenIndex: choiceIndex === 1 ? 1 : 0,
        objectives: [
          {
            id: `${q.id}_obj`,
            label: `${pick.label} Kes`,
            kind: 'kill_mob' as const,
            targetType: pick.mobType,
            current: 0,
            required: pick.required,
          },
        ],
      };
    }
    const nextQ: QuestEntry = {
      ...q,
      status: 'active',
      objectives: q.objectives.map((o) =>
        o.kind === 'own_lv30' && hasLv30Weapon ? { ...o, current: o.required } : o,
      ),
    };
    return updateReadyStatus(nextQ);
  });
  return { ...state, entries };
}

export type QuestEvent =
  | { type: 'kill_mob'; mobType: MobType }
  | { type: 'kill_metin'; variant: string }
  | { type: 'visit_zone'; zone: ZoneId }
  | { type: 'own_lv30' }
  | { type: 'kill_medusa' };

function matchesMob(targetType: string | undefined, mobType: MobType): boolean {
  if (!targetType) return false;
  if (targetType === 'black_wind_any') {
    return (
      mobType === 'black_wind_maniac' ||
      mobType === 'black_wind_archer' ||
      mobType === 'savage_infantry'
    );
  }
  return targetType === mobType;
}

export function recordQuestEvent(state: QuestSaveState, ev: QuestEvent): {
  state: QuestSaveState;
  newlyReadyTitles: string[];
} {
  const newlyReadyTitles: string[] = [];
  const entries = state.entries.map((q) => {
    if (q.status !== 'active') return q;
    let changed = false;
    const objectives = q.objectives.map((o) => {
      if (o.current >= o.required) return o;
      if (ev.type === 'kill_mob' && o.kind === 'kill_mob' && matchesMob(o.targetType, ev.mobType)) {
        changed = true;
        return { ...o, current: Math.min(o.required, o.current + 1) };
      }
      if (
        ev.type === 'kill_metin' &&
        o.kind === 'kill_metin' &&
        (o.targetType === ev.variant || o.targetType === 'any' || (o.targetType === 'normal' && ev.variant === 'normal'))
      ) {
        changed = true;
        return { ...o, current: Math.min(o.required, o.current + 1) };
      }
      if (ev.type === 'visit_zone' && o.kind === 'visit_zone' && o.targetType === ev.zone) {
        changed = true;
        return { ...o, current: o.required };
      }
      if (ev.type === 'own_lv30' && o.kind === 'own_lv30') {
        changed = true;
        return { ...o, current: o.required };
      }
      if (ev.type === 'kill_medusa' && o.kind === 'kill_medusa') {
        changed = true;
        return { ...o, current: o.required };
      }
      return o;
    });

    if (!changed) return q;
    const updated = updateReadyStatus({ ...q, objectives });
    if (updated.status === 'ready') newlyReadyTitles.push(q.title);
    return updated;
  });

  return { state: { ...state, entries }, newlyReadyTitles };
}

export function claimQuestReward(state: QuestSaveState, questId: string): {
  state: QuestSaveState;
  claimed: QuestEntry | null;
} {
  let claimed: QuestEntry | null = null;
  const entries = state.entries.map((q) => {
    if (q.id === questId && q.status === 'ready') {
      claimed = q;
      return { ...q, status: 'completed' as const };
    }
    return q;
  });
  return { state: { ...state, entries }, claimed };
}
