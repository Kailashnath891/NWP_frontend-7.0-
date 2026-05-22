'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

function SplashCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    // Particles
    const particles = Array.from({ length: 40 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: 1 + Math.random() * 2,
      vx: (Math.random() - 0.5) * 0.3,
      vy: (Math.random() - 0.5) * 0.3,
      opacity: 0.2 + Math.random() * 0.5,
      color: Math.random() > 0.5 ? '#00e5ff' : '#0088ff',
    }));

    // Isobars
    const isobars = Array.from({ length: 4 }, (_, i) => ({
      y: 100 + i * 150,
      amplitude: 30 + Math.random() * 50,
      frequency: 0.003 + Math.random() * 0.004,
      phase: Math.random() * Math.PI * 2,
      speed: 0.002 + Math.random() * 0.002,
      opacity: 0.03 + Math.random() * 0.05,
    }));

    let frame = 0;
    let animId: number;

    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Draw isobars
      isobars.forEach(iso => {
        ctx.beginPath();
        ctx.strokeStyle = `rgba(0, 180, 255, ${iso.opacity})`;
        ctx.lineWidth = 1;
        for (let x = 0; x <= canvas.width; x += 3) {
          const y = iso.y + Math.sin(x * iso.frequency + iso.phase + frame * iso.speed) * iso.amplitude;
          x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.stroke();
      });

      // Draw particles
      particles.forEach((p, i) => {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > canvas.width) p.vx *= -1;
        if (p.y < 0 || p.y > canvas.height) p.vy *= -1;

        particles.slice(i + 1).forEach(p2 => {
          const dx = p.x - p2.x;
          const dy = p.y - p2.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 80) {
            ctx.beginPath();
            ctx.strokeStyle = `rgba(0, 180, 255, ${0.05 * (1 - dist / 80)})`;
            ctx.lineWidth = 0.5;
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
          }
        });

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.opacity;
        ctx.fill();
        ctx.globalAlpha = 1;
      });

      frame++;
      animId = requestAnimationFrame(animate);
    };

    animate();

    const handleResize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);
    return () => { cancelAnimationFrame(animId); window.removeEventListener('resize', handleResize); };
  }, []);

  return (
    <canvas ref={canvasRef} style={{
      position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 0
    }} />
  );
}

export default function Splash() {
  const router = useRouter();
  const [progress, setProgress] = useState(0);
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    // Simulate loading progress
    const progressInterval = setInterval(() => {
      setProgress(p => {
        if (p >= 100) {
          clearInterval(progressInterval);
          return 100;
        }
        return p + Math.random() * 30;
      });
    }, 300);

    // Navigate after splash duration
    const timer = setTimeout(() => {
      setIsExiting(true);
      setTimeout(() => {
        sessionStorage.setItem('from_splash', 'true');
        router.push('/login');
      }, 500);
    }, 3500);

    return () => {
      clearInterval(progressInterval);
      clearTimeout(timer);
    };
  }, [router]);

  return (
    <div style={{
      width: '100vw', height: '100vh', overflow: 'hidden', position: 'relative',
      background: 'radial-gradient(ellipse at 30% 40%, #020d2e 0%, #010a1a 50%, #000508 100%)',
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      fontFamily: "'DM Mono', 'Courier New', monospace",
      opacity: isExiting ? 0 : 1,
      transition: 'opacity 0.5s ease-out',
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@300;400;500&family=Michroma&display=swap');
        @keyframes pulse-glow { 0%,100% { transform: scale(1); box-shadow: 0 0 20px rgba(0,229,255,0.6); } 50% { transform: scale(1.1); box-shadow: 0 0 40px rgba(0,229,255,0.8); } }
        @keyframes spin-slow { to { transform: rotate(360deg); } }
        @keyframes float { 0%,100% { transform: translateY(0px); } 50% { transform: translateY(-15px); } }
        .progress-bar { width: 200px; height: 2px; background: #0a2040; border-radius: 1px; overflow: hidden; }
        .progress-fill { height: 100%; background: linear-gradient(90deg, #00d4ff, #00e5ff); border-radius: 1px; transition: width 0.3s ease; box-shadow: 0 0 10px #00d4ff; }
      `}</style>

      {/* Background canvas */}
      <SplashCanvas />

      {/* Scan line effect */}
      <div style={{
        position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 1,
        background: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,229,255,0.01) 2px, rgba(0,229,255,0.01) 4px)',
      }} />

      {/* Center content */}
      <div style={{ position: 'relative', zIndex: 5, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        
        {/* Logo with glow */}
        <div style={{
          width: 140, height: 140, borderRadius: '50%',
          border: '2px solid rgba(0,229,255,0.3)',
          background: 'radial-gradient(circle, rgba(0,80,200,0.2), rgba(0,10,30,0.8))',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 60, animation: 'pulse-glow 2.5s ease-in-out infinite',
          boxShadow: '0 0 50px rgba(0,180,255,0.3), 0 0 100px rgba(0,229,255,0.1)',
          marginBottom: 40,
        }}>
          🛰
        </div>

        {/* Title */}
        <div style={{
          fontFamily: 'Michroma, sans-serif', fontSize: 48,
          fontWeight: 700, letterSpacing: 8,
          background: 'linear-gradient(135deg, #ffffff 0%, #00e5ff 50%, #0088ff 100%)',
          WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
          marginBottom: 8,
        }}>
          ISTRAC NWP
        </div>

        {/* Subtitle */}
        <div style={{
          fontFamily: 'DM Mono, monospace', fontSize: 12,
          color: 'rgba(0,229,255,0.6)', letterSpacing: 3,
          marginBottom: 8, textTransform: 'uppercase'
        }}>
          ISRO · BENGALURU
        </div>

        {/* Tagline */}
        <div style={{
          fontFamily: 'DM Mono, monospace', fontSize: 11,
          color: 'rgba(0,180,255,0.5)', letterSpacing: 2,
          marginBottom: 60,
        }}>
          Operational Weather Prediction System
        </div>

        {/* Progress bar */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: `${Math.min(progress, 100)}%` }} />
          </div>
          <div style={{
            fontFamily: 'DM Mono', fontSize: 10, color: 'rgba(0,150,200,0.6)',
            letterSpacing: 2, textTransform: 'uppercase',
          }}>
            {progress < 100 ? `Initializing... ${Math.floor(progress)}%` : 'Ready'}
          </div>
        </div>
      </div>

      {/* Bottom text */}
      <div style={{
        position: 'absolute', bottom: 20, left: 0, right: 0, textAlign: 'center',
        color: 'rgba(0,150,200,0.3)', fontSize: 9, fontFamily: 'DM Mono',
        letterSpacing: 2, zIndex: 5,
      }}>
        SECURED · CLASSIFIED · INTERNAL USE ONLY
      </div>
    </div>
  );
}
