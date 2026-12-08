export type CountryKey = 'Lonerise' | 'İnovanya' | 'Bağımsız';
export type SectorKey = 'yazilim' | 'gida' | 'surdurulebilirlik' | 'nukleer' | 'ulasim';

export interface SectorDef {
  key: SectorKey;
  label: string;
  shortLabel: string;
  accent: 'gold' | 'amber' | 'emerald' | 'crimson' | 'sky';
  description: string;
}

export interface SectorMetric {
  key: SectorKey;
  label: string;
  countryA: { price: number; change: number };
  countryB: { price: number; change: number };
  highlight?: 'peak' | 'crash' | 'surge' | 'stable';
}

export interface ScenarioStage {
  id: string;
  /** Kısa gazete kodu — örn. "APG-01". Şirket kartları ve piyasa Kurulu başlığında kullanılır. */
  code: string;
  phaseLabel: string;
  shortTitle: string;
  newspaperEdition: string;
  headline: string;
  subheadline: string;
  story: string;
  tensionLevel: number; // 0-100
  tensionLabel: string;
  tensionTone: 'emerald' | 'amber' | 'crimson';
  exchangeRate: string; // e.g., "LONE 1.00 = 1.25 İNOV"
  exchangeValue: number; // İnov per 1 Lone
  marketIndex: number; // newspaper market index, e.g. 125 => %125
  keyTakeaway: string;
  sectors: SectorMetric[];
}

export interface MapLocation {
  id: string;
  name: string;
  country: 'Lonerise' | 'İnovanya' | 'Tarafsız Bölge';
  category: string;
  x: number; // percentage
  y: number; // percentage
  baseValue: number; // in M LONE / M İNOV
  warMultiplier: number;
  peaceMultiplier: number;
  description: string;
  strategicBonus: string;
}

export interface GameTable {
  id: string;
  number: string;
  name: string;
  tagline: string;
  accent: 'gold' | 'crimson' | 'emerald' | 'silver';
  badge?: string;
  summary: string;
  responsibilities: string[];
  team: string[];
}

export interface Company {
  id: string;
  name: string;
  monogram: string;
  sector: SectorKey;
  country: CountryKey;
  ticker: string;
  tagline: string;
}

export interface CryptoAsset {
  id: string;
  rank: number;
  name: string;
  symbol: string;
  country: CountryKey;
  basePrice: number;
  sentiment: number;
  note: string;
}

export interface CurrencyDef {
  code: string;
  name: string;
  country: 'Lonerise' | 'İnovanya';
  monogram: string;
  accent: 'gold' | 'crimson';
  banknotes: number[];
}

/* ------------------------------------------------------------------ */
/*  Ülkeler, para birimleri ve sektörler                               */
/* ------------------------------------------------------------------ */

export const BANKNOTE_DENOMINATIONS = [1, 5, 10, 20, 50, 100, 200, 500, 1000];

export const CURRENCIES: CurrencyDef[] = [
  {
    code: 'LONE',
    name: 'Lone',
    country: 'Lonerise',
    monogram: 'L',
    accent: 'gold',
    banknotes: BANKNOTE_DENOMINATIONS,
  },
  {
    code: 'İNOV',
    name: 'İnov',
    country: 'İnovanya',
    monogram: 'İ',
    accent: 'crimson',
    banknotes: BANKNOTE_DENOMINATIONS,
  },
];

export const SECTORS: SectorDef[] = [
  {
    key: 'yazilim',
    label: 'Yazılım',
    shortLabel: 'Yazılım',
    accent: 'gold',
    description: 'Siber altyapı, otonom sistemler ve dijital savunma.',
  },
  {
    key: 'gida',
    label: 'Gıda',
    shortLabel: 'Gıda',
    accent: 'amber',
    description: 'Tarım, tedarik zinciri ve hızlı tüketim operasyonları.',
  },
  {
    key: 'surdurulebilirlik',
    label: 'Sürdürülebilirlik',
    shortLabel: 'Sürdürülebilirlik',
    accent: 'emerald',
    description: 'Temiz enerji, yeşil dönüşüm ve akıllı yaşam.',
  },
  {
    key: 'nukleer',
    label: 'Nükleer',
    shortLabel: 'Nükleer',
    accent: 'crimson',
    description: 'Nükleer teknoloji, savunma sanayi ve stratejik güç.',
  },
  {
    key: 'ulasim',
    label: 'Ulaşım',
    shortLabel: 'Ulaşım',
    accent: 'sky',
    description: 'Şehir içi ağlar, lojistik koridorları ve uluslararası taşımacılık.',
  },
];

