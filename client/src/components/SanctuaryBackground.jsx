import React, { useEffect, useRef } from 'react';

/**
 * SanctuaryBackground - Organic Cinemagraph Study Sanctuary
 * 
 * - Pure authentic artwork without any artificial DOM overlays, sticker elements, or fake page/steam rectangles
 * - Lamp & Lantern: Organic candlelight warmth and painted flame flicker using SVG turbulence displacement on the artwork itself
 * - Girl Reading: Clarified, high-definition artwork with subtle reading sway
 * - Stable 16:9 stage (zero zoom in/out, pixel-anchored to the 1376x768 artwork)
 */
export default function SanctuaryBackground({
  imageUrl = '/study-sanctuary-bg.jpg',
  showParticles = true,
  particleCount = 32,
  opacity = 90
}) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!showParticles) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    let animationFrameId;
    let isVisible = true;

    const resizeCanvas = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.scale(dpr, dpr);
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    // Warm ambient dust motes catching the sunlight
    const particleColors = [
      { r: 255, g: 220, b: 155 },
      { r: 255, g: 245, b: 225 },
      { r: 255, g: 235, b: 180 }
    ];

    const particles = Array.from({ length: particleCount }, () => {
      const color = particleColors[Math.floor(Math.random() * particleColors.length)];
      return {
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        radius: Math.random() * 1.8 + 0.7,
        baseSpeedY: Math.random() * 0.28 + 0.1,
        swaySpeed: Math.random() * 0.002 + 0.001,
        swayAmplitude: Math.random() * 1.2 + 0.4,
        swayOffset: Math.random() * Math.PI * 2,
        baseAlpha: Math.random() * 0.4 + 0.18,
        pulseSpeed: Math.random() * 0.003 + 0.0015,
        pulseOffset: Math.random() * Math.PI * 2,
        color
      };
    });

    let startTime = performance.now();

    const render = (currentTime) => {
      if (!isVisible) {
        animationFrameId = requestAnimationFrame(render);
        return;
      }

      const elapsed = currentTime - startTime;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        p.y -= p.baseSpeedY;
        p.x += Math.sin(elapsed * p.swaySpeed + p.swayOffset) * (p.swayAmplitude * 0.5);

        if (p.y < -20) {
          p.y = window.innerHeight + 15;
          p.x = Math.random() * window.innerWidth;
        }
        if (p.x < -20) p.x = window.innerWidth + 10;
        if (p.x > window.innerWidth + 20) p.x = -10;

        const alphaPulse = Math.sin(elapsed * p.pulseSpeed + p.pulseOffset);
        const currentAlpha = Math.max(0.06, Math.min(0.8, p.baseAlpha + alphaPulse * 0.18));

        const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius * 2.8);
        gradient.addColorStop(0, `rgba(${p.color.r}, ${p.color.g}, ${p.color.b}, ${currentAlpha})`);
        gradient.addColorStop(0.4, `rgba(${p.color.r}, ${p.color.g}, ${p.color.b}, ${currentAlpha * 0.5})`);
        gradient.addColorStop(1, `rgba(${p.color.r}, ${p.color.g}, ${p.color.b}, 0)`);

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 2.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(255, 255, 255, ${currentAlpha * 0.85})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }

      animationFrameId = requestAnimationFrame(render);
    };

    const handleVisibilityChange = () => {
      isVisible = !document.hidden;
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    animationFrameId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', resizeCanvas);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [showParticles, particleCount]);

  return (
    <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
      
      {/* Invisible SVG filter definition for organic candlelight flame flicker */}
      <svg className="absolute w-0 h-0 pointer-events-none" aria-hidden="true">
        <defs>
          <filter id="natural-flame-filter" x="-30%" y="-30%" width="160%" height="160%">
            <feTurbulence type="turbulence" baseFrequency="0.08 0.18" numOctaves="2" result="flameNoise">
              <animate
                attributeName="baseFrequency"
                dur="1.7s"
                values="0.07 0.16; 0.10 0.22; 0.06 0.15; 0.07 0.16"
                repeatCount="indefinite"
              />
            </feTurbulence>
            <feDisplacementMap in="SourceGraphic" in2="flameNoise" scale="3" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>

      {/* 
        Responsive 16:9 Sanctuary Stage:
        Coordinates are locked 1:1 to the 1376x768 artwork dimensions across all screens.
        Zero zooming in/out.
      */}
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 sanctuary-stable-bg pointer-events-none"
        style={{
          width: 'max(100vw, calc(100vh * 1376 / 768))',
          height: 'max(100vh, calc(100vw * 768 / 1376))'
        }}
      >
        {/* BASE ARTWORK (STABLE, CRYSTAL CLEAR WITH CLARIFIED GIRL) */}
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage: `url('${imageUrl}')`,
            opacity: opacity / 100
          }}
        />

        {/* =========================================================================
            1. DESK OIL LAMP (EXACT PAINTED FLAME ONLY)
            - Coordinates: x ~ 78.5%, y ~ 73.2%
            - Masks the painted flame inside the glass chimney
            - Adds organic candlelight flicker & ambient glow without added stickers
           ========================================================================= */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            WebkitMaskImage: 'radial-gradient(ellipse 2.8% 4.2% at 78.5% 73.0%, black 45%, transparent 100%)',
            maskImage: 'radial-gradient(ellipse 2.8% 4.2% at 78.5% 73.0%, black 45%, transparent 100%)'
          }}
        >
          <div
            className="absolute inset-0 bg-cover bg-center animate-natural-flame"
            style={{
              backgroundImage: `url('${imageUrl}')`,
              filter: 'url(#natural-flame-filter)'
            }}
          />
        </div>

        {/* Subtle ambient candlelight warmth reflecting inside the glass bulb and desk */}
        <div
          className="absolute pointer-events-none animate-lamp-ambient"
          style={{
            left: '78.5%',
            top: '73.2%',
            transform: 'translate(-50%, -50%)',
            width: '60px',
            height: '60px',
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(255, 210, 110, 0.35) 0%, rgba(255, 175, 60, 0.15) 50%, transparent 75%)'
          }}
        />

        {/* =========================================================================
            2. WALL LANTERN CANDLE (EXACT PAINTED FLAME ONLY)
            - Coordinates: x ~ 88.8%, y ~ 34.2%
            - Masks the painted candle flame on the wooden post
            - Organic gentle candle flicker without added stickers
           ========================================================================= */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            WebkitMaskImage: 'radial-gradient(ellipse 2.0% 3.2% at 88.8% 34.2%, black 45%, transparent 100%)',
            maskImage: 'radial-gradient(ellipse 2.0% 3.2% at 88.8% 34.2%, black 45%, transparent 100%)'
          }}
        >
          <div
            className="absolute inset-0 bg-cover bg-center animate-natural-flame-wall"
            style={{
              backgroundImage: `url('${imageUrl}')`,
              filter: 'url(#natural-flame-filter)'
            }}
          />
        </div>

        {/* Subtle ambient candlelight glow for the wall lantern */}
        <div
          className="absolute pointer-events-none animate-lamp-ambient"
          style={{
            left: '88.8%',
            top: '34.2%',
            transform: 'translate(-50%, -50%)',
            width: '45px',
            height: '45px',
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(255, 215, 120, 0.28) 0%, rgba(255, 180, 70, 0.12) 50%, transparent 75%)'
          }}
        />

        {/* =========================================================================
            3. GIRL READING IN LIBRARY NOOK (CLARIFIED & HIGH DEFINITION)
            - Coordinates: Girl at x ~ 69.5%, y ~ 58.0%
            - The girl is sharpened and crisp directly in the image
            - Gentle natural posture breathing motion
            - ZERO foreign paper rectangles or added shapes
           ========================================================================= */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            WebkitMaskImage: 'radial-gradient(ellipse 5.2% 7.2% at 69.5% 58.2%, black 60%, transparent 100%)',
            maskImage: 'radial-gradient(ellipse 5.2% 7.2% at 69.5% 58.2%, black 60%, transparent 100%)'
          }}
        >
          <div
            className="absolute inset-0 bg-cover bg-center animate-girl-reading"
            style={{
              backgroundImage: `url('${imageUrl}')`,
              filter: 'contrast(1.08) brightness(1.03)'
            }}
          />
        </div>

      </div>

      {/* Soft Ambient Tint for Contrast and Text Readability */}
      <div className="absolute inset-0 bg-stone-900/10 backdrop-blur-[1px]" />

      {/* Sunbeam Light Sweep - Afternoon conservatory sunlight */}
      <div
        className="absolute inset-[-20%] animate-sunbeam pointer-events-none opacity-30 mix-blend-screen"
        style={{
          background:
            'radial-gradient(ellipse at 75% 20%, rgba(255, 245, 215, 0.35) 0%, rgba(255, 235, 185, 0.15) 35%, rgba(247, 200, 211, 0.05) 60%, transparent 80%), ' +
            'linear-gradient(118deg, transparent 20%, rgba(255, 250, 230, 0.15) 36%, rgba(255, 242, 200, 0.28) 44%, rgba(255, 250, 230, 0.08) 54%, transparent 72%)'
        }}
      />

      {/* Ambient Colored Radial Foundation Orbs */}
      <div className="absolute top-[-10%] left-[-8%] w-[65%] h-[65%] rounded-full bg-[#F7C8D3]/15 blur-[160px] animate-float" />
      <div className="absolute top-[45%] right-[-10%] w-[60%] h-[60%] rounded-full bg-[#A8B58A]/15 blur-[170px] animate-float-delayed" />
      <div className="absolute bottom-[-10%] left-[20%] w-[55%] h-[55%] rounded-full bg-[#FFF7E6]/40 blur-[150px]" />

      {/* Floating Golden Study Dust Motes Canvas */}
      {showParticles && (
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none"
        />
      )}
    </div>
  );
}
