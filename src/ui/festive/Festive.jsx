import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { setFestiveEnabled, useFestive } from "../../core/seasonal/season";
import "./festive.css";

/*
 * Festive season (1 Dec – 6 Jan, Abuja time): banner on the home screens,
 * lights along the app bar, falling snow. Guests and customers only:
 * technician (/t) and admin (/a) screens and video calls stay plain.
 * The date rules live in core/seasonal/season.js (same file as the website).
 */

const PLAIN = /^\/(t|a|call)(\/|$)/;

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** { active, enabled } for the current screen. */
export function useFestiveHere() {
  const { pathname } = useLocation();
  const { active, enabled } = useFestive();
  const here = !PLAIN.test(pathname);
  return { active: active && here, enabled: enabled && here };
}

/* ---------- Banner (top of the home screens) ---------- */

export function FestiveBanner() {
  const { active, enabled } = useFestiveHere();
  if (!active) return null;
  if (!enabled) {
    // Turned off by this visitor: a quiet way back.
    return (
      <button type="button" className="festive-restore" onClick={() => setFestiveEnabled(true)}>
        <span aria-hidden="true">❄</span> Turn festive effects back on
      </button>
    );
  }
  return (
    <div className="festive-banner" role="region" aria-label="Season's greetings">
      <p>
        <span aria-hidden="true">🎄 </span>Merry Christmas &amp; Happy New Year<span aria-hidden="true"> ✨</span>
      </p>
      <button type="button" onClick={() => setFestiveEnabled(false)}>
        Turn off effects
      </button>
    </div>
  );
}

/* ---------- Lights along the bottom of the app bar ---------- */

const BULBS = 14;

export function FestiveLights() {
  const { enabled } = useFestiveHere();
  if (!enabled) return null;
  return (
    <div className="festive-lights" aria-hidden="true">
      <svg className="festive-lights__wire" viewBox="0 0 100 10" preserveAspectRatio="none">
        <path d="M0 2 Q 3.57 9 7.14 2 T 14.28 2 T 21.42 2 T 28.56 2 T 35.7 2 T 42.84 2 T 49.98 2 T 57.12 2 T 64.26 2 T 71.4 2 T 78.54 2 T 85.68 2 T 92.82 2 T 100 2" />
      </svg>
      {Array.from({ length: BULBS }, (_, i) => (
        <span
          key={i}
          className={`festive-bulb festive-bulb--${(i + Math.floor(i / 2)) % 4}`}
          style={{ left: `${((i + 0.5) / BULBS) * 100}%`, animationDelay: `${(i * 0.37) % 2.4}s` }}
        />
      ))}
    </div>
  );
}

/* ---------- Snow (over the screen, never blocks taps) ---------- */

export function FestiveSnow() {
  const { enabled } = useFestiveHere();
  const canvasRef = useRef(null);
  const on = enabled && !reducedMotion();

  useEffect(() => {
    if (!on) return undefined;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext?.("2d");
    if (!ctx) return undefined;

    let width = 0;
    let height = 0;
    let flakes = [];
    let frame = 0;
    let last = performance.now();

    const makeFlake = (anywhere) => ({
      x: Math.random() * width,
      y: anywhere ? Math.random() * height : -10,
      r: 1.2 + Math.random() * 2.4,
      speed: 18 + Math.random() * 34,
      drift: 8 + Math.random() * 16,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.55 + Math.random() * 0.4,
    });

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // A phone screen: ~30–45 flakes, light on the battery.
      const target = Math.round(Math.min(60, Math.max(25, (width * height) / 9000)));
      flakes = Array.from({ length: target }, () => makeFlake(true));
    };

    const draw = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, width, height);
      ctx.shadowColor = "rgba(63, 81, 216, 0.45)";
      ctx.shadowBlur = 3;
      ctx.fillStyle = "#fff";
      for (const f of flakes) {
        f.phase += dt;
        f.y += f.speed * dt;
        f.x += Math.sin(f.phase) * f.drift * dt;
        if (f.y - f.r > height) Object.assign(f, makeFlake(false));
        if (f.x < -10) f.x = width + 10;
        if (f.x > width + 10) f.x = -10;
        ctx.globalAlpha = f.alpha;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      frame = requestAnimationFrame(draw);
    };

    // Pause when the app goes to the background.
    const onVisibility = () => {
      cancelAnimationFrame(frame);
      if (!document.hidden) {
        last = performance.now();
        frame = requestAnimationFrame(draw);
      }
    };

    resize();
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [on]);

  if (!on) return null;
  return <canvas ref={canvasRef} className="festive-snow" aria-hidden="true" />;
}
