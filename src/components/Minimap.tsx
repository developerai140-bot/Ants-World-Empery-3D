import React, { useEffect, useRef } from 'react';
import { WORLD_PLAY_RADIUS, type MinimapEntity } from '../game/types';
import { isWaterAt } from '../game/terrain';

interface MinimapProps {
  playerPos: { x: number; z: number; yaw: number };
  entities: MinimapEntity[];
}

const SIZE = 124;
const HALF = SIZE / 2;

export function Minimap({ playerPos, entities }: MinimapProps): React.ReactElement {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgRef = useRef<HTMLCanvasElement | null>(null);

  // Pre-render static terrain & stream contour once
  useEffect(() => {
    const bg = document.createElement('canvas');
    bg.width = SIZE;
    bg.height = SIZE;
    const ctx = bg.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#2b3322';
    ctx.beginPath();
    ctx.arc(HALF, HALF, HALF - 1, 0, Math.PI * 2);
    ctx.fill();

    for (let py = 0; py < SIZE; py += 2) {
      for (let px = 0; px < SIZE; px += 2) {
        const dx = px - HALF;
        const dy = py - HALF;
        if (dx * dx + dy * dy > (HALF - 2) * (HALF - 2)) continue;
        const wx = (dx / (HALF - 4)) * WORLD_PLAY_RADIUS;
        const wz = (dy / (HALF - 4)) * WORLD_PLAY_RADIUS;
        if (isWaterAt(wx, wz)) {
          ctx.fillStyle = '#3b738a';
          ctx.fillRect(px, py, 2, 2);
        } else if (Math.hypot(wx, wz) < 14) {
          ctx.fillStyle = '#6c5338';
          ctx.fillRect(px, py, 2, 2);
        }
      }
    }

    ctx.strokeStyle = 'rgba(224, 180, 120, 0.32)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(HALF, HALF, HALF - 2, 0, Math.PI * 2);
    ctx.stroke();

    bgRef.current = bg;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !bgRef.current) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.save();
    ctx.beginPath();
    ctx.arc(HALF, HALF, HALF - 1, 0, Math.PI * 2);
    ctx.clip();

    ctx.drawImage(bgRef.current, 0, 0);

    const toMap = (wx: number, wz: number): [number, number] => [
      HALF + (wx / WORLD_PLAY_RADIUS) * (HALF - 8),
      HALF + (wz / WORLD_PLAY_RADIUS) * (HALF - 8),
    ];

    for (const e of entities) {
      const [mx, my] = toMap(e.x, e.z);
      if (e.kind === 'nest') {
        ctx.fillStyle = '#d99136';
        ctx.beginPath();
        ctx.arc(mx, my, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.kind === 'building') {
        ctx.fillStyle = '#e5be78';
        ctx.fillRect(mx - 2.2, my - 2.2, 4.4, 4.4);
      } else if (e.kind === 'enemy') {
        ctx.fillStyle = '#e85244';
        ctx.beginPath();
        ctx.arc(mx, my, 3.0, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.kind === 'beacon') {
        ctx.strokeStyle = '#ffcb63';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(mx, my, 4.6, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle =
          e.kind === 'food'
            ? '#d98c38'
            : e.kind === 'leaf'
              ? '#7ab84d'
              : e.kind === 'resin'
                ? '#f5b832'
                : '#b87f5a';
        ctx.fillRect(mx - 1.2, my - 1.2, 2.4, 2.4);
      }
    }

    // Player direction arrow
    const [px, py] = toMap(playerPos.x, playerPos.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-playerPos.yaw + Math.PI);
    ctx.fillStyle = '#fcf6e8';
    ctx.strokeStyle = '#140f0a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(3.5, 4);
    ctx.lineTo(0, 2);
    ctx.lineTo(-3.5, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }, [playerPos, entities]);

  return (
    <div
      className="rounded-full shadow-[0_8px_24px_rgba(0,0,0,0.45)] overflow-hidden"
      style={{ width: SIZE, height: SIZE }}
      aria-label="Карта местности"
    >
      <canvas ref={canvasRef} width={SIZE} height={SIZE} className="block w-full h-full" />
    </div>
  );
}
