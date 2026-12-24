import { useEffect, useState } from 'react';
import { ChevronRight, Moon, Sun, Sunset, Volume2, VolumeX } from 'lucide-react';
import { TimeMode } from '../game/types';

interface IntroScreenProps {
  timeMode: TimeMode;
  onCycleTimeMode: () => void;
  onEnterGame: () => void;
  onEnableMusic: () => boolean;
  onToggleMusic: () => boolean;
}

const LOADING_MESSAGES = [
  'Cargando Bajos de Haina y Santo Domingo...',
  'Preparando BMW M4, Clásico 64 y motores Enduro / CG-150...',
  'Desplegando patrullas PN y helicóptero en la capital...',
  'Sincronizando tráfico en El Malecón y Puente de Haina...',
  '¡Listo para entrar a La Revolución!',
];

const STREET_TIPS = [
  'CONSEJO · Presiona Q en el Enduro o CG-150 para calibrar en una rueda.',
  'CONSEJO · Clic izquierdo para combo de golpes, clic derecho o V para patada.',
  'CONSEJO · Mantén R para elegir entre Dembow, Bachata y Rap Urbano.',
  'CONSEJO · Presiona F junto a cualquier carro o motor para subir con animación.',
  'CONSEJO · Al subir las estrellas, las patrullas PN y el helicóptero te persiguen.',
];

const COVER_SRC = '/assets/aistudio/Grand_Theft_Auto_Dominicano__Vida_Urbana_94bf9a11.png';