export const COMPANIES: Company[] = [
  {
    id: 'zanedus',
    name: 'ZANEDUS',
    monogram: 'ZN',
    sector: 'yazilim',
    country: 'Bağımsız',
    ticker: 'ZND',
    tagline: 'Bağımsız yazılım ve siber altyapı devi',
  },
  {
    id: 'foodtown',
    name: 'FoodTown',
    monogram: 'FT',
    sector: 'gida',
    country: 'Bağımsız',
    ticker: 'FDT',
    tagline: 'İki ülkeye yayılan gıda perakende ağı',
  },
  {
    id: 'atefast',
    name: 'AteFast',
    monogram: 'AF',
    sector: 'gida',
    country: 'Lonerise',
    ticker: 'ATF',
    tagline: 'Hızlı tüketim ve bulut mutfak operasyonları',
  },
  {
    id: 'acim',
    name: 'AÇIM',
    monogram: 'AÇ',
    sector: 'gida',
    country: 'İnovanya',
    ticker: 'AÇM',
    tagline: 'Tarımsal üretim ve gıda tedarik zinciri',
  },
  {
    id: 'inotech',
    name: 'İnoTech',
    monogram: 'İT',
    sector: 'surdurulebilirlik',
    country: 'İnovanya',
    ticker: 'INT',
    tagline: 'İnovanya merkezli yeşil teknoloji ağı',
  },
  {
    id: 'lonesun',
    name: 'LoneSUN',
    monogram: 'LS',
    sector: 'surdurulebilirlik',
    country: 'Lonerise',
    ticker: 'LSN',
    tagline: 'Lonerise güneş ve enerji depolama yatırımları',
  },
  {
    id: 'rocketman',
    name: 'ROCKETMAN',
    monogram: 'RM',
    sector: 'nukleer',
    country: 'Lonerise',
    ticker: 'RKT',
    tagline: 'Lonerise nükleer ve roket teknolojileri',
  },
  {
    id: 'nucleon',
    name: 'Nücleon',
    monogram: 'NÜ',
    sector: 'nukleer',
    country: 'İnovanya',
    ticker: 'NCL',
    tagline: 'İnovanya nükleer mühendislik grubu',
  },
  {
    id: 'sumway',
    name: 'SumWAY',
    monogram: 'SW',
    sector: 'ulasim',
    country: 'İnovanya',
    ticker: 'SMW',
    tagline: 'İnovanya yolcu ve şehir içi ulaşım ağı',
  },
  {
    id: 'kamilkoc',
    name: 'Kamilkoç',
    monogram: 'KM',
    sector: 'ulasim',
    country: 'Lonerise',
    ticker: 'KML',
    tagline: 'Lonerise şehirlerarası lojistik ve taşımacılık',
  },
  {
    id: 'apg-lojistik',
    name: 'APG LOJİSTİK',
    monogram: 'AP',
    sector: 'ulasim',
    country: 'Bağımsız',
    ticker: 'APG',
    tagline: 'İki ülke arası bağımsız kargo koridoru',
  },
];

export const CRYPTOS: CryptoAsset[] = [
  {
    id: 'lover',
    rank: 1,
    name: 'LOVER',
    symbol: 'LOVER',
    country: 'Bağımsız',
    basePrice: 48.6,
    sentiment: 4.8,
    note: 'Topluluk odaklı dijital varlık',
  },
  {
    id: 'minacoin',
    rank: 2,
    name: 'MINACOIN',
    symbol: 'MINA',
    country: 'Bağımsız',
    basePrice: 12.4,
    sentiment: 3.1,
    note: 'Mikro ödeme ve sadakat ağı',
  },
  {
    id: 'nexar',
    rank: 3,
    name: 'NEXAR',
    symbol: 'NXR',
    country: 'Bağımsız',
    basePrice: 7.85,
    sentiment: 6.4,
    note: 'Yeni nesil akıllı sözleşme protokolü',
  },
  {
    id: 'puffer',
    rank: 4,
    name: 'PUFFER',
    symbol: 'PUF',
    country: 'Bağımsız',
    basePrice: 2.36,
    sentiment: -3.8,
    note: 'Yüksek volatiliteli spekülatif varlık',
  },
  {
    id: 'kripto-5',
    rank: 5,
    name: 'Kripto 5',
    symbol: 'K5',
    country: 'Lonerise',
    basePrice: 1,
    sentiment: 2.2,
    note: 'Lonerise ulusal dijital varlığı',
  },
  {
    id: 'kripto-6',
    rank: 6,
    name: 'Kripto 6',
    symbol: 'K6',
    country: 'İnovanya',
    basePrice: 1,
    sentiment: -1.6,
    note: 'İnovanya ulusal dijital varlığı',
  },
];

