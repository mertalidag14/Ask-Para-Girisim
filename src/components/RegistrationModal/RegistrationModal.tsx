import { useEffect, useRef, useState, type FormEvent } from 'react';
import { X, CheckCircle2, Sparkles } from 'lucide-react';
import './RegistrationModal.css';

interface RegistrationModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function RegistrationModal({ isOpen, onClose }: RegistrationModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [strategy, setStrategy] = useState('Para — Borsa & Kripto');
  const [submitted, setSubmitted] = useState(false);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    setSubmitted(true);
  };

  const handleResetAndClose = () => {
    setSubmitted(false);
    setName('');
    setEmail('');
    onClose();
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reg-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleResetAndClose();
      }}
    >
      <div className="modal-panel">
        <button
          ref={closeBtnRef}
          type="button"
          className="modal-close"
          onClick={handleResetAndClose}
          aria-label="Kayıt penceresini kapat"
        >
          <X size={20} />
        </button>

        {submitted ? (
          <div className="modal-success">
            <CheckCircle2 size={46} className="modal-success__icon" aria-hidden="true" />
            <h3 id="reg-modal-title">Ön Kaydın Alındı, {name}!</h3>
            <p>
              <strong>{strategy}</strong> odağıyla APG evrenine ilk adımını attın. Etkinlik tarihi
              ve salon detayları <strong>{email}</strong> adresine iletilecektir.
            </p>
            <button type="button" className="btn btn-primary" onClick={handleResetAndClose}>
              Siteye Dön
            </button>
          </div>
        ) : (
          <>
            <div className="modal-header">
              <span className="modal-kicker">
                <Sparkles size={13} aria-hidden="true" />
                APG OYUNCU ÖN KAYIT
              </span>
              <h3 id="reg-modal-title">Evrendeki Yerini Ayırt</h3>
              <p>Başlangıç sermayeni ve strateji profilini belirle, ilk turda hazır ol.</p>
            </div>

            <form className="modal-form" onSubmit={handleSubmit}>
              <div className="form-field">
                <label htmlFor="apg-name">Ad Soyad</label>
                <input
                  id="apg-name"
                  type="text"
                  required
                  placeholder="Örn. Deniz Yılmaz"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor="apg-email">E-posta Adresi</label>
                <input
                  id="apg-email"
                  type="email"
                  required
                  placeholder="ornek@eposta.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor="apg-strategy">Favori Oyun Odağın</label>
                <select
                  id="apg-strategy"
                  value={strategy}
                  onChange={(e) => setStrategy(e.target.value)}
                >
                  <option value="Para — Borsa & Kripto">Para — Borsa &amp; Kripto</option>
                  <option value="Girişim — Şirket Kurma & Halka Arz">Girişim — Şirket Kurma &amp; Halka Arz</option>
                  <option value="Aşk — İttifak & Özel Görevler">Aşk — İttifak &amp; Özel Görevler</option>
                  <option value="Emlak & Banka — Ada ve Döviz Stratejisi">Emlak &amp; Banka — Ada ve Döviz Stratejisi</option>
                </select>
              </div>

              <button type="submit" className="btn btn-primary modal-submit">
                Ön Kaydı Tamamla
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
