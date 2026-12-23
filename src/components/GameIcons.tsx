import React from 'react';
import type { BuildingType, ResourceType, WeatherType } from '../game/types';

export function TitleCrestSvg(): React.ReactElement {
  return (
    <svg
      viewBox="0 0 420 154"
      className="w-[310px] sm:w-[400px] h-auto drop-shadow-[0_6px_18px_rgba(0,0,0,0.68)]"
      role="img"
      aria-label="Ant World Empery 3D"
    >
      <defs>
        <linearGradient id="amberCrest" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f5c96e" />
          <stop offset="55%" stopColor="#d99136" />
          <stop offset="100%" stopColor="#9c551c" />
        </linearGradient>
        <linearGradient id="creamTitle" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fcf6e8" />
          <stop offset="100%" stopColor="#e5cfb0" />
        </linearGradient>
      </defs>

      {/* Stylized geometric Royal Ant Emblem */}
      <g transform="translate(210, 34)">
        <path
          d="M-64 6 C-42 -2 -26 -2 -18 4 M64 6 C42 -2 26 -2 18 4"
          stroke="url(#amberCrest)"
          strokeWidth="2.2"
          fill="none"
          strokeLinecap="round"
        />
        <ellipse cx="-14" cy="4" rx="10" ry="6.2" fill="url(#amberCrest)" stroke="#1b120b" strokeWidth="1.8" />
        <ellipse cx="0" cy="4" rx="6.5" ry="4.5" fill="#7c3615" stroke="#1b120b" strokeWidth="1.6" />
        <ellipse cx="12" cy="4" rx="6.2" ry="5" fill="url(#amberCrest)" stroke="#1b120b" strokeWidth="1.6" />
        {/* Antennae */}
        <path
          d="M16 0 L24 -10 L32 -9 M16 2 L25 -3 L31 1"
          stroke="#f5c96e"
          strokeWidth="1.8"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Diamond crown crest above */}
        <path d="M0 -18 L6 -10 L0 -4 L-6 -10 Z" fill="#f5c96e" stroke="#1b120b" strokeWidth="1.2" />
      </g>

      {/* Main Wordmark */}
      <text
        x="210"
        y="94"
        textAnchor="middle"
        fill="url(#creamTitle)"
        stroke="#1b120a"
        strokeWidth="5"
        paintOrder="stroke fill"
        style={{
          fontFamily: "'Cinzel', Georgia, serif",
          fontSize: '42px',
          fontWeight: 700,
          letterSpacing: '0.06em',
        }}
      >
        ANT WORLD
      </text>

      {/* Hairline ornamental divider */}
      <path d="M62 108 L158 108 M262 108 L358 108" stroke="url(#amberCrest)" strokeWidth="1.6" opacity="0.88" />
      <text
        x="210"
        y="129"
        textAnchor="middle"
        fill="#f0b654"
        stroke="#1a1109"
        strokeWidth="3.5"
        paintOrder="stroke fill"
        style={{
          fontFamily: "'Cinzel', Georgia, serif",
          fontSize: '21px',
          fontWeight: 600,
          letterSpacing: '0.26em',
        }}
      >
        EMPERY 3D
      </text>
    </svg>
  );
}

