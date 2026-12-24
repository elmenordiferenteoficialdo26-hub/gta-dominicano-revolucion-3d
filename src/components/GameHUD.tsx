import { useState } from 'react';
import {
  Star,
  Radio,
  VolumeX,
  Sun,
  Sunset,
  Moon,
  ChevronRight,
  X,
} from 'lucide-react';
import { HudSnapshot, RadioStationId } from '../game/types';
import { MISSIONS, REGION_INFO } from '../game/worldData';
import { RADIO_STATIONS } from '../game/audio/soundEngine';
import { Minimap } from './Minimap';
import { GameControllerHandle } from './GameCanvas';

interface GameHUDProps {
  hud: HudSnapshot;
  controllerRef: React.MutableRefObject<GameControllerHandle | null>;
  radioWheelOpen: boolean;
  onRadioWheelClose: () => void;
}

const QUICK_SPOTS = [
  { id: 'pb', label: 'Plaza de la Bandera', x: 45, z: 112 },
  { id: 'mal', label: 'Obelisco Macho · Malecón', x: 45, z: 120 },
  { id: 'haina', label: 'Bajos de Haina', x: -125, z: 66 },
  { id: 'santiago', label: 'Monumento Santiago', x: -5, z: -116 },
  { id: 'pc', label: 'Punta Cana Resort', x: 204, z: 36 },
  { id: 'samana', label: 'Mirador Samaná', x: -206, z: -58 },
];

