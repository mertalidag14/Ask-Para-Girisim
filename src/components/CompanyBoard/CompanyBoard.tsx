import { useMemo, useState } from 'react';
import { LayoutGrid, Table2, TrendingUp, TrendingDown, MoveHorizontal, ShieldCheck } from 'lucide-react';
import {
  COMPANIES,
  SCENARIO_STAGES,
  SECTORS,
  CURRENCIES,
  type Company,
  type ScenarioStage,
  type SectorKey,
} from '../../data/gameData';
import './CompanyBoard.css';

type Filter = SectorKey | 'all';
type View = 'grid' | 'table';
type TrendDir = 'up' | 'down' | 'flat';

/** A card is called "moving" only when it shifted at least this much (%). */
const TREND_THRESHOLD = 0.05;

const number = new Intl.NumberFormat('tr-TR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const AFFILIATION_LABEL: Record<Company['country'], string> = {
  Lonerise: 'Lonerise',
  İnovanya: 'İnovanya',
  Bağımsız: 'Bağımsız',
};

const CURRENCY_CODE: Record<'countryA' | 'countryB', string> = {
  countryA: CURRENCIES[0].code,
  countryB: CURRENCIES[1].code,
};

interface Quote {
  /** Banknote-style price. */
  price: number;
  /** Movement versus the neutral baseline, in percent. */
  change: number;
  currency: string;
  dir: TrendDir;
}

/** Metrics are stored per stage as an array, so they are looked up by key. */
function metricFor(stage: ScenarioStage, sector: SectorKey) {
  return stage.sectors.find((metric) => metric.key === sector) ?? stage.sectors[0];
}

/** Human-readable sector name for a key. */
function labelFor(sector: SectorKey) {
  return SECTORS.find((item) => item.key === sector)?.label ?? sector;
}

/**
 * A company is quoted from the side it belongs to: Lonerise companies pay in
 * LONE, İnovanya companies in İNOV, independents are priced at the average of
 * both markets and quoted in LONE.
 */
function quoteFor(company: Company, stage: ScenarioStage): Quote {
  const metric = metricFor(stage, company.sector);
  let price: number;
  let change: number;
  let currency: string;

  if (company.country === 'Lonerise') {
    price = metric.countryA.price;
    change = metric.countryA.change;
    currency = CURRENCY_CODE.countryA;
  } else if (company.country === 'İnovanya') {
    price = metric.countryB.price;
    change = metric.countryB.change;
    currency = CURRENCY_CODE.countryB;
  } else {
    price = (metric.countryA.price + metric.countryB.price) / 2;
    change = (metric.countryA.change + metric.countryB.change) / 2;
    currency = CURRENCY_CODE.countryA;
  }

  return {
    price,
    change,
    currency,
    dir: Math.abs(change) < TREND_THRESHOLD ? 'flat' : change > 0 ? 'up' : 'down',
  };
}

/** One point per newspaper edition, so the card shows the whole run of the game. */
function historyFor(company: Company): number[] {
  return SCENARIO_STAGES.map((stage) => quoteFor(company, stage).price);
}

function Sparkline({ values, activeIndex }: { values: number[]; activeIndex: number }) {
  const width = 220;
  const height = 44;
  const pad = 4;

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;

  const points = values.map((value, index) => ({
    x: pad + (index * (width - pad * 2)) / Math.max(values.length - 1, 1),
    y: height - pad - ((value - min) / range) * (height - pad * 2),
  }));

  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const first = points[0];
  const last = points[points.length - 1];
  const active = points[activeIndex];

  return (
    <svg className="company-spark" viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false">
      <path
        className="company-spark__area"
        d={`${line} L${last.x.toFixed(1)},${height} L${first.x.toFixed(1)},${height} Z`}
      />
      <path className="company-spark__line" d={line} />
      {active ? <circle className="company-spark__dot" cx={active.x} cy={active.y} r={3.4} /> : null}
    </svg>
  );
}

function TrendBadge({ quote }: { quote: Quote }) {
  const Icon = quote.dir === 'up' ? TrendingUp : quote.dir === 'down' ? TrendingDown : MoveHorizontal;
  const label = `${quote.change > 0 ? '+' : ''}${number.format(quote.change)}%`;

  return (
    <span className={`company-trend company-trend--${quote.dir}`}>
      <Icon size={13} aria-hidden="true" />
      {label}
    </span>
  );
}

interface CompanyBoardProps {
  stage: ScenarioStage;
}

