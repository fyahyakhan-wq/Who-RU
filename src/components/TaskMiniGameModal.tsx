import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Flame, Wrench, X } from 'lucide-react';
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

  // Interactive Hold-to-Pour Fuel Tank state
  const [fuelLevel, setFuelLevel] = useState(0);
  const [isPouring, setIsPouring] = useState(false);
  const finishedRef = useRef(false);
  const lastGlugRef = useRef(0);

  const finish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    soundEngine.playTaskComplete();
    onComplete(task.id);
  };

  useEffect(() => {
    if (task.type !== 'fuel' || !isPouring) return;
    const rate = isEngineer ? 52 : 34; // % per second
    let last = performance.now();
    let raf = 0;

    const step = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;

      if (now - lastGlugRef.current > 135) {
        lastGlugRef.current = now;
        soundEngine.playFuelPour();
      }

      setFuelLevel((prev) => {
        const next = Math.min(100, prev + rate * dt);
        if (next >= 100 && !finishedRef.current) {
          window.setTimeout(finish, 180);
        }
        return next;
      });

      raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [task.type, isPouring, isEngineer]);

  const isFuel = task.type === 'fuel';

  return (
    <div
      className={`fixed inset-0 z-40 flex items-center justify-center px-4 ${
        isFuel ? 'bg-black/45' : 'bg-black/75'
      }`}
    >
      <div className="w-full max-w-md bg-[#0e1626]/95 border border-[#d4a353]/45 rounded-xl p-6 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            {isFuel ? (
              <Flame className="w-5 h-5 text-amber-400" />
            ) : (
              <Wrench className="w-5 h-5 text-[#d4a353]" />
            )}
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

        {isFuel && (
          <div className="space-y-4 select-none">
            <p className="text-xs text-slate-300">
              {language === 'ur'
                ? 'Tank bharne ke liye neeche diya button dabaye rakhein:'
                : 'Hold down the Pour Fuel button to tilt the jerrycan and fill the engine tank:'}
            </p>

            {/* Animated Jerrycan -> Funnel -> Glass Gauge Visual */}
            <div className="relative h-56 rounded-xl bg-[#070b12] border border-white/12 overflow-hidden flex items-center justify-center">
              <svg viewBox="0 0 320 200" className="w-full h-full">
                <defs>
                  <linearGradient id="fuelLiquidGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fde047" />
                    <stop offset="45%" stopColor="#f59e0b" />
                    <stop offset="100%" stopColor="#b45309" />
                  </linearGradient>
                  <clipPath id="tankGlassClip">
                    <rect x="176" y="88" width="84" height="92" rx="8" />
                  </clipPath>
                </defs>

                {/* Deck Floor */}
                <rect x="0" y="180" width="320" height="20" fill="#111927" />

                {/* Engine Fuel Tank + Sight Glass */}
                <rect
                  x="166"
                  y="78"
                  width="104"
                  height="108"
                  rx="10"
                  fill="#1e293b"
                  stroke="#475569"
                  strokeWidth="2.5"
                />
                {/* Glass interior background */}
                <rect x="176" y="88" width="84" height="92" rx="8" fill="#090f19" />

                {/* Rising Liquid Fuel Inside Tank */}
                <g clipPath="url(#tankGlassClip)">
                  <rect
                    x="176"
                    y={180 - (fuelLevel / 100) * 92}
                    width="84"
                    height={(fuelLevel / 100) * 92 + 4}
                    fill="url(#fuelLiquidGrad)"
                  />
                  {fuelLevel > 2 && (
                    <ellipse
                      cx="218"
                      cy={180 - (fuelLevel / 100) * 92}
                      rx="42"
                      ry={isPouring ? '4.5' : '2'}
                      fill="#fef08a"
                      opacity="0.85"
                    />
                  )}
                  {isPouring && fuelLevel > 4 && (
                    <>
                      <circle cx="204" cy={176 - (fuelLevel / 100) * 55} r="2.6" fill="#fef9c3" opacity="0.8" />
                      <circle cx="228" cy={172 - (fuelLevel / 100) * 70} r="2" fill="#fef9c3" opacity="0.7" />
                    </>
                  )}
                </g>

                {/* Tank Target Marker */}
                <line x1="170" y1="92" x2="266" y2="92" stroke="#10b981" strokeWidth="1.5" strokeDasharray="4 3" />
                <text x="218" y="106" textAnchor="middle" fill="#cbd5e1" fontSize="12" fontWeight="bold">
                  {Math.round(fuelLevel)}%
                </text>

                {/* Brass Intake Funnel on top of Tank */}
                <polygon
                  points="196,54 240,54 226,78 210,78"
                  fill="#d4a353"
                  stroke="#f59e0b"
                  strokeWidth="1.5"
                />

                {/* Pouring Amber Fuel Stream (Visible when holding Pour) */}
                {isPouring && (
                  <g>
                    <path
                      d="M 152 64 Q 204 58 218 76 L 218 176"
                      fill="none"
                      stroke="#fbbf24"
                      strokeWidth="6.5"
                      strokeLinecap="round"
                      opacity="0.92"
                    />
                    <path
                      d="M 152 64 Q 204 58 218 76 L 218 176"
                      fill="none"
                      stroke="#fef9c3"
                      strokeWidth="2.5"
                      strokeDasharray="8 6"
                    />
                    {/* Splash droplets at funnel */}
                    <circle cx="211" cy="52" r="2.5" fill="#fde047" />
                    <circle cx="226" cy="50" r="2" fill="#fbbf24" />
                  </g>
                )}

                {/* Animated Tilting Red Steel Fuel Jerrycan */}
                <g
                  style={{
                    transformOrigin: '112px 70px',
                    transform: isPouring
                      ? 'translate(22px, -10px) rotate(38deg)'
                      : 'translate(0px, 0px) rotate(0deg)',
                    transition: 'transform 160ms ease-out',
                  }}
                >
                  {/* Can body */}
                  <rect
                    x="48"
                    y="44"
                    width="58"
                    height="82"
                    rx="7"
                    fill="#dc2626"
                    stroke="#7f1d1d"
                    strokeWidth="2.5"
                  />
                  {/* X Emboss ribs */}
                  <line x1="58" y1="58" x2="96" y2="112" stroke="#991b1b" strokeWidth="4" strokeLinecap="round" />
                  <line x1="96" y1="58" x2="58" y2="112" stroke="#991b1b" strokeWidth="4" strokeLinecap="round" />
                  {/* Yellow FUEL band */}
                  <rect x="48" y="88" width="58" height="14" fill="#fbbf24" />
                  <text x="77" y="99" textAnchor="middle" fill="#1e293b" fontSize="9" fontWeight="900">
                    FUEL
                  </text>
                  {/* Top Handle */}
                  <rect x="54" y="34" width="28" height="10" rx="3" fill="#1e293b" />
                  {/* Brass Pour Spout */}
                  <polygon points="94,44 108,34 116,42 102,52" fill="#d4a353" />
                  <rect
                    x="110"
                    y="28"
                    width="24"
                    height="9"
                    rx="2"
                    transform="rotate(-24 110 28)"
                    fill="#f59e0b"
                  />
                </g>
              </svg>
            </div>

            {/* Hold-to-Pour Button */}
            <button
              type="button"
              onPointerDown={() => setIsPouring(true)}
              onPointerUp={() => setIsPouring(false)}
              onPointerLeave={() => setIsPouring(false)}
              onPointerCancel={() => setIsPouring(false)}
              onTouchStart={() => setIsPouring(true)}
              onTouchEnd={() => setIsPouring(false)}
              className={`w-full py-3.5 rounded-lg font-bold text-sm flex items-center justify-center gap-2 transition-all touch-none ${
                isPouring
                  ? 'bg-amber-400 text-[#070b12] scale-[0.98] shadow-[0_0_24px_rgba(251,191,36,0.45)]'
                  : 'bg-[#d4a353] text-[#070b12] hover:bg-[#e5b86b]'
              }`}
            >
              <Flame className="w-4 h-4" />
              {fuelLevel >= 100
                ? language === 'ur'
                  ? 'Tank Bhar Gaya!'
                  : 'Tank Full!'
                : isPouring
                  ? language === 'ur'
                    ? `Fuel Dal Raha Hai... (${Math.round(fuelLevel)}%)`
                    : `Pouring Fuel... (${Math.round(fuelLevel)}%)`
                  : language === 'ur'
                    ? 'Fuel Dalne ke liye Dabaye Rakhein'
                    : 'Hold to Pour Fuel'}
            </button>
          </div>
        )}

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
