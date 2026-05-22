'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import * as api from '../../utils/api';

const USERS = [
  { username: 'isro_scientist', password: 'nwp@2026', role: 'Scientist', name: 'Admin' },
  { username: 'admin', password: 'admin123', role: 'Administrator', name: 'ISTRAC Admin' },
];

// Animated weather particles (rain drops, clouds, wind lines)
function WeatherCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    // Rain drops
    const drops = Array.from({ length: 180 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      len: 10 + Math.random() * 20,
      speed: 4 + Math.random() * 8,
      opacity: 0.05 + Math.random() * 0.15,
    }));

    // Floating particles (data nodes)
    const particles = Array.from({ length: 60 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: 1 + Math.random() * 2,
      vx: (Math.random() - 0.5) * 0.4,
      vy: (Math.random() - 0.5) * 0.4,
      opacity: 0.2 + Math.random() * 0.5,
      color: Math.random() > 0.6 ? '#00e5ff' : Math.random() > 0.5 ? '#0088ff' : '#00ff88',
    }));

    // Pressure isobars (curved lines)
    const isobars = Array.from({ length: 6 }, (_, i) => ({
      y: 80 + i * 120,
      amplitude: 20 + Math.random() * 40,
      frequency: 0.003 + Math.random() * 0.004,
      phase: Math.random() * Math.PI * 2,
      speed: 0.003 + Math.random() * 0.003,
      opacity: 0.04 + Math.random() * 0.06,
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

      // Draw rain
      drops.forEach(d => {
        ctx.beginPath();
        ctx.strokeStyle = `rgba(100, 200, 255, ${d.opacity})`;
        ctx.lineWidth = 0.8;
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - 1, d.y + d.len);
        ctx.stroke();
        d.y += d.speed;
        if (d.y > canvas.height) {
          d.y = -d.len;
          d.x = Math.random() * canvas.width;
        }
      });

      // Draw floating data particles
      particles.forEach((p, i) => {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > canvas.width) p.vx *= -1;
        if (p.y < 0 || p.y > canvas.height) p.vy *= -1;

        // Connect nearby particles
        particles.slice(i + 1).forEach(p2 => {
          const dx = p.x - p2.x;
          const dy = p.y - p2.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 100) {
            ctx.beginPath();
            ctx.strokeStyle = `rgba(0, 180, 255, ${0.06 * (1 - dist / 100)})`;
            ctx.lineWidth = 0.5;
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
          }
        });

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.color.replace(')', `, ${p.opacity})`).replace('rgb', 'rgba');
        ctx.fill();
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

// Rotating globe SVG
function Globe() {
  return (
    <div style={{
      position: 'absolute', right: '8%', top: '50%', transform: 'translateY(-50%)',
      width: 340, height: 340, opacity: 0.12,
      animation: 'spin-slow 30s linear infinite',
    }}>
      <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="100" cy="100" r="90" stroke="#00e5ff" strokeWidth={1}/>
        {/* Latitude lines */}
        {[-60,-40,-20,0,20,40,60].map((lat, i) => {
          const y = 100 + lat * 0.9;
          const rx = Math.cos(lat * Math.PI / 180) * 90;
          return <ellipse key={i} cx="100" cy={y} rx={rx} ry="8" stroke="#00e5ff" strokeWidth="0.5" opacity="0.6"/>;
        })}
        {/* Longitude lines */}
        {[0,30,60,90,120,150].map((lon, i) => (
          <ellipse key={i} cx="100" cy="100" rx={Math.sin(lon * Math.PI / 180) * 90} ry="90"
            stroke="#00e5ff" strokeWidth="0.5" opacity="0.4"
            transform={`rotate(${lon} 100 100)`}/>
        ))}
        {/* Continents simplified */}
        <path d="M85 55 L95 50 L105 55 L110 65 L105 75 L95 78 L85 72 L80 62 Z" 
          fill="#00e5ff" opacity="0.3" stroke="#00e5ff" strokeWidth="0.5"/>
        <path d="M70 90 L80 85 L90 90 L88 105 L78 108 L68 103 Z"
          fill="#00e5ff" opacity="0.3" stroke="#00e5ff" strokeWidth="0.5"/>
        <path d="M105 85 L118 82 L125 90 L122 102 L112 105 L104 98 Z"
          fill="#00e5ff" opacity="0.3" stroke="#00e5ff" strokeWidth="0.5"/>
        {/* India highlight */}
        <path d="M108 88 L114 86 L118 92 L116 100 L110 103 L106 97 Z"
          fill="#ff6600" opacity="0.6" stroke="#ff9900" strokeWidth={1}/>
      </svg>
    </div>
  );
}

// Weather stats ticker
const STATS = [
  '🌡 Temperature Range: -30°C to +45°C across India',
  '💨 Wind Speed: 2–15 m/s (Surface 10m)',
  '🌧 Precipitation: QPE from 5 DWR Radars',
  '⚡ CAPE: Convective Available Potential Energy',
  '🛰 Satellites: INSAT-3D, INSAT-3DR, METEOSAT',
  '📡 Radars: Chennai, Thiruvananthapuram, IGCAR, Sriharikota',
  '🌍 ICON Global: 13km, 90 levels, 180hr forecast',
  '🌪 WRF: 9km nested, South India domain',
];

export default function Login() {
  const router = useRouter();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [tickerIdx, setTickerIdx] = useState(0);
  const [time, setTime] = useState(new Date());
  const [showPass, setShowPass] = useState(false);

  // Sign Up state
  const [showSignup, setShowSignup] = useState(false);
  const [signupUsername, setSignupUsername] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupConfirmPassword, setSignupConfirmPassword] = useState('');
  const [signupFullName, setSignupFullName] = useState('');
  const [signupShowPass, setSignupShowPass] = useState(false);
  const [signupError, setSignupError] = useState('');
  const [signupSuccess, setSignupSuccess] = useState('');
  const [signupLoading, setSignupLoading] = useState(false);
  const [signupQuestion, setSignupQuestion] = useState('What is your favorite color?');
  const [signupAnswer, setSignupAnswer] = useState('');

  // Forgot Password state
  const [showForgot, setShowForgot] = useState(false);
  const [forgotUsername, setForgotUsername] = useState('');
  const [forgotStep, setForgotStep] = useState(1); // 1: username, 2: answer
  const [forgotQuestion, setForgotQuestion] = useState('');
  const [forgotAnswer, setForgotAnswer] = useState('');
  const [forgotNewPass, setForgotNewPass] = useState('');
  const [forgotError, setForgotError] = useState('');
  const [forgotSuccess, setForgotSuccess] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);

  useEffect(() => {
    const fromSplash = sessionStorage.getItem('from_splash');
    if (!fromSplash) {
      router.push('/');
      return;
    }
    const t = setInterval(() => setTickerIdx(i => (i + 1) % STATS.length), 4000);
    const c = setInterval(() => setTime(new Date()), 1000);
    return () => { clearInterval(t); clearInterval(c); };
  }, [router]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setTimeout(() => {
      const allUsers = [...USERS, ...(api.getLocalUsers() as any[])];
      const user = allUsers.find(u => u.username === username && u.password === password);
      if (user) {
        if (typeof window !== 'undefined') sessionStorage.setItem('nwp_user', JSON.stringify(user));
        router.push('/dashboard');
      } else {
        setError('Invalid credentials');
      }
      setLoading(false);
    }, 1200);
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSignupError('');
    setSignupSuccess('');

    // Validation
    if (signupUsername.length < 3) {
      setSignupError('Username must be at least 3 characters');
      return;
    }
    if (signupPassword.length < 6) {
      setSignupError('Password must be at least 6 characters');
      return;
    }
    if (signupPassword !== signupConfirmPassword) {
      setSignupError('Passwords do not match');
      return;
    }

    setSignupLoading(true);
    try {
      const response = await api.registerUser(signupUsername, signupPassword, signupFullName, signupQuestion, signupAnswer);

      if (response.status === 200 || response.data?.status === 'success') {
        const isLocalAccount = response.data?.source === 'local';
        setSignupSuccess(
          isLocalAccount
            ? '✅ Account created locally in this app. Please login with your credentials.'
            : '✅ Account created successfully! Please login with your credentials.'
        );
        setTimeout(() => {
          setShowSignup(false);
          setUsername(signupUsername);
          setPassword('');
          setSignupUsername('');
          setSignupPassword('');
          setSignupConfirmPassword('');
          setSignupFullName('');
          setSignupSuccess('');
        }, 2000);
      }
    } catch (err: any) {
      const errMsg = err.response?.data?.detail || err.message;
      setSignupError(errMsg);
    }
    setSignupLoading(false);
  };

  const handleFetchQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError('');
    if (!forgotUsername) return setForgotError('Please enter your username');
    setForgotLoading(true);
    try {
      const res = await api.fetchSecurityQuestion(forgotUsername);
      setForgotQuestion(res.data.security_question);
      setForgotStep(2);
    } catch (err: any) {
      setForgotError(err.response?.data?.detail || 'User not found');
    }
    setForgotLoading(false);
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError('');
    setForgotSuccess('');
    if (!forgotAnswer || !forgotNewPass) return setForgotError('All fields required');
    setForgotLoading(true);
    try {
      await api.resetPassword(forgotUsername, forgotAnswer, forgotNewPass);
      setForgotSuccess('✅ Password reset successful!');
      setTimeout(() => {
        setShowForgot(false);
        setForgotStep(1);
        setForgotUsername('');
        setForgotAnswer('');
        setForgotNewPass('');
        setForgotSuccess('');
      }, 2000);
    } catch (err: any) {
      setForgotError(err.response?.data?.detail || 'Incorrect answer');
    }
    setForgotLoading(false);
  };

  const utcTime = time.toUTCString().slice(0, 25);
  const istTime = new Date(time.getTime() + 5.5 * 3600000).toISOString().slice(11, 19);

  return (
    <div style={{
      width: '100vw', height: '100vh', overflow: 'hidden', position: 'relative',
      background: 'radial-gradient(ellipse at 30% 40%, #020d2e 0%, #010a1a 50%, #000508 100%)',
      fontFamily: "'DM Mono', 'Courier New', monospace",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@300;400;500&family=Michroma&family=Rajdhani:wght@300;400;500;600;700&display=swap');
        @keyframes spin-slow { to { transform: translateY(-50%) rotate(360deg); } }
        @keyframes fadeUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes pulse-ring { 0%,100% { transform: scale(1); opacity: 0.6; } 50% { transform: scale(1.08); opacity: 0.3; } }
        @keyframes scan { 0% { top: 0; } 100% { top: 100%; } }
        @keyframes ticker { 0% { opacity: 0; transform: translateX(20px); } 10%,90% { opacity: 1; transform: translateX(0); } 100% { opacity: 0; transform: translateX(-20px); } }
        @keyframes blink { 0%,100% { opacity: 1; } 50% { opacity: 0; } }
        @keyframes float { 0%,100% { transform: translateY(0px); } 50% { transform: translateY(-8px); } }
        .login-input {
          width: 100%; padding: 12px 16px; box-sizing: border-box;
          background: rgba(0, 20, 40, 0.6); 
          border: 1px solid rgba(0, 180, 255, 0.2);
          border-radius: 6px; color: #00e5ff;
          font-family: 'DM Mono', monospace; font-size: 13px;
          outline: none; transition: all 0.3s; letter-spacing: 1px;
        }
        .login-input:focus { border-color: rgba(0, 229, 255, 0.6); background: rgba(0, 30, 60, 0.8); box-shadow: 0 0 20px rgba(0,229,255,0.1); }
        .login-input::placeholder { color: rgba(0, 150, 200, 0.4); }
        .submit-btn {
          width: 100%; padding: 13px; border-radius: 6px;
          background: linear-gradient(135deg, #003080, #0055cc, #0077ff);
          border: 1px solid rgba(0, 180, 255, 0.4);
          color: white; font-family: 'Michroma', monospace;
          font-size: 12px; letter-spacing: 3px; cursor: pointer;
          transition: all 0.3s; position: relative; overflow: hidden;
        }
        .submit-btn:hover { box-shadow: 0 0 30px rgba(0, 120, 255, 0.5); transform: translateY(-1px); }
        .submit-btn:disabled { background: rgba(0,20,40,0.8); border-color: rgba(0,100,150,0.2); cursor: not-allowed; transform: none; }
        .submit-btn::after { content: ''; position: absolute; top: -50%; left: -50%; width: 200%; height: 200%; background: linear-gradient(transparent, rgba(255,255,255,0.05), transparent); transform: rotate(30deg) translateX(-100%); transition: transform 0.6s; }
        .submit-btn:hover::after { transform: rotate(30deg) translateX(100%); }
      `}</style>

      {/* Animated background canvas */}
      <WeatherCanvas />

      {/* Rotating globe */}
      <Globe />

      {/* Scan line effect */}
      <div style={{
        position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 1,
        background: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,229,255,0.015) 2px, rgba(0,229,255,0.015) 4px)',
      }} />

      {/* Top header bar */}
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10,
        padding: '10px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        borderBottom: '1px solid rgba(0, 180, 255, 0.1)',
        background: 'rgba(1, 10, 26, 0.6)', backdropFilter: 'blur(10px)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 32, height: 32, borderRadius: '50%',
            border: '2px solid rgba(0,229,255,0.5)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 14, animation: 'pulse-ring 3s ease-in-out infinite',
          }}>🛰</div>
          <div>
            <div style={{ fontFamily: 'Michroma', color: '#00e5ff', fontSize: 11, letterSpacing: 3 }}>ISTRAC / ISRO</div>
            <div style={{ color: 'rgba(0,180,255,0.5)', fontSize: 9, letterSpacing: 2 }}>INDIAN SPACE RESEARCH ORGANISATION · BENGALURU</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 24, fontFamily: 'DM Mono', fontSize: 10 }}>
          <div style={{ textAlign: 'right' }}>
            <div style={{ color: 'rgba(0,180,255,0.5)', letterSpacing: 1 }}>UTC</div>
            <div style={{ color: '#00e5ff', letterSpacing: 2 }}>{utcTime.split(' ')[4]}</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ color: 'rgba(0,180,255,0.5)', letterSpacing: 1 }}>IST</div>
            <div style={{ color: '#00ff88', letterSpacing: 2 }}>{istTime}</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ color: 'rgba(0,180,255,0.5)', letterSpacing: 1 }}>DATE</div>
            <div style={{ color: '#00e5ff', letterSpacing: 1 }}>{time.toISOString().slice(0,10)}</div>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div style={{
        position: 'relative', zIndex: 5,
        width: '100%', height: '100%',
        display: 'flex', alignItems: 'center',
        padding: '60px 8% 60px',
        boxSizing: 'border-box',
      }}>
        {/* Left side — branding */}
        <div style={{ flex: 1, animation: 'fadeUp 1s ease both', animationDelay: '0.2s' }}>
          {/* System title */}
          <div style={{ marginBottom: 8 }}>
            <div style={{
              fontFamily: 'Michroma', fontSize: 11, color: 'rgba(0,229,255,0.6)',
              letterSpacing: 5, marginBottom: 12, textTransform: 'uppercase'
            }}>
              ◈ Numerical Weather Prediction System ◈
            </div>
            <div style={{
              fontFamily: 'Rajdhani', fontWeight: 700, fontSize: 58,
              lineHeight: 1, letterSpacing: -1,
              background: 'linear-gradient(135deg, #ffffff 0%, #00e5ff 50%, #0088ff 100%)',
              WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
            }}>
              NWP
            </div>
            <div style={{
              fontFamily: 'Rajdhani', fontWeight: 300, fontSize: 28,
              color: 'rgba(0, 229, 255, 0.8)', letterSpacing: 8, marginTop: -4
            }}>
              OPERATIONAL SYSTEM
            </div>
          </div>

          <div style={{
            width: 60, height: 2, marginTop: 20, marginBottom: 24,
            background: 'linear-gradient(90deg, #00e5ff, transparent)'
          }} />

          {/* Feature pills */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 32, maxWidth: 480 }}>
            {[
              { icon: '🌍', label: 'ICON Global 13km' },
              { icon: '🌪', label: 'WRF 9km South India' },
              { icon: '📡', label: '5 DWR Radars' },
              { icon: '🛰', label: '3 Satellites' },
              { icon: '⚡', label: '3D/4D-Var + EnKF' },
              { icon: '🌧', label: 'QPE · VIL · Hail' },
            ].map((f, i) => (
              <div key={i} style={{
                padding: '5px 12px', borderRadius: 20,
                border: '1px solid rgba(0, 180, 255, 0.25)',
                background: 'rgba(0, 30, 60, 0.4)',
                color: 'rgba(0, 229, 255, 0.8)',
                fontSize: 10, fontFamily: 'DM Mono', letterSpacing: 1,
                animation: 'fadeUp 0.6s ease both',
                animationDelay: `${0.4 + i * 0.08}s`,
              }}>
                {f.icon} {f.label}
              </div>
            ))}
          </div>

          {/* Live stats ticker */}
          <div style={{
            padding: '10px 16px', maxWidth: 460,
            border: '1px solid rgba(0, 180, 255, 0.15)',
            borderLeft: '3px solid #00e5ff',
            background: 'rgba(0, 20, 40, 0.4)',
            borderRadius: '0 6px 6px 0',
          }}>
            <div style={{ color: 'rgba(0,180,255,0.5)', fontSize: 9, letterSpacing: 2, marginBottom: 4 }}>
              LIVE SYSTEM STATUS
            </div>
            <div key={tickerIdx} style={{
              color: '#00e5ff', fontSize: 11, fontFamily: 'DM Mono', letterSpacing: 0.5,
              animation: 'ticker 4s ease forwards',
            }}>
              {STATS[tickerIdx]}
            </div>
          </div>

          {/* Status indicators */}
          <div style={{ display: 'flex', gap: 20, marginTop: 24 }}>
            {[
              { label: 'ICON', color: '#00e5ff', status: 'ONLINE' },
              { label: 'WRF', color: '#0088ff', status: 'ONLINE' },
              { label: 'DWR', color: '#ff4488', status: 'LIVE' },
              { label: 'SAT', color: '#aa44ff', status: 'ACTIVE' },
            ].map((s, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{
                  width: 7, height: 7, borderRadius: '50%',
                  background: s.color, boxShadow: `0 0 8px ${s.color}`,
                  animation: 'pulse-ring 2s ease-in-out infinite',
                  animationDelay: `${i * 0.3}s`
                }} />
                <span style={{ color: 'rgba(200,220,240,0.5)', fontSize: 10, fontFamily: 'DM Mono', letterSpacing: 1 }}>
                  {s.label}
                </span>
                <span style={{ color: s.color, fontSize: 9, letterSpacing: 1 }}>{s.status}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right side — login card */}
        <div style={{
          width: 380, flexShrink: 0,
          animation: 'fadeUp 0.8s ease both', animationDelay: '0.4s',
        }}>
          {/* Card */}
          <div style={{
            background: 'rgba(1, 12, 28, 0.85)',
            border: '1px solid rgba(0, 180, 255, 0.2)',
            borderRadius: 12, padding: '36px 32px',
            backdropFilter: 'blur(20px)',
            boxShadow: '0 0 80px rgba(0, 80, 200, 0.15), 0 0 0 1px rgba(0,229,255,0.05) inset',
            position: 'relative', overflow: 'hidden',
          }}>
            {/* Corner accents */}
            <div style={{ position: 'absolute', top: 0, left: 0, width: 40, height: 40, borderTop: '2px solid #00e5ff', borderLeft: '2px solid #00e5ff', borderRadius: '12px 0 0 0' }} />
            <div style={{ position: 'absolute', top: 0, right: 0, width: 40, height: 40, borderTop: '2px solid #00e5ff', borderRight: '2px solid #00e5ff', borderRadius: '0 12px 0 0' }} />
            <div style={{ position: 'absolute', bottom: 0, left: 0, width: 40, height: 40, borderBottom: '2px solid #00e5ff', borderLeft: '2px solid #00e5ff', borderRadius: '0 0 0 12px' }} />
            <div style={{ position: 'absolute', bottom: 0, right: 0, width: 40, height: 40, borderBottom: '2px solid #00e5ff', borderRight: '2px solid #00e5ff', borderRadius: '0 0 12px 0' }} />

            {/* Scan line */}
            <div style={{
              position: 'absolute', left: 0, right: 0, height: 1,
              background: 'linear-gradient(90deg, transparent, rgba(0,229,255,0.3), transparent)',
              animation: 'scan 4s linear infinite', pointerEvents: 'none',
            }} />

            {/* Card header */}
            <div style={{ textAlign: 'center', marginBottom: 28 }}>
              <div style={{
                width: 56, height: 56, borderRadius: '50%', margin: '0 auto 16px',
                border: '2px solid rgba(0,229,255,0.4)',
                background: 'radial-gradient(circle, rgba(0,80,200,0.3), rgba(0,10,30,0.8))',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 22, animation: 'float 3s ease-in-out infinite',
                boxShadow: '0 0 30px rgba(0,180,255,0.2)',
              }}>🌦</div>
              <div style={{ fontFamily: 'Michroma', color: '#00e5ff', fontSize: 14, letterSpacing: 3, marginBottom: 4 }}>
                AUTHORIZE ACCESS
              </div>
              <div style={{ color: 'rgba(0,150,200,0.6)', fontSize: 10, fontFamily: 'DM Mono', letterSpacing: 2 }}>
                NWP OPERATIONAL DASHBOARD v2.0
              </div>
            </div>

            <form onSubmit={handleLogin}>
              {/* Username */}
              <div style={{ marginBottom: 16 }}>
                <div style={{ color: 'rgba(0,180,255,0.6)', fontSize: 10, letterSpacing: 3, marginBottom: 6, fontFamily: 'Michroma' }}>
                  USER IDENTIFIER
                </div>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', fontSize: 14, opacity: 0.5 }}>👤</span>
                  <input
                    className="login-input"
                    value={username}
                    onChange={e => setUsername(e.target.value)}
                    placeholder="username"
                    style={{ paddingLeft: 36 }}
                    autoComplete="off"
                  />
                </div>
              </div>

              {/* Password */}
              <div style={{ marginBottom: 20 }}>
                <div style={{ color: 'rgba(0,180,255,0.6)', fontSize: 10, letterSpacing: 3, marginBottom: 6, fontFamily: 'Michroma' }}>
                  ACCESS CODE
                </div>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', fontSize: 14, opacity: 0.5 }}>🔐</span>
                  <input
                    className="login-input"
                    type={showPass ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="••••••••"
                    style={{ paddingLeft: 36, paddingRight: 40 }}
                  />
                  <button type="button" onClick={() => setShowPass(v => !v)} style={{
                    position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                    background: 'none', border: 'none', cursor: 'pointer', fontSize: 14, opacity: 0.5,
                    color: '#00e5ff', padding: 0,
                  }}>{showPass ? '🙈' : '👁'}</button>
                </div>
              </div>

              {/* Error */}
              {error && (
                <div style={{
                  background: 'rgba(255, 30, 60, 0.1)', border: '1px solid rgba(255,60,80,0.3)',
                  borderRadius: 6, padding: '8px 12px', marginBottom: 16,
                  color: '#ff6688', fontSize: 11, fontFamily: 'DM Mono', letterSpacing: 1,
                  display: 'flex', alignItems: 'center', gap: 8,
                }}>
                  ⚠ {error}
                </div>
              )}

              <button type="submit" className="submit-btn" disabled={loading}>
                {loading ? (
                  <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                    <span style={{ display: 'inline-block', width: 12, height: 12, border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', borderRadius: '50%', animation: 'spin-slow 0.8s linear infinite' }} />
                    AUTHENTICATING...
                  </span>
                ) : '⊳ LAUNCH SYSTEM'}
              </button>

              <div style={{ marginTop: 12, textAlign: 'right' }}>
                <button type="button" onClick={() => setShowForgot(true)} style={{
                  background: 'none', border: 'none', color: 'rgba(0,180,255,0.5)',
                  fontSize: 10, fontFamily: 'DM Mono', letterSpacing: 1, cursor: 'pointer',
                  padding: 0
                }} onMouseOver={e => ((e.target as any).style.color = '#00e5ff')} onMouseOut={e => ((e.target as any).style.color = 'rgba(0,180,255,0.5)')}>
                  FORGOT PASSWORD?
                </button>
              </div>
            </form>

            {/* Demo credentials */}
            <div style={{
              marginTop: 20, padding: '10px 14px',
              background: 'rgba(0, 20, 50, 0.5)', borderRadius: 6,
              border: '1px solid rgba(0, 150, 200, 0.15)',
            }}>
              <div style={{ color: 'rgba(0,150,200,0.5)', fontSize: 9, letterSpacing: 2, marginBottom: 6, fontFamily: 'Michroma' }}>DEMO ACCESS</div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <div style={{ color: 'rgba(0,200,255,0.6)', fontSize: 10, fontFamily: 'DM Mono' }}>
                  isro_scientist
                </div>
                <div style={{ color: 'rgba(0,200,255,0.6)', fontSize: 10, fontFamily: 'DM Mono' }}>
                  nwp@2026
                </div>
              </div>
            </div>
          </div>

          {/* Below card info */}
          <div style={{
            marginTop: 16, textAlign: 'center',
            color: 'rgba(0,150,200,0.35)', fontSize: 9,
            fontFamily: 'DM Mono', letterSpacing: 2, lineHeight: 1.8,
          }}>
            SECURED · CLASSIFIED · ISTRAC INTERNAL USE ONLY<br/>
            UNAUTHORIZED ACCESS IS PROHIBITED
          </div>

          {/* Create Account link */}
          <div style={{ marginTop: 12, textAlign: 'center', fontSize: 10, fontFamily: 'DM Mono' }}>
            <span style={{ color: 'rgba(0,150,200,0.5)' }}>No account? </span>
            <button onClick={() => setShowSignup(true)} style={{
              background: 'none', border: 'none', color: '#00e5ff', cursor: 'pointer',
              fontSize: 10, fontFamily: 'DM Mono', letterSpacing: 1, textDecoration: 'underline',
              padding: 0, transition: 'color 0.2s'
            }} onMouseOver={e => ((e.target as any).style.color = '#00ff88')} onMouseOut={e => ((e.target as any).style.color = '#00e5ff')}>
              CREATE ACCOUNT
            </button>
          </div>
        </div>
      </div>

      {/* Bottom ticker bar */}
      <div style={{
        position: 'absolute', bottom: 0, left: 0, right: 0, zIndex: 10,
        padding: '8px 24px',
        borderTop: '1px solid rgba(0, 180, 255, 0.1)',
        background: 'rgba(1, 10, 26, 0.7)', backdropFilter: 'blur(10px)',
        display: 'flex', gap: 32, alignItems: 'center',
        fontFamily: 'DM Mono', fontSize: 9, color: 'rgba(0,150,200,0.5)',
        letterSpacing: 1,
      }}>
        <span style={{ color: '#00e5ff', animation: 'blink 1s infinite' }}>●</span>
        <span>ICON v2025.10 ACTIVE</span>
        <span>●</span>
        <span>WRF v4.5.2 ACTIVE</span>
        <span>●</span>
        <span>5 DWR STATIONS LINKED</span>
        <span>●</span>
        <span>INSAT-3D CONNECTED</span>
        <span style={{ marginLeft: 'auto' }}>
          {utcTime} UTC · ISTRAC BENGALURU
        </span>
      </div>

      {/* ── SIGNUP MODAL ── */}
      {showSignup && (
        <>
          {/* Backdrop */}
          <div onClick={() => !signupLoading && setShowSignup(false)} style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 100,
            backdropFilter: 'blur(5px)'
          }} />

          {/* Modal */}
          <div style={{
            position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
            background: 'rgba(1, 12, 28, 0.95)', border: '1px solid rgba(0, 180, 255, 0.3)',
            borderRadius: 12, padding: '36px 32px', zIndex: 101,
            backdropFilter: 'blur(20px)', boxShadow: '0 0 80px rgba(0, 80, 200, 0.15)',
            width: '90%', maxWidth: 380, maxHeight: '90vh', overflow: 'auto',
            fontFamily: "'DM Mono', monospace"
          }}>
            {/* Close button */}
            <button onClick={() => setShowSignup(false)} disabled={signupLoading} style={{
              position: 'absolute', top: 12, right: 12, background: 'none', border: 'none',
              color: '#2a4055', cursor: signupLoading ? 'not-allowed' : 'pointer', fontSize: 18,
              opacity: signupLoading ? 0.5 : 1
            }}>✕</button>

            {/* Header */}
            <div style={{ textAlign: 'center', marginBottom: 24 }}>
              <div style={{
                fontFamily: 'Michroma, sans-serif', color: '#00e5ff', fontSize: 14,
                letterSpacing: 3, marginBottom: 4, fontWeight: 700
              }}>
                CREATE ACCOUNT
              </div>
              <div style={{ color: 'rgba(0,150,200,0.6)', fontSize: 10, fontFamily: 'DM Mono', letterSpacing: 2 }}>
                NWP OPERATIONAL DASHBOARD
              </div>
            </div>

            {/* Success message */}
            {signupSuccess && (
              <div style={{
                background: 'rgba(0, 255, 136, 0.1)', border: '1px solid rgba(0, 255, 136, 0.3)',
                borderRadius: 6, padding: '8px 12px', marginBottom: 16,
                color: '#00ff88', fontSize: 11, fontFamily: 'DM Mono', letterSpacing: 1,
              }}>
                {signupSuccess}
              </div>
            )}

            {/* Error message */}
            {signupError && (
              <div style={{
                background: 'rgba(255, 30, 60, 0.1)', border: '1px solid rgba(255,60,80,0.3)',
                borderRadius: 6, padding: '8px 12px', marginBottom: 16,
                color: '#ff6688', fontSize: 11, fontFamily: 'DM Mono', letterSpacing: 1,
              }}>
                ⚠ {signupError}
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSignup} style={{ display: signupSuccess ? 'none' : 'block' }}>
              {/* Username */}
              <div style={{ marginBottom: 16 }}>
                <div style={{ color: 'rgba(0,180,255,0.6)', fontSize: 10, letterSpacing: 3, marginBottom: 6, fontFamily: 'Michroma' }}>
                  USERNAME
                </div>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', fontSize: 14, opacity: 0.5 }}>👤</span>
                  <input
                    value={signupUsername}
                    onChange={e => setSignupUsername(e.target.value)}
                    placeholder="username"
                    disabled={signupLoading}
                    className="login-input"
                    style={{ paddingLeft: 36, opacity: signupLoading ? 0.6 : 1 }}
                    autoComplete="off"
                  />
                </div>
              </div>

              {/* Full Name */}
              <div style={{ marginBottom: 16 }}>
                <div style={{ color: 'rgba(0,180,255,0.6)', fontSize: 10, letterSpacing: 3, marginBottom: 6, fontFamily: 'Michroma' }}>
                  FULL NAME (Optional)
                </div>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', fontSize: 14, opacity: 0.5 }}>📝</span>
                  <input
                    value={signupFullName}
                    onChange={e => setSignupFullName(e.target.value)}
                    placeholder="full name"
                    disabled={signupLoading}
                    className="login-input"
                    style={{ paddingLeft: 36, opacity: signupLoading ? 0.6 : 1 }}
                  />
                </div>
              </div>

              {/* Password */}
              <div style={{ marginBottom: 16 }}>
                <div style={{ color: 'rgba(0,180,255,0.6)', fontSize: 10, letterSpacing: 3, marginBottom: 6, fontFamily: 'Michroma' }}>
                  PASSWORD
                </div>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', fontSize: 14, opacity: 0.5 }}>🔐</span>
                  <input
                    type={signupShowPass ? 'text' : 'password'}
                    value={signupPassword}
                    onChange={e => setSignupPassword(e.target.value)}
                    placeholder="••••••••"
                    disabled={signupLoading}
                    className="login-input"
                    style={{ paddingLeft: 36, paddingRight: 40, opacity: signupLoading ? 0.6 : 1 }}
                  />
                  <button type="button" onClick={() => setSignupShowPass(v => !v)} disabled={signupLoading} style={{
                    position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                    background: 'none', border: 'none', cursor: signupLoading ? 'not-allowed' : 'pointer', fontSize: 14, 
                    opacity: 0.5, color: '#00e5ff', padding: 0,
                  }}>{signupShowPass ? '🙈' : '👁'}</button>
                </div>
              </div>

              {/* Confirm Password */}
              <div style={{ marginBottom: 20 }}>
                <div style={{ color: 'rgba(0,180,255,0.6)', fontSize: 10, letterSpacing: 3, marginBottom: 6, fontFamily: 'Michroma' }}>
                  CONFIRM PASSWORD
                </div>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', fontSize: 14, opacity: 0.5 }}>🔐</span>
                  <input
                    type={signupShowPass ? 'text' : 'password'}
                    value={signupConfirmPassword}
                    onChange={e => setSignupConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    disabled={signupLoading}
                    className="login-input"
                    style={{ paddingLeft: 36, paddingRight: 40, opacity: signupLoading ? 0.6 : 1 }}
                  />
                </div>
              </div>

              {/* Security Question */}
              <div style={{ marginBottom: 16 }}>
                <div style={{ color: 'rgba(0,180,255,0.6)', fontSize: 10, letterSpacing: 3, marginBottom: 6, fontFamily: 'Michroma' }}>
                  SECURITY QUESTION
                </div>
                <select 
                  value={signupQuestion}
                  onChange={e => setSignupQuestion(e.target.value)}
                  className="login-input"
                  style={{ appearance: 'none', background: 'rgba(0, 20, 40, 0.8)' }}
                >
                  <option value="What is your favorite color?">What is your favorite color?</option>
                  <option value="What was the name of your first pet?">What was the name of your first pet?</option>
                  <option value="In what city were you born?">In what city were you born?</option>
                  <option value="What is your mother's maiden name?">What is your mother's maiden name?</option>
                </select>
              </div>

              {/* Security Answer */}
              <div style={{ marginBottom: 20 }}>
                <div style={{ color: 'rgba(0,180,255,0.6)', fontSize: 10, letterSpacing: 3, marginBottom: 6, fontFamily: 'Michroma' }}>
                  SECURITY ANSWER
                </div>
                <input
                  value={signupAnswer}
                  onChange={e => setSignupAnswer(e.target.value)}
                  placeholder="your answer"
                  disabled={signupLoading}
                  className="login-input"
                  style={{ opacity: signupLoading ? 0.6 : 1 }}
                />
              </div>

              {/* Submit button */}
              <button type="submit" className="submit-btn" disabled={signupLoading} style={{ opacity: signupLoading ? 0.7 : 1 }}>
                {signupLoading ? (
                  <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                    <span style={{ display: 'inline-block', width: 12, height: 12, border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', borderRadius: '50%', animation: 'spin-slow 0.8s linear infinite' }} />
                    CREATING...
                  </span>
                ) : '✓ CREATE ACCOUNT'}
              </button>

              {/* Already have account */}
              <div style={{ marginTop: 14, textAlign: 'center', fontSize: 10, color: 'rgba(0,150,200,0.5)', fontFamily: 'DM Mono', letterSpacing: 1 }}>
                Already have an account?{' '}
                <button type="button" onClick={() => setShowSignup(false)} style={{
                  background: 'none', border: 'none', color: '#00e5ff', cursor: 'pointer',
                  fontSize: 10, padding: 0, textDecoration: 'underline'
                }}>
                  LOGIN HERE
                </button>
              </div>
            </form>
          </div>
        </>
      )}

      {/* ── FORGOT PASSWORD MODAL ── */}
      {showForgot && (
        <>
          <div onClick={() => !forgotLoading && setShowForgot(false)} style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 100,
            backdropFilter: 'blur(5px)'
          }} />
          <div style={{
            position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
            background: 'rgba(1, 12, 28, 0.95)', border: '1px solid rgba(0, 180, 255, 0.3)',
            borderRadius: 12, padding: '36px 32px', zIndex: 101,
            backdropFilter: 'blur(20px)', boxShadow: '0 0 80px rgba(0, 80, 200, 0.15)',
            width: '90%', maxWidth: 380, fontFamily: "'DM Mono', monospace"
          }}>
            <button onClick={() => setShowForgot(false)} style={{
              position: 'absolute', top: 12, right: 12, background: 'none', border: 'none',
              color: '#2a4055', cursor: 'pointer', fontSize: 18
            }}>✕</button>

            <div style={{ textAlign: 'center', marginBottom: 24 }}>
              <div style={{ fontFamily: 'Michroma', color: '#00e5ff', fontSize: 14, letterSpacing: 3, fontWeight: 700 }}>
                RECOVER ACCESS
              </div>
              <div style={{ color: 'rgba(0,150,200,0.6)', fontSize: 10, letterSpacing: 2 }}>
                IDENTITY VERIFICATION
              </div>
            </div>

            {forgotError && <div style={{ color: '#ff6688', fontSize: 11, marginBottom: 16 }}>⚠ {forgotError}</div>}
            {forgotSuccess && <div style={{ color: '#00ff88', fontSize: 11, marginBottom: 16 }}>{forgotSuccess}</div>}

            {forgotStep === 1 ? (
              <form onSubmit={handleFetchQuestion}>
                <div style={{ marginBottom: 20 }}>
                  <div style={{ color: 'rgba(0,180,255,0.6)', fontSize: 10, letterSpacing: 3, marginBottom: 6 }}>USERNAME</div>
                  <input
                    value={forgotUsername}
                    onChange={e => setForgotUsername(e.target.value)}
                    placeholder="enter username"
                    className="login-input"
                  />
                </div>
                <button type="submit" className="submit-btn" disabled={forgotLoading}>
                  {forgotLoading ? 'VERIFYING...' : 'CONTINUE ⊳'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleResetPassword}>
                <div style={{ marginBottom: 16 }}>
                  <div style={{ color: 'rgba(0,180,255,0.6)', fontSize: 10, letterSpacing: 3, marginBottom: 6 }}>QUESTION</div>
                  <div style={{ color: '#00e5ff', fontSize: 13, marginBottom: 12 }}>{forgotQuestion}</div>
                  
                  <div style={{ color: 'rgba(0,180,255,0.6)', fontSize: 10, letterSpacing: 3, marginBottom: 6 }}>ANSWER</div>
                  <input
                    value={forgotAnswer}
                    onChange={e => setForgotAnswer(e.target.value)}
                    placeholder="your answer"
                    className="login-input"
                  />
                </div>
                <div style={{ marginBottom: 24 }}>
                  <div style={{ color: 'rgba(0,180,255,0.6)', fontSize: 10, letterSpacing: 3, marginBottom: 6 }}>NEW PASSWORD</div>
                  <input
                    type="password"
                    value={forgotNewPass}
                    onChange={e => setForgotNewPass(e.target.value)}
                    placeholder="••••••••"
                    className="login-input"
                  />
                </div>
                <button type="submit" className="submit-btn" disabled={forgotLoading}>
                  {forgotLoading ? 'RESETTING...' : '✓ RESET PASSWORD'}
                </button>
                <button type="button" onClick={() => setForgotStep(1)} style={{
                  width: '100%', background: 'none', border: 'none', color: 'rgba(0,180,255,0.5)',
                  fontSize: 10, marginTop: 12, cursor: 'pointer'
                }}>BACK</button>
              </form>
            )}
          </div>
        </>
      )}
    </div>
  );
}
