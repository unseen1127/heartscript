import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
  PROFILE: 'bible_profile',
  PROGRESS: 'bible_progress',
  VERSES: 'bible_verses_v2',
  SETTINGS: 'bible_settings',
  FONT_SCALE: 'bible_font_scale',
};

export type FontScaleLevel = 'normal' | 'large' | 'xlarge';
export const FONT_SCALE_VALUES: Record<FontScaleLevel, number> = {
  normal: 0.8,
  large: 1,
  xlarge: 1.3,
};
export const FONT_SCALE_LABELS: Record<FontScaleLevel, string> = {
  normal: '작게',
  large: '보통',
  xlarge: '크게',
};

export interface UserProfile {
  id: string;
  nickname: string;
  realName: string;
  group: string;
  profileImage?: string;
  createdAt: string;
}

export interface AlarmSettings {
  newContentAlarm: boolean;
  reminderAlarm: boolean;
  saturdayAlarm: boolean;
  alarmTime: string;
}

export interface SubVerse {
  reference: string;
  text: string;
}

export interface WeeklyVerse {
  week: number;
  month: number;
  weekInMonth: number;
  startMonth: number;
  startDay: number;
  endMonth: number;
  endDay: number;
  reference: string;
  text: string;
  label?: string;
  subVerses?: SubVerse[];
}

export interface GameResult {
  game: number;
  score: number;
  mistakes: number;
  retryCount: number;
  completedAt: string;
}

export interface WeekProgress {
  week: number;
  completed: boolean;
  completedVerses?: number[];
  totalScore: number;
  gameResults: GameResult[];
  lastAttemptAt?: string;
  perfectBonus?: boolean;
}

export interface UserProgress {
  weekProgress: Record<number, WeekProgress>;
  totalPoints: number;
  reviewPointsToday: number;
  reviewPointsDate?: string;
  reviewPointsByWeek?: Record<number, { points: number; date: string }>;
  streak: number;
  lastStudyDate?: string;
  streakBonusClaimedMonths: number[];
}