export function getCryptoQuote(asset: CryptoAsset, stage: ScenarioStage) {
  const tensionFactor = 1 + stage.tensionLevel / 85;
  const indexFactor = stage.marketIndex / 100;
  const change = Number(
    (asset.sentiment * tensionFactor + (indexFactor - 1) * 4).toFixed(1)
  );
  const price = Number((asset.basePrice * (1 + change / 100)).toFixed(2));

  return { price, change };
}

/* ------------------------------------------------------------------ */
/*  Altı gazete basımı ve sektör tahtası                               */
/* ------------------------------------------------------------------ */

export const SCENARIO_STAGES: ScenarioStage[] = [
  {
    id: 'stage-1',
    phaseLabel: 'GAZETE 01',
    code: 'APG-01',
    shortTitle: 'Barış ve Seçim Gölgesi',
    newspaperEdition: 'APG GAZETESİ • SAYI 01 • BARIŞ DÖNEMİ',
    headline:
      'LONERISE VE İNOVANYA ARASINDA ALTIN ÇAĞ — FAKAT İNOVANYA’DA SEÇİM ANKETLERİ GERİLİM SİNYALİ VERİYOR',
    subheadline:
      'İki ülke arasında ticaret rekor kırarken İnovanya başkanlık yarışında militarist parti öne geçti.',
    story:
      'Lonerise ve İnovanya uzun süredir dostane diplomatik ilişkiler ve büyüyen ticaret hacmiyle istikrarlı bir ekonomik dönem yaşıyor. Ancak İnovanya’da yaklaşan başkanlık seçimlerinde militarist söylemlerle yükselen partinin anketlerde öne geçmesi, küresel yatırımcılarda ilk temkin dalgasını başlattı.',
    tensionLevel: 18,
    tensionLabel: 'Düşük — Diplomatik İstikrar',
    tensionTone: 'emerald',
    exchangeRate: 'LONE 1.00 = 1.00 İNOV',
    exchangeValue: 1,
    marketIndex: 100,
    keyTakeaway:
      'Gıda ve temel ticaret hisseleri istikrarlı; erken pozisyon alan yatırımcılar LONE/İNOV arbitrajında avantaj arıyor.',
    sectors: [
      { key: 'yazilim', label: 'Yazılım', countryA: { price: 120, change: 4.2 }, countryB: { price: 112, change: 3.1 }, highlight: 'stable' },
      { key: 'gida', label: 'Gıda', countryA: { price: 140, change: 6.5 }, countryB: { price: 136, change: 5.9 }, highlight: 'stable' },
      { key: 'surdurulebilirlik', label: 'Sürdürülebilirlik', countryA: { price: 88, change: 2.8 }, countryB: { price: 82, change: 2.1 }, highlight: 'stable' },
      { key: 'nukleer', label: 'Nükleer', countryA: { price: 95, change: 1.4 }, countryB: { price: 104, change: 5.8 }, highlight: 'stable' },
      { key: 'ulasim', label: 'Ulaşım', countryA: { price: 110, change: 3.4 }, countryB: { price: 118, change: 4.8 }, highlight: 'stable' },
    ],
  },
  {
    id: 'stage-2',
    phaseLabel: 'GAZETE 02',
    code: 'APG-02',
    shortTitle: 'Arz Fazlası ve Silahlanma',
    newspaperEdition: 'APG GAZETESİ • SAYI 02 • EKONOMİK DÖNÜŞÜM',
    headline:
      'İKİ ÜLKEDE “ARZ FAZLASI” KRİZİ: SERMAYE SAVAŞ TEKNOLOJİSİNE KAYIYOR',
    subheadline:
      'Ticaret ivme kaybederken hükümetler yeni büyüme motoru olarak savunma sanayisini işaret etti.',
    story:
      'Lonerise ve İnovanya arasındaki ticaret yavaşlamaya başlarken büyüyen ekonomiler her iki ülkede de ciddi bir arz fazlası yarattı. Geleneksel tüketim doyuma ulaşırken iki yönetim de stratejik bir yatırım alanı olarak savaş teknolojilerine yöneldi.',
    tensionLevel: 44,
    tensionLabel: 'Orta — Ekonomik Sürtünme',
    tensionTone: 'amber',
    exchangeRate: 'LONE 1.00 = 1.25 İNOV',
    exchangeValue: 1.25,
    marketIndex: 125,
    keyTakeaway:
      'Savunma ve nükleer hisseleri hızla tırmanırken gıda sektöründe arz fazlası nedeniyle kâr marjları daralıyor.',
    sectors: [
      { key: 'yazilim', label: 'Yazılım', countryA: { price: 138, change: 15.0 }, countryB: { price: 129, change: 15.2 }, highlight: 'surge' },
      { key: 'gida', label: 'Gıda', countryA: { price: 118, change: -15.7 }, countryB: { price: 112, change: -17.6 }, highlight: 'crash' },
      { key: 'surdurulebilirlik', label: 'Sürdürülebilirlik', countryA: { price: 84, change: -4.5 }, countryB: { price: 76, change: -7.3 }, highlight: 'stable' },
      { key: 'nukleer', label: 'Nükleer', countryA: { price: 142, change: 49.5 }, countryB: { price: 168, change: 61.5 }, highlight: 'surge' },
      { key: 'ulasim', label: 'Ulaşım', countryA: { price: 126, change: 11.2 }, countryB: { price: 134, change: 13.0 }, highlight: 'surge' },
    ],
  },
  {
    id: 'stage-3',
    phaseLabel: 'GAZETE 03',
    code: 'APG-03',
    shortTitle: 'Gerilim ve Nükleer Zirve',
    newspaperEdition: 'APG GAZETESİ • SAYI 03 • KIRMIZI ALARM',
    headline:
      'DİPLOMATİK SÜRTÜNME TIRMANIYOR: NÜKLEER SAVAŞ TEKNOLOJİSİ ZİRVEDE!',
    subheadline:
      'Sınır hatlarında hareketlilik artarken nükleer ve savunma yatırımları tüm zamanların rekorunu kırdı.',
    story:
      'Silahlanma yarışı Lonerise ve İnovanya arasında sert diplomatik sürtünmelere ve karşılıklı yaptırım tehditlerine yol açtı. Nükleer kapasite geliştirme programları bütçelerin merkezine yerleşirken savaş teknolojisi yatırımları zirve yaptı.',
    tensionLevel: 76,
    tensionLabel: 'Yüksek — Silahlanma Yarışı',
    tensionTone: 'crimson',
    exchangeRate: 'LONE 1.00 = 1.30 İNOV',
    exchangeValue: 1.3,
    marketIndex: 220,
    keyTakeaway:
      'Nükleer hisseleri tarihi zirvesinde; güvenli liman olarak altın, gümüş ve kripto volatilitesi sert yükseliyor.',
    sectors: [
      { key: 'yazilim', label: 'Yazılım', countryA: { price: 184, change: 33.3 }, countryB: { price: 171, change: 32.5 }, highlight: 'surge' },
      { key: 'gida', label: 'Gıda', countryA: { price: 126, change: 6.8 }, countryB: { price: 121, change: 8.0 }, highlight: 'stable' },
      { key: 'surdurulebilirlik', label: 'Sürdürülebilirlik', countryA: { price: 79, change: -6.0 }, countryB: { price: 68, change: -10.5 }, highlight: 'crash' },
      { key: 'nukleer', label: 'Nükleer', countryA: { price: 278, change: 95.8 }, countryB: { price: 315, change: 87.5 }, highlight: 'peak' },
      { key: 'ulasim', label: 'Ulaşım', countryA: { price: 168, change: 33.3 }, countryB: { price: 181, change: 35.1 }, highlight: 'surge' },
    ],
  },
  {
    id: 'stage-4',
    phaseLabel: 'GAZETE 04',
    code: 'APG-04',
    shortTitle: 'Yazılımın Yükselişi',
    newspaperEdition: 'APG GAZETESİ • SAYI 04 • SİBER GÜÇ DÖNEMİ',
    headline:
      'NÜKLEER SİSTEMLER YAZILIMA MUHTAÇ: TEKNOLOJİ DEVLERİ PİYASAYI ELE GEÇİRİYOR',
    subheadline:
      'Gelişmiş savunma altyapıları yüksek seviyeli otonom yazılımlar gerektirince sermaye teknoloji şirketlerine aktı.',
    story:
      'Nükleer yatırımlar önemli ölçüde artarken bu karmaşık sistemlerin kontrolü, güvenliği ve simülasyonu için yazılım şirketlerine duyulan ihtiyaç patladı. ZANEDUS ve bölgesel teknoloji devleri, iki ülkeden rekor sermaye akıtılan şirketler haline geldi.',
    tensionLevel: 88,
    tensionLabel: 'Kritik — Siber & Nükleer Eşik',
    tensionTone: 'crimson',
    exchangeRate: 'LONE 1.00 = 1.50 İNOV',
    exchangeValue: 1.5,
    marketIndex: 130,
    keyTakeaway:
      'Yazılım şirketleri iki ülkede de kilit güç konumuna yükseliyor; girişim masasında teknoloji projeleri parlıyor.',
    sectors: [
      { key: 'yazilim', label: 'Yazılım', countryA: { price: 312, change: 69.6 }, countryB: { price: 294, change: 71.9 }, highlight: 'peak' },
      { key: 'gida', label: 'Gıda', countryA: { price: 134, change: 6.3 }, countryB: { price: 128, change: 5.8 }, highlight: 'stable' },
      { key: 'surdurulebilirlik', label: 'Sürdürülebilirlik', countryA: { price: 96, change: 21.5 }, countryB: { price: 89, change: 30.8 }, highlight: 'surge' },
      { key: 'nukleer', label: 'Nükleer', countryA: { price: 305, change: 9.7 }, countryB: { price: 342, change: 8.6 }, highlight: 'peak' },
      { key: 'ulasim', label: 'Ulaşım', countryA: { price: 204, change: 21.4 }, countryB: { price: 226, change: 24.9 }, highlight: 'surge' },
    ],
  },
  {
    id: 'stage-5',
    phaseLabel: 'GAZETE 05',
    code: 'APG-05',
    shortTitle: 'Siber Müdahale & Yeşil Patlama',
    newspaperEdition: 'APG GAZETESİ • SAYI 05 • SON DAKİKA',
    headline:
      'YAZILIM DEVLERİ NÜKLEER SİLAHLARI ETKİSİZ HALE GETİRDİ! SÜRDÜRÜLEBİLİRLİK HİSSELERİ UÇUŞTA',
    subheadline:
      'Savaş patlak verdi ancak tek bir nükleer başlık bile ateşlenemedi — nükleer piyasası çöktü.',
    story:
      'Savaşın başlamasıyla birlikte yazılım şirketleri küresel bir siber müdahaleyle iki ülkenin nükleer silahlarını ve savaş teknolojilerini tamamen etkisiz hale getirdi. Nükleer yatırımlar başa dönerken sahneye İnoTech ve LoneSUN öncülüğündeki sürdürülebilirlik şirketleri çıktı.',
    tensionLevel: 58,
    tensionLabel: 'Dönüşüm — Siber Kilit & Yeşil Patlama',
    tensionTone: 'amber',
    exchangeRate: 'LONE 1.00 = 0.80 İNOV',
    exchangeValue: 0.8,
    marketIndex: 80,
    keyTakeaway:
      'Nükleer hisselerinde tarihi çöküş! Sürdürülebilirlik hisselerine erken geçen yatırımcılar servet katlıyor.',
    sectors: [
      { key: 'yazilim', label: 'Yazılım', countryA: { price: 410, change: 7.9 }, countryB: { price: 395, change: 8.2 }, highlight: 'peak' },
      { key: 'gida', label: 'Gıda', countryA: { price: 156, change: 13.0 }, countryB: { price: 149, change: 12.9 }, highlight: 'surge' },
      { key: 'surdurulebilirlik', label: 'Sürdürülebilirlik', countryA: { price: 345, change: 165.4 }, countryB: { price: 328, change: 164.5 }, highlight: 'peak' },
      { key: 'nukleer', label: 'Nükleer', countryA: { price: 92, change: -68.3 }, countryB: { price: 98, change: -69.2 }, highlight: 'crash' },
      { key: 'ulasim', label: 'Ulaşım', countryA: { price: 238, change: 16.7 }, countryB: { price: 256, change: 13.3 }, highlight: 'surge' },
    ],
  },
  {
    id: 'stage-6',
    phaseLabel: 'GAZETE 06',
    code: 'APG-06',
    shortTitle: 'Barış Masası ve Yeni Dünya',
    newspaperEdition: 'APG GAZETESİ • SAYI 06 • FİNAL BASKISI',
    headline:
      'İKİ LİDER BARIŞ MASASINDA: SAVAŞ SONA ERİYOR, SÜRDÜRÜLEBİLİR EKONOMİ ZİRVEDE!',
    subheadline:
      'Nükleer gölgenin dağılmasıyla yeniden inşa anlaşması imzalandı; sürdürülebilirlik şirketleri istikrarlı lider.',
    story:
      'Savaşın ortasında iki ülke lideri barış masasına oturarak çatışmayı sonlandırma kararı aldı. Sürdürülebilirlik yatırımları zirvesini korurken İnoTech ve LoneSUN yeni dünya düzeninde istikrarlı büyümesini sürdürüyor. Final zilinde en dengeli portföy ve en güçlü strateji kazanır!',
    tensionLevel: 12,
    tensionLabel: 'Barış — Yeni Ekonomik Düzen',
    tensionTone: 'emerald',
    exchangeRate: 'LONE 1.00 = 0.90 İNOV',
    exchangeValue: 0.9,
    marketIndex: 100,
    keyTakeaway:
      'Barış anlaşmasıyla ada emlakları ve sürdürülebilirlik zirvede kapanıyor. Final net değer hesaplaması başlıyor.',
    sectors: [
      { key: 'yazilim', label: 'Yazılım', countryA: { price: 398, change: -2.9 }, countryB: { price: 390, change: -1.3 }, highlight: 'stable' },
      { key: 'gida', label: 'Gıda', countryA: { price: 182, change: 16.7 }, countryB: { price: 179, change: 20.1 }, highlight: 'surge' },
      { key: 'surdurulebilirlik', label: 'Sürdürülebilirlik', countryA: { price: 425, change: 23.2 }, countryB: { price: 412, change: 25.6 }, highlight: 'peak' },
      { key: 'nukleer', label: 'Nükleer', countryA: { price: 78, change: -15.2 }, countryB: { price: 81, change: -17.3 }, highlight: 'crash' },
      { key: 'ulasim', label: 'Ulaşım', countryA: { price: 282, change: 18.5 }, countryB: { price: 301, change: 17.6 }, highlight: 'surge' },
    ],
  },
];

