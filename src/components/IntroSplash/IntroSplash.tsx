import { useEffect, useRef, useState } from 'react';
import { Sparkles, ChevronRight } from 'lucide-react';
import './IntroSplash.css';

interface IntroSplashProps {
  onComplete: () => void;
}

export function IntroSplash({ onComplete }: IntroSplashProps) {
  const [phase, setPhase] = useState<'ignite' | 'reveal' | 'exit'>('ignite');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      const quick = window.setTimeout(onComplete, 400);
      return () => window.clearTimeout(quick);
    }

    const t1 = window.setTimeout(() => setPhase('reveal'), 650);
    const t2 = window.setTimeout(() => setPhase('exit'), 3100);
    const t3 = window.setTimeout(() => onComplete(), 3850);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [onComplete]);

  // Subtle floating gold & crimson ember particles on canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const particles = Array.from({ length: 58 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: Math.random() * 2.2 + 0.6,
      vx: (Math.random() - 0.5) * 0.45,
      vy: -(Math.random() * 0.85 + 0.35),
      alpha: Math.random() * 0.65 + 0.25,
      crimson: Math.random() < 0.22,
    }));

    const draw = () => {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -12) {
          p.y = window.innerHeight + 12;
          p.x = Math.random() * window.innerWidth;
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.crimson
          ? `rgba(224, 53, 75, ${p.alpha})`
          : `rgba(245, 216, 126, ${p.alpha})`;
        ctx.shadowBlur = 10;
        ctx.shadowColor = p.crimson ? 'rgba(224, 53, 75, 0.7)' : 'rgba(212, 175, 55, 0.75)';
        ctx.fill();
      }
      animId = requestAnimationFrame(draw);
    };
    draw();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const handleSkip = () => {
    setPhase('exit');
    window.setTimeout(onComplete, 500);
  };

  return (
    <div
      className={`intro-splash intro-splash--${phase}`}
      role="dialog"
      aria-modal="true"
      aria-label="Aşk, Para, Girişim giriş animasyonu"
    >
      <canvas ref={canvasRef} className="intro-splash__canvas" aria-hidden="true" />

      <div className="intro-splash__curtain intro-splash__curtain--left" aria-hidden="true" />
      <div className="intro-splash__curtain intro-splash__curtain--right" aria-hidden="true" />

      <div className="intro-splash__stage">
        <div className="intro-splash__halo" aria-hidden="true" />
        <div className="intro-splash__ring intro-splash__ring--outer" aria-hidden="true" />
        <div className="intro-splash__ring intro-splash__ring--inner" aria-hidden="true" />

        <div className="intro-splash__medallion-wrap">
          <img
            src="/assets/logo.jpg"
            alt="Aşk, Para, Girişim Altın Madalyon Logosu"
            className="intro-splash__medallion"
          />
          <div className="intro-splash__shimmer" aria-hidden="true" />
        </div>

        <div className="intro-splash__copy">
          <span className="intro-splash__kicker">
            <Sparkles size={13} aria-hidden="true" />
            APG SİMÜLASYON EVRENİNE HOŞ GELDİNİZ
          </span>
          <h1 className="intro-splash__title">
            AŞK <span className="intro-splash__dot">•</span> PARA{' '}
            <span className="intro-splash__dot">•</span> GİRİŞİM
          </h1>
          <p className="intro-splash__sub">
            İKİ ÜLKE &nbsp;·&nbsp; YEDİ MASA &nbsp;·&nbsp; TEK CANLI EKONOMİ
          </p>
          <div className="intro-splash__progress" aria-hidden="true">
            <div className="intro-splash__progress-bar" />
          </div>
        </div>
      </div>

      <button type="button" className="intro-splash__skip" onClick={handleSkip}>
        <span>Evrene Gir</span>
        <ChevronRight size={15} aria-hidden="true" />
      </button>
    </div>
  );
}