const DEFAULT_VERSES: WeeklyVerse[] = [
  // 1월
  {
    week: 1, month: 1, weekInMonth: 1, startMonth: 1, startDay: 1, endMonth: 1, endDay: 3,
    reference: '고린도후서 4장 15절',
    text: '모든 것이 너희를 위함이니 많은 사람의 감사로 말미암아 은혜가 더하여 넘쳐서 하나님께 영광을 돌리게 하려 함이라',
  },
  {
    week: 2, month: 1, weekInMonth: 2, startMonth: 1, startDay: 4, endMonth: 1, endDay: 10,
    reference: '창세기 1장 1절 / 시편 105장 1절',
    text: '태초에 하나님이 천지를 창조하시니라 여호와께 감사하며 그의 이름을 불러 아뢰며 그의 행사를 만민 중에 알게 할지어다',
    subVerses: [
      { reference: '창세기 1장 1절', text: '태초에 하나님이 천지를 창조하시니라' },
      { reference: '시편 105장 1절', text: '여호와께 감사하며 그의 이름을 불러 아뢰며 그의 행사를 만민 중에 알게 할지어다' },
    ],
  },
  {
    week: 3, month: 1, weekInMonth: 3, startMonth: 1, startDay: 11, endMonth: 1, endDay: 17,
    reference: '잠언 1장 7절',
    text: '여호와를 경외하는 것이 지식의 근본이거늘 미련한 자는 지혜와 훈계를 멸시하느니라',
  },
  {
    week: 4, month: 1, weekInMonth: 4, startMonth: 1, startDay: 18, endMonth: 1, endDay: 24,
    reference: '신명기 6장 4-5절',
    text: '이스라엘아 들으라 우리 하나님 여호와는 오직 유일한 여호와이시니 너는 마음을 다하고 뜻을 다하고 힘을 다하여 네 하나님 여호와를 사랑하라',
  },
  {
    week: 5, month: 1, weekInMonth: 5, startMonth: 1, startDay: 25, endMonth: 1, endDay: 31,
    reference: '빌립보서 4장 4절',
    text: '주 안에서 항상 기뻐하라 내가 다시 말하노니 기뻐하라',
  },

  // 2월
  {
    week: 6, month: 2, weekInMonth: 1, startMonth: 2, startDay: 1, endMonth: 2, endDay: 7,
    reference: '시편 40장 4절',
    text: '여호와를 의지하고 교만한 자와 거짓에 치우치는 자를 돌아보지 아니하는 자는 복이 있도다',
  },
  {
    week: 7, month: 2, weekInMonth: 2, startMonth: 2, startDay: 8, endMonth: 2, endDay: 14,
    reference: '잠언 20장 7절',
    text: '의인은 그 온전한 길로 행하나니 그 후손에게 복이 있으리라',
  },
  {
    week: 8, month: 2, weekInMonth: 3, startMonth: 2, startDay: 15, endMonth: 2, endDay: 21,
    reference: '시편 91장 14절',
    text: '하나님이 이르시되 그가 나를 사랑한즉 내가 그를 건지리라 그가 내 이름을 안즉 내가 그를 높이리라',
  },
  {
    week: 9, month: 2, weekInMonth: 4, startMonth: 2, startDay: 22, endMonth: 2, endDay: 28,
    reference: '이사야 43장 11절',
    text: '나 곧 나는 여호와라 나 외에 구원자가 없느니라',
  },

  // 3월
  {
    week: 10, month: 3, weekInMonth: 1, startMonth: 3, startDay: 1, endMonth: 3, endDay: 7,
    reference: '에베소서 2장 8절',
    text: '너희는 그 은혜에 의하여 믿음으로 말미암아 구원을 받았으니 이것은 너희에게서 난 것이 아니요 하나님의 선물이라',
  },
  {
    week: 11, month: 3, weekInMonth: 2, startMonth: 3, startDay: 8, endMonth: 3, endDay: 14,
    reference: '고린도전서 14장 20절',
    text: '형제들아 지혜에는 아이가 되지 말고 악에는 어린 아이가 되라 지혜에는 장성한 사람이 되라',
  },
  {
    week: 12, month: 3, weekInMonth: 3, startMonth: 3, startDay: 15, endMonth: 3, endDay: 21,
    reference: '로마서 15장 13절',
    text: '소망의 하나님이 모든 기쁨과 평강을 믿음 안에서 너희에게 충만하게 하사 성령의 능력으로 소망이 넘치게 하시기를 원하노라',
  },
  {
    week: 13, month: 3, weekInMonth: 4, startMonth: 3, startDay: 22, endMonth: 3, endDay: 28,
    reference: '요한복음 13장 34절',
    text: '새 계명을 너희에게 주노니 서로 사랑하라 내가 너희를 사랑한 것 같이 너희도 서로 사랑하라',
  },
  {
    week: 14, month: 3, weekInMonth: 5, startMonth: 3, startDay: 29, endMonth: 4, endDay: 4,
    reference: '이사야 53장 5절 / 고린도후서 5장 21절',
    text: '그가 찔림은 우리의 허물 때문이요 그가 상함은 우리의 죄악 때문이라 그가 징계를 받으므로 우리는 평화를 누리고 그가 채찍에 맞으므로 우리는 나음을 받았도다 하나님이 죄를 알지도 못하신 이를 우리를 대신하여 죄로 삼으신 것은 우리로 하여금 그 안에서 하나님의 의가 되게 하려 하심이라',
    label: '고난주간',
    subVerses: [
      { reference: '이사야 53장 5절', text: '그가 찔림은 우리의 허물 때문이요 그가 상함은 우리의 죄악 때문이라 그가 징계를 받으므로 우리는 평화를 누리고 그가 채찍에 맞으므로 우리는 나음을 받았도다' },
      { reference: '고린도후서 5장 21절', text: '하나님이 죄를 알지도 못하신 이를 우리를 대신하여 죄로 삼으신 것은 우리로 하여금 그 안에서 하나님의 의가 되게 하려 하심이라' },
    ],
  },

  // 4월
  {
    week: 15, month: 4, weekInMonth: 1, startMonth: 4, startDay: 5, endMonth: 4, endDay: 11,
    reference: '요한복음 11장 25-26절 / 고린도전서 15장 20절',
    text: '예수께서 이르시되 나는 부활이요 생명이니 나를 믿는 자는 죽어도 살겠고 무릇 살아서 나를 믿는 자는 영원히 죽지 아니하리니 이것을 네가 믿느냐 그러나 이제 그리스도께서 죽은 자 가운데서 다시 살아나사 잠자는 자들의 첫 열매가 되셨도다',
    label: '부활주일',
    subVerses: [
      { reference: '요한복음 11장 25-26절', text: '예수께서 이르시되 나는 부활이요 생명이니 나를 믿는 자는 죽어도 살겠고 무릇 살아서 나를 믿는 자는 영원히 죽지 아니하리니 이것을 네가 믿느냐' },
      { reference: '고린도전서 15장 20절', text: '그러나 이제 그리스도께서 죽은 자 가운데서 다시 살아나사 잠자는 자들의 첫 열매가 되셨도다' },
    ],
  },
  {
    week: 16, month: 4, weekInMonth: 2, startMonth: 4, startDay: 12, endMonth: 4, endDay: 18,
    reference: '마가복음 8장 34절',
    text: '무리와 제자들을 불러 이르시되 누구든지 나를 따라오려거든 자기를 부인하고 자기 십자가를 지고 나를 따를 것이니라',
  },
  {
    week: 17, month: 4, weekInMonth: 3, startMonth: 4, startDay: 19, endMonth: 4, endDay: 25,
    reference: '에베소서 3장 12절',
    text: '우리가 그 안에서 그를 믿음으로 말미암아 담대함과 확신을 가지고 하나님께 나아감을 얻느니라',
  },
  {
    week: 18, month: 4, weekInMonth: 4, startMonth: 4, startDay: 26, endMonth: 5, endDay: 2,
    reference: '로마서 8장 1-2절',
    text: '그러므로 이제 그리스도 예수 안에 있는 자에게는 결코 정죄함이 없나니 이는 그리스도 예수 안에 있는 생명의 성령의 법이 죄와 사망의 법에서 너를 해방하였음이라',
  },

  // 5월
  {
    week: 19, month: 5, weekInMonth: 1, startMonth: 5, startDay: 3, endMonth: 5, endDay: 9,
    reference: '시편 29장 11절',
    text: '여호와께서 자기 백성에게 힘을 주심이여 여호와께서 자기 백성에게 평강의 복을 주시리로다',
  },
  {
    week: 20, month: 5, weekInMonth: 2, startMonth: 5, startDay: 10, endMonth: 5, endDay: 16,
    reference: '누가복음 8장 15절',
    text: '좋은 땅에 있다는 것은 착하고 좋은 마음으로 말씀을 듣고 지키어 인내로 결실하는 자니라',
  },
  {
    week: 21, month: 5, weekInMonth: 3, startMonth: 5, startDay: 17, endMonth: 5, endDay: 23,
    reference: '고린도후서 3장 17절',
    text: '주는 영이시니 주의 영이 계신 곳에는 자유가 있느니라',
  },
  {
    week: 22, month: 5, weekInMonth: 4, startMonth: 5, startDay: 24, endMonth: 5, endDay: 30,
    reference: '시편 71장 15절',
    text: '내 입이 종일 주의 의와 주의 구원을 전하리니 내가 그 수를 알지 못함이니이다',
  },
  {
    week: 23, month: 5, weekInMonth: 5, startMonth: 5, startDay: 31, endMonth: 6, endDay: 6,
    reference: '디모데후서 3장 15절',
    text: '또 어려서부터 성경을 알았나니 성경은 능히 너로 하여금 그리스도 예수 안에 있는 믿음으로 말미암아 구원에 이르는 지혜가 있게 하느니라',
  },

  // 6월
  {
    week: 24, month: 6, weekInMonth: 1, startMonth: 6, startDay: 7, endMonth: 6, endDay: 13,
    reference: '디모데전서 6장 6절',
    text: '그러나 자족하는 마음이 있으면 경건은 큰 이익이 되느니라',
  },
  {
    week: 25, month: 6, weekInMonth: 2, startMonth: 6, startDay: 14, endMonth: 6, endDay: 20,
    reference: '고린도전서 1장 25절',
    text: '하나님의 어리석음이 사람보다 지혜롭고 하나님의 약하심이 사람보다 강하니라',
  },
  {
    week: 26, month: 6, weekInMonth: 3, startMonth: 6, startDay: 21, endMonth: 6, endDay: 27,
    reference: '여호수아 1장 8절',
    text: '이 율법책을 네 입에서 떠나지 말게 하며 주야로 그것을 묵상하여 그 안에 기록된 대로 다 지켜 행하라 그리하면 네 길이 평탄하게 될 것이며 네가 형통하리라',
  },
  {
    week: 27, month: 6, weekInMonth: 4, startMonth: 6, startDay: 28, endMonth: 7, endDay: 4,
    reference: '시편 1장 1-2절',
    text: '복 있는 사람은 악인들의 꾀를 따르지 아니하며 죄인들의 길에 서지 아니하며 오만한 자들의 자리에 앉지 아니하고 오직 여호와의 율법을 즐거워하여 그의 율법을 주야로 묵상하는도다',
  },

  // 7월
  {
    week: 28, month: 7, weekInMonth: 1, startMonth: 7, startDay: 5, endMonth: 7, endDay: 11,
    reference: '시편 100장 4절 / 히브리서 13장 16절',
    text: '감사함으로 그의 문에 들어가며 찬송함으로 그의 궁정에 들어가서 그에게 감사하며 그의 이름을 송축할지어다 오직 선을 행함과 서로 나누어 주기를 잊지 말라 이같은 제사는 하나님이 기뻐하시느니라',
    subVerses: [
      { reference: '시편 100장 4절', text: '감사함으로 그의 문에 들어가며 찬송함으로 그의 궁정에 들어가서 그에게 감사하며 그의 이름을 송축할지어다' },
      { reference: '히브리서 13장 16절', text: '오직 선을 행함과 서로 나누어 주기를 잊지 말라 이같은 제사는 하나님이 기뻐하시느니라' },
    ],
    label: '맥추감사주일',
  },
  {
    week: 29, month: 7, weekInMonth: 2, startMonth: 7, startDay: 12, endMonth: 7, endDay: 18,
    reference: '시편 27장 1절',
    text: '여호와는 나의 빛이요 나의 구원이시니 내가 누구를 두려워하리요 여호와는 내 생명의 능력이시니 내가 누구를 무서워하리요',
  },
  {
    week: 30, month: 7, weekInMonth: 3, startMonth: 7, startDay: 19, endMonth: 7, endDay: 25,
    reference: '베드로전서 5장 7절',
    text: '너희 염려를 다 주께 맡기라 이는 그가 너희를 돌보심이라',
  },
  {
    week: 31, month: 7, weekInMonth: 4, startMonth: 7, startDay: 26, endMonth: 8, endDay: 1,
    reference: '잠언 3장 5절',
    text: '너는 마음을 다하여 여호와를 신뢰하고 네 명철을 의지하지 말라',
  },

  // 8월
  {
    week: 32, month: 8, weekInMonth: 1, startMonth: 8, startDay: 2, endMonth: 8, endDay: 8,
    reference: '예레미야 33장 3절',
    text: '너는 내게 부르짖으라 내가 네게 응답하겠고 네가 알지 못하는 크고 은밀한 일을 네게 보이리라',
  },
  {
    week: 33, month: 8, weekInMonth: 2, startMonth: 8, startDay: 9, endMonth: 8, endDay: 15,
    reference: '요한일서 5장 14절',
    text: '그를 향하여 우리가 가진 바 담대함이 이것이니 그의 뜻대로 무엇을 구하면 들으심이라',
  },
  {
    week: 34, month: 8, weekInMonth: 3, startMonth: 8, startDay: 16, endMonth: 8, endDay: 22,
    reference: '시편 51장 10절',
    text: '하나님이여 내 속에 정한 마음을 창조하시고 내 안에 정직한 영을 새롭게 하소서',
  },
  {
    week: 35, month: 8, weekInMonth: 4, startMonth: 8, startDay: 23, endMonth: 8, endDay: 29,
    reference: '잠언 4장 23절',
    text: '모든 지킬 만한 것 중에 더욱 네 마음을 지키라 생명의 근원이 이에서 남이니라',
  },
  {
    week: 36, month: 8, weekInMonth: 5, startMonth: 8, startDay: 30, endMonth: 9, endDay: 5,
    reference: '로마서 12장 1절',
    text: '그러므로 형제들아 내가 하나님의 모든 자비하심으로 너희를 권하노니 너희 몸을 하나님이 기뻐하시는 거룩한 산 제물로 드리라 이는 너희가 드릴 영적 예배니라',
  },

  // 9월
  {
    week: 37, month: 9, weekInMonth: 1, startMonth: 9, startDay: 6, endMonth: 9, endDay: 12,
    reference: '골로새서 2장 8절',
    text: '누가 철학과 헛된 속임수로 너희를 사로잡을까 주의하라 이것은 사람의 전통과 세상의 초등 학문을 따름이요 그리스도를 따름이 아니니라',
  },
  {
    week: 38, month: 9, weekInMonth: 2, startMonth: 9, startDay: 13, endMonth: 9, endDay: 19,
    reference: '에베소서 4장 32절',
    text: '서로 친절하게 하며 불쌍히 여기며 서로 용서하기를 하나님이 그리스도 안에서 너희를 용서하심과 같이 하라',
  },
  {
    week: 39, month: 9, weekInMonth: 3, startMonth: 9, startDay: 20, endMonth: 9, endDay: 26,
    reference: '잠언 27장 17절',
    text: '철이 철을 날카롭게 하는 것 같이 사람이 그의 친구의 얼굴을 빛나게 하느니라',
  },
  {
    week: 40, month: 9, weekInMonth: 4, startMonth: 9, startDay: 27, endMonth: 10, endDay: 3,
    reference: '히브리서 10장 24-25절',
    text: '서로 돌아보아 사랑과 선행을 격려하며 모이기를 폐하는 어떤 사람들의 습관과 같이 하지 말고 오직 권하여 그 날이 가까움을 볼수록 더욱 그리하자',
  },

  // 10월
  {
    week: 41, month: 10, weekInMonth: 1, startMonth: 10, startDay: 4, endMonth: 10, endDay: 10,
    reference: '요한일서 4장 10절',
    text: '사랑은 여기 있으니 우리가 하나님을 사랑한 것이 아니요 하나님이 우리를 사랑하사 우리 죄를 속하기 위하여 화목 제물로 그 아들을 보내셨음이라',
  },
  {
    week: 42, month: 10, weekInMonth: 2, startMonth: 10, startDay: 11, endMonth: 10, endDay: 17,
    reference: '로마서 10장 15절',
    text: '보내심을 받지 아니하였으면 어찌 전파하리요 기록된 바 아름답도다 좋은 소식을 전하는 자들의 발이여 함과 같으니라',
  },
  {
    week: 43, month: 10, weekInMonth: 3, startMonth: 10, startDay: 18, endMonth: 10, endDay: 24,
    reference: '이사야 60장 1절',
    text: '일어나라 빛을 발하라 이는 네 빛이 이르렀고 여호와의 영광이 네 위에 임하였음이니라',
  },
  {
    week: 44, month: 10, weekInMonth: 4, startMonth: 10, startDay: 25, endMonth: 10, endDay: 31,
    reference: '시편 103장 2절 / 요한일서 4장 19절',
    text: '내 영혼아 여호와를 송축하며 그의 모든 은택을 잊지 말지어다 우리가 사랑함은 그가 먼저 우리를 사랑하셨음이라',
    subVerses: [
      { reference: '시편 103장 2절', text: '내 영혼아 여호와를 송축하며 그의 모든 은택을 잊지 말지어다' },
      { reference: '요한일서 4장 19절', text: '우리가 사랑함은 그가 먼저 우리를 사랑하셨음이라' },
    ],
    label: '추수감사주일',
  },

  // 11월
  {
    week: 45, month: 11, weekInMonth: 1, startMonth: 11, startDay: 1, endMonth: 11, endDay: 7,
    reference: '요한복음 15장 16절',
    text: '너희가 나를 택한 것이 아니요 내가 너희를 택하여 세웠나니 이는 너희로 가서 열매를 맺게 하고 또 너희 열매가 항상 있게 하여 내 이름으로 아버지께 무엇을 구하든지 다 받게 하려 함이라',
  },
  {
    week: 46, month: 11, weekInMonth: 2, startMonth: 11, startDay: 8, endMonth: 11, endDay: 14,
    reference: '요한복음 20장 31절',
    text: '오직 이것을 기록함은 너희로 예수께서 하나님의 아들 그리스도이심을 믿게 하려 함이요 또 너희로 믿고 그 이름을 힘입어 생명을 얻게 하려 함이니라',
  },
  {
    week: 47, month: 11, weekInMonth: 3, startMonth: 11, startDay: 15, endMonth: 11, endDay: 21,
    reference: '야고보서 1장 19절',
    text: '내 사랑하는 형제들아 너희가 알지니 사람마다 듣기는 속히 하고 말하기는 더디 하며 성내기도 더디 하라',
  },
  {
    week: 48, month: 11, weekInMonth: 4, startMonth: 11, startDay: 22, endMonth: 11, endDay: 28,
    reference: '야고보서 1장 5절 / 전도서 12장 13절',
    text: '너희 중에 누구든지 지혜가 부족하거든 모든 사람에게 후히 주시고 꾸짖지 아니하시는 하나님께 구하라 그리하면 주시리라 일의 결국을 다 들었으니 하나님을 경외하고 그의 명령들을 지킬지어다 이것이 모든 사람의 본분이니라',
    subVerses: [
      { reference: '야고보서 1장 5절', text: '너희 중에 누구든지 지혜가 부족하거든 모든 사람에게 후히 주시고 꾸짖지 아니하시는 하나님께 구하라 그리하면 주시리라' },
      { reference: '전도서 12장 13절', text: '일의 결국을 다 들었으니 하나님을 경외하고 그의 명령들을 지킬지어다 이것이 모든 사람의 본분이니라' },
    ],
  },
  {
    week: 49, month: 11, weekInMonth: 5, startMonth: 11, startDay: 29, endMonth: 12, endDay: 5,
    reference: '시편 121장 1-2절',
    text: '내가 산을 향하여 눈을 들리라 나의 도움이 어디서 올까 나의 도움은 천지를 지으신 여호와에게서로다',
  },

  // 12월
  {
    week: 50, month: 12, weekInMonth: 1, startMonth: 12, startDay: 6, endMonth: 12, endDay: 12,
    reference: '요한복음 10장 29절',
    text: '그들을 주신 내 아버지는 만물보다 크시매 아무도 아버지 손에서 빼앗을 수 없느니라',
  },
  {
    week: 51, month: 12, weekInMonth: 2, startMonth: 12, startDay: 13, endMonth: 12, endDay: 19,
    reference: '시편 89장 1절',
    text: '내가 여호와의 인자하심을 영원히 노래하며 주의 성실하심을 내 입으로 대대에 알게 하리이다',
  },
  {
    week: 52, month: 12, weekInMonth: 3, startMonth: 12, startDay: 20, endMonth: 12, endDay: 26,
    reference: '마태복음 1장 23절 / 이사야 9장 6절',
    text: '보라 처녀가 잉태하여 아들을 낳을 것이요 그의 이름은 임마누엘이라 하리라 하셨으니 이를 번역한즉 하나님이 우리와 함께 계시다 함이라 이는 한 아기가 우리에게 났고 한 아들을 우리에게 주신 바 되었는데 그의 어깨에는 정사를 메었고 그의 이름은 기묘자라 모사라 전능하신 하나님이라 영존하시는 아버지라 평강의 왕이라 할 것임이라',
    subVerses: [
      { reference: '마태복음 1장 23절', text: '보라 처녀가 잉태하여 아들을 낳을 것이요 그의 이름은 임마누엘이라 하리라 하셨으니 이를 번역한즉 하나님이 우리와 함께 계시다 함이라' },
      { reference: '이사야 9장 6절', text: '이는 한 아기가 우리에게 났고 한 아들을 우리에게 주신 바 되었는데 그의 어깨에는 정사를 메었고 그의 이름은 기묘자라 모사라 전능하신 하나님이라 영존하시는 아버지라 평강의 왕이라 할 것임이라' },
    ],
    label: '성탄주일',
  },
  {
    week: 53, month: 12, weekInMonth: 4, startMonth: 12, startDay: 27, endMonth: 12, endDay: 31,
    reference: '이사야 40장 8절',
    text: '풀은 마르고 꽃은 시드나 우리 하나님의 말씀은 영원히 서리라',
  },
];