export function ResourceIcon({ type, className = 'w-4 h-4' }: { type: ResourceType | 'water'; className?: string }): React.ReactElement {
  if (type === 'food') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path d="M12 3c.8 0 1.4 1.2 1.4 2.2" stroke="#5b3a1c" strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d="M5.5 9.5c0-3.2 2.9-4.5 6.5-4.5s6.5 1.3 6.5 4.5H5.5Z" fill="#5e3c1f" stroke="#181009" strokeWidth="1.5" />
        <path d="M6.8 9.5h10.4c0 5.4-2.1 9.8-5.2 11.4-3.1-1.6-5.2-6-5.2-11.4Z" fill="#c97d32" stroke="#181009" strokeWidth="1.5" />
        <path d="M9.5 12c0 2.5.7 4.4 1.7 5.6" stroke="#f2be6b" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      </svg>
    );
  }
  if (type === 'leaf') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path
          d="M5 19c0-8 5-14 14-14 0 9-6 14-14 14Z"
          fill="#6fa843"
          stroke="#16210e"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path d="M5.5 18.5L15 9" stroke="#d5f0a8" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (type === 'resin') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path d="M12 3l6.5 7L15 20H9L5.5 10 12 3Z" fill="#eb9b28" stroke="#241404" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M12 5.5L8.6 10l2.1 7.2" stroke="#ffe194" strokeWidth="1.3" fill="none" strokeLinecap="round" />
      </svg>
    );
  }
  if (type === 'clay') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path d="M5 16l2-7 5-3 6 2 2 8-4 4H8l-3-4Z" fill="#b87852" stroke="#1e130c" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M8.5 10.5l4-2 3.5 1.5" stroke="#e4b08c" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M12 3.5C8 9 5.5 12.2 5.5 15.2a6.5 6.5 0 0013 0c0-3-2.5-6.2-6.5-11.7Z" fill="#529fd1" stroke="#0f2330" strokeWidth="1.6" />
      <path d="M9 14.5a3 3 0 002.6 3" stroke="#bfe4fc" strokeWidth="1.4" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function AntGlyph({ className = 'w-4 h-4' }: { className?: string }): React.ReactElement {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <ellipse cx="7" cy="14" rx="4" ry="3" fill="#c97434" stroke="#1a110a" strokeWidth="1.4" />
      <circle cx="12.5" cy="12" r="2.2" fill="#8f3f1d" stroke="#1a110a" strokeWidth="1.3" />
      <circle cx="16.8" cy="10" r="2.6" fill="#c97434" stroke="#1a110a" strokeWidth="1.4" />
      <path d="M18.5 8l2.5-2.5M18.8 10l2.8-1M8 17l-2 3M12.5 14v5M15 12.5l2 5" stroke="#f0c078" strokeWidth="1.3" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function WeatherGlyph({ type, className = 'w-4 h-4' }: { type: WeatherType; className?: string }): React.ReactElement {
  if (type === 'clear') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <circle cx="12" cy="12" r="4.6" fill="#f5c056" stroke="#2a1a08" strokeWidth="1.4" />
        <path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8" stroke="#f5c056" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (type === 'cloudy') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path d="M6.5 17h11a3.5 3.5 0 00.4-6.96A5 5 0 008.2 9.4 3.8 3.8 0 006.5 17Z" fill="#cbd3d9" stroke="#242c33" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    );
  }
  if (type === 'rain') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path d="M6.5 14h11a3 3 0 00.3-5.96A4.5 4.5 0 008.4 7.6 3.4 3.4 0 006.5 14Z" fill="#9fb2c2" stroke="#1e2730" strokeWidth="1.5" />
        <path d="M8.5 17l-1 3.5M12.5 17l-1 3.5M16.5 17l-1 3.5" stroke="#6bb8e8" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (type === 'storm') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path d="M6.5 13h11a3 3 0 00.3-5.96A4.5 4.5 0 008.4 6.6 3.4 3.4 0 006.5 13Z" fill="#6b7a8a" stroke="#182028" strokeWidth="1.5" />
        <path d="M13 13l-3 5h3l-1.5 4L16 16h-3l2-3Z" fill="#f7cf54" stroke="#241c04" strokeWidth="1.1" strokeLinejoin="round" />
      </svg>
    );
  }
  if (type === 'fog') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path d="M4 9h14M6 13h14M4 17h12" stroke="#cbd4d1" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M3 16h18M7 16a5 5 0 0110 0" stroke="#f09a4e" strokeWidth="2" fill="#f2b86b" strokeLinecap="round" />
      <path d="M12 6v2.5M6.2 9l1.6 1.6M17.8 9l-1.6 1.6" stroke="#f2b86b" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function BuildingGlyph({ type, className = 'w-4 h-4' }: { type: BuildingType; className?: string }): React.ReactElement {
  if (type === 'chamber') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path d="M3 18c0-6 4-10 9-10s9 4 9 10H3Z" fill="#b87d4b" stroke="#1c120a" strokeWidth="1.5" />
        <ellipse cx="12" cy="18" rx="3.2" ry="4" fill="#2b1b10" />
      </svg>
    );
  }
  if (type === 'granary') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path d="M4 11l8-6 8 6H4Z" fill="#6b4829" stroke="#1c120a" strokeWidth="1.4" />
        <rect x="6" y="11" width="12" height="8" rx="1" fill="#d49b4a" stroke="#1c120a" strokeWidth="1.5" />
      </svg>
    );
  }
  if (type === 'nursery') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <ellipse cx="12" cy="16" rx="9" ry="4" fill="#8f5d38" stroke="#1c120a" strokeWidth="1.5" />
        <ellipse cx="9" cy="13" rx="2.5" ry="3.2" fill="#f3e7ce" stroke="#24180c" strokeWidth="1.2" />
        <ellipse cx="14.5" cy="13.5" rx="2.4" ry="3" fill="#e8dac0" stroke="#24180c" strokeWidth="1.2" />
      </svg>
    );
  }
  if (type === 'fungus') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <rect x="10" y="12" width="4" height="8" rx="1" fill="#c7b59a" stroke="#1c120a" strokeWidth="1.4" />
        <path d="M4 13c0-4.4 3.6-8 8-8s8 3.6 8 8H4Z" fill="#7cb86c" stroke="#162111" strokeWidth="1.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M7 19l2-11h6l2 11H7Z" fill="#9c5c43" stroke="#1c120a" strokeWidth="1.5" />
      <path d="M12 3l2.2 3L12 9l-2.2-3L12 3Z" fill="#f2b24c" stroke="#1c120a" strokeWidth="1.2" />
    </svg>
  );
}
