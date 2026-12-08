import { useEffect, useRef, useState } from 'react';
import { TrendingUp, TrendingDown, MoveHorizontal } from 'lucide-react';
import { CRYPTOS, getCryptoQuote, type ScenarioStage } from '../../data/gameData';
import './MarketTicker.css';

interface MarketTickerProps {
  stage: ScenarioStage;
}

export function MarketTicker({ stage }: MarketTickerProps) {
  const [pulse, setPulse] = useState(false);
  const pulseTimer = useRef<number | undefined>(undefined);

  // "Piyasaları Keşfet" CTA bizi buraya getirince şeridi kısa bir parlama ile öne çıkar.
  useEffect(() => {
    const onPulse = () => {
      setPulse(true);
      window.clearTimeout(pulseTimer.current);
      pulseTimer.current = window.setTimeout(() => setPulse(false), 1400);
    };
    window.addEventListener('apg:pulse-ticker', onPulse);
    return () => {
      window.removeEventListener('apg:pulse-ticker', onPulse);
      window.clearTimeout(pulseTimer.current);
    };
  }, []);

  const cryptoItems = CRYPTOS.map((asset) => {
    const quote = getCryptoQuote(asset, stage);
    return {
      label: asset.name.toUpperCase(),
      value: `${quote.price.toFixed(2)} ${asset.country === 'İnovanya' ? 'İNOV' : 'LONE'}`,
      change: quote.change,
      neutral: false,
    };
  });

  const items = [
    { label: 'LONE / İNOV', value: stage.exchangeRate.replace('LONE 1.00 = ', ''), change: 0, neutral: true },
    {
      label: 'PİYASA ENDEKSİ',
      value: `%${stage.marketIndex}`,
      change: stage.marketIndex > 100 ? 1 : stage.marketIndex < 100 ? -1 : 0,
      neutral: true,
    },
    ...cryptoItems,
    ...stage.sectors.flatMap((s) => [
      {
        label: `LON · ${s.label.toUpperCase()}`,
        value: `${s.countryA.price} LONE`,
        change: s.countryA.change,
        neutral: false,
      },
      {
        label: `İNV · ${s.label.toUpperCase()}`,
        value: `${s.countryB.price} İNOV`,
        change: s.countryB.change,
        neutral: false,
      },
    ]),
  ];

  return (
    <div
      id="piyasa"
      className={`ticker${pulse ? ' ticker--pulse' : ''}`}
      role="region"
      aria-label="Canlı APG piyasa şeridi"
    >
      <div className="ticker__badge">
        <span className="ticker__dot" aria-hidden="true" />
        <span>{stage.phaseLabel}</span>
      </div>
      <div className="ticker__viewport">
        <div className="ticker__track">
          {[...items, ...items].map((item, idx) => {
            const isFlat = Math.abs(item.change) < 0.05;
            const isUp = !isFlat && item.change > 0;
            const tone = isFlat ? 'is-flat' : isUp ? 'is-up' : 'is-down';
            const Icon = isFlat ? MoveHorizontal : isUp ? TrendingUp : TrendingDown;
            return (
              <div key={`${item.label}-${idx}`} className="ticker__item">
                <span className="ticker__symbol">{item.label}</span>
                <span className="ticker__price">{item.value}</span>
                {!item.neutral && (
                  <span className={`ticker__delta ${tone}`}>
                    <Icon size={12} aria-hidden="true" />
                    {isUp ? '+' : ''}
                    {item.change.toFixed(1)}%
                  </span>
                )}
                {item.neutral && item.label === 'PİYASA ENDEKSİ' && (
                  <span className={`ticker__delta ${tone}`}>
                    <Icon size={12} aria-hidden="true" />
                    {isFlat ? 'BAŞA BAŞ' : isUp ? 'POZİTİF' : 'NEGATİF'}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