export async function getProfile(): Promise<UserProfile | null> {
  const data = await AsyncStorage.getItem(KEYS.PROFILE);
  return data ? JSON.parse(data) : null;
}

export async function saveProfile(profile: UserProfile): Promise<void> {
  await AsyncStorage.setItem(KEYS.PROFILE, JSON.stringify(profile));
}

export async function deleteProfile(): Promise<void> {
  await AsyncStorage.multiRemove([KEYS.PROFILE, KEYS.PROGRESS, KEYS.SETTINGS, KEYS.FONT_SCALE]);
}

export const DEFAULT_ALARM_SETTINGS: AlarmSettings = {
  newContentAlarm: true,
  reminderAlarm: true,
  saturdayAlarm: true,
  alarmTime: '09:00',
};

export async function getAlarmSettings(): Promise<AlarmSettings> {
  const data = await AsyncStorage.getItem(KEYS.SETTINGS);
  if (data) return JSON.parse(data);
  return DEFAULT_ALARM_SETTINGS;
}

export async function saveAlarmSettings(settings: AlarmSettings): Promise<void> {
  await AsyncStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
}

export async function getVerses(): Promise<WeeklyVerse[]> {
  return DEFAULT_VERSES;
}

export async function saveVerses(verses: WeeklyVerse[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.VERSES, JSON.stringify(verses));
}

