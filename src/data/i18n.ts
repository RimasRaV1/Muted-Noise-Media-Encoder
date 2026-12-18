import type { Language } from '../types/encoder.ts';

export const LANG_STORAGE_KEY = 'mn_media_encoder_lang';

export type WorldRegionId =
  | 'baltic_east_eu'
  | 'north_west_eu'
  | 'central_south_eu'
  | 'eurasia_caucasus'
  | 'asia_pacific'
  | 'mena_africa';

export interface LanguageOption {
  code: Language;
  nativeName: string;
  englishName: string;
  lithuanianName: string;
  flag: string;
  region: WorldRegionId;
  dir?: 'ltr' | 'rtl';
}

export interface SmartLanguageEntry {
  option: LanguageOption;
  priorityBadge?: string;
  priorityType?: 'browser1' | 'browser2' | 'english' | 'neighbor';
  isNeighbor: boolean;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  // Baltic & Eastern Europe
  { code: 'lt', nativeName: 'Lietuvių', englishName: 'Lithuanian', lithuanianName: 'Lietuvių', flag: '🇱🇹', region: 'baltic_east_eu' },
  { code: 'lv', nativeName: 'Latviešu', englishName: 'Latvian', lithuanianName: 'Latvių', flag: '🇱🇻', region: 'baltic_east_eu' },
  { code: 'et', nativeName: 'Eesti', englishName: 'Estonian', lithuanianName: 'Estų', flag: '🇪🇪', region: 'baltic_east_eu' },
  { code: 'pl', nativeName: 'Polski', englishName: 'Polish', lithuanianName: 'Lenkų', flag: '🇵🇱', region: 'baltic_east_eu' },
  { code: 'uk', nativeName: 'Українська', englishName: 'Ukrainian', lithuanianName: 'Ukrainiečių', flag: '🇺🇦', region: 'baltic_east_eu' },
  { code: 'ru', nativeName: 'Русский', englishName: 'Russian', lithuanianName: 'Rusų', flag: '🇷🇺', region: 'baltic_east_eu' },
  { code: 'be', nativeName: 'Беларуская', englishName: 'Belarusian', lithuanianName: 'Baltarusių', flag: '🇧🇾', region: 'baltic_east_eu' },

  // Northern & Western Europe
  { code: 'en', nativeName: 'English', englishName: 'English', lithuanianName: 'Anglų', flag: '🇬🇧', region: 'north_west_eu' },
  { code: 'de', nativeName: 'Deutsch', englishName: 'German', lithuanianName: 'Vokiečių', flag: '🇩🇪', region: 'north_west_eu' },
  { code: 'fr', nativeName: 'Français', englishName: 'French', lithuanianName: 'Prancūzų', flag: '🇫🇷', region: 'north_west_eu' },
  { code: 'nl', nativeName: 'Nederlands', englishName: 'Dutch', lithuanianName: 'Olandų', flag: '🇳🇱', region: 'north_west_eu' },
  { code: 'sv', nativeName: 'Svenska', englishName: 'Swedish', lithuanianName: 'Švedų', flag: '🇸🇪', region: 'north_west_eu' },
  { code: 'no', nativeName: 'Norsk', englishName: 'Norwegian', lithuanianName: 'Norvegų', flag: '🇳🇴', region: 'north_west_eu' },
  { code: 'da', nativeName: 'Dansk', englishName: 'Danish', lithuanianName: 'Danų', flag: '🇩🇰', region: 'north_west_eu' },
  { code: 'fi', nativeName: 'Suomi', englishName: 'Finnish', lithuanianName: 'Suomių', flag: '🇫🇮', region: 'north_west_eu' },
  { code: 'is', nativeName: 'Íslenska', englishName: 'Icelandic', lithuanianName: 'Islandų', flag: '🇮🇸', region: 'north_west_eu' },
  { code: 'ga', nativeName: 'Gaeilge', englishName: 'Irish', lithuanianName: 'Airių', flag: '🇮🇪', region: 'north_west_eu' },
  { code: 'cy', nativeName: 'Cymraeg', englishName: 'Welsh', lithuanianName: 'Valų', flag: '🏴󠁧󠁢󠁷󠁬󠁳󠁿', region: 'north_west_eu' },

  // Central & Southern Europe
  { code: 'es', nativeName: 'Español', englishName: 'Spanish', lithuanianName: 'Ispanų', flag: '🇪🇸', region: 'central_south_eu' },
  { code: 'it', nativeName: 'Italiano', englishName: 'Italian', lithuanianName: 'Italų', flag: '🇮🇹', region: 'central_south_eu' },
  { code: 'pt', nativeName: 'Português', englishName: 'Portuguese', lithuanianName: 'Portugalų', flag: '🇵🇹', region: 'central_south_eu' },
  { code: 'ca', nativeName: 'Català', englishName: 'Catalan', lithuanianName: 'Katalonų', flag: '🇪🇸', region: 'central_south_eu' },
  { code: 'eu', nativeName: 'Euskara', englishName: 'Basque', lithuanianName: 'Baskų', flag: '🇪🇸', region: 'central_south_eu' },
  { code: 'cs', nativeName: 'Čeština', englishName: 'Czech', lithuanianName: 'Čekų', flag: '🇨🇿', region: 'central_south_eu' },
  { code: 'sk', nativeName: 'Slovenčina', englishName: 'Slovak', lithuanianName: 'Slovakų', flag: '🇸🇰', region: 'central_south_eu' },
  { code: 'hu', nativeName: 'Magyar', englishName: 'Hungarian', lithuanianName: 'Vengrų', flag: '🇭🇺', region: 'central_south_eu' },
  { code: 'ro', nativeName: 'Română', englishName: 'Romanian', lithuanianName: 'Rumunų', flag: '🇷🇴', region: 'central_south_eu' },
  { code: 'bg', nativeName: 'Български', englishName: 'Bulgarian', lithuanianName: 'Bulgarų', flag: '🇧🇬', region: 'central_south_eu' },
  { code: 'hr', nativeName: 'Hrvatski', englishName: 'Croatian', lithuanianName: 'Kroatų', flag: '🇭🇷', region: 'central_south_eu' },
  { code: 'sr', nativeName: 'Српски', englishName: 'Serbian', lithuanianName: 'Serbų', flag: '🇷🇸', region: 'central_south_eu' },
  { code: 'sl', nativeName: 'Slovenščina', englishName: 'Slovenian', lithuanianName: 'Slovėnų', flag: '🇸🇮', region: 'central_south_eu' },
  { code: 'bs', nativeName: 'Bosanski', englishName: 'Bosnian', lithuanianName: 'Bosnių', flag: '🇧🇦', region: 'central_south_eu' },
  { code: 'sq', nativeName: 'Shqip', englishName: 'Albanian', lithuanianName: 'Albanų', flag: '🇦🇱', region: 'central_south_eu' },
  { code: 'el', nativeName: 'Ελληνικά', englishName: 'Greek', lithuanianName: 'Graikų', flag: '🇬🇷', region: 'central_south_eu' },

  // Eurasia & Caucasus
  { code: 'tr', nativeName: 'Türkçe', englishName: 'Turkish', lithuanianName: 'Turkų', flag: '🇹🇷', region: 'eurasia_caucasus' },
  { code: 'ka', nativeName: 'ქართული', englishName: 'Georgian', lithuanianName: 'Gruzinų', flag: '🇬🇪', region: 'eurasia_caucasus' },
  { code: 'hy', nativeName: 'Հայերեն', englishName: 'Armenian', lithuanianName: 'Armėnų', flag: '🇦🇲', region: 'eurasia_caucasus' },
  { code: 'az', nativeName: 'Azərbaycan', englishName: 'Azerbaijani', lithuanianName: 'Azerbaidžaniečių', flag: '🇦🇿', region: 'eurasia_caucasus' },
  { code: 'kk', nativeName: 'Қазақша', englishName: 'Kazakh', lithuanianName: 'Kazachų', flag: '🇰🇿', region: 'eurasia_caucasus' },
  { code: 'uz', nativeName: "O'zbekcha", englishName: 'Uzbek', lithuanianName: 'Uzbekų', flag: '🇺🇿', region: 'eurasia_caucasus' },

  // Asia & Pacific
  { code: 'zh', nativeName: '中文', englishName: 'Chinese', lithuanianName: 'Kinų', flag: '🇨🇳', region: 'asia_pacific' },
  { code: 'ja', nativeName: '日本語', englishName: 'Japanese', lithuanianName: 'Japonų', flag: '🇯🇵', region: 'asia_pacific' },
  { code: 'ko', nativeName: '한국어', englishName: 'Korean', lithuanianName: 'Korėjiečių', flag: '🇰🇷', region: 'asia_pacific' },
  { code: 'vi', nativeName: 'Tiếng Việt', englishName: 'Vietnamese', lithuanianName: 'Vietnamiečių', flag: '🇻🇳', region: 'asia_pacific' },
  { code: 'th', nativeName: 'ไทย', englishName: 'Thai', lithuanianName: 'Tajų', flag: '🇹🇭', region: 'asia_pacific' },
  { code: 'id', nativeName: 'Bahasa Indonesia', englishName: 'Indonesian', lithuanianName: 'Indoneziečių', flag: '🇮🇩', region: 'asia_pacific' },
  { code: 'ms', nativeName: 'Bahasa Melayu', englishName: 'Malay', lithuanianName: 'Malajų', flag: '🇲🇾', region: 'asia_pacific' },
  { code: 'tl', nativeName: 'Tagalog', englishName: 'Filipino', lithuanianName: 'Tagalogų', flag: '🇵🇭', region: 'asia_pacific' },
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi', lithuanianName: 'Hindi', flag: '🇮🇳', region: 'asia_pacific' },
  { code: 'bn', nativeName: 'বাংলা', englishName: 'Bengali', lithuanianName: 'Bengalų', flag: '🇧🇩', region: 'asia_pacific' },
  { code: 'ta', nativeName: 'தமிழ்', englishName: 'Tamil', lithuanianName: 'Tamilų', flag: '🇮🇳', region: 'asia_pacific' },
  { code: 'te', nativeName: 'తెలుగు', englishName: 'Telugu', lithuanianName: 'Telugų', flag: '🇮🇳', region: 'asia_pacific' },
  { code: 'mr', nativeName: 'मराठी', englishName: 'Marathi', lithuanianName: 'Maratų', flag: '🇮🇳', region: 'asia_pacific' },
  { code: 'ur', nativeName: 'اردو', englishName: 'Urdu', lithuanianName: 'Urdu', flag: '🇵🇰', dir: 'rtl', region: 'asia_pacific' },

  // MENA & Africa
  { code: 'ar', nativeName: 'العربية', englishName: 'Arabic', lithuanianName: 'Arabų', flag: '🇸🇦', dir: 'rtl', region: 'mena_africa' },
  { code: 'he', nativeName: 'עברית', englishName: 'Hebrew', lithuanianName: 'Hebrajų', flag: '🇮🇱', dir: 'rtl', region: 'mena_africa' },
  { code: 'fa', nativeName: 'فارسی', englishName: 'Persian', lithuanianName: 'Persų', flag: '🇮🇷', dir: 'rtl', region: 'mena_africa' },
  { code: 'sw', nativeName: 'Kiswahili', englishName: 'Swahili', lithuanianName: 'Suahilių', flag: '🇰🇪', region: 'mena_africa' },
  { code: 'am', nativeName: 'አማርኛ', englishName: 'Amharic', lithuanianName: 'Amharų', flag: '🇪🇹', region: 'mena_africa' },
  { code: 'af', nativeName: 'Afrikaans', englishName: 'Afrikaans', lithuanianName: 'Afrikanų', flag: '🇿🇦', region: 'mena_africa' },
];

export const WORLD_REGION_ORDER: WorldRegionId[] = [
  'baltic_east_eu',
  'north_west_eu',
  'central_south_eu',
  'eurasia_caucasus',
  'asia_pacific',
  'mena_africa',
];

const SUPPORTED_LANGUAGE_SET = new Set<Language>(LANGUAGE_OPTIONS.map((l) => l.code));
const LANGUAGE_MAP = new Map<Language, LanguageOption>(LANGUAGE_OPTIONS.map((l) => [l.code, l]));

export function getLanguageOption(code: Language): LanguageOption {
  return LANGUAGE_MAP.get(code) ?? LANGUAGE_OPTIONS[0];
}

export function normalizeBrowserLangCode(rawTag: string | undefined | null): Language | null {
  if (!rawTag) return null;
  const base = rawTag.trim().toLowerCase().split(/[-_]/)[0];
  const aliasMap: Record<string, Language> = {
    nb: 'no',
    nn: 'no',
    iw: 'he',
    in: 'id',
    fil: 'tl',
    ua: 'uk',
    cz: 'cs',
    dk: 'da',
    se: 'sv',
    ee: 'et',
  };
  const resolved = (aliasMap[base] || base) as Language;
  return SUPPORTED_LANGUAGE_SET.has(resolved) ? resolved : null;
}

export function getBrowserPreferredLanguages(): Language[] {
  if (typeof navigator === 'undefined') return ['lt', 'en'];
  const rawList =
    Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : [navigator.language || 'lt'];

  const result: Language[] = [];
  for (const tag of rawList) {
    const code = normalizeBrowserLangCode(tag);
    if (code && !result.includes(code)) result.push(code);
  }
  return result;
}

export function detectInitialLanguage(): Language {
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY) as Language | null;
    if (saved && SUPPORTED_LANGUAGE_SET.has(saved)) return saved;
  } catch {
    // ignore storage errors
  }
  const browserLangs = getBrowserPreferredLanguages();
  return browserLangs.length > 0 ? browserLangs[0] : 'en';
}

export function detectRegionalNeighbors(): {
  region: WorldRegionId;
  timeZone: string;
  neighborCodes: Language[];
} {
  let tz = '';
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    tz = '';
  }
  const lower = tz.toLowerCase();

  let region: WorldRegionId = 'baltic_east_eu';
  if (
    /vilnius|riga|tallinn|warsaw|kyiv|kiev|minsk|moscow|kaliningrad|chisinau/.test(lower)
  ) {
    region = 'baltic_east_eu';
  } else if (
    /london|dublin|paris|berlin|amsterdam|brussels|stockholm|oslo|copenhagen|helsinki|reykjavik|zurich|vienna|luxembourg/.test(
      lower
    )
  ) {
    region = 'north_west_eu';
  } else if (
    /madrid|barcelona|lisbon|rome|prague|bratislava|budapest|bucharest|sofia|zagreb|belgrade|ljubljana|sarajevo|tirane|athens/.test(
      lower
    )
  ) {
    region = 'central_south_eu';
  } else if (
    /istanbul|tbilisi|yerevan|baku|almaty|astana|tashkent|bishkek/.test(lower)
  ) {
    region = 'eurasia_caucasus';
  } else if (
    /tokyo|seoul|shanghai|hong_kong|taipei|singapore|bangkok|ho_chi_minh|jakarta|kuala_lumpur|manila|kolkata|dhaka|karachi|sydney|auckland/.test(
      lower
    )
  ) {
    region = 'asia_pacific';
  } else if (
    /riyadh|dubai|jerusalem|tehran|cairo|casablanca|nairobi|addis_ababa|johannesburg|lagos/.test(
      lower
    )
  ) {
    region = 'mena_africa';
  } else if (lower.startsWith('america/')) {
    region = 'north_west_eu';
  }

  const neighborCodes = LANGUAGE_OPTIONS.filter((o) => o.region === region).map((o) => o.code);
  return { region, timeZone: tz, neighborCodes };
}

export function getSmartOrderedLanguages(): {
  topPriority: SmartLanguageEntry[];
  alphabeticalRest: SmartLanguageEntry[];
  fullSmartList: SmartLanguageEntry[];
  regionInfo: ReturnType<typeof detectRegionalNeighbors>;
} {
  const browserLangs = getBrowserPreferredLanguages();
  const regionInfo = detectRegionalNeighbors();
  const neighborSet = new Set<Language>(regionInfo.neighborCodes);

  const topCodes: Language[] = [];
  const topPriority: SmartLanguageEntry[] = [];

  browserLangs.slice(0, 2).forEach((code, idx) => {
    const opt = LANGUAGE_MAP.get(code);
    if (opt && !topCodes.includes(code)) {
      topCodes.push(code);
      topPriority.push({
        option: opt,
        priorityBadge: `#${idx + 1} Browser`,
        priorityType: idx === 0 ? 'browser1' : 'browser2',
        isNeighbor: neighborSet.has(code),
      });
    }
  });

  if (!topCodes.includes('en')) {
    const enOpt = LANGUAGE_MAP.get('en');
    if (enOpt) {
      topCodes.push('en');
      topPriority.push({
        option: enOpt,
        priorityBadge: 'EN Global',
        priorityType: 'english',
        isNeighbor: neighborSet.has('en'),
      });
    }
  }

  const alphabeticalRest: SmartLanguageEntry[] = LANGUAGE_OPTIONS.filter(
    (opt) => !topCodes.includes(opt.code)
  )
    .slice()
    .sort((a, b) => a.code.localeCompare(b.code, 'en'))
    .map((opt) => ({
      option: opt,
      priorityBadge: neighborSet.has(opt.code) ? 'Region' : undefined,
      priorityType: neighborSet.has(opt.code) ? 'neighbor' : undefined,
      isNeighbor: neighborSet.has(opt.code),
    }));

  return {
    topPriority,
    alphabeticalRest,
    fullSmartList: [...topPriority, ...alphabeticalRest],
    regionInfo,
  };
}

