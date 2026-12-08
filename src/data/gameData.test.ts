import { describe, expect, it } from 'vitest';
import {
  BANKNOTE_DENOMINATIONS,
  COMPANIES,
  CRYPTOS,
  CURRENCIES,
  GAME_TABLES,
  MAP_LOCATIONS,
  SCENARIO_STAGES,
  SECTORS,
  getCryptoQuote,
} from './gameData';

const SECTOR_KEYS = SECTORS.map((sector) => sector.key);

function expectUnique(values: string[]) {
  expect(new Set(values).size).toBe(values.length);
}

describe('BANKNOTE_DENOMINATIONS', () => {
  it('pozitif ve artan sırada', () => {
    expect(BANKNOTE_DENOMINATIONS.length).toBeGreaterThan(0);
    for (const value of BANKNOTE_DENOMINATIONS) {
      expect(value).toBeGreaterThan(0);
    }
    const sorted = [...BANKNOTE_DENOMINATIONS].sort((a, b) => a - b);
    expect(BANKNOTE_DENOMINATIONS).toEqual(sorted);
  });
});

describe('CURRENCIES', () => {
  it('iki ülkenin para birimini tanımlar', () => {
    expect(CURRENCIES).toHaveLength(2);
    expect(CURRENCIES.map((currency) => currency.code)).toEqual(['LONE', 'İNOV']);
    expect(CURRENCIES.map((currency) => currency.country)).toEqual([
      'Lonerise',
      'İnovanya',
    ]);
  });

  it('banknot listeleri ortak kupür listesini kullanır', () => {
    for (const currency of CURRENCIES) {
      expect(currency.banknotes).toEqual(BANKNOTE_DENOMINATIONS);
    }
  });
});

describe('SECTORS', () => {
  it('tüm sektör anahtarlarını benzersiz şekilde kapsar', () => {
    expect(SECTORS).toHaveLength(5);
    expectUnique(SECTOR_KEYS);
    expect(new Set(SECTOR_KEYS)).toEqual(
      new Set(['yazilim', 'gida', 'surdurulebilirlik', 'nukleer', 'ulasim'])
    );
  });

  it('her sektörün etiketi ve açıklaması dolu', () => {
    for (const sector of SECTORS) {
      expect(sector.label.trim().length).toBeGreaterThan(0);
      expect(sector.shortLabel.trim().length).toBeGreaterThan(0);
      expect(sector.description.trim().length).toBeGreaterThan(0);
    }
  });
});

describe('COMPANIES', () => {
  it('benzersiz kimlik ve borsa kodu taşır', () => {
    expect(COMPANIES.length).toBeGreaterThanOrEqual(10);
    expectUnique(COMPANIES.map((company) => company.id));
    expectUnique(COMPANIES.map((company) => company.ticker));
  });

  it('geçerli sektör ve ülke referansları kullanır', () => {
    const validCountries = new Set(['Lonerise', 'İnovanya', 'Bağımsız']);
    for (const company of COMPANIES) {
      expect(SECTOR_KEYS).toContain(company.sector);
      expect(validCountries.has(company.country)).toBe(true);
      expect(company.monogram.trim().length).toBeGreaterThan(0);
    }
  });
});

describe('CRYPTOS', () => {
  it('sıralamayı boşluksuz ve benzersiz doldurur', () => {
    expectUnique(CRYPTOS.map((asset) => asset.id));
    const ranks = CRYPTOS.map((asset) => asset.rank).sort((a, b) => a - b);
    expect(ranks).toEqual(Array.from({ length: CRYPTOS.length }, (_, i) => i + 1));
  });

  it('pozitif taban fiyatına sahiptir', () => {
    for (const asset of CRYPTOS) {
      expect(asset.basePrice).toBeGreaterThan(0);
    }
  });
});