export async function getProgress(): Promise<UserProgress> {
  const data = await AsyncStorage.getItem(KEYS.PROGRESS);
  if (data) return JSON.parse(data);
  const defaultProgress: UserProgress = {
    weekProgress: {},
    totalPoints: 0,
    streak: 0,
    streakBonusClaimedMonths: [],
  };
  return defaultProgress;
}

export async function saveProgress(progress: UserProgress): Promise<void> {
  await AsyncStorage.setItem(KEYS.PROGRESS, JSON.stringify(progress));
}

export async function getFontScale(): Promise<FontScaleLevel> {
  const data = await AsyncStorage.getItem(KEYS.FONT_SCALE);
  if (data && (data === 'normal' || data === 'large' || data === 'xlarge')) return data;
  return 'large';
}

export async function saveFontScale(scale: FontScaleLevel): Promise<void> {
  await AsyncStorage.setItem(KEYS.FONT_SCALE, scale);
}

export function isWeekAccessible(week: number): boolean {
  const verse = DEFAULT_VERSES.find(v => v.week === week);
  if (!verse) return false;
  const now = new Date();
  const currentYear = now.getFullYear();
  const startDate = new Date(currentYear, verse.startMonth - 1, verse.startDay);
  return now >= startDate;
}

export function getCurrentWeek(): number {
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentDay = now.getDate();
  const currentYear = now.getFullYear();

  for (let i = DEFAULT_VERSES.length - 1; i >= 0; i--) {
    const v = DEFAULT_VERSES[i];
    const startDate = new Date(currentYear, v.startMonth - 1, v.startDay);
    const endDate = new Date(currentYear, v.endMonth - 1, v.endDay, 23, 59, 59);
    if (now >= startDate && now <= endDate) {
      return v.week;
    }
  }

  for (let i = DEFAULT_VERSES.length - 1; i >= 0; i--) {
    const v = DEFAULT_VERSES[i];
    const startDate = new Date(currentYear, v.startMonth - 1, v.startDay);
    if (now >= startDate) {
      return v.week;
    }
  }

  return 1;
}