const ltBase = {
  appTitle: 'Muted Noise Media Encoder',
  backendOfflineBanner: 'Vietinis variklis nepasiekiamas. Paleiskite programą ir spauskite „Tikrinti ryšį“.',
  retryConnectionBtn: 'Tikrinti ryšį',
  connectingLocal: 'Jungiamasi prie vietinio variklio...',
  localConnectFailed: 'Nepavyko prisijungti prie vietinio variklio (/api/health).',
  tabFiles: 'Failai',
  tabVideo: 'Video',
  tabAudio: 'Garsas',
  tabSubtitles: 'Subtitrai',
  tabHdr: 'HDR',
  tabQueue: 'Eilė',
  tabTools: 'Įrankiai',
  tabLog: 'Žurnalas',

  // Language Picker
  langSearchPlaceholder: 'Ieškoti kalbos (kodas, pavadinimas)...',
  langAutoBtn: 'Auto',
  langSortSmart: 'Sumanus',
  langSortRegion: 'Regionas',
  langSortAz: 'A–Z',
  langNoResults: 'Kalbų nerasta',
  langRegionBalticEastEu: 'Baltijos ir Rytų Europa',
  langRegionNorthWestEu: 'Šiaurės ir Vakarų Europa',
  langRegionCentralSouthEu: 'Vidurio ir Pietų Europa',
  langRegionEurasiaCaucasus: 'Eurazija ir Kaukazas',
  langRegionAsiaPacific: 'Azija ir Ramusis vandenynas',
  langRegionMenaAfrica: 'Artimieji Rytai ir Afrika',

  // Files tab
  inputLabel: 'Įvestis',
  outputLabel: 'Išvestis',
  browse: 'Naršyti...',
  containerLabel: 'Konteineris',
  inputInfoTitle: 'Įvesties vaizdo informacija:',
  plannedOutputTitle: 'Planuojamos išvesties informacija:',
  resolution: 'Raiška',
  videoCodec: 'Vaizdo kodekas',
  audioCodecs: 'Garso takeliai',
  hdrBitDepth: 'HDR / Spalvos',
  subtitlesChapters: 'Subtitrai / Skyriai',
  scanType: 'Skenavimas',
  progressive: 'Progresinis',
  interlaced: 'Perpintas (Interlaced)',
  noFileSelected: 'Nepasirinkta',
  plannedTag: 'Planuojama',
  localFilePathPlaceholder: 'Įveskite pilną vietinio failo kelią (pvz., D:\\Video\\filmas.mkv) arba numeskite failą bet kur lange',
  analyzePath: 'Analizuoti',
  dropzoneTitle: 'Meskite vaizdo arba subtitrų failą čia',
  dropzoneSubtitle: 'Paleiskite bet kurioje programos lango vietoje · MKV, MP4, MOV, AVI, TS, WebM, SRT, ASS',
  dropzoneLocating: 'Ieškoma failo diske...',
  dropzonePathHidden: 'Naršyklė dėl saugumo slepia pilną failo kelią ir jo nepavyko automatiškai rasti diske. Paspauskite „Naršyti...“ arba nukopijuokite kelią (Shift + dešinys klavišas → Kopijuoti kaip kelią).',

  // Preview & Filters
  previewAreaEmpty: 'Pasirinkite įvesties failą peržiūrai',
  filtersTitle: 'Filtrai',
  deinterlace: 'Deinterlace',
  deintNone: 'Nėra (None)',
  deintYadifNormal: 'YADIF Normal (1x fps)',
  deintYadifBob: 'YADIF Bob (2x fps)',
  deintBwdif: 'BWDIF (Rekomenduojama)',
  deintW3fdif: 'W3FDIF Complex',
  flip: 'Apvertimas (Flip)',
  flipNone: 'Nėra',
  flipH: 'Horizontaliai (H)',
  flipV: 'Vertikaliai (V)',
  flipBoth: 'Abu (H + V)',
  rotate: 'Pasukimas (Rotate)',
  rotateNone: 'Nėra (0°)',
  rotate90cw: '90° pagal laikrodį (CW)',
  rotate90ccw: '90° prieš laikrodį (CCW)',
  rotate180: '180°',
  resize: 'Dydžio keitimas (Resize)',
  resizeOriginal: 'Originali raiška',
  resizeCustom: 'Pasirinktinė (Custom)',
  width: 'Plotis',
  height: 'Aukštis',
  cropTitle: 'Apkirpimas (pikseliais nuo krašto):',
  autocrop: 'Autocrop',
  autocropRunning: 'Analizuojama...',
  autocropNoBars: 'Juodų juostų neaptikta (0 px).',
  undoAutocrop: 'Atšaukti Autocrop',
  resetCrop: 'Atstatyti (0)',
  left: 'Kairė',
  right: 'Dešinė',
  top: 'Viršus',
  bottom: 'Apačia',
  deintPreviewActive: 'Deinterlace peržiūra aktyvi',
  interlacedWarning: 'Aptiktas Interlaced (šukos)',
  previewFrameTime: 'Kadras',
  previewFfmpegError: 'Nepavyko ištraukti kadro per ./tools/ffmpeg — patikrinkite ar įdiegtas FFmpeg kortelėje „Įrankiai“ ir ar failo kelias teisingas.',

  // Video tab
  videoEngineTitle: 'Vaizdo kodekas ir bendruomenės nustatymai',
  codecLabel: 'Vaizdo kodekas',
  videoCodecNone: 'None (Tik garsas)',
  audioOnlyTag: 'Tik garsas',
  audioOnlyVideoNotice:
    'Vaizdo srautas išjungtas — bus perkoduoti arba išskirti tik garso takeliai. Išvesties plėtinys (OPUS, M4A, MP3, FLAC, WAV, MKA) automatiškai parenkamas pagal garso kodeką.',
  audioOnlyInputNotice:
    'Įkeltas garso failas be vaizdo srauto — automatiškai parinktas režimas „None (Tik garsas)“.',
  audioOnlyPreviewLabel: 'Tik garso režimas · vaizdo peržiūra nereikalinga',
  resetOptimal: 'Atstatyti optimalius',
  communityOptimalLabel: 'Bendruomenės optimalus profilis',
  tritiumSection: 'SVT-AV1-Tritium parametrai',
  templateLabel: 'Kokybės šablonas',
  tplSmallFile: 'Mažas failas',
  tplGoodQuality: 'Gera kokybė',
  tplBalancedHq: 'Geresnė subalansuota',
  tplGrainyFilm: 'Grūdėtam kinui',
  tplAnimation: 'Animacijai',
  tplCustom: 'Pasirinktinis',
  presetLabel: 'Greitis (Preset)',
  crfLabel: 'Kokybė (CRF)',
  passesLabel: 'Praėjimai (Passes)',
  tuneLabel: 'Derinimas (Tune)',
  lookaheadLabel: 'Lookahead (-1=auto)',
  fastDecodeLabel: 'Fast Decode',
  keyintLabel: 'Keyint (-1=auto)',
  varianceBoost: 'Variance Boost',
  varianceStrength: 'Stiprumas (1-4)',
  varianceOctile: 'Oktilis (1-8)',
  varianceCurve: 'Kreivė (0-3, 3=HDR)',
  filmGrain: 'Film Grain',
  adaptiveFilmGrain: 'Adaptive Film Grain',
  sharpness: 'Sharpness (-7..7)',
  sharpTx: 'Sharp-TX',
  acBias: 'AC-Bias',
  enableQm: 'Quantization Matrices (QM)',
  qmMin: 'QM Min',
  extraParams: 'Papildomi parametrai (CLI)',
  bitDepth: 'Bitų gylis',
  profile: 'Profilis',
  rateControlLabel: 'Bitreito režimas',
  rateControlCrf: 'Kokybė (CRF)',
  rateControlTargetSize: 'Tikslinis dydis (VBR)',
  targetSizeLabel: 'Tikslinis failo dydis',
  targetSizeModeFixed: 'Fiksuotas (MB/GB)',
  targetSizeModePercent: '% nuo šaltinio',
  targetSizeUnitLabel: 'Vienetas',
  targetSizePresetsLabel: 'Greitieji šablonai',
  targetSizeOfSource: 'nuo šaltinio',
  targetSizeBudgetVideo: 'Video',
  targetSizeBudgetAudio: 'Garsas',
  targetSizeBudgetOverhead: 'Konteineris',
  targetSizeAudioExceeds: 'Garso takeliai viršija pasirinktą tikslinį dydį — vaizdo bitreitas apribotas iki 100 kb/s.',
  targetSizeLoadFileHint: 'Įkelkite failą, kad tiksliai apskaičiuotume vaizdo bitreitą pagal trukmę ir garsą.',

  // Native Segmentation inside Video tab
  segmentationSection: 'Segmentavimas ir atkūrimas (FFmpeg + Tritium)',
  segmentationToggleOn: 'Segmentavimas ON',
  workers: 'Darbininkai (Workers)',
  chunkDurationLabel: 'Segmento trukmė',
  chunkDuration30: '30 sek. (dažnesnis išsaugojimas)',
  chunkDuration60: '60 sek. (Rekomenduojama)',
  chunkDuration120: '120 sek. (ilgiems filmams)',
  chunkDuration180: '180 sek. (stambūs segmentai)',
  enableAutoResume: 'Automatiškai tęsti nuo paskutinio baigto segmento (Checkpoint)',
  segmentationHint: 'Skaido pagal raktinius kadrus (0 GB tarpinio video). Kiekvienas baigtas segmentas išsaugomas diske atskirai — nutrūkus elektrai ar sustabdžius, darbas tęsiamas be praradimų.',
  segmentationHdrNote: 'Dolby Vision RPU ir HDR10+ metaduomenys pjaustomi kadro tikslumu kiekvienam segmentui atskirai.',
  cliPreview: 'Generuojama komanda',

  // Audio tab
  audioTitle: 'Garso takeliai (viršutinis pažymėtas takelis = Default)',
  audioHint: 'Kiekvienas takelis gali būti perkoduojamas lygiagrečiai atskirai. Numatytasis kodekas – Opus (libopus), automatiškai išsaugantis 7.1, 5.1 arba 2.0 kanalus.',
  trackDefault: 'Default',
  trackOrder: 'Tvarka',
  trackLanguage: 'Kalba',
  trackCodec: 'Kodekas',
  trackChannels: 'Kanalai',
  trackBitrate: 'Bitreitas',
  trackTitle: 'Pavadinimas',
  channelsAuto: 'Pagal šaltinį',
  noAudioTracks: 'Šaltinyje nerasta garso takelių.',
  langMissingHint: 'Nenustatyta – parinkite',

  // Subtitles & Chapters tab
  subtitlesTitle: 'Subtitrų takeliai (viršutinis pažymėtas takelis = Default)',
  addExternalSub: 'Pridėti išorinius (.srt / .ass)',
  selectAll: 'Pažymėti visus',
  deselectAll: 'Atžymėti visus',
  subFormat: 'Formatas',
  subForced: 'Forced',
  noSubtitles: 'Šaltinyje nerasta subtitrų takelių. Galite pridėti išorinį .srt arba .ass failą.',
  chaptersTitle: 'Skyriai (Chapters)',
  copyChapters: 'Perkelti skyrius (Copy Chapters) į išvesties failą',
  detectedChapters: 'Aptikti skyriai',
  noChapters: 'Šaltinyje skyrių nerasta.',

  // HDR tab
  hdrSourceTitle: 'Automatinė šaltinio HDR analizė (ffprobe)',
  hdrFormat: 'HDR formatas',
  colorSpace: 'Spalvų erdvė / Perdavimas',
  masteringDisplay: 'Mastering Display',
  maxCllFall: 'MaxCLL / MaxFALL',
  hdrActionTitle: 'HDR apdorojimo režimas',
  keepHdr: 'Išsaugoti HDR (Keep HDR)',
  keepHdrDesc: 'Perduoda statinius HDR10 metaduomenis bei automatiškai ištraukia ir grąžina Dolby Vision RPU (dovi_tool) ir HDR10+ JSON (hdr10plus_tool) į SVT-AV1-Tritium.',
  toneMapSdr: 'Konvertuoti į SDR Rec.709 (Tone Map)',
  toneMapSdrDesc: 'Aukštos kokybės HDR → SDR konvertavimas naudojant libplacebo arba zscale su pasirinktu tone-mapping algoritmu.',
  preserveStaticHdr10: 'Perduoti statinius HDR10 metaduomenis (Mastering Display / MaxCLL)',
  preserveDvRpu: 'Automatiškai ištraukti ir įdėti Dolby Vision RPU (dovi_tool)',
  preserveHdr10Plus: 'Automatiškai ištraukti ir įdėti HDR10+ JSON (hdr10plus_tool)',
  toneMapEngine: 'Tone Mapping variklis',
  toneMapAlgo: 'Algoritmas',
  targetPeakNits: 'Tikslinis ryškumas (nits)',
  keepSdr: 'Išsaugoti SDR (Keep SDR)',
  keepSdrDesc: 'Palieka originalią Rec.709 SDR spalvų erdvę ir gamą be jokių tonų keitimų.',
  convertToHdr: 'Konvertuoti į HDR (SDR → HDR10)',
  convertToHdrDesc:
    'Tikras 10-bit 3D LUT rekonstravimas (ITU-R BT.2408 / ACES / Reinhard) su odos tonų apsauga, BT.2020 matrica, tikru ST 2084 PQ / HLG kodavimu ir HDR10 metaduomenimis.',
  sdr2hdrPresetNatural: 'Natūralus (BT.2408)',
  sdr2hdrPresetCinema: 'Kinas (ACES)',
  sdr2hdrPresetVivid: 'Ryškus (1500 nits)',
  sdr2hdrPresetHlg: 'HLG TV (BT.2100)',
  sdr2hdrCurve: 'Inversinė kreivė',
  sdr2hdrTransfer: 'HDR standartas',
  sdr2hdrPeakNits: 'Maks. ryškumas (Peak nits)',
  sdr2hdrDiffuseWhite: 'Baltas fonas (Diffuse nits)',
  sdr2hdrSkinProtection: 'Odos tonų apsauga',
  sdr2hdrGamutBoost: 'Spalvų gamuto plėtimas',
  sdr2hdrBloom: 'Šviesių atspindžių (Bloom)',
  sdr2hdrShadowLift: 'Šešėlių pakėlimas',
  sdr2hdrLivePreview: 'Gyva SDR → HDR peržiūra (sRGB erdvėje be BT.2020 išblukimo)',
  sdr2hdrPipelineNote:
    'Eksportui generuojama 10-bit 33³ tetraedrinė 3D LUT (Rec.709 → BT.2020 + tikra ST 2084 PQ / HLG OETF) ir įrašomos oficialios BT.2020 / PQ / MaxCLL / Mastering Display žymės (PotPlayer, VLC, TV, YouTube).',
  sdr2hdrOriginalLabel: 'Originalus SDR',
  sdr2hdrPreviewBadge: 'SDR → HDR',

  // Queue tab
  queueTitle: 'Kodavimo eilė (Queue)',
  queueHint: 'Atžymėjus varnelę klipas bus praleistas vykdant eilę. Naudokite rodykles tvarkai keisti.',
  queueEmpty: 'Eilė tuščia. Sukonfigūruokite failą ir paspauskite „Pridėti į eilę“.',
  removeCompleted: 'Išvalyti baigtus',
  clearQueue: 'Išvalyti visą eilę',
  retryFailed: 'Pratęsti klaidas',
  requeueJob: 'Kartoti',
  statusPending: 'Laukiama',
  statusSkipped: 'Praleidžiama',
  statusRunning: 'Koduojama',
  statusPaused: 'Pristabdyta',
  statusCompleted: 'Baigta',
  statusError: 'Klaida',
  statusCancelled: 'Atšaukta',
  oversizedGuardLabel: 'Jei viršija dydį:',
  oversizedWarn: 'Tik įspėti',
  oversizedPause: 'Pristabdyti',
  oversizedPauseHibernate: 'Pristabdyti ir užmigdyti (Hibernate)',
  estSizePrefix: 'Prog.',
  oversizedBadge: 'Viršija dydį',
  sizeNearLimitBadge: 'Artėja prie ribos',
  redoVideoBtn: 'Perdaryti tik video',
  redoVideoTitle: 'Perdaryti tik video (išsaugant garsą)',
  redoVideoSubtitle: 'Išvalo tik vaizdo segmentus ir koduoja video iš naujo su pakoreguotais nustatymais. Jau užkoduoti garso takeliai ir HDR metaduomenys bus panaudoti iš karto be pakartotinio kodavimo.',
  redoVideoKeptAudio: 'Išsaugomi jau užkoduoti garso takeliai:',
  redoVideoKeptStreams: 'Garso takeliai, subtitrai ir skyriai lieka nepakeisti.',
  redoVideoSourceVsEst: 'Šaltinis / Ankstesnė prognozė',
  redoVideoUseCurrentTab: 'Paimti nustatymus iš „Video“ skilties',
  redoVideoStartBtn: 'Perdaryti tik video ir paleisti',
  redoVideoSavePausedBtn: 'Išsaugoti ir palikti pauzėje',
  redoVideoCrfNudgeHint: 'Greitas CRF padidinimas mažesniam failui:',
  cachedAudioBadge: 'garsas išsaugotas',
  colProgress: 'Progresas',
  colStatus: 'Būsena',
  chunksLabel: 'Segmentai',
  externalSubBadge: 'Išorinis',

  // Tools tab
  toolsTitle: 'Vietiniai įrankiai (./tools/ — be sisteminio PATH)',
  toolsSubtitle: 'Programa naudoja tik vietinį ./tools/ aplanką ir saugų ASCII ./temp/ aplanką. Atnaujinkite trūkstamus įrankius 1 paspaudimu iš oficialių GitHub Releases.',
  toolColName: 'Įrankis',
  toolColPath: 'Failo kelias',
  toolColVersion: 'Versija / Šaltinis',
  toolColAction: 'Veiksmas',
  checkTools: 'Tikrinti įrankius',
  updateAllTools: 'Atsisiųsti / Atnaujinti visus',
  installUpdate: 'Įdiegti / Atnaujinti',
  installed: 'Paruošta',
  missing: 'Trūksta',
  downloading: 'Siunčiama...',
  extracting: 'Išskleidžiama...',
  setupBannerTitle: 'Pirmasis paleidimas — įdiekite FFmpeg ir FFprobe',
  setupBannerDesc: 'Vietiniame ./tools/ aplanke (ir jo poaplankiuose) trūksta FFmpeg arba FFprobe. Įdiekite juos 1 paspaudimu, o baigus programa automatiškai pereis į failų įkėlimo langą. Kiti įrankiai (SVT-AV1-Tritium, MKVToolNix, dovi_tool, hdr10plus_tool) yra neprivalomi ir gali būti įdiegti bet kada.',
  setupInstallAndContinue: 'Įdiegti reikiamus įrankius ir tęsti',
  setupInstallingWait: 'Diegiami įrankiai... Baigus automatiškai pereisime į Failų langą.',
  setupContinueToFiles: 'Pereiti į Failus →',

  // Log tab
  logTitle: 'Klaidų ir vykdymo žurnalas (logs/muted_noise_log.txt)',
  logAll: 'Visi',
  logErrors: 'Klaidos',
  logCommands: 'Komandos',
  copyLog: 'Kopijuoti',
  clearLog: 'Išvalyti',

  // Bottom Bar, 2-Tier Progress & Power
  startEncoding: 'Pradėti kodavimą',
  pauseEncoding: 'Pristabdyti',
  pauseAndHibernate: 'Pristabdyti ir Hibernate',
  resumeEncoding: 'Pratęsti',
  stopEncoding: 'Sustabdyti',
  addToQueue: 'Pridėti į eilę',
  ready: 'Paruošta',
  overallProgressLabel: 'Bendras progresas',
  activeTaskLabel: 'Vykdoma veikla',
  segmentsLabel: 'seg.',
  preventSleep: 'Neleisti užmigti',
  afterQueue: 'Baigus eilę:',
  powerNone: 'Nieko nedaryti',
  powerSleep: 'Užmigdyti (Sleep)',
  powerHibernate: 'Hibernuoti (Hibernate)',
  powerHibernateShort: 'Hibernate',
  powerShutdown: 'Išjungti kompiuterį',
  powerCountdownTitle: 'Sistemos energijos veiksmas',
  powerCountdownDescSleep: 'Kompiuteris bus užmigdytas (Sleep) po',
  powerCountdownDescHibernate: 'Kodavimas saugiai pristabdytas (segmentai išsaugoti). Kompiuteris bus hibernuotas po',
  powerCountdownDescShutdown: 'Kompiuteris bus išjungtas po',
  powerExecuteNow: 'Vykdyti dabar',
  powerHibernateNow: 'Hibernuoti dabar',
  cancelAction: 'Atšaukti',
  seconds: 'sek.',

  // Close-Window Dialog & System Tray
  closeDialogTitle: 'Uždaryti programą?',
  closeDialogDescActive: 'Šiuo metu vyksta kodavimas. Pasirinkite, ką daryti su aktyvia sesija:',
  closeDialogDescIdle: 'Pasirinkite, ar norite visiškai išjungti programą, ar paslėpti ją fone:',
  closeActionStopExit: 'Baigti kodavimą ir uždaryti',
  closeActionStopExitIdle: 'Uždaryti programą',
  closeActionStopExitHint: 'Saugiai sustabdo procesus, išsaugo užbaigtus segmentus ir išjungia programą',
  closeActionTray: 'Nuleisti į dėklą',
  closeActionTrayHint: 'Paslepia langą prie laikrodžio (System Tray), kodavimas tęsiasi fone',
  closeActionTaskbar: 'Nuleisti į užduočių juostą',
  closeActionTaskbarHint: 'Sumažina langą į apatinę Windows užduočių juostą',

  // Batch Preset (.json) Export / Import
  presetsBtn: 'Šablonai (.json)',
  presetsTitle: 'Paketinių nustatymų šablonai (.json)',
  presetsSubtitle: 'Eksportuokite dabartinę video, garso, HDR ir filtrų konfigūraciją į .json failą arba įkelkite vėlesniam pakartotiniam naudojimui.',
  presetNameLabel: 'Šablono pavadinimas',
  presetNamePlaceholder: 'pvz., 4K_HDR_SVT-AV1_Opus',
  presetDescPlaceholder: 'Trumpas aprašymas (nebūtina)',
  presetExportBtn: 'Eksportuoti .json',
  presetSaveQuickBtn: 'Išsaugoti greitam sąrašui',
  presetImportBtn: 'Įkelti .json...',
  presetDropHint: 'Taip pat galite tiesiog numesti .json šablono failą bet kur programos lange.',
  presetAutoApplyLabel: 'Automatiškai pritaikyti šabloną kiekvienam naujai įkeltam failui (Batch)',
  presetActiveBadge: 'Aktyvus šablonas',
  presetClearActive: 'Atjungti',
  presetSavedListTitle: 'Greito įkėlimo šablonai',
  presetSavedEmpty: 'Dar nėra išsaugotų šablonų. Eksportuokite arba įkelkite .json failą.',
  presetApplyBtn: 'Pritaikyti',
  presetAppliedToast: 'Pritaikytas šablonas',
  presetExportedToast: 'Eksportuota į',
  presetSavedToast: 'Išsaugota sąraše',
  presetInvalidFile: 'Netinkamas šablono JSON failas',
};

export type TranslationDictionary = typeof ltBase;

