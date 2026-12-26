'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Large pixel-art FactByte character companion inspired by the user's reference:
 * cream/sage jacket, dark inner tee, cool sunglasses, watch, boots —
 * smoothly turns its head and sunglasses reflection toward the mouse cursor.
 */
export default function MouseRobot() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [look, setLook] = useState({ x: 0, y: 0, tilt: 0 });

  useEffect(() => {
    const handleMove = (e: MouseEvent) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;

      const nx = Math.max(-1, Math.min(1, dx / 420));
      const ny = Math.max(-1, Math.min(1, dy / 340));
      setLook({
        x: nx,
        y: ny,
        tilt: nx * 9,
      });
    };

    window.addEventListener('mousemove', handleMove, { passive: true });
    return () => window.removeEventListener('mousemove', handleMove);
  }, []);

  const headX = look.x * 6;
  const headY = look.y * 4;
  const glintX = look.x * 3.5;
  const glintY = look.y * 2;
  const handY = look.y * 2.5;

  return (
    <div
      ref={containerRef}
      className="relative flex flex-col items-center justify-center select-none"
      aria-hidden="true"
    >
      {/* Top floating pixel chip */}
      <div className="hq-float-1 mb-1 self-start border border-rule bg-paper-hi px-2.5 py-1 font-code text-[10px] uppercase tracking-[0.12em] text-ink-2 shadow-sm">
        ● FactByte Agent
      </div>

      {/* Bigger Pixel-Art Character Stage */}
      <div className="relative grid h-[380px] w-[310px] place-items-center">
        {/* Soft sage parallax backdrop card */}
        <div
          className="absolute inset-x-6 bottom-6 top-8 border border-sage/60 bg-sage/15"
          style={{
            transform: `translate(${look.x * -5}px, ${look.y * -4}px)`,
            transition: 'transform 0.25s ease-out',
          }}
        />
        <div className="absolute inset-x-10 bottom-10 top-12 border border-dashed border-ink/15" />

        <svg
          viewBox="0 0 180 260"
          shapeRendering="crispEdges"
          className="relative z-10 h-[360px] w-[250px] overflow-visible"
        >
          {/* Ground shadow */}
          <ellipse cx="90" cy="242" rx="46" ry="8" fill="#2E3D28" opacity="0.16" />

          {/* ---- LEGS & BOOTS ---- */}
          <rect x="64" y="158" width="22" height="62" fill="#182015" />
          <rect x="67" y="162" width="6" height="54" fill="#263321" />
          <rect x="94" y="158" width="22" height="62" fill="#182015" />
          <rect x="97" y="162" width="6" height="54" fill="#263321" />
          <rect x="62" y="154" width="56" height="6" fill="#2E3D28" />
          <rect x="86" y="154" width="8" height="6" fill="#A9B887" />

          <rect x="56" y="218" width="30" height="14" fill="#2E2018" />
          <rect x="52" y="226" width="34" height="10" fill="#4A3426" />
          <rect x="52" y="233" width="34" height="5" fill="#182015" />
          <rect x="94" y="218" width="30" height="14" fill="#2E2018" />
          <rect x="94" y="226" width="34" height="10" fill="#4A3426" />
          <rect x="94" y="233" width="34" height="5" fill="#182015" />

          {/* ---- TORSO (Jacket + Inner Tee) ---- */}
          <rect x="54" y="88" width="72" height="68" fill="#2E3D28" />
          <rect x="58" y="92" width="22" height="60" fill="#D7DACB" />
          <rect x="60" y="94" width="18" height="56" fill="#E8E9DF" />
          <rect x="100" y="92" width="22" height="60" fill="#D7DACB" />
          <rect x="102" y="94" width="18" height="56" fill="#E8E9DF" />
          <rect x="80" y="90" width="20" height="64" fill="#1A2416" />
          <rect x="66" y="84" width="16" height="10" fill="#F5F6F0" stroke="#2E3D28" strokeWidth="2" />
          <rect x="98" y="84" width="16" height="10" fill="#F5F6F0" stroke="#2E3D28" strokeWidth="2" />
          <rect x="62" y="108" width="14" height="14" fill="#CBD5B6" stroke="#2E3D28" strokeWidth="1.5" />
          <rect x="68" y="112" width="3" height="3" fill="#2E3D28" />
          <rect x="104" y="108" width="14" height="14" fill="#CBD5B6" stroke="#2E3D28" strokeWidth="1.5" />
          <rect x="109" y="112" width="3" height="3" fill="#2E3D28" />
          <rect x="76" y="128" width="3" height="3" fill="#2E3D28" />
          <rect x="76" y="138" width="3" height="3" fill="#2E3D28" />
          <rect x="101" y="128" width="3" height="3" fill="#2E3D28" />
          <rect x="101" y="138" width="3" height="3" fill="#2E3D28" />
          <rect x="66" y="124" width="2" height="24" fill="#A9B887" />
          <rect x="112" y="124" width="2" height="24" fill="#A9B887" />

          {/* ---- LEFT ARM (resting on hip with cool watch!) ---- */}
          <rect x="122" y="92" width="16" height="28" fill="#2E3D28" />
          <rect x="124" y="96" width="12" height="22" fill="#E8E9DF" />
          <rect x="126" y="116" width="14" height="26" fill="#2E3D28" />
          <rect x="128" y="118" width="10" height="20" fill="#D7DACB" />
          <rect x="118" y="136" width="14" height="8" fill="#182015" />
          <rect x="122" y="137" width="6" height="6" fill="#A9B887" />
          <rect x="112" y="142" width="14" height="12" fill="#D4A37A" stroke="#2E3D28" strokeWidth="2" />

          {/* ---- RIGHT ARM (raised thinking / adjusting hair) ---- */}
          <g
            style={{
              transform: `translateY(${handY}px)`,
              transition: 'transform 0.16s ease-out',
            }}
          >
            <rect x="30" y="76" width="28" height="18" fill="#2E3D28" />
            <rect x="34" y="80" width="22" height="12" fill="#E8E9DF" />
            <rect x="30" y="46" width="18" height="34" fill="#2E3D28" />
            <rect x="34" y="50" width="12" height="28" fill="#D7DACB" />
            <rect x="34" y="48" width="14" height="6" fill="#A9B887" />
            <rect x="42" y="34" width="18" height="16" fill="#D4A37A" stroke="#2E3D28" strokeWidth="2" />
            <rect x="48" y="30" width="8" height="6" fill="#D4A37A" />
          </g>

          {/* Neck */}
          <rect x="81" y="76" width="18" height="14" fill="#C48E65" stroke="#2E3D28" strokeWidth="2" />

          {/* ---- HEAD (smoothly tracks & tilts toward mouse cursor!) ---- */}
          <g
            style={{
              transform: `translate(${headX}px, ${headY}px) rotate(${look.tilt}deg)`,
              transformOrigin: '90px 62px',
              transition: 'transform 0.14s cubic-bezier(0.2, 0.8, 0.2, 1)',
            }}
          >
            <rect x="58" y="48" width="8" height="14" fill="#C48E65" stroke="#2E3D28" strokeWidth="2" />
            <rect x="114" y="48" width="8" height="14" fill="#C48E65" stroke="#2E3D28" strokeWidth="2" />
            <rect x="64" y="32" width="52" height="46" fill="#E0AF85" stroke="#2E3D28" strokeWidth="3" />
            <rect x="68" y="64" width="44" height="10" fill="#D4A37A" opacity="0.65" />

            {/* Styled pixel hair */}
            <rect x="60" y="18" width="60" height="20" fill="#2E3D28" />
            <rect x="64" y="20" width="52" height="16" fill="#4A2E1B" />
            <rect x="68" y="22" width="38" height="6" fill="#6B442A" />
            <rect x="60" y="32" width="10" height="20" fill="#4A2E1B" />
            <rect x="110" y="32" width="10" height="20" fill="#4A2E1B" />

            {/* Cool Dark Pixel Sunglasses */}
            <g
              style={{
                transform: `translate(${glintX * 0.6}px, ${glintY * 0.6}px)`,
                transition: 'transform 0.08s ease-out',
              }}
            >
              <rect x="64" y="46" width="52" height="4" fill="#182015" />
              <rect x="68" y="44" width="19" height="14" fill="#182015" />
              <rect x="70" y="46" width="15" height="10" fill="#2E3D28" />
              <rect x="93" y="44" width="19" height="14" fill="#182015" />
              <rect x="95" y="46" width="15" height="10" fill="#2E3D28" />
              <rect x={72 + glintX} y={48 + glintY * 0.5} width="5" height="3" fill="#A9B887" />
              <rect x={97 + glintX} y={48 + glintY * 0.5} width="5" height="3" fill="#A9B887" />
            </g>

            <rect x="88" y="57" width="4" height="6" fill="#C48E65" />
            <rect x="82" y="66" width="16" height="3" fill="#4A2E1B" />
            <rect x="85" y="70" width="10" height="2.5" fill="#9E6A47" />
          </g>
        </svg>
      </div>

      {/* Bottom status badge */}
      <div className="hq-float-2 mt-1 self-end border border-rule bg-paper-hi px-2.5 py-1 font-code text-[10px] uppercase tracking-[0.12em] text-ink-2 shadow-sm">
        Research · Verify · Ready
      </div>
    </div>
  );
}
