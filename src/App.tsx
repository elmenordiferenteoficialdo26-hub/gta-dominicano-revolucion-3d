/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useRef, useState } from 'react';
import { GameCanvas, GameControllerHandle } from './components/GameCanvas';
import { GameHUD } from './components/GameHUD';
import { HudSnapshot, TimeMode } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  started: false,
  money: 15000,
  health: 100,
  armor: 100,
  wantedStars: 0,
  wantedCooldown: 0,
  regionId: 'santo_domingo',
  regionName: 'Santo Domingo',
  playerX: 45,
  playerY: 0,
  playerZ: 96,
  playerYaw: Math.PI,
  inVehicleId: null,
  vehicleType: null,
  vehicleName: null,
  speedKmh: 0,
  gear: 'N',
  nitro: 100,
  wheelieActive: false,
  sirenOn: false,
  lightsOn: true,
  radioStation: 'dembow',
  radioVolume: 0.55,
  timeMode: 'sunset',
  timeOfDay: 17.8,
  interactPrompt: null,
  activeMission: null,
  completedMissions: [],
  dialogueNpc: null,
  toast: null,
  minimapVehicles: [],
  minimapMissions: [],
  minimapTarget: null,
  busted: false,
  wasted: false,
};

export default function App() {
  const [started, setStarted] = useState(false);
  const [timeMode, setTimeMode] = useState<TimeMode>('sunset');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [radioWheelOpen, setRadioWheelOpen] = useState(false);
  const controllerRef = useRef<GameControllerHandle | null>(null);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#090d16]">
      <GameCanvas
        started={started}
        timeMode={timeMode}
        onHudUpdate={setHud}
        controllerRef={controllerRef}
        onStartedChange={setStarted}
        onTimeModeChange={setTimeMode}
        onRadioWheelOpenChange={setRadioWheelOpen}
      />
      <GameHUD
        hud={hud}
        controllerRef={controllerRef}
        radioWheelOpen={radioWheelOpen}
        onRadioWheelClose={() => setRadioWheelOpen(false)}
      />
    </main>
  );
}