const enBase: TranslationDictionary = {
  appTitle: 'Muted Noise Media Encoder',
  backendOfflineBanner: 'Local encoding engine is unreachable. Start the application and click "Retry Connection".',
  retryConnectionBtn: 'Retry Connection',
  connectingLocal: 'Connecting to local engine...',
  localConnectFailed: 'Could not reach local engine (/api/health).',
  tabFiles: 'Files',
  tabVideo: 'Video',
  tabAudio: 'Audio',
  tabSubtitles: 'Subtitles',
  tabHdr: 'HDR',
  tabQueue: 'Queue',
  tabTools: 'Tools',
  tabLog: 'Log',

  langSearchPlaceholder: 'Search language (code, name)...',
  langAutoBtn: 'Auto',
  langSortSmart: 'Smart',
  langSortRegion: 'Region',
  langSortAz: 'A–Z',
  langNoResults: 'No languages found',
  langRegionBalticEastEu: 'Baltic & Eastern Europe',
  langRegionNorthWestEu: 'Northern & Western Europe',
  langRegionCentralSouthEu: 'Central & Southern Europe',
  langRegionEurasiaCaucasus: 'Eurasia & Caucasus',
  langRegionAsiaPacific: 'Asia & Pacific',
  langRegionMenaAfrica: 'Middle East & Africa',

  inputLabel: 'Input',
  outputLabel: 'Output',
  browse: 'Browse...',
  containerLabel: 'Container',
  inputInfoTitle: 'Input Video Information:',
  plannedOutputTitle: 'Planned Output Video Information:',
  resolution: 'Resolution',
  videoCodec: 'Video Codec',
  audioCodecs: 'Audio Track(s)',
  hdrBitDepth: 'HDR / Color',
  subtitlesChapters: 'Subtitles / Chapters',
  scanType: 'Scan Type',
  progressive: 'Progressive',
  interlaced: 'Interlaced',
  noFileSelected: 'N/A',
  plannedTag: 'Planned',
  localFilePathPlaceholder: 'Enter full local file path (e.g. D:\\Video\\movie.mkv) or drop a file anywhere in the window',
  analyzePath: 'Analyze',
  dropzoneTitle: 'Drop video or subtitle file here',
  dropzoneSubtitle: 'Release anywhere in the app window · MKV, MP4, MOV, AVI, TS, WebM, SRT, ASS',
  dropzoneLocating: 'Locating file on disk...',
  dropzonePathHidden: 'Your browser hides full disk paths for security and the file could not be auto-located. Click "Browse..." or paste the path (Shift + Right Click → Copy as path).',

  previewAreaEmpty: 'Select an input file to preview',
  filtersTitle: 'Filters',
  deinterlace: 'Deinterlace',
  deintNone: 'None',
  deintYadifNormal: 'YADIF Normal (1x fps)',
  deintYadifBob: 'YADIF Bob (2x fps)',
  deintBwdif: 'BWDIF (Recommended)',
  deintW3fdif: 'W3FDIF Complex',
  flip: 'Flip',
  flipNone: 'None',
  flipH: 'Horizontal (H)',
  flipV: 'Vertical (V)',
  flipBoth: 'Both (H + V)',
  rotate: 'Rotate',
  rotateNone: 'None (0°)',
  rotate90cw: '90° Clockwise (CW)',
  rotate90ccw: '90° Counter-CW (CCW)',
  rotate180: '180°',
  resize: 'Resize',
  resizeOriginal: 'Original Resolution',
  resizeCustom: 'Custom',
  width: 'Width',
  height: 'Height',
  cropTitle: 'Crop (pixels from edge):',
  autocrop: 'Autocrop',
  autocropRunning: 'Analyzing...',
  autocropNoBars: 'No black bars detected (0 px).',
  undoAutocrop: 'Undo Autocrop',
  resetCrop: 'Reset (0)',
  left: 'Left',
  right: 'Right',
  top: 'Top',
  bottom: 'Bottom',
  deintPreviewActive: 'Deinterlace preview active',
  interlacedWarning: 'Interlaced combing detected',
  previewFrameTime: 'Frame',
  previewFfmpegError: 'Could not extract frame via ./tools/ffmpeg — verify FFmpeg is installed in the Tools tab and the file path exists.',

  videoEngineTitle: 'Video Codec & Community Quality Profiles',
  codecLabel: 'Video Codec',
  videoCodecNone: 'None (Audio Only)',
  audioOnlyTag: 'Audio Only',
  audioOnlyVideoNotice:
    'Video stream disabled — only audio tracks will be transcoded or extracted. The output extension (OPUS, M4A, MP3, FLAC, WAV, MKA) automatically matches the selected audio codec.',
  audioOnlyInputNotice:
    'Audio-only file loaded — automatically switched to "None (Audio Only)" mode.',
  audioOnlyPreviewLabel: 'Audio-only mode · no video preview',
  resetOptimal: 'Reset Optimal Defaults',
  communityOptimalLabel: 'Community optimal baseline',
  tritiumSection: 'SVT-AV1-Tritium Parameters',
  templateLabel: 'Quality Template',
  tplSmallFile: 'Small File',
  tplGoodQuality: 'Good Quality',
  tplBalancedHq: 'Balanced HQ',
  tplGrainyFilm: 'Grainy Film',
  tplAnimation: 'Animation',
  tplCustom: 'Custom',
  presetLabel: 'Speed (Preset)',
  crfLabel: 'Quality (CRF)',
  passesLabel: 'Passes',
  tuneLabel: 'Tune',
  lookaheadLabel: 'Lookahead (-1=auto)',
  fastDecodeLabel: 'Fast Decode',
  keyintLabel: 'Keyint (-1=auto)',
  varianceBoost: 'Variance Boost',
  varianceStrength: 'Strength (1-4)',
  varianceOctile: 'Octile (1-8)',
  varianceCurve: 'Curve (0-3, 3=HDR)',
  filmGrain: 'Film Grain',
  adaptiveFilmGrain: 'Adaptive Film Grain',
  sharpness: 'Sharpness (-7..7)',
  sharpTx: 'Sharp-TX',
  acBias: 'AC-Bias',
  enableQm: 'Quantization Matrices (QM)',
  qmMin: 'QM Min',
  extraParams: 'Extra Parameters (CLI)',
  bitDepth: 'Bit Depth',
  profile: 'Profile',
  rateControlLabel: 'Rate Control',
  rateControlCrf: 'Quality (CRF)',
  rateControlTargetSize: 'Target File Size (VBR)',
  targetSizeLabel: 'Target File Size',
  targetSizeModeFixed: 'Fixed (MB/GB)',
  targetSizeModePercent: '% of Source',
  targetSizeUnitLabel: 'Unit',
  targetSizePresetsLabel: 'Quick Presets',
  targetSizeOfSource: 'of source',
  targetSizeBudgetVideo: 'Video',
  targetSizeBudgetAudio: 'Audio',
  targetSizeBudgetOverhead: 'Overhead',
  targetSizeAudioExceeds: 'Selected audio tracks exceed the target file size — video bitrate clamped to 100 kbps.',
  targetSizeLoadFileHint: 'Load an input file to calculate exact video bitrate from duration and audio tracks.',

  segmentationSection: 'Segmentation & Recovery (FFmpeg + Tritium)',
  segmentationToggleOn: 'Segmentation ON',
  workers: 'Workers',
  chunkDurationLabel: 'Target Chunk Length',
  chunkDuration30: '30 sec (frequent checkpoints)',
  chunkDuration60: '60 sec (Recommended)',
  chunkDuration120: '120 sec (long movies)',
  chunkDuration180: '180 sec (large chunks)',
  enableAutoResume: 'Auto-resume from completed chunks (Checkpoint)',
  segmentationHint: 'Splits on clean source keyframes (0 GB intermediate video). Every completed chunk is saved atomically to disk so pause/crash resumes without losing work.',
  segmentationHdrNote: 'Dolby Vision RPU and HDR10+ metadata are sliced with frame accuracy for every chunk.',
  cliPreview: 'Generated Command',

  audioTitle: 'Audio Tracks (topmost enabled track = Default)',
  audioHint: 'Each track can be encoded independently in parallel. Default codec is Opus (libopus) preserving 7.1, 5.1, or 2.0 channel layouts.',
  trackDefault: 'Default',
  trackOrder: 'Order',
  trackLanguage: 'Language',
  trackCodec: 'Codec',
  trackChannels: 'Channels',
  trackBitrate: 'Bitrate',
  trackTitle: 'Title',
  channelsAuto: 'Match Source',
  noAudioTracks: 'No audio tracks detected in source.',
  langMissingHint: 'Undefined – select',

  subtitlesTitle: 'Subtitle Tracks (topmost enabled track = Default)',
  addExternalSub: 'Add External (.srt / .ass)',
  selectAll: 'Select All',
  deselectAll: 'Deselect All',
  subFormat: 'Format',
  subForced: 'Forced',
  noSubtitles: 'No subtitle tracks found in source. You can attach an external .srt or .ass file.',
  chaptersTitle: 'Chapters',
  copyChapters: 'Copy Chapters to output file',
  detectedChapters: 'Detected chapters',
  noChapters: 'No chapters found in source.',

  hdrSourceTitle: 'Automatic Source HDR Analysis (ffprobe)',
  hdrFormat: 'HDR Format',
  colorSpace: 'Color Space / Transfer',
  masteringDisplay: 'Mastering Display',
  maxCllFall: 'MaxCLL / MaxFALL',
  hdrActionTitle: 'HDR Processing Mode',
  keepHdr: 'Keep HDR',
  keepHdrDesc: 'Passes static HDR10 metadata and automatically extracts & re-injects Dolby Vision RPU (dovi_tool) and HDR10+ JSON (hdr10plus_tool) via SVT-AV1-Tritium.',
  toneMapSdr: 'Tone Map to SDR Rec.709',
  toneMapSdrDesc: 'High-quality HDR to SDR Rec.709 conversion using libplacebo or zscale with selectable tone-mapping curve.',
  preserveStaticHdr10: 'Pass static HDR10 metadata (Mastering Display / MaxCLL)',
  preserveDvRpu: 'Auto extract & inject Dolby Vision RPU (dovi_tool)',
  preserveHdr10Plus: 'Auto extract & inject HDR10+ JSON (hdr10plus_tool)',
  toneMapEngine: 'Tone Mapping Engine',
  toneMapAlgo: 'Algorithm',
  targetPeakNits: 'Target Peak (nits)',
  keepSdr: 'Keep SDR',
  keepSdrDesc: 'Keeps the original Rec.709 SDR color space and gamma untouched.',
  convertToHdr: 'Convert to HDR (SDR → HDR10)',
  convertToHdrDesc:
    'True 10-bit 3D LUT reconstruction (ITU-R BT.2408 / ACES / Reinhard) with CIE skin-tone protection, BT.2020 matrix, true ST 2084 PQ / HLG encoding, and HDR10 metadata.',
  sdr2hdrPresetNatural: 'Natural (BT.2408)',
  sdr2hdrPresetCinema: 'Cinema (ACES)',
  sdr2hdrPresetVivid: 'Vivid (1500 nits)',
  sdr2hdrPresetHlg: 'HLG TV (BT.2100)',
  sdr2hdrCurve: 'Inverse Curve',
  sdr2hdrTransfer: 'HDR Transfer',
  sdr2hdrPeakNits: 'Peak Luminance (nits)',
  sdr2hdrDiffuseWhite: 'Diffuse White (nits)',
  sdr2hdrSkinProtection: 'Skin-Tone Protection',
  sdr2hdrGamutBoost: 'Gamut Expansion',
  sdr2hdrBloom: 'Specular Bloom',
  sdr2hdrShadowLift: 'Shadow Lift',
  sdr2hdrLivePreview: 'Live SDR → HDR preview (Rec.709 sRGB safe, no BT.2020 washout)',
  sdr2hdrPipelineNote:
    'Export generates a 10-bit 33³ tetrahedral 3D LUT (Rec.709 → BT.2020 + exact ST 2084 PQ / HLG OETF) and writes official BT.2020 / PQ / MaxCLL / Mastering Display tags (PotPlayer, VLC, TV, YouTube).',
  sdr2hdrOriginalLabel: 'Original SDR',
  sdr2hdrPreviewBadge: 'SDR → HDR',

  queueTitle: 'Encoding Queue',
  queueHint: 'Uncheck a job to skip it during queue execution. Use arrows to change encoding order.',
  queueEmpty: 'Queue is empty. Configure a file and click "Add to Queue".',
  removeCompleted: 'Clear Completed',
  clearQueue: 'Clear All',
  retryFailed: 'Retry Failed',
  requeueJob: 'Retry',
  statusPending: 'Pending',
  statusSkipped: 'Skipped',
  statusRunning: 'Encoding',
  statusPaused: 'Paused',
  statusCompleted: 'Completed',
  statusError: 'Error',
  statusCancelled: 'Cancelled',
  oversizedGuardLabel: 'If oversized:',
  oversizedWarn: 'Warn Only',
  oversizedPause: 'Pause',
  oversizedPauseHibernate: 'Pause & Hibernate',
  estSizePrefix: 'Est.',
  oversizedBadge: 'Oversized',
  sizeNearLimitBadge: 'Near Limit',
  redoVideoBtn: 'Redo Video',
  redoVideoTitle: 'Redo Video Only (Keep Audio & Metadata)',
  redoVideoSubtitle: 'Clears only video chunks and re-encodes video with updated settings. Already-encoded audio tracks, Dolby Vision RPU / HDR10+ metadata, and subtitles are preserved and reused instantly.',
  redoVideoKeptAudio: 'Preserving already-encoded audio track(s):',
  redoVideoKeptStreams: 'Audio tracks, subtitles, and chapters stay intact.',
  redoVideoSourceVsEst: 'Source / Previous Estimate',
  redoVideoUseCurrentTab: 'Use Current Video Tab Settings',
  redoVideoStartBtn: 'Redo Video Only & Start',
  redoVideoSavePausedBtn: 'Save & Keep Paused',
  redoVideoCrfNudgeHint: 'Quick CRF bump for smaller output:',
  cachedAudioBadge: 'audio cached',
  colProgress: 'Progress',
  colStatus: 'Status',
  chunksLabel: 'Chunks',
  externalSubBadge: 'External',

  toolsTitle: 'Portable Tools (./tools/ — zero system PATH dependency)',
  toolsSubtitle: 'All binaries live inside ./tools/ with safe ASCII ./temp/ scratch folders. Install or update missing tools in 1 click from GitHub Releases.',
  toolColName: 'Tool',
  toolColPath: 'Binary Path',
  toolColVersion: 'Version / Source',
  toolColAction: 'Action',
  checkTools: 'Verify Tools',
  updateAllTools: 'Download / Update All',
  installUpdate: 'Install / Update',
  installed: 'Ready',
  missing: 'Missing',
  downloading: 'Downloading...',
  extracting: 'Extracting...',
  setupBannerTitle: 'First-Run Setup — Install FFmpeg & FFprobe',
  setupBannerDesc: 'FFmpeg or FFprobe is missing in ./tools/ (and its subfolders). Install them in one click to unlock file analysis, Autocrop, and encoding. Optional tools (SVT-AV1-Tritium, MKVToolNix, dovi_tool, hdr10plus_tool) can be installed anytime.',
  setupInstallAndContinue: 'Install Required Tools & Continue',
  setupInstallingWait: 'Installing tools... Will automatically open Files when finished.',
  setupContinueToFiles: 'Continue to Files →',

  logTitle: 'Execution & Error Log (logs/muted_noise_log.txt)',
  logAll: 'All',
  logErrors: 'Errors',
  logCommands: 'Commands',
  copyLog: 'Copy',
  clearLog: 'Clear',

  startEncoding: 'Start Encoding',
  pauseEncoding: 'Pause',
  pauseAndHibernate: 'Pause & Hibernate',
  resumeEncoding: 'Resume',
  stopEncoding: 'Stop',
  addToQueue: 'Add to Queue',
  ready: 'Ready',
  overallProgressLabel: 'Overall Progress',
  activeTaskLabel: 'Active Task',
  segmentsLabel: 'seg.',
  preventSleep: 'Prevent Sleep',
  afterQueue: 'After queue:',
  powerNone: 'Do Nothing',
  powerSleep: 'Sleep PC',
  powerHibernate: 'Hibernate PC',
  powerHibernateShort: 'Hibernate',
  powerShutdown: 'Shut Down PC',
  powerCountdownTitle: 'System Power Action',
  powerCountdownDescSleep: 'System will enter Sleep mode in',
  powerCountdownDescHibernate: 'Encoding safely paused (checkpoints saved). System will Hibernate in',
  powerCountdownDescShutdown: 'System will Shut Down in',
  powerExecuteNow: 'Execute Now',
  powerHibernateNow: 'Hibernate Now',
  cancelAction: 'Cancel',
  seconds: 'sec.',

  closeDialogTitle: 'Close Application?',
  closeDialogDescActive: 'Encoding is currently in progress. Choose how to handle the active session:',
  closeDialogDescIdle: 'Choose whether to exit completely or keep the app in the background:',
  closeActionStopExit: 'Stop Encoding & Exit',
  closeActionStopExitIdle: 'Exit Application',
  closeActionStopExitHint: 'Safely stops active workers, saves completed checkpoints, and exits',
  closeActionTray: 'Minimize to System Tray',
  closeActionTrayHint: 'Hides the window near the clock while encoding continues in the background',
  closeActionTaskbar: 'Minimize to Taskbar',
  closeActionTaskbarHint: 'Minimizes the window to the Windows taskbar',

  presetsBtn: 'Presets (.json)',
  presetsTitle: 'Reusable Batch Presets (.json)',
  presetsSubtitle: 'Export your current video, audio, HDR, and filter settings to a portable .json preset file or load one anytime.',
  presetNameLabel: 'Preset Name',
  presetNamePlaceholder: 'e.g. 4K_HDR_SVT-AV1_Opus',
  presetDescPlaceholder: 'Short note (optional)',
  presetExportBtn: 'Export .json',
  presetSaveQuickBtn: 'Save to Quick List',
  presetImportBtn: 'Load .json...',
  presetDropHint: 'Tip: You can also drag & drop any .json preset file anywhere onto the window.',
  presetAutoApplyLabel: 'Auto-apply active preset to newly loaded files (Batch mode)',
  presetActiveBadge: 'Active preset',
  presetClearActive: 'Clear',
  presetSavedListTitle: 'Quick-Load Presets',
  presetSavedEmpty: 'No saved presets yet. Export your current configuration or load a .json file.',
  presetApplyBtn: 'Apply',
  presetAppliedToast: 'Applied preset',
  presetExportedToast: 'Exported to',
  presetSavedToast: 'Saved to quick list',
  presetInvalidFile: 'Invalid preset JSON file',
};

const makeLang = (overrides: Partial<TranslationDictionary>): TranslationDictionary => ({
  ...enBase,
  ...overrides,
});

