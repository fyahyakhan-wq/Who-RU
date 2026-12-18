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
  const [animPhase, setAnimPhase] = useState(0);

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

  // Continuous smooth 60fps UI animation clock for non-fuel tasks (radar sweep, sparks, laser scan, steam)
  useEffect(() => {
    if (task.type === 'fuel') return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      setAnimPhase((now - start) / 1000);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [task.type]);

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
  const tol = isEngineer ? 10 : 5;
  const dialAligned = Math.abs(dialValue - targetDial) <= tol;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center px-3 py-2 sm:px-4 sm:py-4 bg-black/48">
      <div className="w-full max-w-md bg-[#0e1626]/95 border border-[#d4a353]/45 rounded-xl p-4 sm:p-6 space-y-3.5 sm:space-y-5 shadow-2xl max-h-[94dvh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-white/10 pb-2.5 sm:pb-3">
          <div className="flex items-center gap-2.5">
            {isFuel ? (
              <Flame className="w-5 h-5 text-amber-400" />
            ) : (
              <Wrench className="w-5 h-5 text-[#d4a353]" />
            )}
            <div>
              <h3 className="font-display text-base sm:text-lg font-bold text-white">
                {language === 'ur' ? task.labelUr : task.labelEn}
              </h3>
              {isEngineer && (
                <p className="text-[11px] sm:text-xs text-sky-300">Chief Engineer 2x Speed Boost Active</p>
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
          <div className="space-y-3 sm:space-y-4 select-none">
            <p className="text-xs text-slate-300">
              {language === 'ur'
                ? 'Tank bharne ke liye neeche diya button dabaye rakhein:'
                : 'Hold down the Pour Fuel button to tilt the jerrycan and fill the engine tank:'}
            </p>

            {/* Animated Jerrycan -> Funnel -> Glass Gauge Visual */}
            <div className="relative h-36 sm:h-52 rounded-xl bg-[#070b12] border border-white/12 overflow-hidden flex items-center justify-center">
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

                <rect x="0" y="180" width="320" height="20" fill="#111927" />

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
                <rect x="176" y="88" width="84" height="92" rx="8" fill="#090f19" />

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

                <line x1="170" y1="92" x2="266" y2="92" stroke="#10b981" strokeWidth="1.5" strokeDasharray="4 3" />
                <text x="218" y="106" textAnchor="middle" fill="#cbd5e1" fontSize="12" fontWeight="bold">
                  {Math.round(fuelLevel)}%
                </text>

                <polygon
                  points="196,54 240,54 226,78 210,78"
                  fill="#d4a353"
                  stroke="#f59e0b"
                  strokeWidth="1.5"
                />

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
                    <circle cx="211" cy="52" r="2.5" fill="#fde047" />
                    <circle cx="226" cy="50" r="2" fill="#fbbf24" />
                  </g>
                )}

                <g
                  style={{
                    transformOrigin: '112px 70px',
                    transform: isPouring
                      ? 'translate(22px, -10px) rotate(38deg)'
                      : 'translate(0px, 0px) rotate(0deg)',
                    transition: 'transform 160ms ease-out',
                  }}
                >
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
                  <line x1="58" y1="58" x2="96" y2="112" stroke="#991b1b" strokeWidth="4" strokeLinecap="round" />
                  <line x1="96" y1="58" x2="58" y2="112" stroke="#991b1b" strokeWidth="4" strokeLinecap="round" />
                  <rect x="48" y="88" width="58" height="14" fill="#fbbf24" />
                  <text x="77" y="99" textAnchor="middle" fill="#1e293b" fontSize="9" fontWeight="900">
                    FUEL
                  </text>
                  <rect x="54" y="34" width="28" height="10" rx="3" fill="#1e293b" />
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
          <div className="space-y-4">
            <p className="text-xs text-slate-300">
              {language === 'ur'
                ? 'Bayen aur dayen ek hi rang ke terminal jodein:'
                : 'Select a left terminal, then click its matching color on the right:'}
            </p>

            {/* Live Animated Circuit Bridge */}
            <div className="h-24 sm:h-32 rounded-xl bg-[#070b12] border border-white/12 px-2 flex items-center justify-center overflow-hidden">
              <svg viewBox="0 0 300 120" className="w-full h-full">
                {[0, 1, 2].map((i) => {
                  const leftW = WIRE_COLORS[i];
                  const rightIdx = 2 - i;
                  const ly = 22 + i * 38;
                  const ry = 22 + rightIdx * 38;
                  const isDone = matchedWires.includes(leftW.id);
                  const isSel = selectedLeft === leftW.id;
                  const sparkT = (animPhase * 0.9 + i * 0.3) % 1;
                  const sx = 34 + sparkT * 232;
                  const sy = (1 - sparkT) * ly + sparkT * ry;
                  return (
                    <g key={leftW.id}>
                      <line
                        x1="34"
                        y1={ly}
                        x2="266"
                        y2={ry}
                        stroke={isDone ? leftW.hex : 'rgba(148,163,184,0.16)'}
                        strokeWidth={isDone ? '4' : '1.5'}
                        strokeDasharray={isDone ? 'none' : '4 5'}
                        strokeLinecap="round"
                      />
                      {isDone && (
                        <>
                          <line
                            x1="34"
                            y1={ly}
                            x2="266"
                            y2={ry}
                            stroke="#ffffff"
                            strokeWidth="1.5"
                            strokeDasharray="10 12"
                            strokeDashoffset={-animPhase * 42}
                            opacity="0.7"
                          />
                          <circle cx={sx} cy={sy} r="4.5" fill="#fef08a" opacity="0.95" />
                        </>
                      )}
                      <circle
                        cx="24"
                        cy={ly}
                        r={isSel ? '9' : '7'}
                        fill={leftW.hex}
                        stroke={isSel ? '#ffffff' : '#0f172a'}
                        strokeWidth="2"
                      />
                      <circle
                        cx="276"
                        cy={22 + i * 38}
                        r="7"
                        fill={WIRE_COLORS[2 - i].hex}
                        stroke="#0f172a"
                        strokeWidth="2"
                      />
                    </g>
                  );
                })}
              </svg>
            </div>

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
                      className={`w-full py-2.5 px-3 rounded-lg border text-xs font-semibold flex items-center gap-2 transition-all ${
                        done
                          ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
                          : selectedLeft === w.id
                            ? 'border-[#d4a353] bg-[#d4a353]/20 text-white scale-[1.02]'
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
                            window.setTimeout(finish, 320);
                          }
                        }
                      }}
                      className={`w-full py-2.5 px-3 rounded-lg border text-xs font-semibold flex items-center justify-between transition-all ${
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
            {/* Task-Specific Animated Maritime Gauge Visual */}
            <div className="h-32 sm:h-44 rounded-xl bg-[#070b12] border border-white/12 flex items-center justify-center overflow-hidden">
              {task.type === 'radar' ? (
                <svg viewBox="0 0 240 160" className="w-full h-full">
                  <circle cx="78" cy="80" r="62" fill="#041517" stroke="#0e7490" strokeWidth="2" />
                  <circle cx="78" cy="80" r="42" fill="none" stroke="#0e7490" strokeWidth="0.9" opacity="0.55" />
                  <circle cx="78" cy="80" r="22" fill="none" stroke="#0e7490" strokeWidth="0.9" opacity="0.55" />
                  <line x1="16" y1="80" x2="140" y2="80" stroke="#0e7490" strokeWidth="0.8" opacity="0.45" />
                  <line x1="78" y1="18" x2="78" y2="142" stroke="#0e7490" strokeWidth="0.8" opacity="0.45" />
                  {/* Sweeping Sonar Arm */}
                  <line
                    x1="78"
                    y1="80"
                    x2={78 + Math.cos(animPhase * 2.4) * 58}
                    y2={80 + Math.sin(animPhase * 2.4) * 58}
                    stroke={dialAligned ? '#10b981' : '#38bdf8'}
                    strokeWidth="2.5"
                  />
                  {/* Blips */}
                  <circle
                    cx={78 + Math.cos((targetDial / 100) * Math.PI * 2) * 34}
                    cy={80 + Math.sin((targetDial / 100) * Math.PI * 2) * 34}
                    r={3.5 + Math.sin(animPhase * 6) * 1.2}
                    fill="#fbbf24"
                  />
                  {/* Harmonic Frequency Waves */}
                  <path
                    d={`M 152 80 Q 175 ${80 - targetDial * 0.45} 195 80 T 232 80`}
                    fill="none"
                    stroke="#fbbf24"
                    strokeWidth="1.8"
                    opacity="0.5"
                  />
                  <path
                    d={`M 152 80 Q 175 ${80 - dialValue * 0.45} 195 80 T 232 80`}
                    fill="none"
                    stroke={dialAligned ? '#10b981' : '#38bdf8'}
                    strokeWidth="2.6"
                  />
                </svg>
              ) : task.type === 'helm' ? (
                <svg viewBox="0 0 240 160" className="w-full h-full">
                  {/* Rotating Mahogany & Brass Ship's Wheel */}
                  <g
                    style={{
                      transformOrigin: '80px 80px',
                      transform: `rotate(${(dialValue - 50) * 3.6}deg)`,
                      transition: 'transform 90ms ease-out',
                    }}
                  >
                    <circle cx="80" cy="80" r="46" fill="none" stroke="#7c2d12" strokeWidth="10" />
                    <circle cx="80" cy="80" r="46" fill="none" stroke="#d4a353" strokeWidth="2.2" />
                    {[0, 45, 90, 135].map((deg) => {
                      const rad = (deg * Math.PI) / 180;
                      const dx = Math.cos(rad) * 58;
                      const dy = Math.sin(rad) * 58;
                      return (
                        <line
                          key={deg}
                          x1={80 - dx}
                          y1={80 - dy}
                          x2={80 + dx}
                          y2={80 + dy}
                          stroke="#b45309"
                          strokeWidth="4.5"
                          strokeLinecap="round"
                        />
                      );
                    })}
                    <circle cx="80" cy="80" r="12" fill="#d4a353" stroke="#1e293b" strokeWidth="2" />
                  </g>
                  {/* Brass Compass Bearing */}
                  <circle cx="184" cy="80" r="40" fill="#0f172a" stroke="#d4a353" strokeWidth="2.5" />
                  <polygon
                    points="184,48 190,80 184,88 178,80"
                    fill={dialAligned ? '#10b981' : '#ef4444'}
                    style={{
                      transformOrigin: '184px 80px',
                      transform: `rotate(${(dialValue - targetDial) * 2.5}deg)`,
                    }}
                  />
                  <text x="184" y="135" textAnchor="middle" fill="#d4a353" fontSize="11" fontWeight="bold">
                    {dialValue}° / {targetDial}°
                  </text>
                </svg>
              ) : (
                <svg viewBox="0 0 240 160" className="w-full h-full">
                  {/* Rotating Crimson Steam Valve Handwheel */}
                  <g
                    style={{
                      transformOrigin: '78px 86px',
                      transform: `rotate(${(dialValue - 50) * 4.2}deg)`,
                      transition: 'transform 80ms ease-out',
                    }}
                  >
                    <circle cx="78" cy="86" r="42" fill="none" stroke="#dc2626" strokeWidth="9" />
                    <line x1="36" y1="86" x2="120" y2="86" stroke="#b91c1c" strokeWidth="6" />
                    <line x1="78" y1="44" x2="78" y2="128" stroke="#b91c1c" strokeWidth="6" />
                    <circle cx="78" cy="86" r="10" fill="#d4a353" />
                  </g>
                  {/* Animated Steam Puffs */}
                  {!dialAligned && (
                    <g opacity={0.4 + Math.sin(animPhase * 8) * 0.25}>
                      <circle cx="145" cy={52 - ((animPhase * 22) % 24)} r="7" fill="#e2e8f0" />
                      <circle cx="156" cy={44 - ((animPhase * 26) % 28)} r="5.5" fill="#cbd5e1" />
                    </g>
                  )}
                  {/* PSI Gauge Dial */}
                  <circle cx="182" cy="86" r="38" fill="#0f172a" stroke="#94a3b8" strokeWidth="3" />
                  <line
                    x1="182"
                    y1="86"
                    x2={182 + Math.cos(((dialValue - 50) * 2.4 - 90) * (Math.PI / 180)) * 28}
                    y2={86 + Math.sin(((dialValue - 50) * 2.4 - 90) * (Math.PI / 180)) * 28}
                    stroke={dialAligned ? '#10b981' : '#f59e0b'}
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  <circle cx="182" cy="86" r="4" fill="#d4a353" />
                </svg>
              )}
            </div>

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
                if (dialAligned) {
                  finish();
                } else {
                  soundEngine.playAlarm();
                }
              }}
              className={`w-full py-3 font-bold rounded-lg flex items-center justify-center gap-2 text-sm transition-colors ${
                dialAligned
                  ? 'bg-emerald-500 text-[#070b12] hover:bg-emerald-400'
                  : 'bg-[#d4a353] text-[#070b12] hover:bg-[#e5b86b]'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              {dialAligned
                ? language === 'ur'
                  ? 'Mukammal Karein'
                  : 'Lock Calibration'
                : language === 'ur'
                  ? `Range ke qareeb layein (±${tol}°)`
                  : `Align within ±${tol}° of target`}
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

            {/* Animated Laser Medbay Scanner Graphic */}
            <div className="h-32 sm:h-44 rounded-xl bg-[#070b12] border border-emerald-500/25 flex items-center justify-center overflow-hidden">
              <svg viewBox="0 0 260 150" className="w-full h-full">
                {/* Silhouette Head & Shoulders */}
                <circle cx="80" cy="48" r="18" fill="#0f2922" stroke="#10b981" strokeWidth="1.8" />
                <path d="M 46 128 Q 46 80 80 80 Q 114 80 114 128 Z" fill="#0f2922" stroke="#10b981" strokeWidth="1.8" />
                {/* Oscillating Horizontal Emerald Laser Beam */}
                <line
                  x1="34"
                  y1={28 + ((Math.sin(animPhase * 3.2) + 1) * 0.5) * 98}
                  x2="126"
                  y2={28 + ((Math.sin(animPhase * 3.2) + 1) * 0.5) * 98}
                  stroke="#34d399"
                  strokeWidth="3"
                />
                {/* ECG Heartbeat Trace */}
                <polyline
                  points="146,75 162,75 170,50 178,100 186,62 194,82 204,75 242,75"
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="2.5"
                  strokeDasharray="140"
                  strokeDashoffset={-animPhase * 90}
                />
                <text x="194" y="116" textAnchor="middle" fill="#34d399" fontSize="14" fontWeight="bold">
                  {scanProgress}%
                </text>
              </svg>
            </div>

            <div className="w-full h-3 bg-[#070b12] rounded-full overflow-hidden border border-white/10">
              <div
                className="h-full bg-emerald-500 transition-all duration-200"
                style={{ width: `${scanProgress}%` }}
              />
            </div>
            <button
              onClick={() => {
                soundEngine.playUiClick();
                const step = isEngineer ? 50 : 34;
                const next = Math.min(100, scanProgress + step);
                setScanProgress(next);
                if (next >= 100) window.setTimeout(finish, 260);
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