export function GameHUD({ hud, controllerRef, radioWheelOpen, onRadioWheelClose }: GameHUDProps) {
  const [mapOpen, setMapOpen] = useState(false);

  const currentStation = RADIO_STATIONS.find((s) => s.id === hud.radioStation) || RADIO_STATIONS[0];
  const TimeIcon = hud.timeMode === 'day' ? Sun : hud.timeMode === 'sunset' ? Sunset : Moon;
  const timeLabel = hud.timeMode === 'day' ? 'Día' : hud.timeMode === 'sunset' ? 'Atardecer' : 'Noche';

  // Fullscreen minimalist GTA VI entry title framing La Plaza de la Bandera live in 3D
  if (!hud.started) {
    return (
      <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-8 md:p-12">
        <div className="fixed inset-0 -z-10 bg-gradient-to-t from-[#060911]/82 via-transparent to-[#060911]/45" />

        <div className="flex items-center justify-between">
          <div className="text-xs tracking-[0.22em] uppercase text-white/80 font-medium drop-shadow">
            República Dominicana
          </div>
          <button
            onClick={() => controllerRef.current?.cycleTimeMode()}
            className="pointer-events-auto flex items-center gap-2 text-xs text-white/85 hover:text-amber-300 transition-colors cursor-pointer"
          >
            <TimeIcon className="w-4 h-4 text-amber-400" />
            <span>{timeLabel}</span>
          </button>
        </div>

        <div className="max-w-2xl">
          <div className="flex w-24 h-[3px] mb-4">
            <div className="flex-1 bg-[#002d62]" />
            <div className="flex-1 bg-white" />
            <div className="flex-1 bg-[#ce1126]" />
          </div>
          <h1
            className="font-display font-bold tracking-tight text-white leading-[0.92] drop-shadow-[0_6px_28px_rgba(0,0,0,0.8)]"
            style={{ fontSize: 'clamp(3.2rem, 7.5vw, 5.8rem)', textWrap: 'balance' }}
          >
            GTA DOMINICANO
            <span className="block text-amber-400 text-[0.58em] tracking-[0.06em] mt-1">
              LA REVOLUCIÓN
            </span>
          </h1>

          <div className="mt-7 flex items-center gap-6 pointer-events-auto">
            <button
              onClick={() => controllerRef.current?.startGame()}
              className="flex items-center gap-2 px-8 py-3 bg-white hover:bg-amber-400 text-[#090d16] font-display text-xl font-bold tracking-wider transition-colors cursor-pointer"
            >
              JUGAR
              <ChevronRight className="w-5 h-5" />
            </button>
            <span className="text-xs text-white/75 tracking-wide hidden sm:inline">
              WASD · Shift Correr · Clic / V Pelear · F Subir · Q Calibrar · R Radio
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-20">
      {/* Top Bar: Minimalist GTA V / VI floating transparent typography */}
      <div className="flex items-start justify-between p-5 gap-4">
        {/* Top-Left: Subtle location & quick teleport toggle */}
        <div className="pointer-events-auto flex flex-col items-start">
          <button
            onClick={() => setMapOpen((v) => !v)}
            className="text-left group cursor-pointer"
            title="Abrir viaje rápido"
          >
            <div className="font-display text-2xl font-bold tracking-wide text-white leading-none drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] group-hover:text-amber-300 transition-colors">
              {hud.regionName}
            </div>
            <div className="text-[11px] text-white/75 drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)] mt-0.5">
              {REGION_INFO[hud.regionId].subtitle} · GPS
            </div>
          </button>
        </div>

        {/* Top-Center: Slim Mission Objective Text (zero boxy chrome) */}
        {hud.activeMission && (
          <div className="hidden sm:flex flex-col items-center text-center drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
            <div className="text-xs font-semibold tracking-wider uppercase text-purple-300">
              {hud.activeMission.title} · RD$ {hud.activeMission.rewardRD.toLocaleString()}
            </div>
            <div className="font-mono-num text-sm text-white font-semibold">
              {hud.activeMission.targetLabel} — {hud.activeMission.distance}m ({hud.activeMission.timeLeft}s)
            </div>
          </div>
        )}

        {/* Top-Right: Condensed GTA V/VI Money, Wanted Stars & Active Vehicle */}
        <div className="pointer-events-auto flex flex-col items-end gap-1 drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
          <div className="font-display text-4xl font-bold text-emerald-400 font-mono-num leading-none tracking-tight">
            RD$ {hud.money.toLocaleString()}
          </div>

          <div className="flex items-center gap-1 mt-0.5">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                className={`w-4 h-4 ${
                  star <= hud.wantedStars
                    ? 'fill-white text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.9)]'
                    : 'text-white/25'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-3 text-xs text-white/85 mt-0.5">
            <span className="font-medium truncate max-w-[160px]">
              {hud.vehicleName ?? 'A pie'}
            </span>
            <button
              onClick={() => controllerRef.current?.cycleTimeMode()}
              className="flex items-center gap-1 text-white/75 hover:text-amber-300 cursor-pointer"
              title="Cambiar hora (T)"
            >
              <TimeIcon className="w-3.5 h-3.5 text-amber-400" />
              {timeLabel}
            </button>
          </div>
        </div>
      </div>

      {/* Minimalist GPS Quick Jump Menu */}
      {mapOpen && (
        <div className="pointer-events-auto fixed top-20 left-5 bg-[#070b12]/90 border-t-2 border-amber-400 px-4 py-3 shadow-2xl min-w-[210px]">
          <div className="flex items-center justify-between mb-2">
            <span className="font-display text-sm tracking-wider uppercase text-white/90">
              Puntos de RD
            </span>
            <button onClick={() => setMapOpen(false)} className="text-white/60 hover:text-white cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex flex-col gap-1">
            {QUICK_SPOTS.map((spot) => (
              <button
                key={spot.id}
                onClick={() => {
                  controllerRef.current?.teleportToRegion(spot.x, spot.z);
                  setMapOpen(false);
                }}
                className="text-left py-1 text-xs text-white/80 hover:text-amber-300 transition-colors cursor-pointer"
              >
                {spot.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Subtle Floating Toast */}
      {hud.toast && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 text-center drop-shadow-[0_3px_12px_rgba(0,0,0,0.95)]">
          <div className="font-display text-2xl font-bold tracking-wide text-amber-400">
            {hud.toast.title}
          </div>
          {hud.toast.detail && (
            <div className="text-xs text-white/90 tracking-wide">{hud.toast.detail}</div>
          )}
        </div>
      )}

      {/* GTA V / VI Circular Radial Radio Selector (Hold R!) */}
      {radioWheelOpen && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/35">
          <div className="relative w-72 h-72 rounded-full border border-white/25 bg-[#070b12]/78 shadow-[0_0_60px_rgba(0,0,0,0.85)] flex items-center justify-center">
            {/* Center active station readout */}
            <div className="text-center pointer-events-none px-6">
              <Radio className="w-6 h-6 mx-auto mb-1" style={{ color: currentStation.color }} />
              <div className="font-display text-lg font-bold tracking-wide text-white leading-tight">
                {currentStation.name}
              </div>
              <div className="text-[11px] text-white/60 mt-0.5">{currentStation.genre}</div>
            </div>

            {/* 4 Radial Station Nodes positioned around the circle */}
            {[
              { id: 'dembow' as RadioStationId, label: 'Dembow 104.5', x: 'top-3 left-1/2 -translate-x-1/2' },
              { id: 'bachata' as RadioStationId, label: 'Bachata 98.1', x: 'right-2 top-1/2 -translate-y-1/2' },
              { id: 'rap' as RadioStationId, label: 'Rap 92.3', x: 'left-2 top-1/2 -translate-y-1/2' },
              { id: 'off' as RadioStationId, label: 'Apagar', x: 'bottom-3 left-1/2 -translate-x-1/2' },
            ].map((node) => {
              const active = hud.radioStation === node.id;
              return (
                <button
                  key={node.id}
                  onMouseEnter={() => controllerRef.current?.setRadioStation(node.id)}
                  onClick={() => {
                    controllerRef.current?.setRadioStation(node.id);
                    onRadioWheelClose();
                  }}
                  className={`absolute ${node.x} px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-amber-400 text-[#090d16] scale-110 shadow-lg'
                      : 'bg-white/10 text-white hover:bg-white/25'
                  }`}
                >
                  {node.id === 'off' ? <VolumeX className="w-3.5 h-3.5 inline mr-1" /> : null}
                  {node.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Bottom-Left: 3D Perspective-Tilted Radar Minimap + Sleek Micro Health/Armor/Nitro Bars */}
      <div className="fixed bottom-4 left-5 flex flex-col gap-1.5">
        <Minimap hud={hud} />
        <div className="w-[224px] flex gap-1 h-2">
          <div className="flex-1 bg-black/60 overflow-hidden">
            <div className="h-full bg-emerald-400 transition-all duration-150" style={{ width: `${hud.health}%` }} />
          </div>
          <div className="flex-1 bg-black/60 overflow-hidden">
            <div className="h-full bg-sky-400 transition-all duration-150" style={{ width: `${hud.armor}%` }} />
          </div>
          {hud.inVehicleId && (
            <div className="w-14 bg-black/60 overflow-hidden">
              <div className="h-full bg-amber-400 transition-all duration-100" style={{ width: `${hud.nitro}%` }} />
            </div>
          )}
        </div>
      </div>

      {/* Bottom-Center: Minimal floating interaction cue */}
      {hud.interactPrompt && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 text-center drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
          <div className="flex items-center gap-2 text-sm font-medium text-white">
            <span className="px-1.5 py-0.5 bg-white text-[#090d16] font-mono-num font-bold text-xs">
              {hud.interactPrompt.key}
            </span>
            <span>{hud.interactPrompt.label}</span>
          </div>
          {hud.interactPrompt.sublabel && (
            <div className="text-[11px] text-white/70 mt-0.5">{hud.interactPrompt.sublabel}</div>
          )}
        </div>
      )}

      {/* Bottom-Right: Minimalist floating Speedometer (when driving) + current Radio caption */}
      <div className="fixed bottom-5 right-6 flex flex-col items-end drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
        {hud.inVehicleId && (
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono-num text-5xl font-bold text-white leading-none">
              {hud.speedKmh}
            </span>
            <div className="flex flex-col text-[10px] font-bold tracking-wider">
              <span className="text-amber-400">{hud.wheelieActive ? 'CALIBRA' : `M${hud.gear}`}</span>
              <span className="text-white/60">KM/H</span>
            </div>
          </div>
        )}
        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-white/75">
          <Radio className="w-3 h-3" style={{ color: currentStation.color }} />
          <span>{currentStation.name}</span>
          <span className="text-white/45">(R)</span>
        </div>
      </div>

      {/* Celebrity NPC Mission Dialogue */}
      {hud.dialogueNpc && (() => {
        const npc = hud.dialogueNpc;
        const mission = MISSIONS[npc.missionId];
        return (
          <div className="pointer-events-auto fixed inset-0 z-30 flex items-end md:items-center justify-center p-4 bg-black/55">
            <div className="w-full max-w-xl bg-[#070b12]/95 border-t-2 border-amber-400 shadow-2xl p-6">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-xs text-amber-400 tracking-wide uppercase">{npc.alias}</div>
                  <h2 className="font-display text-3xl font-bold text-white">{npc.name}</h2>
                </div>
                <button onClick={() => controllerRef.current?.closeDialogue()} className="text-white/60 hover:text-white cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="mt-4 text-sm md:text-base text-white/90 leading-relaxed">
                “{npc.dialogue}”
              </p>
              {mission && (
                <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                  <div>
                    <div className="text-sm font-semibold text-white">{mission.title}</div>
                    <div className="text-xs text-white/60">{mission.regionLabel}</div>
                  </div>
                  <div className="font-display text-2xl font-bold text-emerald-400 font-mono-num">
                    RD$ {mission.rewardRD.toLocaleString()}
                  </div>
                </div>
              )}
              <div className="mt-5 flex justify-end gap-4">
                <button onClick={() => controllerRef.current?.closeDialogue()} className="text-sm text-white/70 hover:text-white cursor-pointer">
                  Cerrar
                </button>
                <button
                  onClick={() => controllerRef.current?.acceptMission(npc)}
                  className="px-6 py-2 bg-white hover:bg-amber-400 text-[#090d16] font-display text-lg font-bold cursor-pointer"
                >
                  Aceptar (E)
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {hud.wasted && (
        <div className="pointer-events-auto fixed inset-0 z-40 flex flex-col items-center justify-center bg-black/80 text-center">
          <h2 className="font-display text-6xl font-bold text-red-500 tracking-wider">DERROTADO</h2>
          <button
            onClick={() => controllerRef.current?.respawn()}
            className="mt-6 px-7 py-3 bg-white hover:bg-amber-400 text-[#090d16] font-display text-xl font-bold cursor-pointer"
          >
            Reaparecer en Santo Domingo
          </button>
        </div>
      )}
    </div>
  );
}
