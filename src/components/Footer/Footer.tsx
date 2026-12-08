import './Footer.css';

interface FooterProps {
  onReplayIntro: () => void;
}

export function Footer({ onReplayIntro }: FooterProps) {
  return (
    <footer className="footer">
      <div className="hairline-divider" aria-hidden="true" />
      <div className="container footer__inner">
        <div className="footer__brand">
          <img src="/assets/logo.jpg" alt="" className="footer__logo" />
          <div>
            <strong>AŞK • PARA • GİRİŞİM</strong>
            <p>Lonerise &amp; İnovanya · beş sektör · yedi canlı masa — Ekonomi &amp; Strateji Simülasyonu</p>
          </div>
        </div>

        <div className="footer__links">
          <a href="#senaryo">Gazete &amp; Senaryo</a>
          <a href="#harita">Ada Haritası</a>
          <a href="#masalar">7 Masa</a>
          <button type="button" onClick={onReplayIntro}>
            Giriş Efektini İzle
          </button>
        </div>

        <p className="footer__copy">
          © {new Date().getFullYear()} APG Proje Ekibi · Tüm hakları saklıdır.
        </p>
      </div>
    </footer>
  );
}