export default function CompanyBoard({ stage }: CompanyBoardProps) {
  const [filter, setFilter] = useState<Filter>('all');
  const [view, setView] = useState<View>('grid');

  const rows = useMemo(() => {
    return COMPANIES.map((company) => ({
      company,
      quote: quoteFor(company, stage),
      history: historyFor(company),
    }));
  }, [stage]);

  const visible = filter === 'all' ? rows : rows.filter((row) => row.company.sector === filter);

  const up = rows.filter((row) => row.quote.dir === 'up').length;
  const down = rows.filter((row) => row.quote.dir === 'down').length;
  const flat = rows.length - up - down;
  const average = rows.reduce((total, row) => total + row.quote.change, 0) / rows.length;

  const chips: Array<{ key: Filter; label: string; count: number }> = [
    { key: 'all', label: 'Tümü', count: COMPANIES.length },
    ...SECTORS.map((sector) => ({
      key: sector.key as Filter,
      label: sector.label,
      count: COMPANIES.filter((company) => company.sector === sector.key).length,
    })),
  ];

  return (
    <section id="sirketler" className="section company-board" aria-labelledby="company-board-title">
      <div className="container">
        <div className="company-board__head">
          <div>
            <p className="section-eyebrow">Piyasa Kurulu</p>
            <h2 className="section-title" id="company-board-title">
              Şirketler <span className="gold-text">Borsası</span>
            </h2>
            <p className="section-subtitle">
              {COMPANIES.length} şirket, {SECTORS.length} sektör. Her şirket bağlı olduğu ülkenin para birimiyle
              fiyatlanır; <span className="mono">{stage.code}</span> sektör oranlarına göre hareket eder.
            </p>
          </div>

          <div className="company-board__views" role="group" aria-label="Görünüm">
            <button
              type="button"
              className={`view-toggle ${view === 'grid' ? 'is-active' : ''}`}
              onClick={() => setView('grid')}
              aria-pressed={view === 'grid'}
            >
              <LayoutGrid size={14} aria-hidden="true" /> Kartlar
            </button>
            <button
              type="button"
              className={`view-toggle ${view === 'table' ? 'is-active' : ''}`}
              onClick={() => setView('table')}
              aria-pressed={view === 'table'}
            >
              <Table2 size={14} aria-hidden="true" /> Tablo
            </button>
          </div>
        </div>

        <div className="company-board__strip">
          <div className="board-metric">
            <span className="board-metric__label">Kurulda</span>
            <span className="board-metric__value mono">{COMPANIES.length}</span>
          </div>
          <div className="board-metric">
            <span className="board-metric__label">Yükselen</span>
            <span className="board-metric__value mono is-up">{up}</span>
          </div>
          <div className="board-metric">
            <span className="board-metric__label">Düşen</span>
            <span className="board-metric__value mono is-down">{down}</span>
          </div>
          <div className="board-metric">
            <span className="board-metric__label">Yatay</span>
            <span className="board-metric__value mono is-flat">{flat}</span>
          </div>
          <div className="board-metric">
            <span className="board-metric__label">Ortalama</span>
            <span className={`board-metric__value mono ${average >= 0 ? 'is-up' : 'is-down'}`}>
              {`${average > 0 ? '+' : ''}${number.format(average)}%`}
            </span>
          </div>
        </div>

        <div className="company-board__filters" role="group" aria-label="Sektöre göre filtrele">
          {chips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              className={`filter-chip ${filter === chip.key ? 'is-active' : ''}`}
              onClick={() => setFilter(chip.key)}
              aria-pressed={filter === chip.key}
            >
              {chip.label}
              <span className="filter-chip__count mono">{chip.count}</span>
            </button>
          ))}
        </div>

        <p className="company-board__status" aria-live="polite">
          {filter === 'all'
            ? `Tüm sektörler · ${visible.length} şirket`
            : `${chips.find((chip) => chip.key === filter)?.label} · ${visible.length} şirket`}
        </p>

        {view === 'grid' ? (
          <div className="company-grid">
            {visible.map(({ company, quote, history }) => (
              <article key={company.id} className={`company-card company-card--${company.sector}`}>
                <header className="company-card__head">
                  <span className="company-card__monogram mono">{company.monogram}</span>
                  <div className="company-card__id">
                    <h3 className="company-card__name">{company.name}</h3>
                    <p className="company-card__tagline">{company.tagline}</p>
                  </div>
                  <span className={`company-card__affil company-card__affil--${company.country}`}>
                    <ShieldCheck size={11} aria-hidden="true" />
                    {AFFILIATION_LABEL[company.country]}
                  </span>
                </header>

                <p className="company-card__sector">{labelFor(company.sector)}</p>

                <div className="company-card__quote">
                  <span className="company-card__price mono">
                    {number.format(quote.price)}
                    <small>{quote.currency}</small>
                  </span>
                  <TrendBadge quote={quote} />
                </div>

                <Sparkline values={history} activeIndex={SCENARIO_STAGES.indexOf(stage)} />

                <footer className="company-card__foot">
                  <span className="company-card__ticker mono">{company.ticker}</span>
                  <span className="company-card__stage mono">{stage.code}</span>
                </footer>
              </article>
            ))}
          </div>
        ) : (
          <div className="company-table-wrap">
            <table className="company-table">
              <caption className="sr-only">
                {filter === 'all' ? 'Tüm şirketler' : chips.find((c) => c.key === filter)?.label} için{' '}
                {stage.headline} fiyatları
              </caption>
              <thead>
                <tr>
                  <th scope="col">#</th>
                  <th scope="col">Şirket</th>
                  <th scope="col">Sektör</th>
                  <th scope="col">Bağlılık</th>
                  <th scope="col">Kod</th>
                  <th scope="col">Fiyat</th>
                  <th scope="col">Değişim</th>
                </tr>
              </thead>
              <tbody>
                {visible.map(({ company, quote }, index) => (
                  <tr key={company.id} className={`is-${quote.dir}`}>
                    <td className="mono">{String(index + 1).padStart(2, '0')}</td>
                    <td className="company-table__name">{company.name}</td>
                    <td>{labelFor(company.sector)}</td>
                    <td>{AFFILIATION_LABEL[company.country]}</td>
                    <td className="mono">{company.ticker}</td>
                    <td className="mono">
                      {number.format(quote.price)} {quote.currency}
                    </td>
                    <td className="mono">
                      <TrendBadge quote={quote} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