/* ------------------------------------------------------------------ */
/*  Ada ve şehir ekonomisi                                             */
/* ------------------------------------------------------------------ */

export const MAP_LOCATIONS: MapLocation[] = [
  {
    id: 'central-finance',
    name: 'Merkez Finans Kuleleri',
    country: 'Tarafsız Bölge',
    category: 'Finans & Borsa Merkezi',
    x: 52,
    y: 41,
    baseValue: 480,
    warMultiplier: 0.92,
    peaceMultiplier: 1.35,
    description:
      'Tüm adaları köprülerle birbirine bağlayan gökdelen adası. Borsa, Banka ve APG LOJİSTİK operasyonlarının kalbi.',
    strategicBonus:
      'Her tur sabit kira getirisi + LONE/İNOV arbitrajında komisyon avantajı.',
  },
  {
    id: 'stadium-island',
    name: 'Kuzey Stadyum & Kültür Adası',
    country: 'Lonerise',
    category: 'Turizm & Etkinlik Adası',
    x: 16,
    y: 17,
    baseValue: 310,
    warMultiplier: 0.78,
    peaceMultiplier: 1.42,
    description:
      'Lonerise’ın prestijli etkinlik, spor ve yüksek gelirli konut bölgesi. Barış dönemlerinde rekor prim yapar.',
    strategicBonus: 'Aşk Masası etkinliklerinde ekstra itibar ve ortaklık geliri.',
  },
  {
    id: 'defense-harbor',
    name: 'Kızıl Kubbe Savunma Limanı',
    country: 'İnovanya',
    category: 'Askeri & Teknoloji Üssü',
    x: 24,
    y: 47,
    baseValue: 360,
    warMultiplier: 1.55,
    peaceMultiplier: 0.72,
    description:
      'İnovanya’nın ağır sanayi ve savaş teknolojisi limanı. Nücleon tesisleri sayesinde gerilim arttıkça stratejik değeri hızla yükselir.',
    strategicBonus:
      'Gazete 02-04 arası nükleer sözleşmelerinden yüksek temettü.',
  },
  {
    id: 'observatory-hills',
    name: 'Gözlemevi & Yazılım Vadisi',
    country: 'Lonerise',
    category: 'Ar-Ge & Teknoloji Kampüsü',
    x: 17,
    y: 74,
    baseValue: 420,
    warMultiplier: 1.28,
    peaceMultiplier: 1.38,
    description:
      'Yüksek tepelere kurulmuş bilim gözlemevi ve ZANEDUS’un genel merkezine ev sahipliği yapan bölge.',
    strategicBonus: 'Girişim Masası teknoloji projelerinde erken yatırım önceliği.',
  },
  {
    id: 'eastern-energy',
    name: 'Doğu Enerji & Maden Kıyısı',
    country: 'İnovanya',
    category: 'Enerji & Lojistik Limanı',
    x: 78,
    y: 25,
    baseValue: 340,
    warMultiplier: 1.18,
    peaceMultiplier: 1.26,
    description:
      'Dağ geçitleri ve derin su marinalarıyla İnovanya’nın enerji ve değerli maden sevkiyat kapısı. İnoTech’in yeşil dönüşüm yatırımları burada başladı.',
    strategicBonus:
      'Altın, gümüş ve sürdürülebilirlik dönüşümünde çift yönlü koruma.',
  },
  {
    id: 'yesilim-marina',
    name: 'LoneSUN Yat Limanı & İkiz Adalar',
    country: 'Lonerise',
    category: 'Sürdürülebilir Yaşam & Lüks',
    x: 82,
    y: 79,
    baseValue: 390,
    warMultiplier: 0.85,
    peaceMultiplier: 1.68,
    description:
      'Temiz enerjiyle çalışan akıllı marinalar ve lüks rezidanslar. Gazete 05 ve 06’da oyunun en gözde lokasyonu.',
    strategicBonus:
      'Sürdürülebilirlik patlamasında en yüksek değer artışı (%68’e varan prim).',
  },
];

