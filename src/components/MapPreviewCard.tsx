import React from 'react';
import { Anchor, Compass, Flame, Radio } from 'lucide-react';
import type { Language } from '../types/game';
import type { MapDefinition } from '../engine/shipLayout';

interface MapPreviewMiniProps {
  map: MapDefinition;
}

export const MapPreviewMiniSvg: React.FC<MapPreviewMiniProps> = ({ map }) => {
  const oceanHex = `#${map.oceanColor.toString(16).padStart(6, '0')}`;
  return (
    <div
      className="w-full h-24 rounded-md border border-white/10 overflow-hidden flex items-center justify-center relative"
      style={{
        background: `radial-gradient(circle at 50% 35%, ${oceanHex}88 0%, #050a14 90%)`,
      }}
    >
      <svg
        viewBox={map.minimapViewBox}
        className="w-full h-full max-h-22"
        preserveAspectRatio="xMidYMid meet"
      >
        <path
          d={map.minimapOutlinePath}
          fill="#0f172a"
          stroke={map.badgeColor}
          strokeWidth="2.1"
        />
        {map.minimapRooms.map((rm, idx) => (
          <rect
            key={idx}
            x={rm.x}
            y={rm.y}
            width={rm.w}
            height={rm.h}
            rx={1.5}
            fill="#1e293b"
            stroke="#64748b"
            strokeWidth="0.9"
          />
        ))}
        {/* Emergency Bell */}
        <circle
          cx={map.emergencyBellPos.x}
          cy={map.emergencyBellPos.z}
          r="3.2"
          fill={map.badgeColor}
        />
        {/* Tasks */}
        {map.tasks.map((tk) => (
          <circle
            key={tk.id}
            cx={tk.x}
            cy={tk.z}
            r="2.0"
            fill={tk.isCursedArtifact ? '#f59e0b' : tk.type === 'fuel' ? '#ef4444' : '#38bdf8'}
          />
        ))}
      </svg>
    </div>
  );
};

interface MapPreviewShowcaseProps {
  map: MapDefinition;
  language: Language;
  titleLabel: string;
}

export const MapPreviewShowcase: React.FC<MapPreviewShowcaseProps> = ({
  map,
  language,
  titleLabel,
}) => {
  const oceanHex = `#${map.oceanColor.toString(16).padStart(6, '0')}`;
  const isUr = language === 'ur';

  const highlights =
    map.id === 'sovereign'
      ? isUr
        ? ['Ballroom & Observation', 'Khula Promenade Loop', 'Twin Turbine Engine']
        : ['Ballroom & Veranda', 'Open Promenade Loops', 'Twin Turbine Engines']
      : map.id === 'submersible'
        ? isUr
          ? ['3 Parallel Tunnels', 'Torpedo Bow & Cryo', 'Nuclear Reactor Core']
          : ['Triple Pressure Spines', 'Torpedo Bow & Cryo', 'Nuclear Reactor Core']
        : map.id === 'island'
          ? isUr
            ? ['Smuggler Cove & Pier', 'Jungle Trail & Cave', 'Cliff Lighthouse']
            : ['Smuggler Cove & Beach', 'Jungle & Treasure Cave', 'Cliff Lighthouse']
          : isUr
            ? ['3 Toofani Masts', 'Broadside Top Deck', 'Brig & Rum Tavern']
            : ['3 Towering War Masts', 'Broadside Gun Decks', 'Iron Brig & Tavern'];

  return (
    <div className="p-3.5 rounded-xl bg-[#070b12] border border-white/12 flex flex-col sm:flex-row gap-4 items-center">
      {/* Blueprint Diagram */}
      <div
        className="w-full sm:w-44 h-36 rounded-lg border border-white/15 shrink-0 flex items-center justify-center relative overflow-hidden"
        style={{
          background: `radial-gradient(circle at 50% 30%, ${oceanHex}99 0%, #040913 92%)`,
        }}
      >
        <svg viewBox={map.minimapViewBox} className="w-full h-full">
          <defs>
            <pattern id={`grid_${map.id}`} width="12" height="12" patternUnits="userSpaceOnUse">
              <path
                d="M 12 0 L 0 0 0 12"
                fill="none"
                stroke="rgba(148,163,184,0.12)"
                strokeWidth="0.6"
              />
            </pattern>
          </defs>
          <rect x="-80" y="-100" width="160" height="200" fill={`url(#grid_${map.id})`} />
          <path
            d={map.minimapOutlinePath}
            fill="#0d1729"
            stroke={map.badgeColor}
            strokeWidth="2.2"
          />
          {map.minimapRooms.map((rm, idx) => (
            <rect
              key={idx}
              x={rm.x}
              y={rm.y}
              width={rm.w}
              height={rm.h}
              rx={1.5}
              fill="#19253b"
              stroke="#475569"
              strokeWidth="0.9"
            />
          ))}
          {/* Vents */}
          {map.vents.map((v) => (
            <rect
              key={v.id}
              x={v.x - 1.8}
              y={v.z - 1.8}
              width="3.6"
              height="3.6"
              fill="#f59e0b"
              opacity="0.85"
            />
          ))}
          {/* Tasks */}
          {map.tasks.map((tk) => (
            <circle
              key={tk.id}
              cx={tk.x}
              cy={tk.z}
              r="2.2"
              fill={tk.isCursedArtifact ? '#f59e0b' : tk.type === 'fuel' ? '#ef4444' : '#38bdf8'}
              stroke="#070b12"
              strokeWidth="0.6"
            />
          ))}
          {/* Bell */}
          <circle
            cx={map.emergencyBellPos.x}
            cy={map.emergencyBellPos.z}
            r="3.5"
            fill={map.badgeColor}
            stroke="#ffffff"
            strokeWidth="0.8"
          />
        </svg>
      </div>

      {/* Ship Deck Breakdown */}
      <div className="flex-1 min-w-0 space-y-2 text-left w-full">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-400">
            {titleLabel}
          </span>
          <span
            className="text-xs font-bold"
            style={{ color: map.badgeColor }}
          >
            {isUr ? map.nameUr : map.nameEn}
          </span>
        </div>
        <p className="text-xs text-slate-300 leading-relaxed">
          {isUr ? map.subtitleUr : map.subtitleEn}
        </p>
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {highlights.map((item, idx) => (
            <span
              key={idx}
              className="px-2 py-0.5 rounded bg-[#0e1726] border border-white/10 text-[11px] text-slate-200 flex items-center gap-1"
            >
              {idx === 0 ? (
                <Anchor className="w-3 h-3 text-[#d4a353]" />
              ) : idx === 1 ? (
                <Compass className="w-3 h-3 text-sky-400" />
              ) : (
                <Flame className="w-3 h-3 text-orange-400" />
              )}
              {item}
            </span>
          ))}
        </div>
        <div className="flex items-center gap-3 pt-1 text-[10px] text-slate-400">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-sky-400 inline-block" />
            {map.tasks.length} Stations
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" />
            Fuel & Sabotage
          </span>
          <span className="flex items-center gap-1">
            <Radio className="w-3 h-3 text-amber-400" />
            {map.vents.length} Vents
          </span>
        </div>
      </div>
    </div>
  );
};