export const translations: Record<Language, TranslationDictionary> = {
  lt: ltBase,
  en: enBase,
  lv: makeLang({
    tabFiles: 'Faili', tabVideo: 'Video', tabAudio: 'Audio', tabSubtitles: 'Subtitri', tabHdr: 'HDR', tabQueue: 'Rinda', tabTools: 'Rīki', tabLog: 'Žurnāls',
    inputLabel: 'Ievade', outputLabel: 'Izvade', browse: 'Pārlūkot...', containerLabel: 'Konteiners',
    filtersTitle: 'Filtri', flip: 'Apvērst', rotate: 'Pagriezt', resize: 'Izmērs', undoAutocrop: 'Atcelt Autocrop', resetCrop: 'Atiestatīt (0)', left: 'Kreisā', right: 'Labā', top: 'Augša', bottom: 'Apakša',
    startEncoding: 'Sākt kodēšanu', pauseEncoding: 'Pauze', pauseAndHibernate: 'Pauze un hibernācija', resumeEncoding: 'Turpināt', stopEncoding: 'Apturēt', addToQueue: 'Pievienot rindai', ready: 'Gatavs',
    overallProgressLabel: 'Kopējais progress', activeTaskLabel: 'Aktīvā darbība',
    tplSmallFile: 'Mazs fails', tplGoodQuality: 'Laba kvalitāte', tplBalancedHq: 'Sabalansēta HQ', tplGrainyFilm: 'Graudainai filmai', tplAnimation: 'Animācijai', tplCustom: 'Pielāgots',
    rateControlLabel: 'Bitreita režīms', rateControlCrf: 'Kvalitāte (CRF)', rateControlTargetSize: 'Mērķa faila izmērs (VBR)', targetSizeLabel: 'Mērķa izmērs', targetSizeModeFixed: 'Fiksēts (MB/GB)', targetSizeModePercent: '% no avota', targetSizePresetsLabel: 'Ātrie iestatījumi', targetSizeOfSource: 'no avota', targetSizeBudgetVideo: 'Video', targetSizeBudgetAudio: 'Audio', targetSizeBudgetOverhead: 'Konteineris',
    oversizedGuardLabel: 'Ja pārsniedz izmēru:', oversizedWarn: 'Tikai brīdināt', oversizedPause: 'Pauzēt', oversizedPauseHibernate: 'Pauze un hibernācija', estSizePrefix: 'Prog.',
    redoVideoBtn: 'Pārtaisīt tikai video', redoVideoTitle: 'Pārtaisīt tikai video (saglabājot audio)', redoVideoStartBtn: 'Pārtaisīt video un sākt', redoVideoSavePausedBtn: 'Saglabāt un atstāt pauzē', redoVideoUseCurrentTab: 'Izmantot Video cilnes iestatījumus', cachedAudioBadge: 'audio saglabāts',
    colProgress: 'Progress', colStatus: 'Statuss', chunksLabel: 'Segmenti', toolColName: 'Rīks', toolColPath: 'Ceļš', toolColVersion: 'Versija / Avots', toolColAction: 'Darbība', externalSubBadge: 'Ārējs',
    statusPending: 'Gaida', statusSkipped: 'Izlaists', statusRunning: 'Kodē', statusPaused: 'Pauzēts', statusCompleted: 'Pabeigts', statusError: 'Kļūda', statusCancelled: 'Atcelts', removeCompleted: 'Notīrīt pabeigtos', clearQueue: 'Notīrīt visu', retryFailed: 'Atkārtot kļūdas', requeueJob: 'Atkārtot', presetsBtn: 'Šabloni (.json)',
    powerNone: 'Neko nedarīt', powerSleep: 'Miega režīms', powerHibernate: 'Hibernēt datoru', powerHibernateShort: 'Hibernēt', powerShutdown: 'Izslēgt datoru', powerExecuteNow: 'Izpildīt tagad', powerHibernateNow: 'Hibernēt tagad', powerCountdownTitle: 'Sistēmas barošanas darbība',
    closeDialogTitle: 'Aizvērt lietotni?', closeActionStopExit: 'Apturēt kodēšanu un aizvērt', closeActionTray: 'Minimizēt uz tekni (Tray)', closeActionTaskbar: 'Minimizēt uz uzdevumjoslu', cancelAction: 'Atcelt',
    preventSleep: 'Neļaut iemigt', afterQueue: 'Pēc rindas:', langSearchPlaceholder: 'Meklēt valodu...', langSortSmart: 'Gudri', langSortRegion: 'Reģions',
  }),
  et: makeLang({
    tabFiles: 'Failid', tabVideo: 'Video', tabAudio: 'Heli', tabSubtitles: 'Subtiitrid', tabHdr: 'HDR', tabQueue: 'Järjekord', tabTools: 'Tööriistad', tabLog: 'Logi',
    inputLabel: 'Sisend', outputLabel: 'Väljund', browse: 'Sirvi...', containerLabel: 'Konteiner',
    filtersTitle: 'Filtrid', flip: 'Pööra ümber', rotate: 'Pööra', resize: 'Suurus', undoAutocrop: 'Võta Autocrop tagasi', resetCrop: 'Lähtesta (0)', left: 'Vasak', right: 'Parem', top: 'Ülemine', bottom: 'Alumine',
    startEncoding: 'Alusta kodeerimist', pauseEncoding: 'Paus', pauseAndHibernate: 'Paus ja talveuni', resumeEncoding: 'Jätka', stopEncoding: 'Peata', addToQueue: 'Lisa järjekorda', ready: 'Valmis',
    overallProgressLabel: 'Üldine edenemine', activeTaskLabel: 'Aktiivne tegevus',
    tplSmallFile: 'Väike fail', tplGoodQuality: 'Hea kvaliteet', tplBalancedHq: 'Tasakaalus HQ', tplGrainyFilm: 'Teraline film', tplAnimation: 'Animatsioon', tplCustom: 'Kohandatud',
    rateControlLabel: 'Bitikiiruse režiim', rateControlCrf: 'Kvaliteet (CRF)', rateControlTargetSize: 'Sihtfaili suurus (VBR)', targetSizeLabel: 'Sihtsuurus', targetSizeModeFixed: 'Fikseeritud (MB/GB)', targetSizeModePercent: '% allikast', targetSizePresetsLabel: 'Kiirvalikud', targetSizeOfSource: 'allikast', targetSizeBudgetVideo: 'Video', targetSizeBudgetAudio: 'Heli', targetSizeBudgetOverhead: 'Konteiner',
    oversizedGuardLabel: 'Kui liiga suur:', oversizedWarn: 'Ainult hoiata', oversizedPause: 'Paus', oversizedPauseHibernate: 'Paus ja talveuni', estSizePrefix: 'Hinn.',
    redoVideoBtn: 'Tee video uuesti', redoVideoTitle: 'Tee ainult video uuesti (säilita heli)', redoVideoStartBtn: 'Tee video uuesti ja alusta', redoVideoSavePausedBtn: 'Salvesta ja jäta pausile', redoVideoUseCurrentTab: 'Kasuta Video vahekaardi seadeid', cachedAudioBadge: 'heli salvestatud',
    colProgress: 'Edenemine', colStatus: 'Olek', chunksLabel: 'Segmendid', toolColName: 'Tööriist', toolColPath: 'Failitee', toolColVersion: 'Versioon / Allikas', toolColAction: 'Tegevus', externalSubBadge: 'Väline',
    statusPending: 'Ootel', statusSkipped: 'Vahele jäetud', statusRunning: 'Kodeerib', statusPaused: 'Pausil', statusCompleted: 'Valmis', statusError: 'Viga', statusCancelled: 'Tühistatud', removeCompleted: 'Eemalda valmis', clearQueue: 'Tühjenda kõik', retryFailed: 'Proovi uuesti', requeueJob: 'Korda', presetsBtn: 'Mallid (.json)',
    powerNone: 'Ära tee midagi', powerSleep: 'Unerežiim', powerHibernate: 'Talveuni', powerHibernateShort: 'Talveuni', powerShutdown: 'Lülita välja', powerExecuteNow: 'Käivita kohe', powerHibernateNow: 'Talveunne kohe', powerCountdownTitle: 'Süsteemi toite toiming',
    closeDialogTitle: 'Sulgeda rakendus?', closeActionStopExit: 'Peata kodeerimine ja sulge', closeActionTray: 'Peida süsteemisalve', closeActionTaskbar: 'Minimeeri tegumiribale', cancelAction: 'Tühista',
    preventSleep: 'Väldi uinumist', afterQueue: 'Pärast järjekorda:', langSearchPlaceholder: 'Otsi keelt...', langSortSmart: 'Nutikas', langSortRegion: 'Piirkond',
  }),
  pl: makeLang({
    tabFiles: 'Pliki', tabVideo: 'Wideo', tabAudio: 'Audio', tabSubtitles: 'Napisy', tabHdr: 'HDR', tabQueue: 'Kolejka', tabTools: 'Narzędzia', tabLog: 'Dziennik',
    inputLabel: 'Wejście', outputLabel: 'Wyjście', browse: 'Przeglądaj...', containerLabel: 'Kontener',
    filtersTitle: 'Filtry', flip: 'Odbij', rotate: 'Obróć', resize: 'Skaluj', undoAutocrop: 'Cofnij Autocrop', resetCrop: 'Resetuj (0)', left: 'Lewa', right: 'Prawa', top: 'Góra', bottom: 'Dół',
    startEncoding: 'Rozpocznij kodowanie', pauseEncoding: 'Pauza', pauseAndHibernate: 'Pauza i hibernacja', resumeEncoding: 'Wznów', stopEncoding: 'Zatrzymaj', addToQueue: 'Dodaj do kolejki', ready: 'Gotowy',
    overallProgressLabel: 'Ogólny postęp', activeTaskLabel: 'Bieżące zadanie',
    tplSmallFile: 'Mały plik', tplGoodQuality: 'Dobra jakość', tplBalancedHq: 'Zbalansowana HQ', tplGrainyFilm: 'Film z ziarnem', tplAnimation: 'Animacja', tplCustom: 'Własny',
    rateControlLabel: 'Kontrola przepływności', rateControlCrf: 'Jakość (CRF)', rateControlTargetSize: 'Docelowy rozmiar (VBR)', targetSizeLabel: 'Docelowy rozmiar', targetSizeModeFixed: 'Stały (MB/GB)', targetSizeModePercent: '% źródła', targetSizePresetsLabel: 'Szybkie presety', targetSizeOfSource: 'źródła', targetSizeBudgetVideo: 'Wideo', targetSizeBudgetAudio: 'Audio', targetSizeBudgetOverhead: 'Narzut',
    oversizedGuardLabel: 'Jeśli za duży:', oversizedWarn: 'Tylko ostrzegaj', oversizedPause: 'Wstrzymaj', oversizedPauseHibernate: 'Wstrzymaj i hibernuj', estSizePrefix: 'Szac.',
    redoVideoBtn: 'Powtórz wideo', redoVideoTitle: 'Powtórz tylko wideo (zachowaj audio)', redoVideoStartBtn: 'Powtórz wideo i uruchom', redoVideoSavePausedBtn: 'Zapisz i zostaw w pauzie', redoVideoUseCurrentTab: 'Użyj ustawień z zakładki Wideo', cachedAudioBadge: 'audio zachowane',
    colProgress: 'Postęp', colStatus: 'Status', chunksLabel: 'Segmenty', toolColName: 'Narzędzie', toolColPath: 'Ścieżka', toolColVersion: 'Wersja / Źródło', toolColAction: 'Akcja', externalSubBadge: 'Zewnętrzne',
    statusPending: 'Oczekuje', statusSkipped: 'Pominięto', statusRunning: 'Kodowanie', statusPaused: 'Wstrzymano', statusCompleted: 'Ukończono', statusError: 'Błąd', statusCancelled: 'Anulowano', removeCompleted: 'Usuń ukończone', clearQueue: 'Wyczyść wszystko', retryFailed: 'Ponów błędy', requeueJob: 'Ponów', presetsBtn: 'Szablony (.json)',
    powerNone: 'Nic nie rób', powerSleep: 'Uśpij komputer', powerHibernate: 'Hibernuj komputer', powerHibernateShort: 'Hibernuj', powerShutdown: 'Wyłącz komputer', powerExecuteNow: 'Wykonaj teraz', powerHibernateNow: 'Hibernuj teraz', powerCountdownTitle: 'Akcja zasilania systemu',
    closeDialogTitle: 'Zamknąć aplikację?', closeActionStopExit: 'Zatrzymaj kodowanie i zamknij', closeActionTray: 'Minimalizuj do zasobnika', closeActionTaskbar: 'Minimalizuj na pasek zadań', cancelAction: 'Anuluj',
    preventSleep: 'Nie usypiaj', afterQueue: 'Po kolejce:', langSearchPlaceholder: 'Szukaj języka...', langSortSmart: 'Inteligentne', langSortRegion: 'Region',
  }),
  uk: makeLang({
    tabFiles: 'Файли', tabVideo: 'Відео', tabAudio: 'Аудіо', tabSubtitles: 'Субтитри', tabHdr: 'HDR', tabQueue: 'Черга', tabTools: 'Інструменти', tabLog: 'Журнал',
    inputLabel: 'Вхід', outputLabel: 'Вихід', browse: 'Огляд...', containerLabel: 'Контейнер',
    filtersTitle: 'Фільтри', flip: 'Віддзеркалити', rotate: 'Повернути', resize: 'Розмір', undoAutocrop: 'Скасувати Autocrop', resetCrop: 'Скинути (0)', left: 'Ліворуч', right: 'Праворуч', top: 'Зверху', bottom: 'Знизу',
    startEncoding: 'Почати кодування', pauseEncoding: 'Пауза', pauseAndHibernate: 'Пауза і гібернація', resumeEncoding: 'Продовжити', stopEncoding: 'Зупинити', addToQueue: 'Додати до черги', ready: 'Готово',
    overallProgressLabel: 'Загальний прогрес', activeTaskLabel: 'Поточна дія',
    tplSmallFile: 'Малий файл', tplGoodQuality: 'Хороша якість', tplBalancedHq: 'Збалансована HQ', tplGrainyFilm: 'Зернисте кіно', tplAnimation: 'Анімація', tplCustom: 'Власний',
    rateControlLabel: 'Режим бітрейту', rateControlCrf: 'Якість (CRF)', rateControlTargetSize: 'Цільовий розмір (VBR)', targetSizeLabel: 'Цільовий розмір', targetSizeModeFixed: 'Фіксований (MB/GB)', targetSizeModePercent: '% від оригіналу', targetSizePresetsLabel: 'Швидкі пресети', targetSizeOfSource: 'від оригіналу', targetSizeBudgetVideo: 'Відео', targetSizeBudgetAudio: 'Аудіо', targetSizeBudgetOverhead: 'Контейнер',
    oversizedGuardLabel: 'Якщо завеликий:', oversizedWarn: 'Лише попередити', oversizedPause: 'Пауза', oversizedPauseHibernate: 'Пауза і гібернація', estSizePrefix: 'Прогн.',
    redoVideoBtn: 'Переробити відео', redoVideoTitle: 'Переробити лише відео (зберегти аудіо)', redoVideoStartBtn: 'Переробити відео і почати', redoVideoSavePausedBtn: 'Зберегти на паузі', redoVideoUseCurrentTab: 'Взяти з вкладки Відео', cachedAudioBadge: 'аудіо збережено',
    colProgress: 'Прогрес', colStatus: 'Статус', chunksLabel: 'Сегменти', toolColName: 'Інструмент', toolColPath: 'Шлях', toolColVersion: 'Версія / Джерело', toolColAction: 'Дія', externalSubBadge: 'Зовнішні',
    statusPending: 'Очікує', statusSkipped: 'Пропущено', statusRunning: 'Кодування', statusPaused: 'На паузі', statusCompleted: 'Завершено', statusError: 'Помилка', statusCancelled: 'Скасовано', removeCompleted: 'Очистити завершені', clearQueue: 'Очистити все', retryFailed: 'Повторити помилки', requeueJob: 'Повторити', presetsBtn: 'Шаблони (.json)',
    powerNone: 'Нічого не робити', powerSleep: 'Сон', powerHibernate: 'Гібернація', powerHibernateShort: 'Гібернація', powerShutdown: 'Вимкнути ПК', powerExecuteNow: 'Виконати зараз', powerHibernateNow: 'Гібернація зараз', powerCountdownTitle: 'Дія живлення системи',
    closeDialogTitle: 'Закрити програму?', closeActionStopExit: 'Зупинити кодування і вийти', closeActionTray: 'Згорнути в трей', closeActionTaskbar: 'Згорнути на панель завдань', cancelAction: 'Скасувати',
    preventSleep: 'Не засинати', afterQueue: 'Після черги:', langSearchPlaceholder: 'Пошук мови...', langSortSmart: 'Розумно', langSortRegion: 'Регіон',
  }),
  ru: makeLang({
    tabFiles: 'Файлы', tabVideo: 'Видео', tabAudio: 'Аудио', tabSubtitles: 'Субтитры', tabHdr: 'HDR', tabQueue: 'Очередь', tabTools: 'Инструменты', tabLog: 'Журнал',
    inputLabel: 'Вход', outputLabel: 'Выход', browse: 'Обзор...', containerLabel: 'Контейнер',
    filtersTitle: 'Фильтры', flip: 'Отразить', rotate: 'Поворот', resize: 'Размер', undoAutocrop: 'Отменить Autocrop', resetCrop: 'Сбросить (0)', left: 'Слева', right: 'Справа', top: 'Сверху', bottom: 'Снизу',
    startEncoding: 'Начать кодирование', pauseEncoding: 'Пауза', pauseAndHibernate: 'Пауза и гибернация', resumeEncoding: 'Продолжить', stopEncoding: 'Остановить', addToQueue: 'В очередь', ready: 'Готово',
    overallProgressLabel: 'Общий прогресс', activeTaskLabel: 'Текущая задача',
    tplSmallFile: 'Малый файл', tplGoodQuality: 'Хорошее качество', tplBalancedHq: 'Сбалансир. HQ', tplGrainyFilm: 'Зернистое кино', tplAnimation: 'Анимация', tplCustom: 'Свой',
    rateControlLabel: 'Режим битрейта', rateControlCrf: 'Качество (CRF)', rateControlTargetSize: 'Целевой размер (VBR)', targetSizeLabel: 'Целевой размер', targetSizeModeFixed: 'Фиксированный (MB/GB)', targetSizeModePercent: '% от оригинала', targetSizePresetsLabel: 'Быстрые пресеты', targetSizeOfSource: 'от оригинала', targetSizeBudgetVideo: 'Видео', targetSizeBudgetAudio: 'Аудио', targetSizeBudgetOverhead: 'Контейнер',
    oversizedGuardLabel: 'Если больше нормы:', oversizedWarn: 'Только предупредить', oversizedPause: 'Пауза', oversizedPauseHibernate: 'Пауза и гибернация', estSizePrefix: 'Прогн.',
    redoVideoBtn: 'Переделать видео', redoVideoTitle: 'Переделать только видео (сохранить аудио)', redoVideoStartBtn: 'Переделать видео и начать', redoVideoSavePausedBtn: 'Сохранить на паузе', redoVideoUseCurrentTab: 'Взять из вкладки Видео', cachedAudioBadge: 'аудио сохранено',
    colProgress: 'Прогресс', colStatus: 'Статус', chunksLabel: 'Сегменты', toolColName: 'Инструмент', toolColPath: 'Путь', toolColVersion: 'Версия / Источник', toolColAction: 'Действие', externalSubBadge: 'Внешние',
    statusPending: 'Ожидает', statusSkipped: 'Пропущено', statusRunning: 'Кодирование', statusPaused: 'Пауза', statusCompleted: 'Готово', statusError: 'Ошибка', statusCancelled: 'Отменено', removeCompleted: 'Удалить готовые', clearQueue: 'Очистить всё', retryFailed: 'Повторить ошибки', requeueJob: 'Повторить', presetsBtn: 'Пресеты (.json)',
    powerNone: 'Ничего не делать', powerSleep: 'Сон', powerHibernate: 'Гибернация', powerHibernateShort: 'Гибернация', powerShutdown: 'Выключить ПК', powerExecuteNow: 'Выполнить сейчас', powerHibernateNow: 'Гибернация сейчас', powerCountdownTitle: 'Питание системы',
    closeDialogTitle: 'Закрыть программу?', closeActionStopExit: 'Остановить кодирование и выйти', closeActionTray: 'Свернуть в трей', closeActionTaskbar: 'Свернуть в панель задач', cancelAction: 'Отмена',
    preventSleep: 'Не засыпать', afterQueue: 'После очереди:', langSearchPlaceholder: 'Поиск языка...', langSortSmart: 'Умная', langSortRegion: 'Регион',
  }),
  be: makeLang({
    tabFiles: 'Файлы', tabVideo: 'Відэа', tabAudio: 'Аўдыя', tabSubtitles: 'Субтытры', tabQueue: 'Чарга', tabTools: 'Інструменты', tabLog: 'Журнал',
    startEncoding: 'Пачаць кадзіраванне', pauseEncoding: 'Паўза', pauseAndHibernate: 'Паўза і гібернацыя', resumeEncoding: 'Працягнуць', stopEncoding: 'Спыніць', addToQueue: 'Дадаць у чаргу', ready: 'Гатова',
    overallProgressLabel: 'Агульны прагрэс', activeTaskLabel: 'Бягучая задача',
    rateControlCrf: 'Якасць (CRF)', rateControlTargetSize: 'Мэтавы памер (VBR)', targetSizeLabel: 'Мэтавы памер',
    oversizedGuardLabel: 'Калі завялікі:', oversizedWarn: 'Толькі папярэдзіць', oversizedPause: 'Паўза', oversizedPauseHibernate: 'Паўза і гібернацыя', estSizePrefix: 'Прагн.',
    redoVideoBtn: 'Перарабіць відэа', redoVideoTitle: 'Перарабіць толькі відэа (захаваць аўдыя)', redoVideoStartBtn: 'Перарабіць і пачаць', redoVideoSavePausedBtn: 'Захаваць на паўзе', cachedAudioBadge: 'аўдыя захавана',
    colProgress: 'Прагрэс', colStatus: 'Статус', toolColName: 'Інструмент', toolColAction: 'Дзеянне',
    powerNone: 'Нічога не рабіць', powerSleep: 'Сон', powerHibernate: 'Гібернацыя', powerHibernateShort: 'Гібернацыя', powerShutdown: 'Выключыць ПК', powerHibernateNow: 'Гібернацыя зараз',
    closeDialogTitle: 'Закрыць праграму?', closeActionStopExit: 'Спыніць і выйсці', closeActionTray: 'Згарнуць у трэй', closeActionTaskbar: 'Згарнуць на панэль задач', cancelAction: 'Адмена',
  }),
  de: makeLang({
    tabFiles: 'Dateien', tabVideo: 'Video', tabAudio: 'Audio', tabSubtitles: 'Untertitel', tabHdr: 'HDR', tabQueue: 'Warteschlange', tabTools: 'Werkzeuge', tabLog: 'Protokoll',
    inputLabel: 'Eingabe', outputLabel: 'Ausgabe', browse: 'Durchsuchen...', containerLabel: 'Container',
    filtersTitle: 'Filter', flip: 'Spiegeln', rotate: 'Drehen', resize: 'Skalieren', undoAutocrop: 'Autocrop rückgängig', resetCrop: 'Zurücksetzen (0)', left: 'Links', right: 'Rechts', top: 'Oben', bottom: 'Unten',
    startEncoding: 'Kodierung starten', pauseEncoding: 'Pause', pauseAndHibernate: 'Pause & Ruhezustand', resumeEncoding: 'Fortsetzen', stopEncoding: 'Stoppen', addToQueue: 'Zur Warteschlange', ready: 'Bereit',
    overallProgressLabel: 'Gesamtfortschritt', activeTaskLabel: 'Aktive Aufgabe',
    tplSmallFile: 'Kleine Datei', tplGoodQuality: 'Gute Qualität', tplBalancedHq: 'Ausgewogen HQ', tplGrainyFilm: 'Körniger Film', tplAnimation: 'Animation', tplCustom: 'Benutzerdefiniert',
    rateControlLabel: 'Ratensteuerung', rateControlCrf: 'Qualität (CRF)', rateControlTargetSize: 'Zieldateigröße (VBR)', targetSizeLabel: 'Zielgröße', targetSizeModeFixed: 'Fest (MB/GB)', targetSizeModePercent: '% der Quelle', targetSizePresetsLabel: 'Schnellwahl', targetSizeOfSource: 'der Quelle', targetSizeBudgetVideo: 'Video', targetSizeBudgetAudio: 'Audio', targetSizeBudgetOverhead: 'Overhead',
    oversizedGuardLabel: 'Wenn zu groß:', oversizedWarn: 'Nur warnen', oversizedPause: 'Pausieren', oversizedPauseHibernate: 'Pause & Ruhezustand', estSizePrefix: 'Gesch.',
    redoVideoBtn: 'Video neu kodieren', redoVideoTitle: 'Nur Video neu kodieren (Audio behalten)', redoVideoStartBtn: 'Nur Video neu & starten', redoVideoSavePausedBtn: 'Speichern & pausiert lassen', redoVideoUseCurrentTab: 'Video-Tab-Einstellungen nutzen', cachedAudioBadge: 'Audio zwischengespeichert',
    colProgress: 'Fortschritt', colStatus: 'Status', chunksLabel: 'Segmente', toolColName: 'Werkzeug', toolColPath: 'Pfad', toolColVersion: 'Version / Quelle', toolColAction: 'Aktion', externalSubBadge: 'Extern',
    statusPending: 'Wartend', statusSkipped: 'Übersprungen', statusRunning: 'Kodiert', statusPaused: 'Pausiert', statusCompleted: 'Fertig', statusError: 'Fehler', statusCancelled: 'Abgebrochen', removeCompleted: 'Fertige entfernen', clearQueue: 'Alle löschen', retryFailed: 'Fehler wiederholen', requeueJob: 'Wiederholen', presetsBtn: 'Vorlagen (.json)',
    powerNone: 'Nichts tun', powerSleep: 'Energie sparen', powerHibernate: 'Ruhezustand', powerHibernateShort: 'Ruhezustand', powerShutdown: 'Herunterfahren', powerExecuteNow: 'Jetzt ausführen', powerHibernateNow: 'Jetzt Ruhezustand', powerCountdownTitle: 'System-Energieaktion',
    closeDialogTitle: 'Anwendung schließen?', closeActionStopExit: 'Kodierung stoppen & beenden', closeActionTray: 'In Infobereich minimieren', closeActionTaskbar: 'In Taskleiste minimieren', cancelAction: 'Abbrechen',
    preventSleep: 'Standby verhindern', afterQueue: 'Nach Warteschlange:', langSearchPlaceholder: 'Sprache suchen...', langSortSmart: 'Smart', langSortRegion: 'Region',
  }),
  fr: makeLang({
    tabFiles: 'Fichiers', tabVideo: 'Vidéo', tabAudio: 'Audio', tabSubtitles: 'Sous-titres', tabHdr: 'HDR', tabQueue: 'File', tabTools: 'Outils', tabLog: 'Journal',
    inputLabel: 'Entrée', outputLabel: 'Sortie', browse: 'Parcourir...', containerLabel: 'Conteneur',
    filtersTitle: 'Filtres', flip: 'Retourner', rotate: 'Pivoter', resize: 'Redimensionner', undoAutocrop: 'Annuler Autocrop', resetCrop: 'Réinitialiser (0)', left: 'Gauche', right: 'Droite', top: 'Haut', bottom: 'Bas',
    startEncoding: 'Démarrer', pauseEncoding: 'Pause', pauseAndHibernate: 'Pause et hiberner', resumeEncoding: 'Reprendre', stopEncoding: 'Arrêter', addToQueue: 'Ajouter à la file', ready: 'Prêt',
    overallProgressLabel: 'Progression globale', activeTaskLabel: 'Tâche en cours',
    tplSmallFile: 'Petit fichier', tplGoodQuality: 'Bonne qualité', tplBalancedHq: 'HQ équilibrée', tplGrainyFilm: 'Film granuleux', tplAnimation: 'Animation', tplCustom: 'Personnalisé',
    rateControlLabel: 'Contrôle du débit', rateControlCrf: 'Qualité (CRF)', rateControlTargetSize: 'Taille cible (VBR)', targetSizeLabel: 'Taille cible', targetSizeModeFixed: 'Fixe (MB/GB)', targetSizeModePercent: '% de la source', targetSizePresetsLabel: 'Préréglages', targetSizeOfSource: 'de la source', targetSizeBudgetVideo: 'Vidéo', targetSizeBudgetAudio: 'Audio', targetSizeBudgetOverhead: 'Conteneur',
    oversizedGuardLabel: 'Si trop grand :', oversizedWarn: 'Avertir seulement', oversizedPause: 'Pause', oversizedPauseHibernate: 'Pause et hiberner', estSizePrefix: 'Est.',
    redoVideoBtn: 'Refaire vidéo', redoVideoTitle: 'Refaire uniquement la vidéo (garder audio)', redoVideoStartBtn: 'Refaire vidéo et démarrer', redoVideoSavePausedBtn: 'Enregistrer en pause', redoVideoUseCurrentTab: 'Utiliser l’onglet Vidéo', cachedAudioBadge: 'audio conservé',
    colProgress: 'Progression', colStatus: 'Statut', chunksLabel: 'Segments', toolColName: 'Outil', toolColPath: 'Chemin', toolColVersion: 'Version / Source', toolColAction: 'Action', externalSubBadge: 'Externe',
    statusPending: 'En attente', statusSkipped: 'Ignoré', statusRunning: 'Encodage', statusPaused: 'En pause', statusCompleted: 'Terminé', statusError: 'Erreur', statusCancelled: 'Annulé', removeCompleted: 'Effacer terminés', clearQueue: 'Tout effacer', retryFailed: 'Réessayer erreurs', requeueJob: 'Réessayer', presetsBtn: 'Profils (.json)',
    powerNone: 'Ne rien faire', powerSleep: 'Mettre en veille', powerHibernate: 'Veille prolongée', powerHibernateShort: 'Hiberner', powerShutdown: 'Éteindre le PC', powerExecuteNow: 'Exécuter maintenant', powerHibernateNow: 'Hiberner maintenant', powerCountdownTitle: 'Action d’alimentation',
    closeDialogTitle: 'Fermer l’application ?', closeActionStopExit: 'Arrêter et quitter', closeActionTray: 'Réduire dans la zone de notification', closeActionTaskbar: 'Réduire dans la barre des tâches', cancelAction: 'Annuler',
    preventSleep: 'Empêcher la veille', afterQueue: 'Après la file :', langSearchPlaceholder: 'Rechercher une langue...', langSortSmart: 'Intelligent', langSortRegion: 'Région',
  }),
  es: makeLang({
    tabFiles: 'Archivos', tabVideo: 'Vídeo', tabAudio: 'Audio', tabSubtitles: 'Subtítulos', tabHdr: 'HDR', tabQueue: 'Cola', tabTools: 'Herramientas', tabLog: 'Registro',
    inputLabel: 'Entrada', outputLabel: 'Salida', browse: 'Examinar...', containerLabel: 'Contenedor',
    filtersTitle: 'Filtros', flip: 'Voltear', rotate: 'Rotar', resize: 'Redimensionar', undoAutocrop: 'Deshacer Autocrop', resetCrop: 'Restablecer (0)', left: 'Izquierda', right: 'Derecha', top: 'Arriba', bottom: 'Abajo',
    startEncoding: 'Iniciar codificación', pauseEncoding: 'Pausar', pauseAndHibernate: 'Pausar e hibernar', resumeEncoding: 'Reanudar', stopEncoding: 'Detener', addToQueue: 'Añadir a la cola', ready: 'Listo',
    overallProgressLabel: 'Progreso total', activeTaskLabel: 'Tarea activa',
    tplSmallFile: 'Archivo pequeño', tplGoodQuality: 'Buena calidad', tplBalancedHq: 'HQ equilibrada', tplGrainyFilm: 'Cine con grano', tplAnimation: 'Animación', tplCustom: 'Personalizado',
    rateControlLabel: 'Control de tasa', rateControlCrf: 'Calidad (CRF)', rateControlTargetSize: 'Tamaño objetivo (VBR)', targetSizeLabel: 'Tamaño objetivo', targetSizeModeFixed: 'Fijo (MB/GB)', targetSizeModePercent: '% del original', targetSizePresetsLabel: 'Preajustes', targetSizeOfSource: 'del original', targetSizeBudgetVideo: 'Vídeo', targetSizeBudgetAudio: 'Audio', targetSizeBudgetOverhead: 'Contenedor',
    oversizedGuardLabel: 'Si excede tamaño:', oversizedWarn: 'Solo avisar', oversizedPause: 'Pausar', oversizedPauseHibernate: 'Pausar e hibernar', estSizePrefix: 'Est.',
    redoVideoBtn: 'Rehacer vídeo', redoVideoTitle: 'Rehacer solo el vídeo (mantener audio)', redoVideoStartBtn: 'Rehacer vídeo e iniciar', redoVideoSavePausedBtn: 'Guardar en pausa', redoVideoUseCurrentTab: 'Usar ajustes de la pestaña Vídeo', cachedAudioBadge: 'audio guardado',
    colProgress: 'Progreso', colStatus: 'Estado', chunksLabel: 'Segmentos', toolColName: 'Herramienta', toolColPath: 'Ruta', toolColVersion: 'Versión / Fuente', toolColAction: 'Acción', externalSubBadge: 'Externo',
    statusPending: 'Pendiente', statusSkipped: 'Omitido', statusRunning: 'Codificando', statusPaused: 'Pausado', statusCompleted: 'Completado', statusError: 'Error', statusCancelled: 'Cancelado', removeCompleted: 'Limpiar terminados', clearQueue: 'Limpiar todo', retryFailed: 'Reintentar errores', requeueJob: 'Reintentar', presetsBtn: 'Perfiles (.json)',
    powerNone: 'No hacer nada', powerSleep: 'Suspender PC', powerHibernate: 'Hibernar PC', powerHibernateShort: 'Hibernar', powerShutdown: 'Apagar PC', powerExecuteNow: 'Ejecutar ahora', powerHibernateNow: 'Hibernar ahora', powerCountdownTitle: 'Acción de energía',
    closeDialogTitle: '¿Cerrar la aplicación?', closeActionStopExit: 'Detener y salir', closeActionTray: 'Minimizar a la bandeja', closeActionTaskbar: 'Minimizar a la barra de tareas', cancelAction: 'Cancelar',
    preventSleep: 'Evitar suspensión', afterQueue: 'Tras la cola:', langSearchPlaceholder: 'Buscar idioma...', langSortSmart: 'Inteligente', langSortRegion: 'Región',
  }),
  it: makeLang({
    tabFiles: 'File', tabVideo: 'Video', tabAudio: 'Audio', tabSubtitles: 'Sottotitoli', tabHdr: 'HDR', tabQueue: 'Coda', tabTools: 'Strumenti', tabLog: 'Registro',
    inputLabel: 'Ingresso', outputLabel: 'Uscita', browse: 'Sfoglia...', containerLabel: 'Contenitore',
    filtersTitle: 'Filtri', flip: 'Capovolgi', rotate: 'Ruota', resize: 'Ridimensiona', undoAutocrop: 'Annulla Autocrop', resetCrop: 'Ripristina (0)', left: 'Sinistra', right: 'Destra', top: 'Alto', bottom: 'Basso',
    startEncoding: 'Avvia codifica', pauseEncoding: 'Pausa', pauseAndHibernate: 'Pausa e iberna', resumeEncoding: 'Riprendi', stopEncoding: 'Interrompi', addToQueue: 'Aggiungi alla coda', ready: 'Pronto',
    overallProgressLabel: 'Avanzamento totale', activeTaskLabel: 'Attività corrente',
    tplSmallFile: 'File piccolo', tplGoodQuality: 'Buona qualità', tplBalancedHq: 'HQ bilanciata', tplGrainyFilm: 'Film con grana', tplAnimation: 'Animazione', tplCustom: 'Personalizzato',
    rateControlLabel: 'Controllo bitrate', rateControlCrf: 'Qualità (CRF)', rateControlTargetSize: 'Dimensione target (VBR)', targetSizeLabel: 'Dimensione target', targetSizeModeFixed: 'Fissa (MB/GB)', targetSizeModePercent: '% sorgente', targetSizePresetsLabel: 'Preset rapidi', targetSizeOfSource: 'della sorgente', targetSizeBudgetVideo: 'Video', targetSizeBudgetAudio: 'Audio', targetSizeBudgetOverhead: 'Contenitore',
    oversizedGuardLabel: 'Se troppo grande:', oversizedWarn: 'Solo avviso', oversizedPause: 'Pausa', oversizedPauseHibernate: 'Pausa e iberna', estSizePrefix: 'Stima',
    redoVideoBtn: 'Rifai video', redoVideoTitle: 'Rifai solo il video (mantieni audio)', redoVideoStartBtn: 'Rifai video e avvia', redoVideoSavePausedBtn: 'Salva in pausa', redoVideoUseCurrentTab: 'Usa impostazioni scheda Video', cachedAudioBadge: 'audio salvato',
    colProgress: 'Avanzamento', colStatus: 'Stato', chunksLabel: 'Segmenti', toolColName: 'Strumento', toolColPath: 'Percorso', toolColVersion: 'Versione / Fonte', toolColAction: 'Azione', externalSubBadge: 'Esterno',
    statusPending: 'In attesa', statusSkipped: 'Saltato', statusRunning: 'Codifica', statusPaused: 'In pausa', statusCompleted: 'Completato', statusError: 'Errore', statusCancelled: 'Annullato', removeCompleted: 'Rimuovi completati', clearQueue: 'Svuota tutto', retryFailed: 'Riprova errori', requeueJob: 'Riprova', presetsBtn: 'Profili (.json)',
    powerNone: 'Nessuna azione', powerSleep: 'Sospendi PC', powerHibernate: 'Iberna PC', powerHibernateShort: 'Iberna', powerShutdown: 'Spegni PC', powerExecuteNow: 'Esegui ora', powerHibernateNow: 'Iberna ora', powerCountdownTitle: 'Azione alimentazione',
    closeDialogTitle: 'Chiudere l’applicazione?', closeActionStopExit: 'Ferma codifica ed esci', closeActionTray: 'Riduci nell’area di notifica', closeActionTaskbar: 'Riduci a icona', cancelAction: 'Annulla',
    preventSleep: 'Impedisci sospensione', afterQueue: 'Dopo la coda:', langSearchPlaceholder: 'Cerca lingua...', langSortSmart: 'Smart', langSortRegion: 'Regione',
  }),
  pt: makeLang({
    tabFiles: 'Arquivos', tabVideo: 'Vídeo', tabAudio: 'Áudio', tabSubtitles: 'Legendas', tabHdr: 'HDR', tabQueue: 'Fila', tabTools: 'Ferramentas', tabLog: 'Registo',
    inputLabel: 'Entrada', outputLabel: 'Saída', browse: 'Procurar...', containerLabel: 'Contentor',
    filtersTitle: 'Filtros', flip: 'Inverter', rotate: 'Rodar', resize: 'Redimensionar', undoAutocrop: 'Desfazer Autocrop', resetCrop: 'Repor (0)', left: 'Esquerda', right: 'Direita', top: 'Topo', bottom: 'Base',
    startEncoding: 'Iniciar codificação', pauseEncoding: 'Pausar', pauseAndHibernate: 'Pausar e hibernar', resumeEncoding: 'Retomar', stopEncoding: 'Parar', addToQueue: 'Adicionar à fila', ready: 'Pronto',
    overallProgressLabel: 'Progresso geral', activeTaskLabel: 'Tarefa ativa',
    tplSmallFile: 'Arquivo pequeno', tplGoodQuality: 'Boa qualidade', tplBalancedHq: 'HQ equilibrada', tplGrainyFilm: 'Filme granulado', tplAnimation: 'Animação', tplCustom: 'Personalizado',
    rateControlLabel: 'Controlo de taxa', rateControlCrf: 'Qualidade (CRF)', rateControlTargetSize: 'Tamanho alvo (VBR)', targetSizeLabel: 'Tamanho alvo', targetSizeModeFixed: 'Fixo (MB/GB)', targetSizeModePercent: '% da origem', targetSizePresetsLabel: 'Predefinições', targetSizeOfSource: 'da origem', targetSizeBudgetVideo: 'Vídeo', targetSizeBudgetAudio: 'Áudio', targetSizeBudgetOverhead: 'Contentor',
    oversizedGuardLabel: 'Se exceder tamanho:', oversizedWarn: 'Apenas avisar', oversizedPause: 'Pausar', oversizedPauseHibernate: 'Pausar e hibernar', estSizePrefix: 'Est.',
    redoVideoBtn: 'Refazer vídeo', redoVideoTitle: 'Refazer só o vídeo (manter áudio)', redoVideoStartBtn: 'Refazer vídeo e iniciar', redoVideoSavePausedBtn: 'Guardar em pausa', redoVideoUseCurrentTab: 'Usar definições do separador Vídeo', cachedAudioBadge: 'áudio guardado',
    colProgress: 'Progresso', colStatus: 'Estado', chunksLabel: 'Segmentos', toolColName: 'Ferramenta', toolColPath: 'Caminho', toolColVersion: 'Versão / Origem', toolColAction: 'Ação', externalSubBadge: 'Externo',
    statusPending: 'Pendente', statusSkipped: 'Ignorado', statusRunning: 'A codificar', statusPaused: 'Pausado', statusCompleted: 'Concluído', statusError: 'Erro', statusCancelled: 'Cancelado', removeCompleted: 'Limpar concluídos', clearQueue: 'Limpar tudo', retryFailed: 'Repetir erros', requeueJob: 'Repetir', presetsBtn: 'Perfis (.json)',
    powerNone: 'Não fazer nada', powerSleep: 'Suspender PC', powerHibernate: 'Hibernar PC', powerHibernateShort: 'Hibernar', powerShutdown: 'Desligar PC', powerExecuteNow: 'Executar agora', powerHibernateNow: 'Hibernar agora', powerCountdownTitle: 'Ação de energia',
    closeDialogTitle: 'Fechar aplicação?', closeActionStopExit: 'Parar codificação e sair', closeActionTray: 'Minimizar para a bandeja', closeActionTaskbar: 'Minimizar para a barra de tarefas', cancelAction: 'Cancelar',
    preventSleep: 'Impedir suspensão', afterQueue: 'Após a fila:', langSearchPlaceholder: 'Pesquisar idioma...',
  }),
  nl: makeLang({
    tabFiles: 'Bestanden', tabVideo: 'Video', tabAudio: 'Audio', tabSubtitles: 'Ondertitels', tabQueue: 'Wachtrij', tabTools: 'Hulpmiddelen', tabLog: 'Logboek',
    inputLabel: 'Invoer', outputLabel: 'Uitvoer', browse: 'Bladeren...', filtersTitle: 'Filters', flip: 'Spiegelen', rotate: 'Draaien', resize: 'Formaat',
    startEncoding: 'Coderen starten', pauseEncoding: 'Pauzeren', pauseAndHibernate: 'Pauzeren & sluimerstand', resumeEncoding: 'Hervatten', stopEncoding: 'Stoppen', addToQueue: 'Aan wachtrij toevoegen', ready: 'Gereed',
    overallProgressLabel: 'Totale voortgang', activeTaskLabel: 'Actieve taak',
    rateControlCrf: 'Kwaliteit (CRF)', rateControlTargetSize: 'Doelgrootte (VBR)', targetSizeLabel: 'Doelgrootte', targetSizeModeFixed: 'Vast (MB/GB)', targetSizeModePercent: '% van bron',
    oversizedGuardLabel: 'Indien te groot:', oversizedWarn: 'Alleen waarschuwen', oversizedPause: 'Pauzeren', oversizedPauseHibernate: 'Pauze & sluimerstand', estSizePrefix: 'Gesch.',
    redoVideoBtn: 'Video opnieuw', redoVideoTitle: 'Alleen video opnieuw (audio behouden)', redoVideoStartBtn: 'Video opnieuw & starten', redoVideoSavePausedBtn: 'Opslaan in pauze', cachedAudioBadge: 'audio bewaard',
    colProgress: 'Voortgang', colStatus: 'Status', toolColName: 'Hulpmiddel', toolColAction: 'Actie',
    powerNone: 'Niets doen', powerSleep: 'Slaapstand', powerHibernate: 'Sluimerstand', powerHibernateShort: 'Sluimer', powerShutdown: 'Afsluiten', powerHibernateNow: 'Nu sluimerstand',
    closeDialogTitle: 'App sluiten?', closeActionStopExit: 'Stoppen en afsluiten', closeActionTray: 'Minimaliseren naar systeemvak', closeActionTaskbar: 'Minimaliseren naar taakbalk', cancelAction: 'Annuleren',
  }),
  sv: makeLang({
    tabFiles: 'Filer', tabVideo: 'Video', tabAudio: 'Ljud', tabSubtitles: 'Undertexter', tabQueue: 'Kö', tabTools: 'Verktyg', tabLog: 'Logg',
    startEncoding: 'Starta kodning', pauseEncoding: 'Pausa', pauseAndHibernate: 'Pausa och viloläge', resumeEncoding: 'Återuppta', stopEncoding: 'Stoppa', addToQueue: 'Lägg i kö', ready: 'Redo',
    overallProgressLabel: 'Total framsteg', activeTaskLabel: 'Aktiv uppgift',
    rateControlCrf: 'Kvalitet (CRF)', rateControlTargetSize: 'Målstorlek (VBR)', targetSizeLabel: 'Målstorlek',
    oversizedGuardLabel: 'Om för stor:', oversizedWarn: 'Endast varna', oversizedPause: 'Pausa', oversizedPauseHibernate: 'Pausa & viloläge', estSizePrefix: 'Ber.',
    redoVideoBtn: 'Gör om video', redoVideoTitle: 'Gör bara om video (behåll ljud)', redoVideoStartBtn: 'Gör om video & starta', redoVideoSavePausedBtn: 'Spara i paus', cachedAudioBadge: 'ljud sparat',
    colProgress: 'Framsteg', colStatus: 'Status', toolColName: 'Verktyg', toolColAction: 'Åtgärd',
    powerNone: 'Gör inget', powerSleep: 'Strömsparläge', powerHibernate: 'Viloläge', powerHibernateShort: 'Viloläge', powerShutdown: 'Stäng av', powerHibernateNow: 'Viloläge nu',
    closeDialogTitle: 'Stänga appen?', closeActionStopExit: 'Stoppa kodning och avsluta', closeActionTray: 'Minimera till systemfältet', closeActionTaskbar: 'Minimera till aktivitetsfältet', cancelAction: 'Avbryt',
  }),
  no: makeLang({
    tabFiles: 'Filer', tabVideo: 'Video', tabAudio: 'Lyd', tabSubtitles: 'Undertekster', tabQueue: 'Kø', tabTools: 'Verktøy', tabLog: 'Logg',
    startEncoding: 'Start koding', pauseEncoding: 'Pause', pauseAndHibernate: 'Pause og dvale', resumeEncoding: 'Fortsett', stopEncoding: 'Stopp', addToQueue: 'Legg i kø', ready: 'Klar',
    overallProgressLabel: 'Samlet fremdrift', activeTaskLabel: 'Aktiv oppgave',
    rateControlCrf: 'Kvalitet (CRF)', rateControlTargetSize: 'Målstørrelse (VBR)', targetSizeLabel: 'Målstørrelse',
    oversizedGuardLabel: 'Hvis for stor:', oversizedWarn: 'Bare varsle', oversizedPause: 'Pause', oversizedPauseHibernate: 'Pause & dvale', estSizePrefix: 'Est.',
    redoVideoBtn: 'Gjør video på nytt', redoVideoTitle: 'Gjør bare video på nytt (behold lyd)', redoVideoStartBtn: 'Gjør video på nytt & start', redoVideoSavePausedBtn: 'Lagre i pause', cachedAudioBadge: 'lyd lagret',
    colProgress: 'Fremdrift', colStatus: 'Status', toolColName: 'Verktøy', toolColAction: 'Handling',
    powerNone: 'Gjør ingenting', powerSleep: 'Hvilemodus', powerHibernate: 'Dvalemodus', powerHibernateShort: 'Dvale', powerShutdown: 'Slå av', powerHibernateNow: 'Dvale nå',
    closeDialogTitle: 'Lukke programmet?', closeActionStopExit: 'Stopp og avslutt', closeActionTray: 'Minimer til systemfeltet', closeActionTaskbar: 'Minimer til oppgavelinjen', cancelAction: 'Avbryt',
  }),
  da: makeLang({
    tabFiles: 'Filer', tabVideo: 'Video', tabAudio: 'Lyd', tabSubtitles: 'Undertekster', tabQueue: 'Kø', tabTools: 'Værktøjer', tabLog: 'Log',
    startEncoding: 'Start kodning', pauseEncoding: 'Pause', pauseAndHibernate: 'Pause og dvale', resumeEncoding: 'Genoptag', stopEncoding: 'Stop', addToQueue: 'Tilføj til kø', ready: 'Klar',
    overallProgressLabel: 'Samlet fremgang', activeTaskLabel: 'Aktiv opgave',
    rateControlCrf: 'Kvalitet (CRF)', rateControlTargetSize: 'Målstørrelse (VBR)', targetSizeLabel: 'Målstørrelse',
    oversizedGuardLabel: 'Hvis for stor:', oversizedWarn: 'Advar kun', oversizedPause: 'Pause', oversizedPauseHibernate: 'Pause & dvale', estSizePrefix: 'Est.',
    redoVideoBtn: 'Lav video om', redoVideoTitle: 'Lav kun video om (behold lyd)', redoVideoStartBtn: 'Lav video om & start', redoVideoSavePausedBtn: 'Gem på pause', cachedAudioBadge: 'lyd gemt',
    colProgress: 'Fremgang', colStatus: 'Status', toolColName: 'Værktøj', toolColAction: 'Handling',
    powerNone: 'Gør intet', powerSleep: 'Slumre', powerHibernate: 'Dvale', powerHibernateShort: 'Dvale', powerShutdown: 'Luk ned', powerHibernateNow: 'Dvale nu',
    closeDialogTitle: 'Luk programmet?', closeActionStopExit: 'Stop og afslut', closeActionTray: 'Minimer til bakken', closeActionTaskbar: 'Minimer til proceslinjen', cancelAction: 'Annuller',
  }),
  fi: makeLang({
    tabFiles: 'Tiedostot', tabVideo: 'Video', tabAudio: 'Ääni', tabSubtitles: 'Tekstitykset', tabQueue: 'Jono', tabTools: 'Työkalut', tabLog: 'Loki',
    startEncoding: 'Aloita koodaus', pauseEncoding: 'Tauko', pauseAndHibernate: 'Tauko ja horrostila', resumeEncoding: 'Jatka', stopEncoding: 'Pysäytä', addToQueue: 'Lisää jonoon', ready: 'Valmis',
    overallProgressLabel: 'Kokonaisedistyminen', activeTaskLabel: 'Aktiivinen tehtävä',
    rateControlCrf: 'Laatu (CRF)', rateControlTargetSize: 'Tavoitekoko (VBR)', targetSizeLabel: 'Tavoitekoko',
    oversizedGuardLabel: 'Jos liian suuri:', oversizedWarn: 'Vain varoita', oversizedPause: 'Tauko', oversizedPauseHibernate: 'Tauko ja horrostila', estSizePrefix: 'Arvio',
    redoVideoBtn: 'Koodaa video uudelleen', redoVideoTitle: 'Koodaa vain video uudelleen (säilytä ääni)', redoVideoStartBtn: 'Koodaa video uudelleen ja aloita', redoVideoSavePausedBtn: 'Tallenna taukotilaan', cachedAudioBadge: 'ääni tallennettu',
    colProgress: 'Edistyminen', colStatus: 'Tila', toolColName: 'Työkalu', toolColAction: 'Toiminto',
    powerNone: 'Älä tee mitään', powerSleep: 'Lepotila', powerHibernate: 'Horrostila', powerHibernateShort: 'Horros', powerShutdown: 'Sammuta', powerHibernateNow: 'Horrostilaan nyt',
    closeDialogTitle: 'Suljetaanko sovellus?', closeActionStopExit: 'Pysäytä ja sulje', closeActionTray: 'Pienennä ilmaisinalueelle', closeActionTaskbar: 'Pienennä tehtäväpalkkiin', cancelAction: 'Peruuta',
  }),
  is: makeLang({
    tabFiles: 'Skrár', tabVideo: 'Myndband', tabAudio: 'Hljóð', tabSubtitles: 'Textar', tabQueue: 'Biðröð', tabTools: 'Verkfæri', tabLog: 'Atvikaskrá',
    startEncoding: 'Hefja kóðun', pauseEncoding: 'Hlé', pauseAndHibernate: 'Hlé og dvali', resumeEncoding: 'Halda áfram', stopEncoding: 'Stöðva', ready: 'Tilbúið', cancelAction: 'Hætta við',
    rateControlTargetSize: 'Markstærð (VBR)', redoVideoBtn: 'Endurgera myndband', powerHibernate: 'Dvali', powerHibernateShort: 'Dvali', colProgress: 'Framvinda', colStatus: 'Staða',
  }),
  ga: makeLang({
    tabFiles: 'Comhaid', tabVideo: 'Físeán', tabAudio: 'Fuaim', tabSubtitles: 'Fotheidil', tabQueue: 'Scuaine', tabTools: 'Uirlisí', tabLog: 'Loga',
    startEncoding: 'Tosaigh ionchódú', pauseEncoding: 'Sos', pauseAndHibernate: 'Sos & geimhriú', stopEncoding: 'Stop', ready: 'Réidh', cancelAction: 'Cealaigh',
    rateControlTargetSize: 'Spriocmhéid (VBR)', redoVideoBtn: 'Athdhéan físeán', powerHibernate: 'Geimhriú', powerHibernateShort: 'Geimhriú', colProgress: 'Dul chun cinn', colStatus: 'Stádas',
  }),
  cy: makeLang({
    tabFiles: 'Ffeiliau', tabVideo: 'Fideo', tabAudio: 'Sain', tabSubtitles: 'Isdeitlau', tabQueue: 'Ciw', tabTools: 'Offer', tabLog: 'Cofnod',
    startEncoding: 'Dechrau amgodio', pauseEncoding: 'Oedi', pauseAndHibernate: 'Oedi a gaeafgysgu', stopEncoding: 'Stopio', ready: 'Barod', cancelAction: 'Canslo',
    rateControlTargetSize: 'Maint targed (VBR)', redoVideoBtn: 'Ail-wneud fideo', powerHibernate: 'Gaeafgysgu', powerHibernateShort: 'Gaeafgysgu', colProgress: 'Cynnydd', colStatus: 'Statws',
  }),
  ca: makeLang({
    tabFiles: 'Fitxers', tabVideo: 'Vídeo', tabAudio: 'Àudio', tabSubtitles: 'Subtítols', tabQueue: 'Cua', tabTools: 'Eines', tabLog: 'Registre',
    startEncoding: 'Inicia codificació', pauseEncoding: 'Pausa', pauseAndHibernate: 'Pausa i hiberna', resumeEncoding: 'Reprèn', stopEncoding: 'Atura', ready: 'A punt', cancelAction: 'Cancel·la',
    rateControlTargetSize: 'Mida objectiu (VBR)', oversizedGuardLabel: 'Si és massa gran:', redoVideoBtn: 'Refés vídeo', powerHibernate: 'Hiberna', powerHibernateShort: 'Hiberna', colProgress: 'Progrés', colStatus: 'Estat',
  }),
  eu: makeLang({
    tabFiles: 'Fitxategiak', tabVideo: 'Bideoa', tabAudio: 'Audioa', tabSubtitles: 'Azpitituluak', tabQueue: 'Ilara', tabTools: 'Tresnak', tabLog: 'Erregistroa',
    startEncoding: 'Hasi kodeketa', pauseEncoding: 'Pausatu', pauseAndHibernate: 'Pausatu eta hibernatu', stopEncoding: 'Gelditu', ready: 'Prest', cancelAction: 'Utzi',
    rateControlTargetSize: 'Helburu-tamaina (VBR)', redoVideoBtn: 'Berregin bideoa', powerHibernate: 'Hibernatu', powerHibernateShort: 'Hibernatu', colProgress: 'Aurrerapena', colStatus: 'Egoera',
  }),
  cs: makeLang({
    tabFiles: 'Soubory', tabVideo: 'Video', tabAudio: 'Zvuk', tabSubtitles: 'Titulky', tabQueue: 'Fronta', tabTools: 'Nástroje', tabLog: 'Protokol',
    startEncoding: 'Spustit kódování', pauseEncoding: 'Pozastavit', pauseAndHibernate: 'Pozastavit a hibernovat', resumeEncoding: 'Pokračovat', stopEncoding: 'Zastavit', addToQueue: 'Přidat do fronty', ready: 'Připraveno',
    overallProgressLabel: 'Celkový průběh', activeTaskLabel: 'Aktuální úloha',
    rateControlCrf: 'Kvalita (CRF)', rateControlTargetSize: 'Cílová velikost (VBR)', targetSizeLabel: 'Cílová velikost',
    oversizedGuardLabel: 'Pokud přesáhne velikost:', oversizedWarn: 'Jen varovat', oversizedPause: 'Pozastavit', oversizedPauseHibernate: 'Pozastavit a hibernovat', estSizePrefix: 'Odh.',
    redoVideoBtn: 'Předělat video', redoVideoTitle: 'Předělat jen video (zachovat zvuk)', redoVideoStartBtn: 'Předělat video a spustit', redoVideoSavePausedBtn: 'Uložit pozastavené', cachedAudioBadge: 'zvuk uložen',
    colProgress: 'Průběh', colStatus: 'Stav', toolColName: 'Nástroj', toolColAction: 'Akce',
    powerNone: 'Nedělat nic', powerSleep: 'Uspat PC', powerHibernate: 'Hibernovat PC', powerHibernateShort: 'Hibernovat', powerShutdown: 'Vypnout PC', powerHibernateNow: 'Hibernovat nyní',
    closeDialogTitle: 'Zavřít aplikaci?', closeActionStopExit: 'Zastavit a ukončit', closeActionTray: 'Minimalizovat do lišty (Tray)', closeActionTaskbar: 'Minimalizovat na hlavní panel', cancelAction: 'Zrušit',
  }),
  sk: makeLang({
    tabFiles: 'Súbory', tabVideo: 'Video', tabAudio: 'Zvuk', tabSubtitles: 'Titulky', tabQueue: 'Front', tabTools: 'Nástroje', tabLog: 'Denník',
    startEncoding: 'Spustiť kódovanie', pauseEncoding: 'Pozastaviť', pauseAndHibernate: 'Pozastaviť a hibernovať', resumeEncoding: 'Pokračovať', stopEncoding: 'Zastaviť', addToQueue: 'Pridať do frontu', ready: 'Pripravené',
    overallProgressLabel: 'Celkový priebeh', activeTaskLabel: 'Aktívna úloha', cancelAction: 'Zrušiť',
    rateControlCrf: 'Kvalita (CRF)', rateControlTargetSize: 'Cieľová veľkosť (VBR)', targetSizeLabel: 'Cieľová veľkosť',
    oversizedGuardLabel: 'Ak presiahne veľkosť:', oversizedWarn: 'Len upozorniť', oversizedPause: 'Pozastaviť', oversizedPauseHibernate: 'Pozastaviť a hibernovať', estSizePrefix: 'Odh.',
    redoVideoBtn: 'Prerobiť video', redoVideoTitle: 'Prerobiť iba video (zachovať zvuk)', redoVideoStartBtn: 'Prerobiť video a spustiť', cachedAudioBadge: 'zvuk uložený',
    colProgress: 'Priebeh', colStatus: 'Stav', powerHibernate: 'Hibernovať PC', powerHibernateShort: 'Hibernovať', powerHibernateNow: 'Hibernovať teraz',
  }),
  hu: makeLang({
    tabFiles: 'Fájlok', tabVideo: 'Videó', tabAudio: 'Hang', tabSubtitles: 'Feliratok', tabQueue: 'Sor', tabTools: 'Eszközök', tabLog: 'Napló',
    startEncoding: 'Kódolás indítása', pauseEncoding: 'Szünet', pauseAndHibernate: 'Szünet és hibernálás', resumeEncoding: 'Folytatás', stopEncoding: 'Leállítás', addToQueue: 'Sorba állítás', ready: 'Kész',
    overallProgressLabel: 'Teljes folyamat', activeTaskLabel: 'Aktív feladat',
    rateControlCrf: 'Minőség (CRF)', rateControlTargetSize: 'Célméret (VBR)', targetSizeLabel: 'Célméret',
    oversizedGuardLabel: 'Ha túl nagy:', oversizedWarn: 'Csak figyelmeztetés', oversizedPause: 'Szünet', oversizedPauseHibernate: 'Szünet és hibernálás', estSizePrefix: 'Becs.',
    redoVideoBtn: 'Videó újra', redoVideoTitle: 'Csak a videó újrakódolása (hang megtartása)', redoVideoStartBtn: 'Videó újra és indítás', cachedAudioBadge: 'hang megőrizve',
    colProgress: 'Folyamat', colStatus: 'Állapot', toolColName: 'Eszköz', toolColAction: 'Művelet',
    powerNone: 'Semmi', powerSleep: 'Alvó állapot', powerHibernate: 'Hibernálás', powerHibernateShort: 'Hibernálás', powerShutdown: 'Leállítás', powerHibernateNow: 'Hibernálás most',
    closeDialogTitle: 'Bezárja az alkalmazást?', closeActionStopExit: 'Leállítás és kilépés', closeActionTray: 'Elrejtés tálcára (Tray)', closeActionTaskbar: 'Kis méret', cancelAction: 'Mégse',
  }),
  ro: makeLang({
    tabFiles: 'Fișiere', tabVideo: 'Video', tabAudio: 'Audio', tabSubtitles: 'Subtitrări', tabQueue: 'Coadă', tabTools: 'Unelte', tabLog: 'Jurnal',
    startEncoding: 'Pornește codarea', pauseEncoding: 'Pauză', pauseAndHibernate: 'Pauză și hibernare', resumeEncoding: 'Reia', stopEncoding: 'Oprește', addToQueue: 'Adaugă la coadă', ready: 'Gata',
    overallProgressLabel: 'Progres total', activeTaskLabel: 'Activitate curentă', cancelAction: 'Anulează',
    rateControlCrf: 'Calitate (CRF)', rateControlTargetSize: 'Dimensiune țintă (VBR)', targetSizeLabel: 'Dimensiune țintă',
    oversizedGuardLabel: 'Dacă e prea mare:', oversizedWarn: 'Doar avertizare', oversizedPause: 'Pauză', oversizedPauseHibernate: 'Pauză și hibernare', estSizePrefix: 'Est.',
    redoVideoBtn: 'Refă video', redoVideoTitle: 'Refă doar video (păstrează audio)', redoVideoStartBtn: 'Refă video și pornește', cachedAudioBadge: 'audio păstrat',
    colProgress: 'Progres', colStatus: 'Stare', powerHibernate: 'Hibernare PC', powerHibernateShort: 'Hibernare', powerHibernateNow: 'Hibernează acum',
  }),
  bg: makeLang({
    tabFiles: 'Файлове', tabVideo: 'Видео', tabAudio: 'Аудио', tabSubtitles: 'Субтитри', tabQueue: 'Опашка', tabTools: 'Инструменти', tabLog: 'Дневник',
    startEncoding: 'Започни кодиране', pauseEncoding: 'Пауза', pauseAndHibernate: 'Пауза и хибернация', resumeEncoding: 'Продължи', stopEncoding: 'Спри', addToQueue: 'Добави в опашка', ready: 'Готово',
    overallProgressLabel: 'Общ напредък', activeTaskLabel: 'Текуща задача', cancelAction: 'Отказ',
    rateControlCrf: 'Качество (CRF)', rateControlTargetSize: 'Целеви размер (VBR)', targetSizeLabel: 'Целеви размер',
    oversizedGuardLabel: 'Ако е твърде голям:', oversizedWarn: 'Само предупреждение', oversizedPause: 'Пауза', oversizedPauseHibernate: 'Пауза и хибернация', estSizePrefix: 'Оц.',
    redoVideoBtn: 'Прекодирай видео', redoVideoTitle: 'Прекодирай само видео (запази аудио)', redoVideoStartBtn: 'Прекодирай видео и старт', cachedAudioBadge: 'аудио запазено',
    colProgress: 'Напредък', colStatus: 'Статус', powerHibernate: 'Хибернация', powerHibernateShort: 'Хибернация', powerHibernateNow: 'Хибернирай сега',
  }),
  hr: makeLang({
    tabFiles: 'Datoteke', tabVideo: 'Video', tabAudio: 'Zvuk', tabSubtitles: 'Titlovi', tabQueue: 'Red', tabTools: 'Alati', tabLog: 'Zapisnik',
    startEncoding: 'Pokreni kodiranje', pauseEncoding: 'Pauza', pauseAndHibernate: 'Pauza i hibernacija', resumeEncoding: 'Nastavi', stopEncoding: 'Zaustavi', ready: 'Spremno', cancelAction: 'Odustani',
    rateControlTargetSize: 'Ciljna veličina (VBR)', oversizedGuardLabel: 'Ako je prevelik:', redoVideoBtn: 'Ponovi video', powerHibernate: 'Hibernacija', powerHibernateShort: 'Hibernacija', colProgress: 'Napredak', colStatus: 'Status',
  }),
  sr: makeLang({
    tabFiles: 'Датотеке', tabVideo: 'Видео', tabAudio: 'Аудио', tabSubtitles: 'Титлови', tabQueue: 'Ред', tabTools: 'Алати', tabLog: 'Дневник',
    startEncoding: 'Покрени кодирање', pauseEncoding: 'Пауза', pauseAndHibernate: 'Пауза и хибернација', resumeEncoding: 'Настави', stopEncoding: 'Заустави', ready: 'Спремно', cancelAction: 'Откажи',
    rateControlTargetSize: 'Циљна величина (VBR)', oversizedGuardLabel: 'Ако је превелик:', redoVideoBtn: 'Понови видео', powerHibernate: 'Хибернација', powerHibernateShort: 'Хибернација', colProgress: 'Напредак', colStatus: 'Статус',
  }),
  sl: makeLang({
    tabFiles: 'Datoteke', tabVideo: 'Video', tabAudio: 'Zvok', tabSubtitles: 'Podnapisi', tabQueue: 'Čakalna vrsta', tabTools: 'Orodja', tabLog: 'Dnevnik',
    startEncoding: 'Začni kodiranje', pauseEncoding: 'Premor', pauseAndHibernate: 'Premor in mirovanje', resumeEncoding: 'Nadaljuj', stopEncoding: 'Ustavi', ready: 'Pripravljeno', cancelAction: 'Prekliči',
    rateControlTargetSize: 'Ciljna velikost (VBR)', oversizedGuardLabel: 'Če je prevelik:', redoVideoBtn: 'Ponovi video', powerHibernate: 'Mirovanje (Hibernate)', powerHibernateShort: 'Mirovanje', colProgress: 'Napredek', colStatus: 'Stanje',
  }),
  bs: makeLang({
    tabFiles: 'Datoteke', tabVideo: 'Video', tabAudio: 'Zvuk', tabSubtitles: 'Titlovi', tabQueue: 'Red', tabTools: 'Alati', tabLog: 'Dnevnik',
    startEncoding: 'Pokreni kodiranje', pauseEncoding: 'Pauza', pauseAndHibernate: 'Pauza i hibernacija', stopEncoding: 'Zaustavi', ready: 'Spremno', cancelAction: 'Otkaži',
    rateControlTargetSize: 'Ciljna veličina (VBR)', redoVideoBtn: 'Ponovi video', powerHibernate: 'Hibernacija', powerHibernateShort: 'Hibernacija', colProgress: 'Napredak', colStatus: 'Status',
  }),
  sq: makeLang({
    tabFiles: 'Skedarët', tabVideo: 'Video', tabAudio: 'Audio', tabSubtitles: 'Titra', tabQueue: 'Radha', tabTools: 'Mjetet', tabLog: 'Regjistri',
    startEncoding: 'Fillo kodimin', pauseEncoding: 'Pauzë', pauseAndHibernate: 'Pauzë dhe hiberno', stopEncoding: 'Ndalo', ready: 'Gati', cancelAction: 'Anulo',
    rateControlTargetSize: 'Madhësia e synuar (VBR)', redoVideoBtn: 'Ribëj videon', powerHibernate: 'Hiberno', powerHibernateShort: 'Hiberno', colProgress: 'Progresi', colStatus: 'Statusi',
  }),
  el: makeLang({
    tabFiles: 'Αρχεία', tabVideo: 'Βίντεο', tabAudio: 'Ήχος', tabSubtitles: 'Υπότιτλοι', tabQueue: 'Ουρά', tabTools: 'Εργαλεία', tabLog: 'Καταγραφή',
    startEncoding: 'Έναρξη κωδικοποίησης', pauseEncoding: 'Παύση', pauseAndHibernate: 'Παύση & αδρανοποίηση', resumeEncoding: 'Συνέχιση', stopEncoding: 'Διακοπή', addToQueue: 'Προσθήκη στην ουρά', ready: 'Έτοιμο',
    overallProgressLabel: 'Συνολική πρόοδος', activeTaskLabel: 'Ενεργή εργασία', cancelAction: 'Ακύρωση',
    rateControlCrf: 'Ποιότητα (CRF)', rateControlTargetSize: 'Μέγεθος στόχος (VBR)', targetSizeLabel: 'Μέγεθος στόχος',
    oversizedGuardLabel: 'Αν υπερβαίνει το μέγεθος:', oversizedWarn: 'Μόνο προειδοποίηση', oversizedPause: 'Παύση', oversizedPauseHibernate: 'Παύση & αδρανοποίηση', estSizePrefix: 'Εκτ.',
    redoVideoBtn: 'Επανάληψη βίντεο', redoVideoTitle: 'Επανάληψη μόνο βίντεο (διατήρηση ήχου)', cachedAudioBadge: 'ήχος αποθηκευμένος',
    colProgress: 'Πρόοδος', colStatus: 'Κατάσταση', powerHibernate: 'Αδρανοποίηση', powerHibernateShort: 'Αδρανοποίηση', powerHibernateNow: 'Αδρανοποίηση τώρα',
  }),
  tr: makeLang({
    tabFiles: 'Dosyalar', tabVideo: 'Video', tabAudio: 'Ses', tabSubtitles: 'Altyazılar', tabQueue: 'Kuyruk', tabTools: 'Araçlar', tabLog: 'Günlük',
    inputLabel: 'Giriş', outputLabel: 'Çıkış', browse: 'Gözat...', filtersTitle: 'Filtreler', flip: 'Çevir', rotate: 'Döndür', resize: 'Boyutlandır',
    startEncoding: 'Kodlamayı Başlat', pauseEncoding: 'Duraklat', pauseAndHibernate: 'Duraklat ve Hazırda Beklet', resumeEncoding: 'Devam Et', stopEncoding: 'Durdur', addToQueue: 'Kuyruğa Ekle', ready: 'Hazır',
    overallProgressLabel: 'Genel İlerleme', activeTaskLabel: 'Aktif Görev',
    rateControlCrf: 'Kalite (CRF)', rateControlTargetSize: 'Hedef Dosya Boyutu (VBR)', targetSizeLabel: 'Hedef Boyut', targetSizeModeFixed: 'Sabit (MB/GB)', targetSizeModePercent: 'Kaynak %',
    oversizedGuardLabel: 'Boyut aşılırsa:', oversizedWarn: 'Sadece uyar', oversizedPause: 'Duraklat', oversizedPauseHibernate: 'Duraklat ve Hazırda Beklet', estSizePrefix: 'Tah.',
    redoVideoBtn: 'Videoyu Yenile', redoVideoTitle: 'Yalnızca Videoyu Yenile (Sesi Koru)', redoVideoStartBtn: 'Videoyu Yenile ve Başlat', redoVideoSavePausedBtn: 'Duraklatılmış Kaydet', cachedAudioBadge: 'ses korundu',
    colProgress: 'İlerleme', colStatus: 'Durum', toolColName: 'Araç', toolColAction: 'İşlem',
    powerNone: 'Hiçbir şey yapma', powerSleep: 'Uyku', powerHibernate: 'Hazırda Beklet', powerHibernateShort: 'Hazırda Beklet', powerShutdown: 'Bilgisayarı Kapat', powerHibernateNow: 'Şimdi Hazırda Beklet',
    closeDialogTitle: 'Uygulama kapatılsın mı?', closeActionStopExit: 'Kodlamayı Durdur ve Çık', closeActionTray: 'Sistem Tepsisine Küçült', closeActionTaskbar: 'Görev Çubuğuna Küçült', cancelAction: 'İptal',
  }),
  ka: makeLang({
    tabFiles: 'ფაილები', tabVideo: 'ვიდეო', tabAudio: 'აუდიო', tabSubtitles: 'სუბტიტრები', tabQueue: 'რიგი', tabTools: 'ხელსაწყოები', tabLog: 'ჟურნალი',
    startEncoding: 'კოდირების დაწყება', pauseEncoding: 'პაუზა', pauseAndHibernate: 'პაუზა და ჰიბერნაცია', stopEncoding: 'შეჩერება', ready: 'მზადაა', cancelAction: 'გაუქმება',
    rateControlTargetSize: 'სამიზნე ზომა (VBR)', redoVideoBtn: 'ვიდეოს გამეორება', powerHibernate: 'ჰიბერნაცია', powerHibernateShort: 'ჰიბერნაცია', colProgress: 'პროგრესი', colStatus: 'სტატუსი',
  }),
  hy: makeLang({
    tabFiles: 'Ֆայլեր', tabVideo: 'Տեսանյութ', tabAudio: 'Ձայն', tabSubtitles: 'Ենթագրեր', tabQueue: 'Հերթ', tabTools: 'Գործիքներ', tabLog: 'Մատյան',
    startEncoding: 'Սկսել կոդավորումը', pauseEncoding: 'Դադար', pauseAndHibernate: 'Դադար և քուն', stopEncoding: 'Կանգնեցնել', ready: 'Պատրաստ է', cancelAction: 'Չեղարկել',
    rateControlTargetSize: 'Նպատակային չափ (VBR)', redoVideoBtn: 'Կրկնել տեսանյութը', powerHibernate: 'Հիբերնացիա', powerHibernateShort: 'Հիբերնացիա', colProgress: 'Ընթացք', colStatus: 'Կարգավիճակ',
  }),
  az: makeLang({
    tabFiles: 'Fayllar', tabVideo: 'Video', tabAudio: 'Səs', tabSubtitles: 'Altyazılar', tabQueue: 'Növbə', tabTools: 'Alətlər', tabLog: 'Jurnal',
    startEncoding: 'Kodlamanı başlat', pauseEncoding: 'Fasilə', pauseAndHibernate: 'Fasilə və yuxu', stopEncoding: 'Dayandır', ready: 'Hazırdır', cancelAction: 'Ləğv et',
    rateControlTargetSize: 'Hədəf ölçüsü (VBR)', redoVideoBtn: 'Videonu yenilə', powerHibernate: 'Hibernasiya', powerHibernateShort: 'Hibernasiya', colProgress: 'İrəliləyiş', colStatus: 'Status',
  }),
  kk: makeLang({
    tabFiles: 'Файлдар', tabVideo: 'Бейне', tabAudio: 'Дыбыс', tabSubtitles: 'Субтитрлер', tabQueue: 'Кезек', tabTools: 'Құралдар', tabLog: 'Журнал',
    startEncoding: 'Кодтауды бастау', pauseEncoding: 'Кідірту', pauseAndHibernate: 'Кідірту және гибернация', stopEncoding: 'Тоқтату', ready: 'Дайын', cancelAction: 'Болдырмау',
    rateControlTargetSize: 'Мақсатты өлшем (VBR)', redoVideoBtn: 'Бейнені қайталау', powerHibernate: 'Гибернация', powerHibernateShort: 'Гибернация', colProgress: 'Барысы', colStatus: 'Күйі',
  }),
  uz: makeLang({
    tabFiles: 'Fayllar', tabVideo: 'Video', tabAudio: 'Audio', tabSubtitles: 'Subtitrlar', tabQueue: 'Navbat', tabTools: 'Asboblar', tabLog: 'Jurnal',
    startEncoding: 'Kodlashni boshlash', pauseEncoding: 'Pauza', pauseAndHibernate: 'Pauza va gibernatsiya', stopEncoding: 'Toʻxtatish', ready: 'Tayyor', cancelAction: 'Bekor qilish',
    rateControlTargetSize: 'Maqsadli hajm (VBR)', redoVideoBtn: 'Videoni qayta ishlash', powerHibernate: 'Gibernatsiya', powerHibernateShort: 'Gibernatsiya', colProgress: 'Jarayon', colStatus: 'Holat',
  }),
  zh: makeLang({
    tabFiles: '文件', tabVideo: '视频', tabAudio: '音频', tabSubtitles: '字幕', tabHdr: 'HDR', tabQueue: '队列', tabTools: '工具', tabLog: '日志',
    inputLabel: '输入', outputLabel: '输出', browse: '浏览...', containerLabel: '容器', filtersTitle: '滤镜', flip: '翻转', rotate: '旋转', resize: '缩放', undoAutocrop: '撤销 Autocrop', resetCrop: '重置 (0)', left: '左', right: '右', top: '上', bottom: '下',
    startEncoding: '开始编码', pauseEncoding: '暂停', pauseAndHibernate: '暂停并休眠', resumeEncoding: '继续', stopEncoding: '停止', addToQueue: '添加到队列', ready: '就绪',
    overallProgressLabel: '总进度', activeTaskLabel: '当前任务',
    tplSmallFile: '小文件', tplGoodQuality: '高质量', tplBalancedHq: '均衡高质', tplGrainyFilm: '胶片颗粒', tplAnimation: '动画', tplCustom: '自定义',
    rateControlLabel: '码率控制', rateControlCrf: '质量 (CRF)', rateControlTargetSize: '目标文件大小 (VBR)', targetSizeLabel: '目标大小', targetSizeModeFixed: '固定 (MB/GB)', targetSizeModePercent: '源文件 %', targetSizePresetsLabel: '快捷预设', targetSizeOfSource: '源文件', targetSizeBudgetVideo: '视频', targetSizeBudgetAudio: '音频', targetSizeBudgetOverhead: '封装开销',
    oversizedGuardLabel: '超出大小时:', oversizedWarn: '仅警告', oversizedPause: '暂停', oversizedPauseHibernate: '暂停并休眠', estSizePrefix: '预计',
    redoVideoBtn: '重做视频', redoVideoTitle: '仅重做视频（保留音频与元数据）', redoVideoStartBtn: '重做视频并开始', redoVideoSavePausedBtn: '保存并保持暂停', redoVideoUseCurrentTab: '使用视频标签页设置', cachedAudioBadge: '音频已缓存',
    colProgress: '进度', colStatus: '状态', chunksLabel: '分段', toolColName: '工具', toolColPath: '路径', toolColVersion: '版本 / 来源', toolColAction: '操作', externalSubBadge: '外部',
    statusPending: '等待中', statusSkipped: '已跳过', statusRunning: '编码中', statusPaused: '已暂停', statusCompleted: '已完成', statusError: '错误', statusCancelled: '已取消', removeCompleted: '清除已完成', clearQueue: '清空全部', retryFailed: '重试失败', requeueJob: '重试', presetsBtn: '预设 (.json)',
    powerNone: '无操作', powerSleep: '睡眠', powerHibernate: '休眠 (Hibernate)', powerHibernateShort: '休眠', powerShutdown: '关机', powerExecuteNow: '立即执行', powerHibernateNow: '立即休眠', powerCountdownTitle: '系统电源操作',
    closeDialogTitle: '关闭应用程序？', closeActionStopExit: '停止编码并退出', closeActionTray: '最小化到托盘', closeActionTaskbar: '最小化到任务栏', cancelAction: '取消',
    preventSleep: '防止休眠', afterQueue: '队列完成后:', langSearchPlaceholder: '搜索语言...',
  }),
  ja: makeLang({
    tabFiles: 'ファイル', tabVideo: '映像', tabAudio: '音声', tabSubtitles: '字幕', tabHdr: 'HDR', tabQueue: 'キュー', tabTools: 'ツール', tabLog: 'ログ',
    inputLabel: '入力', outputLabel: '出力', browse: '参照...', containerLabel: 'コンテナ', filtersTitle: 'フィルター', flip: '反転', rotate: '回転', resize: 'リサイズ', undoAutocrop: 'Autocrop を戻す', resetCrop: 'リセット (0)', left: '左', right: '右', top: '上', bottom: '下',
    startEncoding: 'エンコード開始', pauseEncoding: '一時停止', pauseAndHibernate: '一時停止して休止状態', resumeEncoding: '再開', stopEncoding: '停止', addToQueue: 'キューに追加', ready: '待機中',
    overallProgressLabel: '全体の進捗', activeTaskLabel: '現在の処理',
    tplSmallFile: '小サイズ', tplGoodQuality: '高画質', tplBalancedHq: 'バランスHQ', tplGrainyFilm: 'フィルム粒状', tplAnimation: 'アニメ', tplCustom: 'カスタム',
    rateControlLabel: 'レート制御', rateControlCrf: '品質 (CRF)', rateControlTargetSize: '目標ファイルサイズ (VBR)', targetSizeLabel: '目標サイズ', targetSizeModeFixed: '固定 (MB/GB)', targetSizeModePercent: '元の %', targetSizePresetsLabel: 'プリセット', targetSizeOfSource: '元サイズ比', targetSizeBudgetVideo: '映像', targetSizeBudgetAudio: '音声', targetSizeBudgetOverhead: 'オーバーヘッド',
    oversizedGuardLabel: 'サイズ超過時:', oversizedWarn: '警告のみ', oversizedPause: '一時停止', oversizedPauseHibernate: '一時停止して休止状態', estSizePrefix: '予測',
    redoVideoBtn: '映像のみ再エンコード', redoVideoTitle: '映像のみやり直す（音声を保持）', redoVideoStartBtn: '映像のみ再実行して開始', redoVideoSavePausedBtn: '保存して一時停止', redoVideoUseCurrentTab: '映像タブの設定を使用', cachedAudioBadge: '音声キャッシュ済',
    colProgress: '進捗', colStatus: '状態', chunksLabel: 'セグメント', toolColName: 'ツール', toolColPath: 'パス', toolColVersion: 'バージョン / 取得元', toolColAction: '操作', externalSubBadge: '外部',
    statusPending: '待機中', statusSkipped: 'スキップ', statusRunning: 'エンコード中', statusPaused: '一時停止', statusCompleted: '完了', statusError: 'エラー', statusCancelled: 'キャンセル', removeCompleted: '完了を削除', clearQueue: 'すべて削除', retryFailed: 'エラーを再試行', requeueJob: '再試行', presetsBtn: 'プリセット (.json)',
    powerNone: '何もしない', powerSleep: 'スリープ', powerHibernate: '休止状態 (Hibernate)', powerHibernateShort: '休止', powerShutdown: 'シャットダウン', powerExecuteNow: '今すぐ実行', powerHibernateNow: '今すぐ休止状態', powerCountdownTitle: '電源アクション',
    closeDialogTitle: 'アプリを閉じますか？', closeActionStopExit: '停止して終了', closeActionTray: 'トレイに格納', closeActionTaskbar: 'タスクバーに最小化', cancelAction: 'キャンセル',
    preventSleep: 'スリープ防止', afterQueue: '完了後:', langSearchPlaceholder: '言語を検索...',
  }),
  ko: makeLang({
    tabFiles: '파일', tabVideo: '비디오', tabAudio: '오디오', tabSubtitles: '자막', tabHdr: 'HDR', tabQueue: '대기열', tabTools: '도구', tabLog: '로그',
    inputLabel: '입력', outputLabel: '출력', browse: '찾아보기...', filtersTitle: '필터', flip: '뒤집기', rotate: '회전', resize: '크기 조절', undoAutocrop: 'Autocrop 실행 취소', resetCrop: '초기화 (0)', left: '왼쪽', right: '오른쪽', top: '위', bottom: '아래',
    startEncoding: '인코딩 시작', pauseEncoding: '일시정지', pauseAndHibernate: '일시정지 및 최대 절전', resumeEncoding: '재개', stopEncoding: '중지', addToQueue: '대기열 추가', ready: '준비됨',
    overallProgressLabel: '전체 진행률', activeTaskLabel: '현재 작업',
    tplSmallFile: '작은 파일', tplGoodQuality: '좋은 화질', tplBalancedHq: '균형 HQ', tplGrainyFilm: '필름 그레인', tplAnimation: '애니메이션', tplCustom: '사용자 지정',
    rateControlLabel: '비트레이트 제어', rateControlCrf: '품질 (CRF)', rateControlTargetSize: '목표 파일 크기 (VBR)', targetSizeLabel: '목표 크기', targetSizeModeFixed: '고정 (MB/GB)', targetSizeModePercent: '원본 %', targetSizePresetsLabel: '빠른 프리셋', targetSizeOfSource: '원본 대비', targetSizeBudgetVideo: '비디오', targetSizeBudgetAudio: '오디오', targetSizeBudgetOverhead: '오버헤드',
    oversizedGuardLabel: '크기 초과 시:', oversizedWarn: '경고만 표시', oversizedPause: '일시정지', oversizedPauseHibernate: '일시정지 및 최대 절전', estSizePrefix: '예상',
    redoVideoBtn: '비디오만 다시', redoVideoTitle: '비디오만 다시 인코딩 (오디오 유지)', redoVideoStartBtn: '비디오만 다시 시작', redoVideoSavePausedBtn: '일시정지로 저장', redoVideoUseCurrentTab: '비디오 탭 설정 사용', cachedAudioBadge: '오디오 보관됨',
    colProgress: '진행률', colStatus: '상태', chunksLabel: '세그먼트', toolColName: '도구', toolColPath: '경로', toolColVersion: '버전 / 출처', toolColAction: '작업', externalSubBadge: '외부',
    statusPending: '대기 중', statusSkipped: '건너뜀', statusRunning: '인코딩 중', statusPaused: '일시정지됨', statusCompleted: '완료됨', statusError: '오류', statusCancelled: '취소됨', removeCompleted: '완료 항목 제거', clearQueue: '모두 지우기', retryFailed: '실패 재시도', requeueJob: '재시도', presetsBtn: '프리셋 (.json)',
    powerNone: '작업 없음', powerSleep: '절전', powerHibernate: '최대 절전 모드', powerHibernateShort: '최대 절전', powerShutdown: '시스템 종료', powerExecuteNow: '지금 실행', powerHibernateNow: '지금 최대 절전', powerCountdownTitle: '시스템 전원 작업',
    closeDialogTitle: '앱을 닫으시겠습니까?', closeActionStopExit: '중지하고 종료', closeActionTray: '트레이로 최소화', closeActionTaskbar: '작업 표시줄로 최소화', cancelAction: '취소',
    preventSleep: '절전 방지', afterQueue: '완료 후:', langSearchPlaceholder: '언어 검색...',
  }),
  vi: makeLang({
    tabFiles: 'Tệp', tabVideo: 'Video', tabAudio: 'Âm thanh', tabSubtitles: 'Phụ đề', tabQueue: 'Hàng đợi', tabTools: 'Công cụ', tabLog: 'Nhật ký',
    startEncoding: 'Bắt đầu mã hóa', pauseEncoding: 'Tạm dừng', pauseAndHibernate: 'Tạm dừng & Ngủ đông', resumeEncoding: 'Tiếp tục', stopEncoding: 'Dừng', addToQueue: 'Thêm vào hàng đợi', ready: 'Sẵn sàng',
    overallProgressLabel: 'Tiến độ tổng', activeTaskLabel: 'Tác vụ hiện tại', cancelAction: 'Hủy',
    rateControlTargetSize: 'Dung lượng mục tiêu (VBR)', oversizedGuardLabel: 'Nếu quá lớn:', redoVideoBtn: 'Làm lại video', powerHibernate: 'Ngủ đông', powerHibernateShort: 'Ngủ đông', colProgress: 'Tiến độ', colStatus: 'Trạng thái',
  }),
  th: makeLang({
    tabFiles: 'ไฟล์', tabVideo: 'วิดีโอ', tabAudio: 'เสียง', tabSubtitles: 'คำบรรยาย', tabQueue: 'คิว', tabTools: 'เครื่องมือ', tabLog: 'บันทึก',
    startEncoding: 'เริ่มเข้ารหัส', pauseEncoding: 'พัก', pauseAndHibernate: 'พักและจำศีล', resumeEncoding: 'ทำต่อ', stopEncoding: 'หยุด', ready: 'พร้อม', cancelAction: 'ยกเลิก',
    rateControlTargetSize: 'ขนาดไฟล์เป้าหมาย (VBR)', redoVideoBtn: 'ทำวิดีโอใหม่', powerHibernate: 'จำศีล', powerHibernateShort: 'จำศีล', colProgress: 'ความคืบหน้า', colStatus: 'สถานะ',
  }),
  id: makeLang({
    tabFiles: 'Berkas', tabVideo: 'Video', tabAudio: 'Audio', tabSubtitles: 'Takarir', tabQueue: 'Antrean', tabTools: 'Alat', tabLog: 'Log',
    startEncoding: 'Mulai Enkode', pauseEncoding: 'Jeda', pauseAndHibernate: 'Jeda & Hibernasi', resumeEncoding: 'Lanjutkan', stopEncoding: 'Hentikan', addToQueue: 'Tambah ke Antrean', ready: 'Siap',
    overallProgressLabel: 'Kemajuan Total', activeTaskLabel: 'Tugas Aktif', cancelAction: 'Batal',
    rateControlTargetSize: 'Ukuran Target (VBR)', oversizedGuardLabel: 'Jika terlalu besar:', redoVideoBtn: 'Ulangi Video', powerHibernate: 'Hibernasi', powerHibernateShort: 'Hibernasi', colProgress: 'Kemajuan', colStatus: 'Status',
  }),
  ms: makeLang({
    tabFiles: 'Fail', tabVideo: 'Video', tabAudio: 'Audio', tabSubtitles: 'Sarikata', tabQueue: 'Baris Gilir', tabTools: 'Alatan', tabLog: 'Log',
    startEncoding: 'Mula Pengekodan', pauseEncoding: 'Jeda', pauseAndHibernate: 'Jeda & Hibernasi', stopEncoding: 'Henti', ready: 'Sedia', cancelAction: 'Batal',
    rateControlTargetSize: 'Saiz Sasaran (VBR)', redoVideoBtn: 'Ulang Video', powerHibernate: 'Hibernasi', powerHibernateShort: 'Hibernasi', colProgress: 'Kemajuan', colStatus: 'Status',
  }),
  tl: makeLang({
    tabFiles: 'Mga File', tabVideo: 'Video', tabAudio: 'Audio', tabSubtitles: 'Mga Subtitle', tabQueue: 'Pila', tabTools: 'Mga Tool', tabLog: 'Log',
    startEncoding: 'Simulan ang Encoding', pauseEncoding: 'I-pause', pauseAndHibernate: 'I-pause at Hibernate', stopEncoding: 'Ihinto', ready: 'Handa', cancelAction: 'Kanselahin',
    rateControlTargetSize: 'Target na Laki (VBR)', redoVideoBtn: 'Ulitin ang Video', powerHibernate: 'Hibernate', powerHibernateShort: 'Hibernate', colProgress: 'Progreso', colStatus: 'Katayuan',
  }),
  hi: makeLang({
    tabFiles: 'फ़ाइलें', tabVideo: 'वीडियो', tabAudio: 'ऑडियो', tabSubtitles: 'उपशीर्षक', tabQueue: 'कतार', tabTools: 'उपकरण', tabLog: 'लॉग',
    startEncoding: 'एनकोडिंग शुरू करें', pauseEncoding: 'रोकें', pauseAndHibernate: 'रोकें और हाइबरनेट', resumeEncoding: 'जारी रखें', stopEncoding: 'बंद करें', addToQueue: 'कतार में जोड़ें', ready: 'तैयार',
    overallProgressLabel: 'कुल प्रगति', activeTaskLabel: 'सक्रिय कार्य', cancelAction: 'रद्द करें',
    rateControlTargetSize: 'लक्ष्य फ़ाइल आकार (VBR)', oversizedGuardLabel: 'यदि आकार अधिक हो:', redoVideoBtn: 'केवल वीडियो फिर करें', powerHibernate: 'हाइबरनेट', powerHibernateShort: 'हाइबरनेट', colProgress: 'प्रगति', colStatus: 'स्थिति',
  }),
  bn: makeLang({
    tabFiles: 'ফাইল', tabVideo: 'ভিডিও', tabAudio: 'অডিও', tabSubtitles: 'সাবটাইটেল', tabQueue: 'সারি', tabTools: 'টুলস', tabLog: 'লগ',
    startEncoding: 'এনকোডিং শুরু', pauseEncoding: 'বিরতি', pauseAndHibernate: 'বিরতি ও হাইবারনেট', stopEncoding: 'থামান', ready: 'প্রস্তুত', cancelAction: 'বাতিল',
    rateControlTargetSize: 'লক্ষ্য আকার (VBR)', redoVideoBtn: 'ভিডিও পুনরায়', powerHibernate: 'হাইবারনেট', powerHibernateShort: 'হাইবারনেট', colProgress: 'অগ্রগতি', colStatus: 'অবস্থা',
  }),
  ta: makeLang({
    tabFiles: 'கோப்புகள்', tabVideo: 'வீடியோ', tabAudio: 'ஆடியோ', tabSubtitles: 'துணைத்தலைப்புகள்', tabQueue: 'வரிசை', tabTools: 'கருவிகள்', tabLog: 'பதிவு',
    startEncoding: 'குறியாக்கம் தொடங்கு', pauseEncoding: 'இடைநிறுத்து', pauseAndHibernate: 'இடைநிறுத்தி Hibernate', stopEncoding: 'நிறுத்து', ready: 'தயார்', cancelAction: 'ரத்து செய்',
    rateControlTargetSize: 'இலக்கு அளவு (VBR)', redoVideoBtn: 'வீடியோ மீண்டும்', powerHibernate: 'Hibernate', powerHibernateShort: 'Hibernate', colProgress: 'முன்னேற்றம்', colStatus: 'நிலை',
  }),
  te: makeLang({
    tabFiles: 'ఫైళ్లు', tabVideo: 'వీడియో', tabAudio: 'ఆడియో', tabSubtitles: 'ఉపశీర్షికలు', tabQueue: 'వరుస', tabTools: 'సాధనాలు', tabLog: 'లాగ్',
    startEncoding: 'ఎన్‌కోడింగ్ ప్రారంభించు', pauseEncoding: 'విరామం', pauseAndHibernate: 'విరామం & Hibernate', stopEncoding: 'ఆపు', ready: 'సిద్ధం', cancelAction: 'రద్దు చేయి',
    rateControlTargetSize: 'లక్ష్య పరిమాణం (VBR)', redoVideoBtn: 'వీడియో మళ్లీ', powerHibernate: 'Hibernate', powerHibernateShort: 'Hibernate', colProgress: 'పురోగతి', colStatus: 'స్థితి',
  }),
  mr: makeLang({
    tabFiles: 'फायली', tabVideo: 'व्हिडिओ', tabAudio: 'ऑडिओ', tabSubtitles: 'सबटायटल्स', tabQueue: 'रांग', tabTools: 'साधने', tabLog: 'लॉग',
    startEncoding: 'एन्कोडिंग सुरू करा', pauseEncoding: 'थांबवा', pauseAndHibernate: 'थांबवा आणि हायबरनेट', stopEncoding: 'बंद करा', ready: 'तयार', cancelAction: 'रद्द करा',
    rateControlTargetSize: 'लक्ष्य आकार (VBR)', redoVideoBtn: 'फक्त व्हिडिओ पुन्हा', powerHibernate: 'हायबरनेट', powerHibernateShort: 'हायबरनेट', colProgress: 'प्रगती', colStatus: 'स्थिती',
  }),
  ur: makeLang({
    tabFiles: 'فائلیں', tabVideo: 'ویڈیو', tabAudio: 'آڈیو', tabSubtitles: 'سب ٹائٹلز', tabQueue: 'قطار', tabTools: 'ٹولز', tabLog: 'لاگ',
    startEncoding: 'انکوڈنگ شروع کریں', pauseEncoding: 'توقف', pauseAndHibernate: 'توقف اور ہائبرنیٹ', resumeEncoding: 'جاری رکھیں', stopEncoding: 'بند کریں', ready: 'تیار', cancelAction: 'منسوخ',
    rateControlTargetSize: 'ہدف سائز (VBR)', redoVideoBtn: 'ویڈیو دوبارہ', powerHibernate: 'ہائبرنیٹ', powerHibernateShort: 'ہائبرنیٹ', colProgress: 'پیشرفت', colStatus: 'حالت',
  }),
  ar: makeLang({
    tabFiles: 'الملفات', tabVideo: 'فيديو', tabAudio: 'صوت', tabSubtitles: 'الترجمة', tabHdr: 'HDR', tabQueue: 'قائمة الانتظار', tabTools: 'الأدوات', tabLog: 'السجل',
    inputLabel: 'الإدخال', outputLabel: 'الإخراج', browse: 'استعراض...', filtersTitle: 'الفلاتر', flip: 'قلب', rotate: 'تدوير', resize: 'تغيير الحجم',
    startEncoding: 'بدء الترميز', pauseEncoding: 'إيقاف مؤقت', pauseAndHibernate: 'إيقاف مؤقت وإسبات', resumeEncoding: 'استئناف', stopEncoding: 'إيقاف', addToQueue: 'إضافة للقائمة', ready: 'جاهز',
    overallProgressLabel: 'التقدم الإجمالي', activeTaskLabel: 'المهمة الحالية',
    rateControlCrf: 'الجودة (CRF)', rateControlTargetSize: 'الحجم المستهدف (VBR)', targetSizeLabel: 'الحجم المستهدف',
    oversizedGuardLabel: 'إذا تجاوز الحجم:', oversizedWarn: 'تحذير فقط', oversizedPause: 'إيقاف مؤقت', oversizedPauseHibernate: 'إيقاف مؤقت وإسبات', estSizePrefix: 'تقدير',
    redoVideoBtn: 'إعادة الفيديو', redoVideoTitle: 'إعادة الفيديو فقط (الاحتفاظ بالصوت)', redoVideoStartBtn: 'إعادة الفيديو والبدء', cachedAudioBadge: 'الصوت محفوظ',
    colProgress: 'التقدم', colStatus: 'الحالة', toolColName: 'الأداة', toolColAction: 'إجراء',
    powerNone: 'لا شيء', powerSleep: 'سكون', powerHibernate: 'إسبات (Hibernate)', powerHibernateShort: 'إسبات', powerShutdown: 'إيقاف التشغيل', powerHibernateNow: 'إسبات الآن',
    closeDialogTitle: 'إغلاق التطبيق؟', closeActionStopExit: 'إيقاف الترميز والخروج', closeActionTray: 'تصغير إلى علبة النظام', closeActionTaskbar: 'تصغير إلى شريط المهام', cancelAction: 'إلغاء',
    preventSleep: 'منع السكون', langSearchPlaceholder: 'ابحث عن لغة...',
  }),
  he: makeLang({
    tabFiles: 'קבצים', tabVideo: 'וידאו', tabAudio: 'שמע', tabSubtitles: 'כתוביות', tabQueue: 'תור', tabTools: 'כלים', tabLog: 'יומן',
    inputLabel: 'קלט', outputLabel: 'פלט', browse: 'עיון...', filtersTitle: 'מסננים', flip: 'היפוך', rotate: 'סיבוב', resize: 'שינוי גודל',
    startEncoding: 'התחל קידוד', pauseEncoding: 'השהה', pauseAndHibernate: 'השהה ומצב תרדמת', resumeEncoding: 'המשך', stopEncoding: 'עצור', addToQueue: 'הוסף לתור', ready: 'מוכן',
    overallProgressLabel: 'התקדמות כוללת', activeTaskLabel: 'משימה פעילה',
    rateControlCrf: 'איכות (CRF)', rateControlTargetSize: 'גודל יעד (VBR)', targetSizeLabel: 'גודל יעד',
    oversizedGuardLabel: 'אם חורג מהגודל:', oversizedWarn: 'התראה בלבד', oversizedPause: 'השהה', oversizedPauseHibernate: 'השהה ותרדמת', estSizePrefix: 'משוער',
    redoVideoBtn: 'קודד וידאו מחדש', redoVideoTitle: 'קודד רק וידאו מחדש (שמור שמע)', cachedAudioBadge: 'שמע שמור',
    colProgress: 'התקדמות', colStatus: 'סטטוס', powerHibernate: 'מצב תרדמת', powerHibernateShort: 'תרדמת', powerHibernateNow: 'תרדמת כעת',
    closeDialogTitle: 'לסגור את היישום?', closeActionStopExit: 'עצור קידוד וצא', closeActionTray: 'מזער למגש המערכת', closeActionTaskbar: 'מזער לשורת המשימות', cancelAction: 'ביטול',
    langSearchPlaceholder: 'חיפוש שפה...',
  }),
  fa: makeLang({
    tabFiles: 'فایل‌ها', tabVideo: 'ویدیو', tabAudio: 'صدا', tabSubtitles: 'زیرنویس', tabQueue: 'صف', tabTools: 'ابزارها', tabLog: 'گزارش',
    startEncoding: 'شروع کدگذاری', pauseEncoding: 'توقف موقت', pauseAndHibernate: 'توقف و خواب زمستانی', resumeEncoding: 'ادامه', stopEncoding: 'توقف', addToQueue: 'افزودن به صف', ready: 'آماده',
    overallProgressLabel: 'پیشرفت کل', activeTaskLabel: 'فعالیت جاری',
    rateControlTargetSize: 'حجم هدف (VBR)', oversizedGuardLabel: 'اگر بیش از حد بود:', redoVideoBtn: 'بازکدگذاری ویدیو', powerHibernate: 'خواب زمستانی', powerHibernateShort: 'هایبرنیت', colProgress: 'پیشرفت', colStatus: 'وضعیت',
    closeDialogTitle: 'بستن برنامه؟', closeActionStopExit: 'توقف و خروج', closeActionTray: 'کوچک‌سازی به سینی سیستم', closeActionTaskbar: 'کوچک‌سازی به نوار وظیفه', cancelAction: 'لغو',
  }),
  sw: makeLang({
    tabFiles: 'Faili', tabVideo: 'Video', tabAudio: 'Sauti', tabSubtitles: 'Manukuu', tabQueue: 'Foleni', tabTools: 'Zana', tabLog: 'Kumbukumbu',
    startEncoding: 'Anza Kusimba', pauseEncoding: 'Sitisha', pauseAndHibernate: 'Sitisha na Hibernate', stopEncoding: 'Simamisha', ready: 'Tayari', cancelAction: 'Ghairi',
    rateControlTargetSize: 'Ukubwa Lengwa (VBR)', redoVideoBtn: 'Rudia Video', powerHibernate: 'Hibernate', powerHibernateShort: 'Hibernate', colProgress: 'Maendeleo', colStatus: 'Hali',
  }),
  am: makeLang({
    tabFiles: 'ፋይሎች', tabVideo: 'ቪዲዮ', tabAudio: 'ድምጽ', tabSubtitles: 'ንዑስ ርዕሶች', tabQueue: 'ወረፋ', tabTools: 'መሳሪያዎች', tabLog: 'መዝገብ',
    startEncoding: 'ኢንኮዲንግ ጀምር', pauseEncoding: 'አቁም', pauseAndHibernate: 'አቁም እና Hibernate', stopEncoding: 'ጨርስ', ready: 'ዝግጁ', cancelAction: 'ሰርዝ',
    rateControlTargetSize: 'የታለመ መጠን (VBR)', redoVideoBtn: 'ቪዲዮ እንደገና', powerHibernate: 'Hibernate', powerHibernateShort: 'Hibernate', colProgress: 'ሂደት', colStatus: 'ሁኔታ',
  }),
  af: makeLang({
    tabFiles: 'Lêers', tabVideo: 'Video', tabAudio: 'Klank', tabSubtitles: 'Onderskrifte', tabQueue: 'Waglys', tabTools: 'Nutsgoed', tabLog: 'Logboek',
    startEncoding: 'Begin Kodering', pauseEncoding: 'Pouseer', pauseAndHibernate: 'Pouseer en Hiberneer', resumeEncoding: 'Hervat', stopEncoding: 'Stop', ready: 'Gereed', cancelAction: 'Kanselleer',
    rateControlTargetSize: 'Teikengrootte (VBR)', oversizedGuardLabel: 'As te groot:', redoVideoBtn: 'Herdoen Video', powerHibernate: 'Hiberneer', powerHibernateShort: 'Hiberneer', colProgress: 'Vordering', colStatus: 'Status',
  }),
};

// Backwards-compatible alias used across existing components
export const TRANSLATIONS = translations;
