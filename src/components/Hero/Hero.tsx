import {
  ArrowLeftRight,
  ArrowRight,
  ShieldAlert,
  Globe2,
  Layers,
  Flame,
  TrendingUp,
} from 'lucide-react';
import type { ScenarioStage } from '../../data/gameData';
import './Hero.css';

interface HeroProps {
  activeStage: ScenarioStage;
  onOpenRegister: () => void;
}

export function Hero({ activeStage, onOpenRegister }: HeroProps) {
  return (
    <section id="top" className="hero">
      <div className="hero__aurora" aria-hidden="true" />
      <div className="container hero__grid">
        <div className="hero__content">
          <div className="hero__status-pill">
            <ShieldAlert size={14} aria-hidden="true" />
            <span>CANLI SENARYO: {activeStage.phaseLabel} — {activeStage.shortTitle}</span>
          </div>

          <h1 className="hero__title">
            <span className="gold-text">AŞK</span>, PARA VE{' '}
            <span className="hero__crimson">GİRİŞİM</span>
            <span className="hero__title-sub">İki Ülkenin Kaderi, Senin Portföyün.</span>
          </h1>

          <p className="hero__desc">
            Lonerise ve İnovanya arasındaki barışın militarist seçimlerle gerilime, silahlanmadan
            siber devrime ve sürdürülebilir enerji çağına evrildiği canlı bir ekonomi simülasyonu.
            Beş sektör, on bir şirket, altı kripto ve yedi masada stratejini kur; krizleri servete
            dönüştür.
          </p>

          <div className="hero__exchange-deck" aria-label="Ülke para birimleri ve güncel kur">
            <div className="hero__currency hero__currency--lone">
              <span className="hero__currency-monogram">L</span>
              <div className="hero__currency-copy">
                <span>LONERISE</span>
                <strong>LONE</strong>
              </div>
              <span className="hero__currency-bank">Merkez Bankası</span>
            </div>

            <div className="hero__currency-bridge">
              <span className="hero__currency-bridge-label">GÜNCEL PARİTE</span>
              <strong>{activeStage.exchangeRate}</strong>
              <span className="hero__currency-bridge-index">
                <ArrowLeftRight size={11} aria-hidden="true" />
                Piyasa Endeksi %{activeStage.marketIndex}
              </span>
            </div>

            <div className="hero__currency hero__currency--inov">
              <span className="hero__currency-monogram">İ</span>
              <div className="hero__currency-copy">
                <span>İNOVANYA</span>
                <strong>İNOV</strong>
              </div>
              <span className="hero__currency-bank">Merkez Bankası</span>
            </div>
          </div>

          <div className="hero__actions">
            <a href="#senaryo" className="btn btn-primary">
              <span>Senaryoyu Simüle Et</span>
              <ArrowRight size={16} aria-hidden="true" />
            </a>
            <button type="button" className="btn btn-crimson" onClick={onOpenRegister}>
              <Flame size={16} aria-hidden="true" />
              <span>Oyuna Ön Kayıt Ol</span>
            </button>
            <a
              href="#piyasa"
              className="btn btn-outline"
              onClick={() => window.dispatchEvent(new CustomEvent('apg:pulse-ticker'))}
            >
              <TrendingUp size={16} aria-hidden="true" />
              <span>Piyasaları Keşfet</span>
            </a>
          </div>

          <dl className="hero__metrics">
            <div className="hero__metric">
              <dt>Ülke &amp; Para</dt>
              <dd>2 Ülke · 2 Birim</dd>
            </div>
            <div className="hero__metric">
              <dt>Stratejik Sektör</dt>
              <dd>5 Ana Sektör</dd>
            </div>
            <div className="hero__metric">
              <dt>Borsa &amp; Kripto</dt>
              <dd>11 Şirket · 6 Varlık</dd>
            </div>
            <div className="hero__metric">
              <dt>Canlı Operasyon</dt>
              <dd>7 Oyun Masası</dd>
            </div>
          </dl>
        </div>

        <div className="hero__visual" aria-label="APG Altın Madalyon Amblemi">
          <div className="hero__orbit hero__orbit--outer" aria-hidden="true" />
          <div className="hero__orbit hero__orbit--inner" aria-hidden="true" />
          <div className="hero__glow" aria-hidden="true" />

          <div className="hero__medallion-frame">
            <img
              src="/assets/logo.jpg"
              alt="Aşk, Para, Girişim taçlı ve kanatlı kalp altın madalyon logosu"
              className="hero__medallion-img"
            />
          </div>

          <div className="hero__float-card hero__float-card--top">
            <Globe2 size={16} className="hero__float-icon" aria-hidden="true" />
            <div>
              <span className="hero__float-label">Güncel Parite</span>
              <strong className="hero__float-val">{activeStage.exchangeRate}</strong>
            </div>
          </div>

          <div className="hero__float-card hero__float-card--bottom">
            <Layers size={16} className="hero__float-icon is-crimson" aria-hidden="true" />
            <div>
              <span className="hero__float-label">Jeopolitik Gerilim</span>
              <strong className="hero__float-val">{activeStage.tensionLevel}% · {activeStage.tensionLabel.split('—')[0]}</strong>
            </div>
          </div>

          <div className="hero__float-chips" aria-hidden="true">
            <span>6 GAZETE</span>
            <span>5 SEKTÖR</span>
            <span>6 KRİPTO</span>
          </div>
        </div>
      </div>
    </section>
  );
}
