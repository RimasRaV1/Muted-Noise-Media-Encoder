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

  // Tools tab
  toolsTitle: 'Vietiniai įrankiai (./tools/ — be sisteminio PATH)',
  toolsSubtitle: 'Programa naudoja tik vietinį ./tools/ aplanką ir saugų ASCII ./temp/ aplanką. Atnaujinkite trūkstamus įrankius 1 paspaudimu iš oficialių GitHub Releases.',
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

  toolsTitle: 'Portable Tools (./tools/ — zero system PATH dependency)',
  toolsSubtitle: 'All binaries live inside ./tools/ with safe ASCII ./temp/ scratch folders. Install or update missing tools in 1 click from GitHub Releases.',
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
    filtersTitle: 'Filtri', startEncoding: 'Sākt kodēšanu', pauseEncoding: 'Pauze', resumeEncoding: 'Turpināt', stopEncoding: 'Apturēt', addToQueue: 'Pievienot rindai', ready: 'Gatavs',
    overallProgressLabel: 'Kopējais progress', activeTaskLabel: 'Aktīvā darbība',
    tplSmallFile: 'Mazs fails', tplGoodQuality: 'Laba kvalitāte', tplBalancedHq: 'Sabalansēta HQ', tplGrainyFilm: 'Graudainai filmai', tplAnimation: 'Animācijai', tplCustom: 'Pielāgots',
    closeDialogTitle: 'Aizvērt lietotni?', closeActionStopExit: 'Apturēt kodēšanu un aizvērt', closeActionTray: 'Minimizēt uz tekni (Tray)', closeActionTaskbar: 'Minimizēt uz uzdevumjoslu', cancelAction: 'Atcelt',
    preventSleep: 'Neļaut iemigt', afterQueue: 'Pēc rindas:', langSearchPlaceholder: 'Meklēt valodu...', langSortSmart: 'Gudri', langSortRegion: 'Reģions',
  }),
  et: makeLang({
    tabFiles: 'Failid', tabVideo: 'Video', tabAudio: 'Heli', tabSubtitles: 'Subtiitrid', tabHdr: 'HDR', tabQueue: 'Järjekord', tabTools: 'Tööriistad', tabLog: 'Logi',
    inputLabel: 'Sisend', outputLabel: 'Väljund', browse: 'Sirvi...', containerLabel: 'Konteiner',
    filtersTitle: 'Filtrid', startEncoding: 'Alusta kodeerimist', pauseEncoding: 'Paus', resumeEncoding: 'Jätka', stopEncoding: 'Peata', addToQueue: 'Lisa järjekorda', ready: 'Valmis',
    overallProgressLabel: 'Üldine edenemine', activeTaskLabel: 'Aktiivne tegevus',
    tplSmallFile: 'Väike fail', tplGoodQuality: 'Hea kvaliteet', tplBalancedHq: 'Tasakaalus HQ', tplGrainyFilm: 'Teraline film', tplAnimation: 'Animatsioon', tplCustom: 'Kohandatud',
    closeDialogTitle: 'Sulgeda rakendus?', closeActionStopExit: 'Peata kodeerimine ja sulge', closeActionTray: 'Peida süsteemisalve', closeActionTaskbar: 'Minimeeri tegumiribale', cancelAction: 'Tühista',
    preventSleep: 'Väldi uinumist', afterQueue: 'Pärast järjekorda:', langSearchPlaceholder: 'Otsi keelt...', langSortSmart: 'Nutikas', langSortRegion: 'Piirkond',
  }),
  pl: makeLang({
    tabFiles: 'Pliki', tabVideo: 'Wideo', tabAudio: 'Audio', tabSubtitles: 'Napisy', tabHdr: 'HDR', tabQueue: 'Kolejka', tabTools: 'Narzędzia', tabLog: 'Dziennik',
    inputLabel: 'Wejście', outputLabel: 'Wyjście', browse: 'Przeglądaj...', containerLabel: 'Kontener',
    filtersTitle: 'Filtry', startEncoding: 'Rozpocznij kodowanie', pauseEncoding: 'Pauza', resumeEncoding: 'Wznów', stopEncoding: 'Zatrzymaj', addToQueue: 'Dodaj do kolejki', ready: 'Gotowy',
    overallProgressLabel: 'Ogólny postęp', activeTaskLabel: 'Bieżące zadanie',
    tplSmallFile: 'Mały plik', tplGoodQuality: 'Dobra jakość', tplBalancedHq: 'Zbalansowana HQ', tplGrainyFilm: 'Film z ziarnem', tplAnimation: 'Animacja', tplCustom: 'Własny',
    closeDialogTitle: 'Zamknąć aplikację?', closeActionStopExit: 'Zatrzymaj kodowanie i zamknij', closeActionTray: 'Minimalizuj do zasobnika', closeActionTaskbar: 'Minimalizuj na pasek zadań', cancelAction: 'Anuluj',
    preventSleep: 'Nie usypiaj', afterQueue: 'Po kolejce:', langSearchPlaceholder: 'Szukaj języka...', langSortSmart: 'Inteligentne', langSortRegion: 'Region',
  }),
  uk: makeLang({
    tabFiles: 'Файли', tabVideo: 'Відео', tabAudio: 'Аудіо', tabSubtitles: 'Субтитри', tabHdr: 'HDR', tabQueue: 'Черга', tabTools: 'Інструменти', tabLog: 'Журнал',
    inputLabel: 'Вхід', outputLabel: 'Вихід', browse: 'Огляд...', containerLabel: 'Контейнер',
    filtersTitle: 'Фільтри', startEncoding: 'Почати кодування', pauseEncoding: 'Пауза', resumeEncoding: 'Продовжити', stopEncoding: 'Зупинити', addToQueue: 'Додати до черги', ready: 'Готово',
    overallProgressLabel: 'Загальний прогрес', activeTaskLabel: 'Поточна дія',
    tplSmallFile: 'Малий файл', tplGoodQuality: 'Хороша якість', tplBalancedHq: 'Збалансована HQ', tplGrainyFilm: 'Зернисте кіно', tplAnimation: 'Анімація', tplCustom: 'Власний',
    closeDialogTitle: 'Закрити програму?', closeActionStopExit: 'Зупинити кодування і вийти', closeActionTray: 'Згорнути в трей', closeActionTaskbar: 'Згорнути на панель завдань', cancelAction: 'Скасувати',
    preventSleep: 'Не засинати', afterQueue: 'Після черги:', langSearchPlaceholder: 'Пошук мови...', langSortSmart: 'Розумно', langSortRegion: 'Регіон',
  }),
  ru: makeLang({
    tabFiles: 'Файлы', tabVideo: 'Видео', tabAudio: 'Аудио', tabSubtitles: 'Субтитры', tabHdr: 'HDR', tabQueue: 'Очередь', tabTools: 'Инструменты', tabLog: 'Журнал',
    inputLabel: 'Вход', outputLabel: 'Выход', browse: 'Обзор...', containerLabel: 'Контейнер',
    filtersTitle: 'Фильтры', startEncoding: 'Начать кодирование', pauseEncoding: 'Пауза', resumeEncoding: 'Продолжить', stopEncoding: 'Остановить', addToQueue: 'В очередь', ready: 'Готово',
    overallProgressLabel: 'Общий прогресс', activeTaskLabel: 'Текущая задача',
    tplSmallFile: 'Малый файл', tplGoodQuality: 'Хорошее качество', tplBalancedHq: 'Сбалансир. HQ', tplGrainyFilm: 'Зернистое кино', tplAnimation: 'Анимация', tplCustom: 'Свой',
    closeDialogTitle: 'Закрыть программу?', closeActionStopExit: 'Остановить кодирование и выйти', closeActionTray: 'Свернуть в трей', closeActionTaskbar: 'Свернуть в панель задач', cancelAction: 'Отмена',
    preventSleep: 'Не засыпать', afterQueue: 'После очереди:', langSearchPlaceholder: 'Поиск языка...', langSortSmart: 'Умная', langSortRegion: 'Регион',
  }),
  be: makeLang({
    tabFiles: 'Файлы', tabVideo: 'Відэа', tabAudio: 'Аўдыя', tabSubtitles: 'Субтытры', tabQueue: 'Чарга', tabTools: 'Інструменты', tabLog: 'Журнал',
    startEncoding: 'Пачаць кадзіраванне', pauseEncoding: 'Паўза', resumeEncoding: 'Працягнуць', stopEncoding: 'Спыніць', addToQueue: 'Дадаць у чаргу', ready: 'Гатова',
    overallProgressLabel: 'Агульны прагрэс', activeTaskLabel: 'Бягучая задача',
    closeDialogTitle: 'Закрыць праграму?', closeActionStopExit: 'Спыніць і выйсці', closeActionTray: 'Згарнуць у трэй', closeActionTaskbar: 'Згарнуць на панэль задач', cancelAction: 'Адмена',
  }),
  de: makeLang({
    tabFiles: 'Dateien', tabVideo: 'Video', tabAudio: 'Audio', tabSubtitles: 'Untertitel', tabHdr: 'HDR', tabQueue: 'Warteschlange', tabTools: 'Werkzeuge', tabLog: 'Protokoll',
    inputLabel: 'Eingabe', outputLabel: 'Ausgabe', browse: 'Durchsuchen...', containerLabel: 'Container',
    filtersTitle: 'Filter', startEncoding: 'Kodierung starten', pauseEncoding: 'Pause', resumeEncoding: 'Fortsetzen', stopEncoding: 'Stoppen', addToQueue: 'Zur Warteschlange', ready: 'Bereit',
    overallProgressLabel: 'Gesamtfortschritt', activeTaskLabel: 'Aktive Aufgabe',
    tplSmallFile: 'Kleine Datei', tplGoodQuality: 'Gute Qualität', tplBalancedHq: 'Ausgewogen HQ', tplGrainyFilm: 'Körniger Film', tplAnimation: 'Animation', tplCustom: 'Benutzerdefiniert',
    closeDialogTitle: 'Anwendung schließen?', closeActionStopExit: 'Kodierung stoppen & beenden', closeActionTray: 'In Infobereich minimieren', closeActionTaskbar: 'In Taskleiste minimieren', cancelAction: 'Abbrechen',
    preventSleep: 'Ruhezustand verhindern', afterQueue: 'Nach Warteschlange:', langSearchPlaceholder: 'Sprache suchen...', langSortSmart: 'Smart', langSortRegion: 'Region',
  }),
  fr: makeLang({
    tabFiles: 'Fichiers', tabVideo: 'Vidéo', tabAudio: 'Audio', tabSubtitles: 'Sous-titres', tabHdr: 'HDR', tabQueue: 'File', tabTools: 'Outils', tabLog: 'Journal',
    inputLabel: 'Entrée', outputLabel: 'Sortie', browse: 'Parcourir...', containerLabel: 'Conteneur',
    filtersTitle: 'Filtres', startEncoding: 'Démarrer', pauseEncoding: 'Pause', resumeEncoding: 'Reprendre', stopEncoding: 'Arrêter', addToQueue: 'Ajouter à la file', ready: 'Prêt',
    overallProgressLabel: 'Progression globale', activeTaskLabel: 'Tâche en cours',
    tplSmallFile: 'Petit fichier', tplGoodQuality: 'Bonne qualité', tplBalancedHq: 'HQ équilibrée', tplGrainyFilm: 'Film granuleux', tplAnimation: 'Animation', tplCustom: 'Personnalisé',
    closeDialogTitle: 'Fermer l’application ?', closeActionStopExit: 'Arrêter et quitter', closeActionTray: 'Réduire dans la zone de notification', closeActionTaskbar: 'Réduire dans la barre des tâches', cancelAction: 'Annuler',
    preventSleep: 'Empêcher la veille', afterQueue: 'Après la file :', langSearchPlaceholder: 'Rechercher une langue...', langSortSmart: 'Intelligent', langSortRegion: 'Région',
  }),
  es: makeLang({
    tabFiles: 'Archivos', tabVideo: 'Vídeo', tabAudio: 'Audio', tabSubtitles: 'Subtítulos', tabHdr: 'HDR', tabQueue: 'Cola', tabTools: 'Herramientas', tabLog: 'Registro',
    inputLabel: 'Entrada', outputLabel: 'Salida', browse: 'Examinar...', containerLabel: 'Contenedor',
    filtersTitle: 'Filtros', startEncoding: 'Iniciar codificación', pauseEncoding: 'Pausar', resumeEncoding: 'Reanudar', stopEncoding: 'Detener', addToQueue: 'Añadir a la cola', ready: 'Listo',
    overallProgressLabel: 'Progreso total', activeTaskLabel: 'Tarea activa',
    tplSmallFile: 'Archivo pequeño', tplGoodQuality: 'Buena calidad', tplBalancedHq: 'HQ equilibrada', tplGrainyFilm: 'Cine con grano', tplAnimation: 'Animación', tplCustom: 'Personalizado',
    closeDialogTitle: '¿Cerrar la aplicación?', closeActionStopExit: 'Detener y salir', closeActionTray: 'Minimizar a la bandeja', closeActionTaskbar: 'Minimizar a la barra de tareas', cancelAction: 'Cancelar',
    preventSleep: 'Evitar suspensión', afterQueue: 'Tras la cola:', langSearchPlaceholder: 'Buscar idioma...', langSortSmart: 'Inteligente', langSortRegion: 'Región',
  }),
  it: makeLang({
    tabFiles: 'File', tabVideo: 'Video', tabAudio: 'Audio', tabSubtitles: 'Sottotitoli', tabHdr: 'HDR', tabQueue: 'Coda', tabTools: 'Strumenti', tabLog: 'Registro',
    inputLabel: 'Ingresso', outputLabel: 'Uscita', browse: 'Sfoglia...', containerLabel: 'Contenitore',
    filtersTitle: 'Filtri', startEncoding: 'Avvia codifica', pauseEncoding: 'Pausa', resumeEncoding: 'Riprendi', stopEncoding: 'Interrompi', addToQueue: 'Aggiungi alla coda', ready: 'Pronto',
    overallProgressLabel: 'Avanzamento totale', activeTaskLabel: 'Attività corrente',
    tplSmallFile: 'File piccolo', tplGoodQuality: 'Buona qualità', tplBalancedHq: 'HQ bilanciata', tplGrainyFilm: 'Film con grana', tplAnimation: 'Animazione', tplCustom: 'Personalizzato',
    closeDialogTitle: 'Chiudere l’applicazione?', closeActionStopExit: 'Ferma codifica ed esci', closeActionTray: 'Riduci nell’area di notifica', closeActionTaskbar: 'Riduci a icona', cancelAction: 'Annulla',
    preventSleep: 'Impedisci sospensione', afterQueue: 'Dopo la coda:', langSearchPlaceholder: 'Cerca lingua...', langSortSmart: 'Smart', langSortRegion: 'Regione',
  }),
  pt: makeLang({
    tabFiles: 'Arquivos', tabVideo: 'Vídeo', tabAudio: 'Áudio', tabSubtitles: 'Legendas', tabHdr: 'HDR', tabQueue: 'Fila', tabTools: 'Ferramentas', tabLog: 'Registo',
    inputLabel: 'Entrada', outputLabel: 'Saída', browse: 'Procurar...', containerLabel: 'Contentor',
    filtersTitle: 'Filtros', startEncoding: 'Iniciar codificação', pauseEncoding: 'Pausar', resumeEncoding: 'Retomar', stopEncoding: 'Parar', addToQueue: 'Adicionar à fila', ready: 'Pronto',
    overallProgressLabel: 'Progresso geral', activeTaskLabel: 'Tarefa ativa',
    tplSmallFile: 'Arquivo pequeno', tplGoodQuality: 'Boa qualidade', tplBalancedHq: 'HQ equilibrada', tplGrainyFilm: 'Filme granulado', tplAnimation: 'Animação', tplCustom: 'Personalizado',
    closeDialogTitle: 'Fechar aplicação?', closeActionStopExit: 'Parar codificação e sair', closeActionTray: 'Minimizar para a bandeja', closeActionTaskbar: 'Minimizar para a barra de tarefas', cancelAction: 'Cancelar',
    preventSleep: 'Impedir suspensão', afterQueue: 'Após a fila:', langSearchPlaceholder: 'Pesquisar idioma...',
  }),
  nl: makeLang({
    tabFiles: 'Bestanden', tabVideo: 'Video', tabAudio: 'Audio', tabSubtitles: 'Ondertitels', tabQueue: 'Wachtrij', tabTools: 'Hulpmiddelen', tabLog: 'Logboek',
    inputLabel: 'Invoer', outputLabel: 'Uitvoer', browse: 'Bladeren...', filtersTitle: 'Filters',
    startEncoding: 'Coderen starten', pauseEncoding: 'Pauzeren', resumeEncoding: 'Hervatten', stopEncoding: 'Stoppen', addToQueue: 'Aan wachtrij toevoegen', ready: 'Gereed',
    overallProgressLabel: 'Totale voortgang', activeTaskLabel: 'Actieve taak',
    closeDialogTitle: 'App sluiten?', closeActionStopExit: 'Stoppen en afsluiten', closeActionTray: 'Minimaliseren naar systeemvak', closeActionTaskbar: 'Minimaliseren naar taakbalk', cancelAction: 'Annuleren',
  }),
  sv: makeLang({
    tabFiles: 'Filer', tabVideo: 'Video', tabAudio: 'Ljud', tabSubtitles: 'Undertexter', tabQueue: 'Kö', tabTools: 'Verktyg', tabLog: 'Logg',
    startEncoding: 'Starta kodning', pauseEncoding: 'Pausa', resumeEncoding: 'Återuppta', stopEncoding: 'Stoppa', addToQueue: 'Lägg i kö', ready: 'Redo',
    overallProgressLabel: 'Total framsteg', activeTaskLabel: 'Aktiv uppgift',
    closeDialogTitle: 'Stänga appen?', closeActionStopExit: 'Stoppa kodning och avsluta', closeActionTray: 'Minimera till systemfältet', closeActionTaskbar: 'Minimera till aktivitetsfältet', cancelAction: 'Avbryt',
  }),
  no: makeLang({
    tabFiles: 'Filer', tabVideo: 'Video', tabAudio: 'Lyd', tabSubtitles: 'Undertekster', tabQueue: 'Kø', tabTools: 'Verktøy', tabLog: 'Logg',
    startEncoding: 'Start koding', pauseEncoding: 'Pause', resumeEncoding: 'Fortsett', stopEncoding: 'Stopp', addToQueue: 'Legg i kø', ready: 'Klar',
    overallProgressLabel: 'Samlet fremdrift', activeTaskLabel: 'Aktiv oppgave',
    closeDialogTitle: 'Lukke programmet?', closeActionStopExit: 'Stopp og avslutt', closeActionTray: 'Minimer til systemfeltet', closeActionTaskbar: 'Minimer til oppgavelinjen', cancelAction: 'Avbryt',
  }),
  da: makeLang({
    tabFiles: 'Filer', tabVideo: 'Video', tabAudio: 'Lyd', tabSubtitles: 'Undertekster', tabQueue: 'Kø', tabTools: 'Værktøjer', tabLog: 'Log',
    startEncoding: 'Start kodning', pauseEncoding: 'Pause', resumeEncoding: 'Genoptag', stopEncoding: 'Stop', addToQueue: 'Tilføj til kø', ready: 'Klar',
    overallProgressLabel: 'Samlet fremgang', activeTaskLabel: 'Aktiv opgave',
    closeDialogTitle: 'Luk programmet?', closeActionStopExit: 'Stop og afslut', closeActionTray: 'Minimer til bakken', closeActionTaskbar: 'Minimer til proceslinjen', cancelAction: 'Annuller',
  }),
  fi: makeLang({
    tabFiles: 'Tiedostot', tabVideo: 'Video', tabAudio: 'Ääni', tabSubtitles: 'Tekstitykset', tabQueue: 'Jono', tabTools: 'Työkalut', tabLog: 'Loki',
    startEncoding: 'Aloita koodaus', pauseEncoding: 'Tauko', resumeEncoding: 'Jatka', stopEncoding: 'Pysäytä', addToQueue: 'Lisää jonoon', ready: 'Valmis',
    overallProgressLabel: 'Kokonaisedistyminen', activeTaskLabel: 'Aktiivinen tehtävä',
    closeDialogTitle: 'Suljetaanko sovellus?', closeActionStopExit: 'Pysäytä ja sulje', closeActionTray: 'Pienennä ilmaisinalueelle', closeActionTaskbar: 'Pienennä tehtäväpalkkiin', cancelAction: 'Peruuta',
  }),
  is: makeLang({
    tabFiles: 'Skrár', tabVideo: 'Myndband', tabAudio: 'Hljóð', tabSubtitles: 'Textar', tabQueue: 'Biðröð', tabTools: 'Verkfæri', tabLog: 'Atvikaskrá',
    startEncoding: 'Hefja kóðun', pauseEncoding: 'Hlé', resumeEncoding: 'Halda áfram', stopEncoding: 'Stöðva', ready: 'Tilbúið', cancelAction: 'Hætta við',
  }),
  ga: makeLang({
    tabFiles: 'Comhaid', tabVideo: 'Físeán', tabAudio: 'Fuaim', tabSubtitles: 'Fotheidil', tabQueue: 'Scuaine', tabTools: 'Uirlisí', tabLog: 'Loga',
    startEncoding: 'Tosaigh ionchódú', pauseEncoding: 'Sos', stopEncoding: 'Stop', ready: 'Réidh', cancelAction: 'Cealaigh',
  }),
  cy: makeLang({
    tabFiles: 'Ffeiliau', tabVideo: 'Fideo', tabAudio: 'Sain', tabSubtitles: 'Isdeitlau', tabQueue: 'Ciw', tabTools: 'Offer', tabLog: 'Cofnod',
    startEncoding: 'Dechrau amgodio', pauseEncoding: 'Oedi', stopEncoding: 'Stopio', ready: 'Barod', cancelAction: 'Canslo',
  }),
  ca: makeLang({
    tabFiles: 'Fitxers', tabVideo: 'Vídeo', tabAudio: 'Àudio', tabSubtitles: 'Subtítols', tabQueue: 'Cua', tabTools: 'Eines', tabLog: 'Registre',
    startEncoding: 'Inicia codificació', pauseEncoding: 'Pausa', resumeEncoding: 'Reprèn', stopEncoding: 'Atura', ready: 'A punt', cancelAction: 'Cancel·la',
  }),
  eu: makeLang({
    tabFiles: 'Fitxategiak', tabVideo: 'Bideoa', tabAudio: 'Audioa', tabSubtitles: 'Azpitituluak', tabQueue: 'Ilara', tabTools: 'Tresnak', tabLog: 'Erregistroa',
    startEncoding: 'Hasi kodeketa', pauseEncoding: 'Pausatu', stopEncoding: 'Gelditu', ready: 'Prest', cancelAction: 'Utzi',
  }),
  cs: makeLang({
    tabFiles: 'Soubory', tabVideo: 'Video', tabAudio: 'Zvuk', tabSubtitles: 'Titulky', tabQueue: 'Fronta', tabTools: 'Nástroje', tabLog: 'Protokol',
    startEncoding: 'Spustit kódování', pauseEncoding: 'Pozastavit', resumeEncoding: 'Pokračovat', stopEncoding: 'Zastavit', addToQueue: 'Přidat do fronty', ready: 'Připraveno',
    overallProgressLabel: 'Celkový průběh', activeTaskLabel: 'Aktuální úloha',
    closeDialogTitle: 'Zavřít aplikaci?', closeActionStopExit: 'Zastavit a ukončit', closeActionTray: 'Minimalizovat do lišty (Tray)', closeActionTaskbar: 'Minimalizovat na hlavní panel', cancelAction: 'Zrušit',
  }),
  sk: makeLang({
    tabFiles: 'Súbory', tabVideo: 'Video', tabAudio: 'Zvuk', tabSubtitles: 'Titulky', tabQueue: 'Front', tabTools: 'Nástroje', tabLog: 'Denník',
    startEncoding: 'Spustiť kódovanie', pauseEncoding: 'Pozastaviť', resumeEncoding: 'Pokračovať', stopEncoding: 'Zastaviť', addToQueue: 'Pridať do frontu', ready: 'Pripravené',
    overallProgressLabel: 'Celkový priebeh', activeTaskLabel: 'Aktívna úloha', cancelAction: 'Zrušiť',
  }),
  hu: makeLang({
    tabFiles: 'Fájlok', tabVideo: 'Videó', tabAudio: 'Hang', tabSubtitles: 'Feliratok', tabQueue: 'Sor', tabTools: 'Eszközök', tabLog: 'Napló',
    startEncoding: 'Kódolás indítása', pauseEncoding: 'Szünet', resumeEncoding: 'Folytatás', stopEncoding: 'Leállítás', addToQueue: 'Sorba állítás', ready: 'Kész',
    overallProgressLabel: 'Teljes folyamat', activeTaskLabel: 'Aktív feladat',
    closeDialogTitle: 'Bezárja az alkalmazást?', closeActionStopExit: 'Leállítás és kilépés', closeActionTray: 'Elrejtés tálcára (Tray)', closeActionTaskbar: 'Kis méret', cancelAction: 'Mégse',
  }),
  ro: makeLang({
    tabFiles: 'Fișiere', tabVideo: 'Video', tabAudio: 'Audio', tabSubtitles: 'Subtitrări', tabQueue: 'Coadă', tabTools: 'Unelte', tabLog: 'Jurnal',
    startEncoding: 'Pornește codarea', pauseEncoding: 'Pauză', resumeEncoding: 'Reia', stopEncoding: 'Oprește', addToQueue: 'Adaugă la coadă', ready: 'Gata',
    overallProgressLabel: 'Progres total', activeTaskLabel: 'Activitate curentă', cancelAction: 'Anulează',
  }),
  bg: makeLang({
    tabFiles: 'Файлове', tabVideo: 'Видео', tabAudio: 'Аудио', tabSubtitles: 'Субтитри', tabQueue: 'Опашка', tabTools: 'Инструменти', tabLog: 'Дневник',
    startEncoding: 'Започни кодиране', pauseEncoding: 'Пауза', resumeEncoding: 'Продължи', stopEncoding: 'Спри', addToQueue: 'Добави в опашка', ready: 'Готово',
    overallProgressLabel: 'Общ напредък', activeTaskLabel: 'Текуща задача', cancelAction: 'Отказ',
  }),
  hr: makeLang({
    tabFiles: 'Datoteke', tabVideo: 'Video', tabAudio: 'Zvuk', tabSubtitles: 'Titlovi', tabQueue: 'Red', tabTools: 'Alati', tabLog: 'Zapisnik',
    startEncoding: 'Pokreni kodiranje', pauseEncoding: 'Pauza', resumeEncoding: 'Nastavi', stopEncoding: 'Zaustavi', ready: 'Spremno', cancelAction: 'Odustani',
  }),
  sr: makeLang({
    tabFiles: 'Датотеке', tabVideo: 'Видео', tabAudio: 'Аудио', tabSubtitles: 'Титлови', tabQueue: 'Ред', tabTools: 'Алати', tabLog: 'Дневник',
    startEncoding: 'Покрени кодирање', pauseEncoding: 'Пауза', resumeEncoding: 'Настави', stopEncoding: 'Заустави', ready: 'Спремно', cancelAction: 'Откажи',
  }),
  sl: makeLang({
    tabFiles: 'Datoteke', tabVideo: 'Video', tabAudio: 'Zvok', tabSubtitles: 'Podnapisi', tabQueue: 'Čakalna vrsta', tabTools: 'Orodja', tabLog: 'Dnevnik',
    startEncoding: 'Začni kodiranje', pauseEncoding: 'Premor', resumeEncoding: 'Nadaljuj', stopEncoding: 'Ustavi', ready: 'Pripravljeno', cancelAction: 'Prekliči',
  }),
  bs: makeLang({
    tabFiles: 'Datoteke', tabVideo: 'Video', tabAudio: 'Zvuk', tabSubtitles: 'Titlovi', tabQueue: 'Red', tabTools: 'Alati', tabLog: 'Dnevnik',
    startEncoding: 'Pokreni kodiranje', pauseEncoding: 'Pauza', stopEncoding: 'Zaustavi', ready: 'Spremno', cancelAction: 'Otkaži',
  }),
  sq: makeLang({
    tabFiles: 'Skedarët', tabVideo: 'Video', tabAudio: 'Audio', tabSubtitles: 'Titra', tabQueue: 'Radha', tabTools: 'Mjetet', tabLog: 'Regjistri',
    startEncoding: 'Fillo kodimin', pauseEncoding: 'Pauzë', stopEncoding: 'Ndalo', ready: 'Gati', cancelAction: 'Anulo',
  }),
  el: makeLang({
    tabFiles: 'Αρχεία', tabVideo: 'Βίντεο', tabAudio: 'Ήχος', tabSubtitles: 'Υπότιτλοι', tabQueue: 'Ουρά', tabTools: 'Εργαλεία', tabLog: 'Καταγραφή',
    startEncoding: 'Έναρξη κωδικοποίησης', pauseEncoding: 'Παύση', resumeEncoding: 'Συνέχιση', stopEncoding: 'Διακοπή', addToQueue: 'Προσθήκη στην ουρά', ready: 'Έτοιμο',
    overallProgressLabel: 'Συνολική πρόοδος', activeTaskLabel: 'Ενεργή εργασία', cancelAction: 'Ακύρωση',
  }),
  tr: makeLang({
    tabFiles: 'Dosyalar', tabVideo: 'Video', tabAudio: 'Ses', tabSubtitles: 'Altyazılar', tabQueue: 'Kuyruk', tabTools: 'Araçlar', tabLog: 'Günlük',
    inputLabel: 'Giriş', outputLabel: 'Çıkış', browse: 'Gözat...', filtersTitle: 'Filtreler',
    startEncoding: 'Kodlamayı Başlat', pauseEncoding: 'Duraklat', resumeEncoding: 'Devam Et', stopEncoding: 'Durdur', addToQueue: 'Kuyruğa Ekle', ready: 'Hazır',
    overallProgressLabel: 'Genel İlerleme', activeTaskLabel: 'Aktif Görev',
    closeDialogTitle: 'Uygulama kapatılsın mı?', closeActionStopExit: 'Kodlamayı Durdur ve Çık', closeActionTray: 'Sistem Tepsisine Küçült', closeActionTaskbar: 'Görev Çubuğuna Küçült', cancelAction: 'İptal',
  }),
  ka: makeLang({
    tabFiles: 'ფაილები', tabVideo: 'ვიდეო', tabAudio: 'აუდიო', tabSubtitles: 'სუბტიტრები', tabQueue: 'რიგი', tabTools: 'ხელსაწყოები', tabLog: 'ჟურნალი',
    startEncoding: 'კოდირების დაწყება', pauseEncoding: 'პაუზა', stopEncoding: 'შეჩერება', ready: 'მზადაა', cancelAction: 'გაუქმება',
  }),
  hy: makeLang({
    tabFiles: 'Ֆայլեր', tabVideo: 'Տեսանյութ', tabAudio: 'Ձայն', tabSubtitles: 'Ենթագրեր', tabQueue: 'Հերթ', tabTools: 'Գործիքներ', tabLog: 'Մատյան',
    startEncoding: 'Սկսել կոդավորումը', pauseEncoding: 'Դադար', stopEncoding: 'Կանգնեցնել', ready: 'Պատրաստ է', cancelAction: 'Չեղարկել',
  }),
  az: makeLang({
    tabFiles: 'Fayllar', tabVideo: 'Video', tabAudio: 'Səs', tabSubtitles: 'Altyazılar', tabQueue: 'Növbə', tabTools: 'Alətlər', tabLog: 'Jurnal',
    startEncoding: 'Kodlamanı başlat', pauseEncoding: 'Fasilə', stopEncoding: 'Dayandır', ready: 'Hazırdır', cancelAction: 'Ləğv et',
  }),
  kk: makeLang({
    tabFiles: 'Файлдар', tabVideo: 'Бейне', tabAudio: 'Дыбыс', tabSubtitles: 'Субтитрлер', tabQueue: 'Кезек', tabTools: 'Құралдар', tabLog: 'Журнал',
    startEncoding: 'Кодтауды бастау', pauseEncoding: 'Кідірту', stopEncoding: 'Тоқтату', ready: 'Дайын', cancelAction: 'Болдырмау',
  }),
  uz: makeLang({
    tabFiles: 'Fayllar', tabVideo: 'Video', tabAudio: 'Audio', tabSubtitles: 'Subtitrlar', tabQueue: 'Navbat', tabTools: 'Asboblar', tabLog: 'Jurnal',
    startEncoding: 'Kodlashni boshlash', pauseEncoding: 'Pauza', stopEncoding: 'Toʻxtatish', ready: 'Tayyor', cancelAction: 'Bekor qilish',
  }),
  zh: makeLang({
    tabFiles: '文件', tabVideo: '视频', tabAudio: '音频', tabSubtitles: '字幕', tabHdr: 'HDR', tabQueue: '队列', tabTools: '工具', tabLog: '日志',
    inputLabel: '输入', outputLabel: '输出', browse: '浏览...', containerLabel: '容器', filtersTitle: '滤镜',
    startEncoding: '开始编码', pauseEncoding: '暂停', resumeEncoding: '继续', stopEncoding: '停止', addToQueue: '添加到队列', ready: '就绪',
    overallProgressLabel: '总进度', activeTaskLabel: '当前任务',
    tplSmallFile: '小文件', tplGoodQuality: '高质量', tplBalancedHq: '均衡高质', tplGrainyFilm: '胶片颗粒', tplAnimation: '动画', tplCustom: '自定义',
    closeDialogTitle: '关闭应用程序？', closeActionStopExit: '停止编码并退出', closeActionTray: '最小化到托盘', closeActionTaskbar: '最小化到任务栏', cancelAction: '取消',
    preventSleep: '防止休眠', afterQueue: '队列完成后:', langSearchPlaceholder: '搜索语言...',
  }),
  ja: makeLang({
    tabFiles: 'ファイル', tabVideo: '映像', tabAudio: '音声', tabSubtitles: '字幕', tabHdr: 'HDR', tabQueue: 'キュー', tabTools: 'ツール', tabLog: 'ログ',
    inputLabel: '入力', outputLabel: '出力', browse: '参照...', containerLabel: 'コンテナ', filtersTitle: 'フィルター',
    startEncoding: 'エンコード開始', pauseEncoding: '一時停止', resumeEncoding: '再開', stopEncoding: '停止', addToQueue: 'キューに追加', ready: '待機中',
    overallProgressLabel: '全体の進捗', activeTaskLabel: '現在の処理',
    tplSmallFile: '小サイズ', tplGoodQuality: '高画質', tplBalancedHq: 'バランスHQ', tplGrainyFilm: 'フィルム粒状', tplAnimation: 'アニメ', tplCustom: 'カスタム',
    closeDialogTitle: 'アプリを閉じますか？', closeActionStopExit: '停止して終了', closeActionTray: 'トレイに格納', closeActionTaskbar: 'タスクバーに最小化', cancelAction: 'キャンセル',
    preventSleep: 'スリープ防止', afterQueue: '完了後:', langSearchPlaceholder: '言語を検索...',
  }),
  ko: makeLang({
    tabFiles: '파일', tabVideo: '비디오', tabAudio: '오디오', tabSubtitles: '자막', tabHdr: 'HDR', tabQueue: '대기열', tabTools: '도구', tabLog: '로그',
    inputLabel: '입력', outputLabel: '출력', browse: '찾아보기...', filtersTitle: '필터',
    startEncoding: '인코딩 시작', pauseEncoding: '일시정지', resumeEncoding: '재개', stopEncoding: '중지', addToQueue: '대기열 추가', ready: '준비됨',
    overallProgressLabel: '전체 진행률', activeTaskLabel: '현재 작업',
    tplSmallFile: '작은 파일', tplGoodQuality: '좋은 화질', tplBalancedHq: '균형 HQ', tplGrainyFilm: '필름 그레인', tplAnimation: '애니메이션', tplCustom: '사용자 지정',
    closeDialogTitle: '앱을 닫으시겠습니까?', closeActionStopExit: '중지하고 종료', closeActionTray: '트레이로 최소화', closeActionTaskbar: '작업 표시줄로 최소화', cancelAction: '취소',
    preventSleep: '절전 방지', afterQueue: '완료 후:', langSearchPlaceholder: '언어 검색...',
  }),
  vi: makeLang({
    tabFiles: 'Tệp', tabVideo: 'Video', tabAudio: 'Âm thanh', tabSubtitles: 'Phụ đề', tabQueue: 'Hàng đợi', tabTools: 'Công cụ', tabLog: 'Nhật ký',
    startEncoding: 'Bắt đầu mã hóa', pauseEncoding: 'Tạm dừng', resumeEncoding: 'Tiếp tục', stopEncoding: 'Dừng', addToQueue: 'Thêm vào hàng đợi', ready: 'Sẵn sàng',
    overallProgressLabel: 'Tiến độ tổng', activeTaskLabel: 'Tác vụ hiện tại', cancelAction: 'Hủy',
  }),
  th: makeLang({
    tabFiles: 'ไฟล์', tabVideo: 'วิดีโอ', tabAudio: 'เสียง', tabSubtitles: 'คำบรรยาย', tabQueue: 'คิว', tabTools: 'เครื่องมือ', tabLog: 'บันทึก',
    startEncoding: 'เริ่มเข้ารหัส', pauseEncoding: 'พัก', resumeEncoding: 'ทำต่อ', stopEncoding: 'หยุด', ready: 'พร้อม', cancelAction: 'ยกเลิก',
  }),
  id: makeLang({
    tabFiles: 'Berkas', tabVideo: 'Video', tabAudio: 'Audio', tabSubtitles: 'Takarir', tabQueue: 'Antrean', tabTools: 'Alat', tabLog: 'Log',
    startEncoding: 'Mulai Enkode', pauseEncoding: 'Jeda', resumeEncoding: 'Lanjutkan', stopEncoding: 'Hentikan', addToQueue: 'Tambah ke Antrean', ready: 'Siap',
    overallProgressLabel: 'Kemajuan Total', activeTaskLabel: 'Tugas Aktif', cancelAction: 'Batal',
  }),
  ms: makeLang({
    tabFiles: 'Fail', tabVideo: 'Video', tabAudio: 'Audio', tabSubtitles: 'Sarikata', tabQueue: 'Baris Gilir', tabTools: 'Alatan', tabLog: 'Log',
    startEncoding: 'Mula Pengekodan', pauseEncoding: 'Jeda', stopEncoding: 'Henti', ready: 'Sedia', cancelAction: 'Batal',
  }),
  tl: makeLang({
    tabFiles: 'Mga File', tabVideo: 'Video', tabAudio: 'Audio', tabSubtitles: 'Mga Subtitle', tabQueue: 'Pila', tabTools: 'Mga Tool', tabLog: 'Log',
    startEncoding: 'Simulan ang Encoding', pauseEncoding: 'I-pause', stopEncoding: 'Ihinto', ready: 'Handa', cancelAction: 'Kanselahin',
  }),
  hi: makeLang({
    tabFiles: 'फ़ाइलें', tabVideo: 'वीडियो', tabAudio: 'ऑडियो', tabSubtitles: 'उपशीर्षक', tabQueue: 'कतार', tabTools: 'उपकरण', tabLog: 'लॉग',
    startEncoding: 'एनकोडिंग शुरू करें', pauseEncoding: 'रोकें', resumeEncoding: 'जारी रखें', stopEncoding: 'बंद करें', addToQueue: 'कतार में जोड़ें', ready: 'तैयार',
    overallProgressLabel: 'कुल प्रगति', activeTaskLabel: 'सक्रिय कार्य', cancelAction: 'रद्द करें',
  }),
  bn: makeLang({
    tabFiles: 'ফাইল', tabVideo: 'ভিডিও', tabAudio: 'অডিও', tabSubtitles: 'সাবটাইটেল', tabQueue: 'সারি', tabTools: 'টুলস', tabLog: 'লগ',
    startEncoding: 'এনকোডিং শুরু', pauseEncoding: 'বিরতি', stopEncoding: 'থামান', ready: 'প্রস্তুত', cancelAction: 'বাতিল',
  }),
  ta: makeLang({
    tabFiles: 'கோப்புகள்', tabVideo: 'வீடியோ', tabAudio: 'ஆடியோ', tabSubtitles: 'துணைத்தலைப்புகள்', tabQueue: 'வரிசை', tabTools: 'கருவிகள்', tabLog: 'பதிவு',
    startEncoding: 'குறியாக்கம் தொடங்கு', pauseEncoding: 'இடைநிறுத்து', stopEncoding: 'நிறுத்து', ready: 'தயார்', cancelAction: 'ரத்து செய்',
  }),
  te: makeLang({
    tabFiles: 'ఫైళ్లు', tabVideo: 'వీడియో', tabAudio: 'ఆడియో', tabSubtitles: 'ఉపశీర్షికలు', tabQueue: 'వరుస', tabTools: 'సాధనాలు', tabLog: 'లాగ్',
    startEncoding: 'ఎన్‌కోడింగ్ ప్రారంభించు', pauseEncoding: 'విరామం', stopEncoding: 'ఆపు', ready: 'సిద్ధం', cancelAction: 'రద్దు చేయి',
  }),
  mr: makeLang({
    tabFiles: 'फायली', tabVideo: 'व्हिडिओ', tabAudio: 'ऑडिओ', tabSubtitles: 'सबटायटल्स', tabQueue: 'रांग', tabTools: 'साधने', tabLog: 'लॉग',
    startEncoding: 'एन्कोडिंग सुरू करा', pauseEncoding: 'थांबवा', stopEncoding: 'बंद करा', ready: 'तयार', cancelAction: 'रद्द करा',
  }),
  ur: makeLang({
    tabFiles: 'فائلیں', tabVideo: 'ویڈیو', tabAudio: 'آڈیو', tabSubtitles: 'سب ٹائٹلز', tabQueue: 'قطار', tabTools: 'ٹولز', tabLog: 'لاگ',
    startEncoding: 'انکوڈنگ شروع کریں', pauseEncoding: 'توقف', resumeEncoding: 'جاری رکھیں', stopEncoding: 'بند کریں', ready: 'تیار', cancelAction: 'منسوخ',
  }),
  ar: makeLang({
    tabFiles: 'الملفات', tabVideo: 'فيديو', tabAudio: 'صوت', tabSubtitles: 'الترجمة', tabHdr: 'HDR', tabQueue: 'قائمة الانتظار', tabTools: 'الأدوات', tabLog: 'السجل',
    inputLabel: 'الإدخال', outputLabel: 'الإخراج', browse: 'استعراض...', filtersTitle: 'الفلاتر',
    startEncoding: 'بدء الترميز', pauseEncoding: 'إيقاف مؤقت', resumeEncoding: 'استئناف', stopEncoding: 'إيقاف', addToQueue: 'إضافة للقائمة', ready: 'جاهز',
    overallProgressLabel: 'التقدم الإجمالي', activeTaskLabel: 'المهمة الحالية',
    closeDialogTitle: 'إغلاق التطبيق؟', closeActionStopExit: 'إيقاف الترميز والخروج', closeActionTray: 'تصغير إلى علبة النظام', closeActionTaskbar: 'تصغير إلى شريط المهام', cancelAction: 'إلغاء',
    preventSleep: 'منع السكون', langSearchPlaceholder: 'ابحث عن لغة...',
  }),
  he: makeLang({
    tabFiles: 'קבצים', tabVideo: 'וידאו', tabAudio: 'שמע', tabSubtitles: 'כתוביות', tabQueue: 'תור', tabTools: 'כלים', tabLog: 'יומן',
    inputLabel: 'קלט', outputLabel: 'פלט', browse: 'עיון...', filtersTitle: 'מסננים',
    startEncoding: 'התחל קידוד', pauseEncoding: 'השהה', resumeEncoding: 'המשך', stopEncoding: 'עצור', addToQueue: 'הוסף לתור', ready: 'מוכן',
    overallProgressLabel: 'התקדמות כוללת', activeTaskLabel: 'משימה פעילה',
    closeDialogTitle: 'לסגור את היישום?', closeActionStopExit: 'עצור קידוד וצא', closeActionTray: 'מזער למגש המערכת', closeActionTaskbar: 'מזער לשורת המשימות', cancelAction: 'ביטול',
    langSearchPlaceholder: 'חיפוש שפה...',
  }),
  fa: makeLang({
    tabFiles: 'فایل‌ها', tabVideo: 'ویدیو', tabAudio: 'صدا', tabSubtitles: 'زیرنویس', tabQueue: 'صف', tabTools: 'ابزارها', tabLog: 'گزارش',
    startEncoding: 'شروع کدگذاری', pauseEncoding: 'توقف موقت', resumeEncoding: 'ادامه', stopEncoding: 'توقف', addToQueue: 'افزودن به صف', ready: 'آماده',
    overallProgressLabel: 'پیشرفت کل', activeTaskLabel: 'فعالیت جاری',
    closeDialogTitle: 'بستن برنامه؟', closeActionStopExit: 'توقف و خروج', closeActionTray: 'کوچک‌سازی به سینی سیستم', closeActionTaskbar: 'کوچک‌سازی به نوار وظیفه', cancelAction: 'لغو',
  }),
  sw: makeLang({
    tabFiles: 'Faili', tabVideo: 'Video', tabAudio: 'Sauti', tabSubtitles: 'Manukuu', tabQueue: 'Foleni', tabTools: 'Zana', tabLog: 'Kumbukumbu',
    startEncoding: 'Anza Kusimba', pauseEncoding: 'Sitisha', stopEncoding: 'Simamisha', ready: 'Tayari', cancelAction: 'Ghairi',
  }),
  am: makeLang({
    tabFiles: 'ፋይሎች', tabVideo: 'ቪዲዮ', tabAudio: 'ድምጽ', tabSubtitles: 'ንዑስ ርዕሶች', tabQueue: 'ወረፋ', tabTools: 'መሳሪያዎች', tabLog: 'መዝገብ',
    startEncoding: 'ኢንኮዲንግ ጀምር', pauseEncoding: 'አቁም', stopEncoding: 'ጨርስ', ready: 'ዝግጁ', cancelAction: 'ሰርዝ',
  }),
  af: makeLang({
    tabFiles: 'Lêers', tabVideo: 'Video', tabAudio: 'Klank', tabSubtitles: 'Onderskrifte', tabQueue: 'Waglys', tabTools: 'Nutsgoed', tabLog: 'Logboek',
    startEncoding: 'Begin Kodering', pauseEncoding: 'Pouseer', resumeEncoding: 'Hervat', stopEncoding: 'Stop', ready: 'Gereed', cancelAction: 'Kanselleer',
  }),
};

// Backwards-compatible alias used across existing components
export const TRANSLATIONS = translations;
