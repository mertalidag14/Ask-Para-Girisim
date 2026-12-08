import { Newspaper, TrendingUp, TrendingDown, AlertTriangle, Gauge, ChevronLeft, ChevronRight } from 'lucide-react';
import { SCENARIO_STAGES, type ScenarioStage } from '../../data/gameData';
import './ScenarioSimulator.css';

interface ScenarioSimulatorProps {
  stageIndex: number;
  onSelectStage: (index: number) => void;
}

export function ScenarioSimulator({ stageIndex, onSelectStage }: ScenarioSimulatorProps) {
  const stage: ScenarioStage = SCENARIO_STAGES[stageIndex];

  return (
    <section id="senaryo" className="section scenario">
      <div className="container">
        <div className="scenario__header">
          <div>
            <span className="section-eyebrow">APG Gazetesi &amp; Ekonomi Motoru</span>
            <h2 className="section-title">
              Altı Gazete, <span className="gold-text">Tek Jeopolitik Hikâye</span>
            </h2>
            <p className="section-subtitle">
              Gazeteler arasında geçiş yaparak Lonerise ve İnovanya arasındaki krizin borsa, döviz
              ve beş stratejik sektör üzerindeki etkisini canlı olarak deneyimleyin.
            </p>
          </div>
          <div className="scenario__nav-arrows">
            <button
              type="button"
              className="scenario__arrow-btn"
              onClick={() => onSelectStage(Math.max(0, stageIndex - 1))}
              disabled={stageIndex === 0}
              aria-label="Önceki gazete"
            >
              <ChevronLeft size={18} />
            </button>
            <span className="scenario__step-count">
              {String(stageIndex + 1).padStart(2, '0')} / {String(SCENARIO_STAGES.length).padStart(2, '0')}
            </span>
            <button
              type="button"
              className="scenario__arrow-btn"
              onClick={() => onSelectStage(Math.min(SCENARIO_STAGES.length - 1, stageIndex + 1))}
              disabled={stageIndex === SCENARIO_STAGES.length - 1}
              aria-label="Sonraki gazete"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        {/* Newspaper edition rail */}
        <div className="scenario__stepper" role="tablist" aria-label="Gazete baskıları">
          {SCENARIO_STAGES.map((item, idx) => {
            const active = idx === stageIndex;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`scenario__tab ${active ? 'is-active' : ''}`}
                onClick={() => onSelectStage(idx)}
              >
                <span className="scenario__tab-top">
                  <span className="scenario__tab-phase">{item.phaseLabel}</span>
                  <span className="scenario__tab-index">%{item.marketIndex}</span>
                </span>
                <span className="scenario__tab-title">{item.shortTitle}</span>
                <span className="scenario__tab-rate">
                  <span>LONE 1.00</span>
                  <span className="scenario__tab-arrow">→</span>
                  <strong>{item.exchangeValue.toFixed(2)}</strong>
                  <span>İNOV</span>
                </span>
              </button>
            );
          })}
        </div>

        {/* Main Simulator Grid */}
        <div className="scenario__grid" role="tabpanel">
          {/* Left: Dark Editorial APG Newspaper Dispatch */}
          <article className="newspaper-card">
            <div className="newspaper-card__masthead">
              <div className="newspaper-card__meta">
                <Newspaper size={15} aria-hidden="true" />
                <span>{stage.newspaperEdition}</span>
              </div>
              <div className="newspaper-card__chips">
                <span className={`tension-chip tension-chip--${stage.tensionTone}`}>
                  <AlertTriangle size={12} aria-hidden="true" />
                  {stage.tensionLabel}
                </span>
                <span className="index-chip">
                  <Gauge size={12} aria-hidden="true" />
                  ENDEKS %{stage.marketIndex}
                </span>
              </div>
            </div>

            <h3 className="newspaper-card__headline">{stage.headline}</h3>
            <p className="newspaper-card__sub">{stage.subheadline}</p>
            <div className="newspaper-card__rule" aria-hidden="true" />
            <p className="newspaper-card__body">{stage.story}</p>

            <div className="newspaper-card__takeaway">
              <span className="newspaper-card__takeaway-label">YATIRIMCI NOTU</span>
              <p>{stage.keyTakeaway}</p>
            </div>

            {/* Tension Meter & Currency Parity */}
            <div className="newspaper-card__telemetry">
              <div className="telemetry-block">
                <div className="telemetry-block__top">
                  <span>Jeopolitik Gerilim İndeksi</span>
                  <strong>{stage.tensionLevel} / 100</strong>
                </div>
                <div className="telemetry-bar" aria-hidden="true">
                  <div
                    className={`telemetry-bar__fill telemetry-bar__fill--${stage.tensionTone}`}
                    style={{ width: `${stage.tensionLevel}%` }}
                  />
                </div>
              </div>

              <div className="telemetry-parity">
                <span>Döviz Paritesi</span>
                <strong>{stage.exchangeRate}</strong>
              </div>

              <div className="telemetry-index">
                <span>Piyasa Endeksi</span>
                <strong>%{stage.marketIndex}</strong>
              </div>
            </div>
          </article>

          {/* Right: Two-Country 5-Sector Live Matrix */}
          <div className="matrix-card">
            <div className="matrix-card__head">
              <div>
                <h3 className="matrix-card__title">Lonerise &amp; İnovanya Sektör Tahtası</h3>
                <p className="matrix-card__sub">Seçili gazeteye göre 5 sektörün canlı değerlemesi</p>
              </div>
              <span className="matrix-card__tag">5 SEKTÖR · CANLI</span>
            </div>

            <div className="matrix-table">
              <div className="matrix-table__header">
                <span>Sektör</span>
                <span>Lonerise · LONE</span>
                <span>İnovanya · İNOV</span>
              </div>

              {stage.sectors.map((sector) => {
                const aUp = sector.countryA.change >= 0;
                const bUp = sector.countryB.change >= 0;
                return (
                  <div
                    key={sector.key}
                    className={`matrix-row ${sector.highlight ? `matrix-row--${sector.highlight}` : ''}`}
                  >
                    <div className="matrix-row__sector">
                      <strong>{sector.label}</strong>
                      {sector.highlight === 'peak' && <span className="sector-pill is-peak">ZİRVE</span>}
                      {sector.highlight === 'crash' && <span className="sector-pill is-crash">DÜŞÜŞ</span>}
                      {sector.highlight === 'surge' && <span className="sector-pill is-surge">YÜKSELİŞ</span>}
                    </div>

                    <div className="matrix-row__cell">
                      <span className="matrix-row__price">
                        {sector.countryA.price}
                        <em>LONE</em>
                      </span>
                      <span className={`matrix-row__change ${aUp ? 'is-up' : 'is-down'}`}>
                        {aUp ? <TrendingUp size={12} aria-hidden="true" /> : <TrendingDown size={12} aria-hidden="true" />}
                        {aUp ? '+' : ''}
                        {sector.countryA.change.toFixed(1)}%
                      </span>
                    </div>

                    <div className="matrix-row__cell">
                      <span className="matrix-row__price">
                        {sector.countryB.price}
                        <em>İNOV</em>
                      </span>
                      <span className={`matrix-row__change ${bUp ? 'is-up' : 'is-down'}`}>
                        {bUp ? <TrendingUp size={12} aria-hidden="true" /> : <TrendingDown size={12} aria-hidden="true" />}
                        {bUp ? '+' : ''}
                        {sector.countryB.change.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <p className="matrix-card__footnote">
              * Değerler simülasyon önizlemesidir. Etkinlik günü gerçek fiyatlar Borsa Masası
              tarafından 11 şirket üzerinden gazete akışına göre anlık güncellenir.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
