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
        viewBox="-30 -46 60 84"
        className="w-full h-full max-h-22"
        preserveAspectRatio="xMidYMid meet"
      >
        <path
          d={map.minimapOutlinePath}
          fill="#0f172a"
          stroke={map.badgeColor}
          strokeWidth="1.4"
        />
        {map.minimapRooms.map((rm, idx) => (
          <rect
            key={idx}
            x={rm.x}
            y={rm.y}
            width={rm.w}
            height={rm.h}
            rx={1}
            fill="#1e293b"
            stroke="#64748b"
            strokeWidth="0.6"
          />
        ))}
        {/* Emergency Bell */}
        <circle
          cx={map.emergencyBellPos.x}
          cy={map.emergencyBellPos.z}
          r="2.4"
          fill={map.badgeColor}
        />
        {/* Tasks */}
        {map.tasks.map((tk) => (
          <circle
            key={tk.id}
            cx={tk.x}
            cy={tk.z}
            r="1.4"
            fill={tk.type === 'fuel' ? '#ef4444' : '#38bdf8'}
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
        ? ['Grand Saloon & Table', 'Khula Samandari Deck', 'Twin Steam Engines']
        : ['Grand Saloon & Table', 'Open Ocean Promenade', 'Twin Steam Engines']
      : map.id === 'submersible'
        ? isUr
          ? ['Nuclear Reactor Core', 'Sonar & Torpedo Bow', 'Deep-Sea Pressurized Hull']
          : ['Nuclear Reactor Core', 'Sonar & Torpedo Bow', 'Deep-Sea Pressurized Hull']
        : isUr
          ? ['Toofani Qazzaq Masts', 'Top Khana (Cannons)', 'Sone ka Khazana Vault']
          : ['3 Towering Pirate Masts', 'Broadside Cannon Hold', 'Gold Treasure Vault'];

  return (
    <div className="p-3.5 rounded-xl bg-[#070b12] border border-white/12 flex flex-col sm:flex-row gap-4 items-center">
      {/* Blueprint Diagram */}
      <div
        className="w-full sm:w-44 h-36 rounded-lg border border-white/15 shrink-0 flex items-center justify-center relative overflow-hidden"
        style={{
          background: `radial-gradient(circle at 50% 30%, ${oceanHex}99 0%, #040913 92%)`,
        }}
      >
        {/* Ocean Grid Lines */}
        <svg viewBox="-32 -47 64 86" className="w-full h-full">
          <defs>
            <pattern id={`grid_${map.id}`} width="8" height="8" patternUnits="userSpaceOnUse">
              <path
                d="M 8 0 L 0 0 0 8"
                fill="none"
                stroke="rgba(148,163,184,0.12)"
                strokeWidth="0.4"
              />
            </pattern>
          </defs>
          <rect x="-32" y="-47" width="64" height="86" fill={`url(#grid_${map.id})`} />
          <path
            d={map.minimapOutlinePath}
            fill="#0d1729"
            stroke={map.badgeColor}
            strokeWidth="1.5"
          />
          {map.minimapRooms.map((rm, idx) => (
            <rect
              key={idx}
              x={rm.x}
              y={rm.y}
              width={rm.w}
              height={rm.h}
              rx={1.2}
              fill="#19253b"
              stroke="#475569"
              strokeWidth="0.65"
            />
          ))}
          {/* Vents */}
          {map.vents.map((v) => (
            <rect
              key={v.id}
              x={v.x - 1.2}
              y={v.z - 1.2}
              width="2.4"
              height="2.4"
              fill="#f59e0b"
              opacity="0.8"
            />
          ))}
          {/* Tasks */}
          {map.tasks.map((tk) => (
            <circle
              key={tk.id}
              cx={tk.x}
              cy={tk.z}
              r="1.6"
              fill={tk.type === 'fuel' ? '#ef4444' : '#38bdf8'}
              stroke="#070b12"
              strokeWidth="0.5"
            />
          ))}
          {/* Bell */}
          <circle
            cx={map.emergencyBellPos.x}
            cy={map.emergencyBellPos.z}
            r="2.6"
            fill={map.badgeColor}
            stroke="#ffffff"
            strokeWidth="0.6"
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
            {map.tasks.length} Tasks
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" />
            Fuel Bay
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
