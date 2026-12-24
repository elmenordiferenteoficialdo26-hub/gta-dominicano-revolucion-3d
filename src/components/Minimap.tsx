import { useEffect, useRef } from 'react';
import { HudSnapshot } from '../game/types';
import { ROAD_SEGMENTS } from '../game/worldData';

interface MinimapProps {
  hud: HudSnapshot;
}

const LANDMARKS = [
  { label: 'H', x: -190, z: 72, color: '#22c55e' },
  { label: 'Z', x: 88, z: 38, color: '#f59e0b' },
  { label: 'Q', x: 92, z: -22, color: '#facc15' },
  { label: 'J', x: 84, z: 96, color: '#a855f7' },
  { label: 'A', x: 226, z: -92, color: '#38bdf8' },
  { label: 'S', x: -5, z: -118, color: '#facc15' },
  { label: 'P', x: 232, z: 14, color: '#22d3ee' },
  { label: 'B', x: 146, z: 96, color: '#06b6d4' },
  { label: 'O', x: 45, z: 134, color: '#f97316' },
];

// GTA V / VI tilted 3D perspective radar with heading-up rotation and GPS route line
export function Minimap({ hud }: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 236;
    const h = 158;
    const cx = w / 2;
    const cy = h * 0.62;
    const scale = 0.68;

    ctx.clearRect(0, 0, w, h);
    ctx.save();

    // Subtle deep slate/Caribbean radar base
    ctx.fillStyle = '#071b24';
    ctx.fillRect(0, 0, w, h);

    // Heading-up rotation so the direction player faces points UP on the radar
    ctx.translate(cx, cy);
    ctx.rotate(hud.playerYaw + Math.PI);
    ctx.scale(scale, scale);
    ctx.translate(-hud.playerX, -hud.playerZ);

    // Landmass silhouette
    ctx.fillStyle = '#18242b';
    ctx.beginPath();
    ctx.ellipse(-2, -14, 245, 165, 0, 0, Math.PI * 2);
    ctx.fill();

    // Punta Cana beach band
    ctx.fillStyle = '#6b634b';
    ctx.beginPath();
    ctx.ellipse(225, 32, 30, 94, 0, 0, Math.PI * 2);
    ctx.fill();

    // Río Haina water channel
    ctx.strokeStyle = '#0d4f63';
    ctx.lineWidth = 34;
    ctx.beginPath();
    ctx.moveTo(-54, -35);
    ctx.lineTo(-54, 170);
    ctx.stroke();

    // Crisp GTA road grid lines
    ctx.lineCap = 'round';
    for (const seg of ROAD_SEGMENTS) {
      ctx.lineWidth = seg.width + 4;
      ctx.strokeStyle = '#11161b';
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.z1);
      ctx.lineTo(seg.x2, seg.z2);
      ctx.stroke();

      ctx.lineWidth = seg.width;
      ctx.strokeStyle = seg.isBridge ? '#64748b' : '#4a5568';
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.z1);
      ctx.lineTo(seg.x2, seg.z2);
      ctx.stroke();
    }

    // Plaza de la Bandera roundabout circle on radar
    ctx.fillStyle = '#4a5568';
    ctx.beginPath();
    ctx.arc(45, 72, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#06b6d4';
    ctx.beginPath();
    ctx.arc(45, 72, 10, 0, Math.PI * 2);
    ctx.fill();

    // Fixed destination beacons for emblematic Dominican landmarks.
    LANDMARKS.forEach((landmark) => {
      ctx.fillStyle = landmark.color;
      ctx.strokeStyle = '#071018';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(landmark.x, landmark.z, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 7px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(landmark.label, landmark.x, landmark.z + 0.5);
    });

    // Purple / Yellow GTA GPS Route Line to active mission or nearest celebrity
    const gpsTarget = hud.minimapTarget
      ? { x: hud.minimapTarget.x, z: hud.minimapTarget.z, color: '#a855f7' }
      : hud.minimapMissions.find((m) => !m.completed)
      ? (() => {
          const nextM = hud.minimapMissions.find((m) => !m.completed)!;
          return { x: nextM.x, z: nextM.z, color: '#facc15' };
        })()
      : null;

    if (gpsTarget) {
      ctx.strokeStyle = gpsTarget.color;
      ctx.lineWidth = 7.5;
      ctx.setLineDash([12, 6]);
      ctx.beginPath();
      ctx.moveTo(hud.playerX, hud.playerZ);
      // Simple L-routed GPS elbow matching road grid feel
      ctx.lineTo(hud.playerX, gpsTarget.z);
      ctx.lineTo(gpsTarget.x, gpsTarget.z);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Vehicles & flashing PN units
    for (const v of hud.minimapVehicles) {
      if (v.isPlayer) continue;
      ctx.fillStyle = v.isPolice
        ? v.siren && Math.floor(Date.now() / 160) % 2 === 0
          ? '#ef4444'
          : '#3b82f6'
        : 'rgba(226,232,240,0.55)';
      ctx.beginPath();
      ctx.arc(v.x, v.z, v.isPolice ? 10 : 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Celebrity mission dots
    for (const m of hud.minimapMissions) {
      ctx.fillStyle = m.completed ? '#22c55e' : '#facc15';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(m.x, m.z, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Active Mission target diamond
    if (hud.minimapTarget) {
      ctx.fillStyle = '#a855f7';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(hud.minimapTarget.x, hud.minimapTarget.z - 14);
      ctx.lineTo(hud.minimapTarget.x + 14, hud.minimapTarget.z);
      ctx.lineTo(hud.minimapTarget.x, hud.minimapTarget.z + 14);
      ctx.lineTo(hud.minimapTarget.x - 14, hud.minimapTarget.z);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();

    // Player chevron arrow pointing UP
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(7, 7);
    ctx.lineTo(0, 3);
    ctx.lineTo(-7, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Police red/blue border flash if wanted
    if (hud.wantedStars > 0) {
      ctx.strokeStyle = Math.floor(Date.now() / 220) % 2 === 0 ? '#ef4444' : '#3b82f6';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, w - 4, h - 4);
    }
  }, [hud]);

  return (
    <div
      className="relative w-[224px] overflow-hidden border border-white/25 shadow-[0_14px_34px_rgba(0,0,0,0.75)] bg-[#071b24]"
      style={{ transform: 'perspective(340px) rotateX(34deg)', transformOrigin: 'bottom left' }}
    >
      <canvas ref={canvasRef} width={236} height={158} className="block w-full h-[142px]" />
      {/* Subtle horizon depth vignette */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-[#090d16]/70 to-transparent" />
    </div>
  );
}