describe('SCENARIO_STAGES', () => {
  it('altı gazete basımını sırayla tanımlar', () => {
    expect(SCENARIO_STAGES).toHaveLength(6);
    SCENARIO_STAGES.forEach((stage, index) => {
      expect(stage.id).toBe(`stage-${index + 1}`);
      expect(stage.code).toBe(`APG-0${index + 1}`);
    });
  });

  it('gerilim ve piyasa endeksi anlamlı aralıkta', () => {
    for (const stage of SCENARIO_STAGES) {
      expect(stage.tensionLevel).toBeGreaterThanOrEqual(0);
      expect(stage.tensionLevel).toBeLessThanOrEqual(100);
      expect(stage.marketIndex).toBeGreaterThan(0);
      expect(stage.exchangeValue).toBeGreaterThan(0);
    }
  });

  it('her basım tüm sektör metriklerini içerir', () => {
    for (const stage of SCENARIO_STAGES) {
      expect(stage.sectors).toHaveLength(SECTORS.length);
      expect(new Set(stage.sectors.map((metric) => metric.key))).toEqual(
        new Set(SECTOR_KEYS)
      );
      for (const metric of stage.sectors) {
        expect(metric.countryA.price).toBeGreaterThan(0);
        expect(metric.countryB.price).toBeGreaterThan(0);
      }
    }
  });
});

describe('MAP_LOCATIONS', () => {
  it('benzersiz kimlik ve geçerli koordinatlar', () => {
    expect(MAP_LOCATIONS.length).toBeGreaterThanOrEqual(5);
    expectUnique(MAP_LOCATIONS.map((location) => location.id));
    for (const location of MAP_LOCATIONS) {
      expect(location.x).toBeGreaterThanOrEqual(0);
      expect(location.x).toBeLessThanOrEqual(100);
      expect(location.y).toBeGreaterThanOrEqual(0);
      expect(location.y).toBeLessThanOrEqual(100);
      expect(location.baseValue).toBeGreaterThan(0);
      expect(location.warMultiplier).toBeGreaterThan(0);
      expect(location.peaceMultiplier).toBeGreaterThan(0);
    }
  });
});

describe('GAME_TABLES', () => {
  it('yedi stratejik masayı benzersiz numaralarla tanımlar', () => {
    expect(GAME_TABLES).toHaveLength(7);
    expectUnique(GAME_TABLES.map((table) => table.id));
    expectUnique(GAME_TABLES.map((table) => table.number));
  });

  it('her masanın sorumluluk ve ekip listesi dolu', () => {
    for (const table of GAME_TABLES) {
      expect(table.responsibilities.length).toBeGreaterThan(0);
      expect(table.team.length).toBeGreaterThan(0);
      expect(table.summary.trim().length).toBeGreaterThan(0);
    }
  });
});

describe('getCryptoQuote', () => {
  const asset = CRYPTOS[0];
  const stage = SCENARIO_STAGES[0];

  it('değişimi bir ondalık, fiyatı iki ondalık basamağa yuvarlar', () => {
    const quote = getCryptoQuote(asset, stage);
    expect(quote.change).toBe(Number(quote.change.toFixed(1)));
    expect(quote.price).toBe(Number(quote.price.toFixed(2)));
    expect(quote.price).toBeGreaterThan(0);
  });

  it('formülü belgelenen şekilde uygular', () => {
    const tensionFactor = 1 + stage.tensionLevel / 85;
    const indexFactor = stage.marketIndex / 100;
    const expectedChange = Number(
      (asset.sentiment * tensionFactor + (indexFactor - 1) * 4).toFixed(1)
    );
    const expectedPrice = Number(
      (asset.basePrice * (1 + expectedChange / 100)).toFixed(2)
    );

    expect(getCryptoQuote(asset, stage)).toEqual({
      price: expectedPrice,
      change: expectedChange,
    });
  });

  it('gerilim arttıkça pozitif sentiment daha yüksek getiri üretir', () => {
    const calm = [...SCENARIO_STAGES].sort(
      (a, b) => a.tensionLevel - b.tensionLevel
    )[0];
    const tense = [...SCENARIO_STAGES].sort(
      (a, b) => b.tensionLevel - a.tensionLevel
    )[0];
    const positiveAsset = CRYPTOS.find((item) => item.sentiment > 0);
    expect(positiveAsset).toBeDefined();

    const calmQuote = getCryptoQuote(positiveAsset!, calm);
    const tenseQuote = getCryptoQuote(positiveAsset!, tense);
    expect(tenseQuote.change).toBeGreaterThan(calmQuote.change);
  });

  it('negatif sentiment düşen fiyat üretir', () => {
    const negativeAsset = CRYPTOS.find((item) => item.sentiment < 0);
    expect(negativeAsset).toBeDefined();
    const quote = getCryptoQuote(negativeAsset!, SCENARIO_STAGES[0]);
    expect(quote.change).toBeLessThan(0);
    expect(quote.price).toBeLessThan(negativeAsset!.basePrice);
  });
});
