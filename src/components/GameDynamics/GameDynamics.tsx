import { HeartHandshake, Coins, Rocket } from 'lucide-react';
import './GameDynamics.css';

interface GameDynamicsProps {
  onOpenRegister: () => void;
}

const PILLARS = [
  {
    icon: HeartHandshake,
    accent: 'crimson',
    title: 'AŞK — İttifak & Duygusal Ekonomi',
    desc: 'Yalnızca rakamlarla değil, kurduğun ilişkilerle de kazan. Aşk Masası görevleri, stratejik ortaklıklar ve beklenmedik sürprizler portföyüne doğrudan etki eder.',
  },
  {
    icon: Coins,
    accent: 'gold',
    title: 'PARA — LONE & İNOV',
    desc: 'Lonerise Lonesu ile İnovanya İnovu arasında arbitraj yap; hisse, kripto, altın-gümüş ve ada emlakları arasında sermayeni kriz anında doğru varlığa taşı.',
  },
  {
    icon: Rocket,
    accent: 'emerald',
    title: 'GİRİŞİM — Kendi Şirketini Kur',
    desc: 'Sadece yatırımcı olma, oyun kurucu ol! Girişim Masasına iş planını sun, sermaye desteği al ve şirketini APG Borsasına halka arz et.',
  },
];

export function GameDynamics({ onOpenRegister }: GameDynamicsProps) {
  return (
    <section id="kurallar" className="section dynamics">
      <div className="container">
        <div className="dynamics__head">
          <span className="section-eyebrow">Üç Sütun, Tek Strateji</span>
          <h2 className="section-title">
            Neden <span className="gold-text">Aşk · Para · Girişim</span>?
          </h2>
        </div>

        <div className="dynamics__grid">
          {PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div key={pillar.title} className={`pillar-card pillar-card--${pillar.accent}`}>
                <div className="pillar-card__icon">
                  <Icon size={24} aria-hidden="true" />
                </div>
                <h3>{pillar.title}</h3>
                <p>{pillar.desc}</p>
              </div>
            );
          })}
        </div>

        <div className="cta-banner">
          <div className="cta-banner__copy">
            <span className="cta-banner__kicker">KADIKÖY ETKİNLİK HAZIRLIĞI • SINIRLI KONTENJAN</span>
            <h3>Masalardaki Yerini Almaya Hazır mısın?</h3>
            <p>
              Yaka kartın, başlangıç sermayen ve ilk APG Gazetesi baskısı seni bekliyor. Ön kaydını
              şimdi oluştur, etkinlik duyurularında öncelik kazan.
            </p>
          </div>
          <button type="button" className="btn btn-primary cta-banner__btn" onClick={onOpenRegister}>
            Oyuncu Ön Kaydı Oluştur
          </button>
        </div>
      </div>
    </section>
  );
}
