import React, { useState } from 'react';
import { CheckCircle2, Wrench, X } from 'lucide-react';
import type { Language, RoleId, ShipTask } from '../types/game';
import { soundEngine } from '../engine/audio';

interface TaskMiniGameModalProps {
  task: ShipTask;
  playerRole: RoleId;
  language: Language;
  onComplete: (taskId: string) => void;
  onClose: () => void;
}

const WIRE_COLORS = [
  { id: 'red', label: 'Crimson Line', hex: '#ef4444' },
  { id: 'gold', label: 'Brass Bus', hex: '#f59e0b' },
  { id: 'cyan', label: 'Helm Relay', hex: '#06b6d4' },
];

export const TaskMiniGameModal: React.FC<TaskMiniGameModalProps> = ({
  task,
  playerRole,
  language,
  onComplete,
  onClose,
}) => {
  const isEngineer = playerRole === 'engineer';
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [matchedWires, setMatchedWires] = useState<string[]>([]);
  const [dialValue, setDialValue] = useState(25);
  const [targetDial] = useState(() => 65 + Math.floor(Math.random() * 20));
  const [scanProgress, setScanProgress] = useState(0);

  const finish = () => {
    soundEngine.playTaskComplete();
    onComplete(task.id);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 px-4">
      <div className="w-full max-w-md bg-[#0e1626] border border-[#d4a353]/40 rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <Wrench className="w-5 h-5 text-[#d4a353]" />
            <div>
              <h3 className="font-display text-lg font-bold text-white">
                {language === 'ur' ? task.labelUr : task.labelEn}
              </h3>
              {isEngineer && (
                <p className="text-xs text-sky-300">Chief Engineer 2x Speed Boost Active</p>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {(task.type === 'wires' || task.type === 'manifest') && (
          <div className="space-y-3">
            <p className="text-xs text-slate-300">
              {language === 'ur'
                ? 'Bayen aur dayen ek hi rang ke terminal jodein:'
                : 'Select a left terminal, then click its matching color on the right:'}
            </p>
            <div className="grid grid-cols-2 gap-6">
              <div className="space-y-2">
                {WIRE_COLORS.map((w) => {
                  const done = matchedWires.includes(w.id);
                  return (
                    <button
                      key={w.id}
                      disabled={done}
                      onClick={() => {
                        soundEngine.playUiClick();
                        setSelectedLeft(w.id);
                      }}
                      className={`w-full py-2.5 px-3 rounded-lg border text-xs font-semibold flex items-center gap-2 ${
                        done
                          ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
                          : selectedLeft === w.id
                            ? 'border-[#d4a353] bg-[#d4a353]/20 text-white'
                            : 'bg-[#070b12] border-white/10 text-slate-200'
                      }`}
                    >
                      <span className="w-3 h-3 rounded-sm" style={{ backgroundColor: w.hex }} />
                      {w.label}
                    </button>
                  );
                })}
              </div>
              <div className="space-y-2">
                {[...WIRE_COLORS].reverse().map((w) => {
                  const done = matchedWires.includes(w.id);
                  return (
                    <button
                      key={w.id}
                      disabled={done}
                      onClick={() => {
                        soundEngine.playUiClick();
                        if (selectedLeft === w.id) {
                          const next = [...matchedWires, w.id];
                          setMatchedWires(next);
                          setSelectedLeft(null);
                          if (next.length === WIRE_COLORS.length || (isEngineer && next.length >= 2)) {
                            finish();
                          }
                        }
                      }}
                      className={`w-full py-2.5 px-3 rounded-lg border text-xs font-semibold flex items-center justify-between ${
                        done
                          ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
                          : 'bg-[#070b12] border-white/10 text-slate-200 hover:border-white/30'
                      }`}
                    >
                      <span>{done ? 'Linked' : 'Connect'}</span>
                      <span className="w-3 h-3 rounded-sm" style={{ backgroundColor: w.hex }} />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {(task.type === 'helm' || task.type === 'radar' || task.type === 'valves') && (
          <div className="space-y-4">
            <div className="flex justify-between text-xs text-slate-300">
              <span>
                {language === 'ur' ? 'Matlooba Degree:' : 'Target Calibration:'}{' '}
                <strong className="text-[#d4a353] font-mono-tabular">{targetDial}°</strong>
              </span>
              <span className="font-mono-tabular text-sky-300">Current: {dialValue}°</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={dialValue}
              onChange={(e) => setDialValue(Number(e.target.value))}
              className="w-full accent-[#d4a353]"
            />
            <button
              onClick={() => {
                const tol = isEngineer ? 10 : 5;
                if (Math.abs(dialValue - targetDial) <= tol) {
                  finish();
                } else {
                  soundEngine.playAlarm();
                }
              }}
              className="w-full py-3 bg-[#d4a353] text-[#070b12] font-bold rounded-lg hover:bg-[#e5b86b] flex items-center justify-center gap-2 text-sm"
            >
              <CheckCircle2 className="w-4 h-4" />
              {Math.abs(dialValue - targetDial) <= (isEngineer ? 10 : 5)
                ? language === 'ur'
                  ? 'Mukammal Karein'
                  : 'Lock Calibration'
                : language === 'ur'
                  ? `Range ke qareeb layein (±${isEngineer ? 10 : 5}°)`
                  : `Align within ±${isEngineer ? 10 : 5}° of target`}
            </button>
          </div>
        )}

        {task.type === 'medscan' && (
          <div className="space-y-4">
            <p className="text-xs text-slate-300">
              {language === 'ur'
                ? 'Biometric scan mukammal karne ke liye button dabayein:'
                : 'Click Scan Pulse repeatedly until biometric signature reaches 100%:'}
            </p>
            <div className="w-full h-3 bg-[#070b12] rounded-full overflow-hidden border border-white/10">
              <div
                className="h-full bg-emerald-500 transition-all"
                style={{ width: `${scanProgress}%` }}
              />
            </div>
            <button
              onClick={() => {
                soundEngine.playUiClick();
                const step = isEngineer ? 50 : 34;
                const next = Math.min(100, scanProgress + step);
                setScanProgress(next);
                if (next >= 100) finish();
              }}
              className="w-full py-3 bg-emerald-500 text-[#070b12] font-bold rounded-lg hover:bg-emerald-400 text-sm"
            >
              Scan Pulse ({scanProgress}%)
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
