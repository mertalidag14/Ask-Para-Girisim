import { useState, type KeyboardEvent } from 'react';
import {
  TrendingUp,
  Coins,
  Building2,
  Landmark,
  Dices,
  Rocket,
  Heart,
  Users,
  CheckCircle2,
  ChevronRight,
} from 'lucide-react';
import { GAME_TABLES, type GameTable } from '../../data/gameData';
import './GameTables.css';

const TABLE_ICONS: Record<string, typeof TrendingUp> = {
  borsa: TrendingUp,
  kripto: Coins,
  emlak: Building2,
  banka: Landmark,
  sans: Dices,
  girisim: Rocket,
  ask: Heart,
};

export function GameTables() {
  const [activeId, setActiveId] = useState<string>(GAME_TABLES[0].id);
  const selected: GameTable = GAME_TABLES.find((t) => t.id === activeId) ?? GAME_TABLES[0];
  const SelectedIcon = TABLE_ICONS[selected.id] ?? TrendingUp;

  const stepTable = (direction: 1 | -1) => {
    const index = GAME_TABLES.findIndex((t) => t.id === activeId);
    const next = (index + direction + GAME_TABLES.length) % GAME_TABLES.length;
    setActiveId(GAME_TABLES[next].id);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      event.preventDefault();
      stepTable(1);
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      event.preventDefault();
      stepTable(-1);
    }
  };

  return (
    <section id="masalar" className="section tables-section">
      <div className="container">
        <span className="section-eyebrow">Koordineli Operasyon Merkezi</span>
        <h2 className="section-title">
          7 Stratejik <span className="gold-text">Oyun Masası</span>
        </h2>
        <p className="section-subtitle">
          Her masa kendi alanında canlı bir piyasa yönetir; oyuncuların kararları tüm masalar
          arasında zincirleme etki yaratır.
        </p>

        <div className="tables-hub">
          {/* Left Interactive Selector List */}
          <div
            className="tables-list"
            role="tablist"
            aria-label="7 Oyun Masası"
            aria-orientation="vertical"
            onKeyDown={handleKeyDown}
          >
            {GAME_TABLES.map((table) => {
              const Icon = TABLE_ICONS[table.id] ?? TrendingUp;
              const active = table.id === selected.id;
              return (
                <button
                  key={table.id}
                  id={`table-tab-${table.id}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls="table-panel"
                  tabIndex={active ? 0 : -1}
                  className={`table-nav-item table-nav-item--${table.accent} ${active ? 'is-active' : ''}`}
                  onClick={() => setActiveId(table.id)}
                >
                  <span className="table-nav-item__icon">
                    <Icon size={18} aria-hidden="true" />
                  </span>
                  <div className="table-nav-item__text">
                    <div className="table-nav-item__row">
                      <span className="table-nav-item__num">{table.number}</span>
                      <strong>{table.name}</strong>
                      {table.badge && <span className="table-badge">{table.badge}</span>}
                    </div>
                    <span className="table-nav-item__tag">{table.tagline}</span>
                  </div>
                  <span className="table-nav-item__arrow" aria-hidden="true">
                    <ChevronRight size={16} />
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right Active Table Detail Stage */}
          <article
            key={selected.id}
            className={`table-detail table-detail--${selected.accent}`}
            role="tabpanel"
            id="table-panel"
            aria-labelledby={`table-tab-${selected.id}`}
          >
            <div className="table-detail__top">
              <div className="table-detail__emblem">
                <SelectedIcon size={28} aria-hidden="true" />
              </div>
              <div>
                <div className="table-detail__eyebrow">
                  <span>MASA {selected.number}</span>
                  {selected.badge && <span className="table-detail__pill">{selected.badge}</span>}
                </div>
                <h3 className="table-detail__title">{selected.name}</h3>
                <p className="table-detail__tagline">{selected.tagline}</p>
              </div>
            </div>

            <p className="table-detail__summary">{selected.summary}</p>

            <div className="table-detail__duties">
              <h4>Görev &amp; Sorumluluk Alanları</h4>
              <ul>
                {selected.responsibilities.map((item) => (
                  <li key={item}>
                    <CheckCircle2 size={16} aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="table-detail__roster">
              <div className="roster-label">
                <Users size={15} aria-hidden="true" />
                <span>Masa Görevli Ekibi ({selected.team.length} Kişi)</span>
              </div>
              <div className="roster-chips">
                {selected.team.map((member) => (
                  <span key={member} className="roster-chip">
                    {member}
                  </span>
                ))}
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