export function getAccessibleWeeks(): WeeklyVerse[] {
  return DEFAULT_VERSES.filter(v => isWeekAccessible(v.week));
}

export function getMonthLabel(month: number): string {
  return `${month}월`;
}

export function getWeekLabel(verse: WeeklyVerse): string {
  const monthStr = `${verse.month}월`;
  const weekStr = `${verse.weekInMonth}주차`;
  if (verse.label) {
    return `${monthStr} ${weekStr} (${verse.label})`;
  }
  return `${monthStr} ${weekStr}`;
}

export function getDateRangeLabel(verse: WeeklyVerse): string {
  return `${verse.startMonth}/${verse.startDay}~${verse.endMonth}/${verse.endDay}`;
}

export function calculateScore(retryCount: number, isReview: boolean): number {
  if (isReview) return 50;
  if (retryCount === 0) return 100;
  const score = 100 - (retryCount * 10);
  return Math.max(10, score);
}

const ENCOURAGEMENTS = [
  '훌륭합니다! 말씀이 마음에 새겨지고 있어요.',
  '잘 하셨어요! 한 걸음 더 나아갔습니다.',
  '멋져요! 꾸준한 노력이 빛나고 있어요.',
  '대단해요! 말씀의 능력을 체험하고 있어요.',
  '축하합니다! 오늘도 성장했어요.',
  '놀라워요! 말씀이 삶의 기초가 되고 있어요.',
];

export function getEncouragement(): string {
  return ENCOURAGEMENTS[Math.floor(Math.random() * ENCOURAGEMENTS.length)];
}

export { DEFAULT_VERSES };