/* ------------------------------------------------------------------ */
/*  Yedi stratejik oyun masası                                         */
/* ------------------------------------------------------------------ */

export const GAME_TABLES: GameTable[] = [
  {
    id: 'borsa',
    number: '01',
    name: 'Borsa Masası',
    tagline: '11 Şirket, 5 Sektör, İki Ülke',
    accent: 'gold',
    badge: '5 Sektör',
    summary:
      'Oyun süresince Lonerise ve İnovanya borsalarındaki 11 şirketin hisse senedi fiyatlarını güncel gazeteler ve sektör gelişmelerine göre yönetir.',
    responsibilities: [
      'Altı gazete baskısı doğrultusunda 11 şirketin hisse fiyatlarını belirler.',
      'Yazılım, Gıda, Sürdürülebilirlik, Nükleer ve Ulaşım sektörlerini canlı takip eder.',
      'Hisse senetlerindeki yükseliş, zirve ve çöküş hareketlerini anlık yönetir.',
      'Oyuncuların takip edebileceği güncel borsa verilerini ve merkezi Excel tablosunu hazırlar.',
    ],
    team: ['Seyit', 'Betül'],
  },
  {
    id: 'kripto',
    number: '02',
    name: 'Kripto Masası',
    tagline: '6 Dijital Varlık • Yüksek Volatilite',
    accent: 'silver',
    badge: '6 Varlık · 2 Masa',
    summary:
      'LOVER, MINACOIN, NEXAR ve PUFFER’ın yanı sıra Lonerise ve İnovanya’ya bağlı iki ulusal kripto varlığın fiyat hareketlerini ve alım-satım akışını yönetir.',
    responsibilities: [
      'Altı kripto varlığın başlangıç paritelerini ve işlem kurallarını belirler.',
      'Fiyatları küresel krizlere, gazete akışına ve spekülasyonlara göre günceller.',
      'Oyuncuların tüm alış-satış emirlerini iki ayrı masada hızlıca işler.',
      'Lonerise ve İnovanya ulusal varlıklarının kur koridorunu takip eder.',
    ],
    team: ['Ayşenur', 'Betül'],
  },
  {
    id: 'emlak',
    number: '03',
    name: 'Emlak Masası',
    tagline: 'Adalar, Şehirler ve Stratejik Lokasyonlar',
    accent: 'emerald',
    summary:
      'Klasik emlak yerine Lonerise ve İnovanya arasındaki ada, şehir ve stratejik lokasyonların alım-satımını ve jeopolitik değerlemesini yürütür.',
    responsibilities: [
      'Satışa sunulacak ada, şehir, liman ve stratejik gayrimenkulleri belirler.',
      'Lokasyonların başlangıç değerlerini ve kira/stratejik getirilerini oluşturur.',
      'Savaş ve barış gazetelerine göre emlak değerlerinde dinamik güncelleme yapar.',
      'Oyuncuların tapu devri ve gayrimenkul alım-satım işlemlerini yönetir.',
    ],
    team: ['Eda', 'İlayda', 'Nesibe', 'Yiğit', 'Büşra'],
  },
  {
    id: 'banka',
    number: '04',
    name: 'Banka Masası',
    tagline: 'LONE & İNOV Döviz, Değerli Maden ve Kredi',
    accent: 'gold',
    summary:
      'Lonerise’ın LONE’u ile İnovanya’nın İNOV’u arasındaki döviz kurlarını, banknot serilerini, altın-gümüş ticaretini ve kredi mekanizmasını yönetir.',
    responsibilities: [
      'LONE ve İNOV arasındaki döviz kurları ile altın ve gümüş alım-satımını yürütür.',
      '1, 5, 10, 20, 50, 100, 200, 500 ve 1000’lik banknot serisinin akışını yönetir.',
      'Oyuncuların banka hesaplarını ve nakit akış kayıtlarını güvence altında tutar.',
      'Faiz karşılığında stratejik kredi kullandırma ve geri ödeme takibi yapar.',
    ],
    team: ['Gürkan', 'Umut', 'Yiğit', 'Büşra'],
  },
  {
    id: 'sans',
    number: '05',
    name: 'Şans Masası',
    tagline: 'Risk, Sürpriz Olaylar ve Ödül Dinamiği',
    accent: 'silver',
    summary:
      'Oyunun temposunu ve heyecanını zirvede tutan şans oyunları, sürpriz kartlar ve beklenmedik fırsatları yönetir.',
    responsibilities: [
      'Oyun süresince oynanacak şans oyunlarını ve adil kurallarını belirler.',
      'Ödül ve kayıp oranlarını oyun ekonomisini bozmayacak şekilde dengeler.',
      'Beklenmedik gelişmeler ve sürpriz senaryolarla heyecanı diri tutar.',
      'Tüm oyuncular için şeffaf ve eşit şartlarda şans mekaniği sunar.',
    ],
    team: ['Dilbanur', 'Görkem', 'Umut', 'Yiğit'],
  },
  {
    id: 'girisim',
    number: '06',
    name: 'Girişim Masası',
    tagline: 'Şirket Kur, Yatırım Al, Borsaya Açıl',
    accent: 'emerald',
    summary:
      'Oyuncuların sıfırdan iş fikirleri geliştirip şirket kurmasını, yatırım desteği almasını ve APG Borsası’na dahil olmasını sağlar.',
    responsibilities: [
      'Oyuncuların sunduğu yeni iş fikirlerini ve şirket iş planlarını inceler.',
      'Borsa sistemine halka arz edilmek istenen projeleri kabul veya reddeder.',
      'Kabul edilen girişimlere başlangıç sermayesi ve yatırım desteği belirler.',
      'ZANEDUS, LoneSUN ve APG LOJİSTİK gibi bağımsız markalarla iş birlikleri kurar.',
    ],
    team: ['Ebru', 'İlayda', 'Seyit'],
  },
  {
    id: 'ask',
    number: '07',
    name: 'Aşk Masası',
    tagline: 'Duyguların ve Ekonominin Kesişim Noktası',
    accent: 'crimson',
    badge: 'İmza Mekanik',
    summary:
      'Oyunun kalbini oluşturan aşk kavramını para, ortaklık ve yatırım mekanikleriyle harmanlayan benzersiz masa.',
    responsibilities: [
      'Aşk ve ilişkileri doğrudan oyun ekonomisine entegre eden mekanikler tasarlar.',
      'Oyuncular arası ilişkilerin ortak kazanç veya kayıp doğurduğu senaryolar üretir.',
      'Aşk temalı özel görevler, sürpriz etkinlikler ve ittifak fırsatları yönetir.',
      'İlişki temelli ekonomik etkileşimlerin adil ve unutulmaz ilerlemesini sağlar.',
    ],
    team: ['Ayşenur', 'Dilbanur', 'Ebrar', 'Eda'],
  },
];