export function IntroScreen({
  timeMode,
  onCycleTimeMode,
  onEnterGame,
  onEnableMusic,
  onToggleMusic,
}: IntroScreenProps) {
  const [progress, setProgress] = useState(0);
  const [tipIdx, setTipIdx] = useState(0);
  const [musicOn, setMusicOn] = useState(false);

  // Smooth simulated loading bar progressing 0 -> 100% over ~5.5 seconds
  useEffect(() => {
    const start = performance.now();
    const duration = 5200;
    const rafState = { id: 0 };
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      // Ease out slightly so initial chunk fills snappy
      const eased = 1 - Math.pow(1 - t, 1.85);
      setProgress(Math.round(eased * 100));
      if (t < 1) {
        rafState.id = requestAnimationFrame(tick);
      }
    };
    rafState.id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafState.id);
  }, []);

  // Rotate Dominican street tips every 4.2 seconds
  useEffect(() => {
    const timer = window.setInterval(() => {
      setTipIdx((prev) => (prev + 1) % STREET_TIPS.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, []);

  // Try starting urban instrumental beat automatically on first gesture
  const handleStageClick = () => {
    if (!musicOn) {
      const active = onEnableMusic();
      setMusicOn(active);
    }
  };

  const handleToggleMusic = (e: React.MouseEvent) => {
    e.stopPropagation();
    const active = onToggleMusic();
    setMusicOn(active);
  };

  const msgIdx = Math.min(
    LOADING_MESSAGES.length - 1,
    Math.floor((progress / 100) * LOADING_MESSAGES.length)
  );
  const loadingText = LOADING_MESSAGES[msgIdx];

  const TimeIcon = timeMode === 'day' ? Sun : timeMode === 'sunset' ? Sunset : Moon;
  const timeLabel = timeMode === 'day' ? 'Día' : timeMode === 'sunset' ? 'Atardecer' : 'Noche';

  return (
    <div
      onClick={handleStageClick}
      className="fixed inset-0 z-30 overflow-hidden bg-[#050811] select-none cursor-default"
    >
      {/* Ambient full-bleed atmospheric backdrop from cover colors */}
      <img
        src={COVER_SRC}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover scale-125 opacity-35 blur-2xl pointer-events-none"
      />

      {/* Dark edge vignette so collage pops with GTA official contrast */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#050811]/75 via-[#050811]/30 to-[#050811]/92 pointer-events-none" />

      {/* Centered Crisp Square Cover Collage with Slow Ken Burns Zoom + Crown Light Flares */}
      <div className="absolute inset-0 flex items-center justify-center p-0 sm:p-4 pointer-events-none">
        <div className="relative h-full w-full sm:w-auto sm:aspect-square sm:max-w-[min(98vw,98vh)] overflow-hidden shadow-[0_0_90px_rgba(0,0,0,0.92)]">
          <div className="relative w-full h-full animate-ken-burns">
            <img
              src={COVER_SRC}
              alt="Grand Theft Auto Dominicano: La Revolución"
              className="w-full h-full object-cover"
            />

            {/* Golden light flare shimmering directly over the crown */}
            <div
              className="animate-crown-flare absolute rounded-full pointer-events-none mix-blend-screen"
              style={{
                left: '31%',
                top: '61%',
                width: '18%',
                height: '18%',
                background:
                  'radial-gradient(circle, rgba(255,244,185,0.95) 0%, rgba(251,191,36,0.55) 28%, rgba(251,191,36,0) 72%)',
              }}
            />

            {/* Secondary subtle sparkle on the silver Cuban chain / logo highlight */}
            <div
              className="animate-crown-flare absolute rounded-full pointer-events-none mix-blend-screen"
              style={{
                left: '48%',
                top: '44%',
                width: '12%',
                height: '12%',
                animationDelay: '1.6s',
                background:
                  'radial-gradient(circle, rgba(255,255,255,0.85) 0%, rgba(226,232,240,0.35) 35%, rgba(255,255,255,0) 75%)',
              }}
            />

            {/* Diagonal light sheen sweeping smoothly across the GTA Dominicano logo */}
            <div
              className="absolute overflow-hidden pointer-events-none mix-blend-screen"
              style={{ left: '16%', top: '48%', width: '64%', height: '38%' }}
            >
              <div
                className="animate-sheen-sweep h-full w-1/3"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,250,220,0.65) 50%, rgba(255,255,255,0) 100%)',
                }}
              />
            </div>
          </div>

          {/* Crisp subtle dark rim so UI overlays always stay ultra-readable */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#050811]/90 via-transparent to-[#050811]/35 pointer-events-none" />
        </div>
      </div>

      {/* Top Overlay Bar: Branding Tag & Time/Music Controls */}
      <div className="relative z-10 flex items-center justify-between px-5 sm:px-8 pt-5">
        <div className="flex items-center gap-3">
          <div className="flex w-10 h-[3px]">
            <div className="flex-1 bg-[#002d62]" />
            <div className="flex-1 bg-white" />
            <div className="flex-1 bg-[#ce1126]" />
          </div>
          <span className="text-[11px] sm:text-xs font-semibold tracking-[0.22em] uppercase text-white/90 drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
            GTA Dominicano · La Revolución
          </span>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleToggleMusic}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#090d16]/75 hover:bg-[#090d16]/95 border border-white/15 text-xs font-medium text-white/90 hover:text-amber-300 transition-colors cursor-pointer"
          >
            {musicOn ? (
              <Volume2 className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-white/60" />
            )}
            <span className="hidden sm:inline">{musicOn ? 'Beat Urbano' : 'Activar Música'}</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onCycleTimeMode();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#090d16]/75 hover:bg-[#090d16]/95 border border-white/15 text-xs font-medium text-white/90 hover:text-amber-300 transition-colors cursor-pointer"
          >
            <TimeIcon className="w-3.5 h-3.5 text-amber-400" />
            <span>{timeLabel}</span>
          </button>
        </div>
      </div>

      {/* Bottom Official GTA V / VI Bar: Left Loading Progress + Tips / Right Enter Button */}
      <div className="absolute bottom-0 inset-x-0 z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-5 px-5 sm:px-9 pb-6 sm:pb-8 bg-gradient-to-t from-[#050811] via-[#050811]/75 to-transparent pt-16">
        {/* Bottom-Left: Loading Bar & Dominican Street Tips */}
        <div className="w-full sm:max-w-md space-y-2.5">
          <div className="text-[11px] sm:text-xs font-semibold tracking-wide text-amber-300/95 drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)] min-h-[18px]">
            {STREET_TIPS[tipIdx]}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-white/85 font-medium">
              <span className="truncate pr-3">{loadingText}</span>
              <span className="font-mono-num text-white font-semibold shrink-0">{progress}%</span>
            </div>

            <div className="h-[5px] w-full bg-white/15 overflow-hidden">
              <div
                className="h-full transition-[width] duration-150"
                style={{
                  width: `${progress}%`,
                  background: 'linear-gradient(90deg, #002d62 0%, #3b82f6 35%, #ffffff 55%, #ef4444 100%)',
                }}
              />
            </div>
          </div>

          <div className="text-[11px] text-white/60 tracking-wide">
            {musicOn ? 'Radio Urbana: Dembow 104.5 FM activa' : 'Haz clic para activar la música urbana de fondo'}
          </div>
        </div>

        {/* Bottom-Right: Big GTA Enter Button */}
        <div className="flex flex-col items-stretch sm:items-end gap-2 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (progress >= 100) onEnterGame();
            }}
            disabled={progress < 100}
            className={`group relative flex items-center justify-center gap-3 px-7 sm:px-9 py-3.5 sm:py-4 text-[#070a12] font-display text-lg sm:text-2xl font-bold tracking-wider uppercase shadow-[0_10px_36px_rgba(0,0,0,0.7)] transition-all ${
              progress >= 100
                ? 'bg-white hover:bg-amber-400 cursor-pointer'
                : 'bg-white/65 cursor-wait'
            }`}
          >
            <span>{progress >= 100 ? 'Entrar a la Ciudad' : 'Cargando Ciudad'}</span>
            <span className="text-xs sm:text-sm font-sans font-extrabold tracking-widest px-2 py-0.5 bg-[#070a12] text-white group-hover:bg-[#ce1126] transition-colors">
              JUGAR
            </span>
            <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6 group-hover:translate-x-0.5 transition-transform" />
          </button>

          <span className="text-[10px] sm:text-[11px] text-white/70 tracking-wider text-center sm:text-right">
            WASD · Shift Nitro/Correr · Q Calibrar · Clic/V Pelear · F Subir · R Radio
          </span>
        </div>
      </div>
    </div>
  );
}
