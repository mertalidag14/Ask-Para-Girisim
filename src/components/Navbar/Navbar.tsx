import { useState } from 'react';
import { Menu, X, Play, Sparkles } from 'lucide-react';
import './Navbar.css';

interface NavbarProps {
  onReplayIntro: () => void;
  onOpenRegister: () => void;
}

const NAV_LINKS = [
  { href: '#senaryo', label: 'Gazete & Senaryo' },
  { href: '#harita', label: 'Ada Haritası' },
  { href: '#sirketler', label: 'Şirketler' },
  { href: '#masalar', label: '7 Oyun Masası' },
  { href: '#kurallar', label: 'Oyun Dinamiği' },
];

export function Navbar({ onReplayIntro, onOpenRegister }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="navbar">
      <div className="container navbar__inner">
        <a href="#top" className="navbar__brand" aria-label="Aşk, Para, Girişim Ana Sayfa">
          <img src="/assets/logo.jpg" alt="" className="navbar__logo" />
          <div className="navbar__brand-text">
            <span className="navbar__brand-title">APG</span>
            <span className="navbar__brand-sub">Aşk · Para · Girişim</span>
          </div>
        </a>

        <nav className="navbar__nav" aria-label="Ana menü">
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={link.href} className="navbar__link">
              {link.label}
            </a>
          ))}
        </nav>

        <div className="navbar__actions">
          <button
            type="button"
            className="navbar__replay"
            onClick={onReplayIntro}
            title="Giriş efektini tekrar izle"
          >
            <Play size={13} aria-hidden="true" />
            <span>Giriş Efekti</span>
          </button>
          <button type="button" className="btn btn-primary navbar__cta" onClick={onOpenRegister}>
            <Sparkles size={15} aria-hidden="true" />
            <span>Ön Kayıt</span>
          </button>
          <button
            type="button"
            className="navbar__burger"
            aria-label={mobileOpen ? 'Menüyü kapat' : 'Menüyü aç'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav className="navbar__mobile" aria-label="Mobil menü">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="navbar__mobile-link"
              onClick={() => setMobileOpen(false)}
            >
              {link.label}
            </a>
          ))}
          <div className="navbar__mobile-actions">
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                setMobileOpen(false);
                onReplayIntro();
              }}
            >
              <Play size={14} aria-hidden="true" />
              <span>Giriş Efektini İzle</span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setMobileOpen(false);
                onOpenRegister();
              }}
            >
              <Sparkles size={15} aria-hidden="true" />
              <span>Oyuncu Ön Kaydı</span>
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}
