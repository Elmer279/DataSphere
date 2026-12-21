/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { MapPin, ExternalLink, ZoomIn, ZoomOut, RotateCcw, Navigation } from 'lucide-react';
import { Partner } from '../types';

// Comprehensive dictionary of coordinates across Tarlac City barangays and landmarks
const TARLAC_BARANGAY_COORDS: Record<string, { lat: number; lng: number; label: string }> = {
  "san miguel": { lat: 15.4328, lng: 120.5965, label: "San Miguel" },
  "san rafael": { lat: 15.4599, lng: 120.5972, label: "San Rafael" },
  "san vicente": { lat: 15.4745, lng: 120.5852, label: "San Vicente" },
  "matatalaib": { lat: 15.4938, lng: 120.6053, label: "Matatalaib" },
  "san nicolas": { lat: 15.4938, lng: 120.5955, label: "San Nicolas" },
  "san roque": { lat: 15.4812, lng: 120.5926, label: "San Roque" },
  "san sebastian": { lat: 15.4721, lng: 120.5964, label: "San Sebastian" },
  "san jose": { lat: 15.4893, lng: 120.6507, label: "San Jose" },
  "san isidro": { lat: 15.4964, lng: 120.5877, label: "San Isidro" },
  "san francisco": { lat: 15.4254, lng: 120.5969, label: "San Francisco" },
  "san carlos": { lat: 15.4088, lng: 120.5774, label: "San Carlos" },
  "san manuel": { lat: 15.4912, lng: 120.6678, label: "San Manuel" },
  "san pascual": { lat: 15.5093, lng: 120.6673, label: "San Pascual" },
  "san pablo": { lat: 15.4760, lng: 120.5748, label: "San Pablo" },
  "san luis": { lat: 15.4701, lng: 120.5705, label: "San Luis" },
  "san juan bautista": { lat: 15.4865, lng: 120.5994, label: "San Juan Bautista" },
  "san juan de mata": { lat: 15.5350, lng: 120.5289, label: "San Juan de Mata" },
  "san jose de urquico": { lat: 15.4592, lng: 120.5696, label: "San Jose de Urquico" },
  "poblacion": { lat: 15.4896, lng: 120.5907, label: "Poblacion" },
  "mabini": { lat: 15.4895, lng: 120.5886, label: "Mabini" },
  "ligtasan": { lat: 15.4858, lng: 120.5917, label: "Ligtasan" },
  "tibag": { lat: 15.4926, lng: 120.5688, label: "Tibag" },
  "tibagan": { lat: 15.4703, lng: 120.5428, label: "Tibagan" },
  "maliwalo": { lat: 15.4822, lng: 120.6180, label: "Maliwalo" },
  "cut cut": { lat: 15.4864, lng: 120.5880, label: "Cut-cut" },
  "central": { lat: 15.4331, lng: 120.6483, label: "Central" },
  "baras-baras": { lat: 15.5194, lng: 120.5647, label: "Baras-baras" },
  "balanti": { lat: 15.4522, lng: 120.5460, label: "Balanti" },
  "balete": { lat: 15.4423, lng: 120.6300, label: "Balete" },
  "amucao": { lat: 15.4190, lng: 120.5900, label: "Amucao" },
  "armenia": { lat: 15.4410, lng: 120.5780, label: "Armenia" },
  "aguso": { lat: 15.5170, lng: 120.5980, label: "Aguso" },
  "alvindia": { lat: 15.5020, lng: 120.5810, label: "Alvindia" },
  "sapang maragul": { lat: 15.5098, lng: 120.5448, label: "Sapang Maragul" },
  "sapang tagalog": { lat: 15.4204, lng: 120.6047, label: "Sapang Tagalog" },
  "suizo": { lat: 15.4641, lng: 120.6073, label: "Suizo" },
  "trinidad": { lat: 15.5098, lng: 120.6303, label: "Trinidad" },
  "tariji": { lat: 15.5212, lng: 120.6089, label: "Tariji" },
  "ungot": { lat: 15.4602, lng: 120.6148, label: "Ungot" },
  "santa cruz": { lat: 15.5439, lng: 120.5959, label: "Santa Cruz" },
  "santa maria": { lat: 15.5507, lng: 120.5777, label: "Santa Maria" },
  "sto. cristo": { lat: 15.4874, lng: 120.5932, label: "Sto. Cristo" },
  "santo cristo": { lat: 15.4874, lng: 120.5932, label: "Sto. Cristo" },
  "sto. domingo": { lat: 15.5392, lng: 120.5148, label: "Sto. Domingo" },
  "santo domingo": { lat: 15.5392, lng: 120.5148, label: "Sto. Domingo" },
  "sto. nino": { lat: 15.5469, lng: 120.5704, label: "Sto. Niño" },
  "santo nino": { lat: 15.5469, lng: 120.5704, label: "Sto. Niño" }
};

interface PartnerMiniMapProps {
  partner: Partner;
  className?: string;
  style?: React.CSSProperties;
}

export const PartnerMiniMap: React.FC<PartnerMiniMapProps> = ({ partner, className = '', style }) => {
  // Dynamic zoom delta state allowing user to zoom in/out interactively
  const [zoomDelta, setZoomDelta] = useState<number>(0.0075);

  // Resolve geographic coordinates automatically from registered address or partner.lat/lng
  const { lat, lng, locationLabel } = useMemo(() => {
    if (partner.lat && partner.lng) {
      return { 
        lat: partner.lat, 
        lng: partner.lng, 
        locationLabel: partner.address?.split(',')[0]?.trim() || "Tarlac City" 
      };
    }

    const addrLower = (partner.address || '').toLowerCase().trim();
    for (const [key, val] of Object.entries(TARLAC_BARANGAY_COORDS)) {
      if (addrLower.includes(key)) {
        return { lat: val.lat, lng: val.lng, locationLabel: val.label };
      }
    }

    // Default to Tarlac City Center coordinates
    return { lat: 15.4862, lng: 120.5895, locationLabel: "Tarlac City" };
  }, [partner.lat, partner.lng, partner.address]);

  // Reset zoom delta when partner address changes
  useEffect(() => {
    setZoomDelta(0.0075);
  }, [partner.address, partner.lat, partner.lng]);

  // Bounding box for OpenStreetMap interactive embed centered on partner
  const mapSrc = `https://www.openstreetmap.org/export/embed.html?bbox=${(lng - zoomDelta).toFixed(6)}%2C${(lat - zoomDelta * 0.75).toFixed(6)}%2C${(lng + zoomDelta).toFixed(6)}%2C${(lat + zoomDelta * 0.75).toFixed(6)}&layer=mapnik&marker=${lat.toFixed(6)}%2C${lng.toFixed(6)}`;
  const externalMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${partner.organizationName}, ${partner.address || 'Tarlac City'}`)}`;

  const handleZoomIn = (e: React.MouseEvent) => {
    e.stopPropagation();
    setZoomDelta(prev => Math.max(0.0015, prev * 0.55));
  };

  const handleZoomOut = (e: React.MouseEvent) => {
    e.stopPropagation();
    setZoomDelta(prev => Math.min(0.045, prev * 1.6));
  };

  const handleResetZoom = (e: React.MouseEvent) => {
    e.stopPropagation();
    setZoomDelta(0.0075);
  };

  return (
    <div 
      style={{ 
        width: '100%', 
        height: '3.1cm', 
        minHeight: '3cm',
        maxHeight: '3.1cm',
        ...style
      }}
      className={`relative rounded-xl overflow-hidden border border-sky-400/50 shadow-md bg-slate-950 select-none group ${className}`}
      title={`Interactive Map: ${partner.organizationName} (${partner.address || locationLabel})`}
    >
      {/* Interactive Map Iframe with accurate location marker */}
      <iframe
        key={`map-frame-${partner.recordId || partner.id}-${zoomDelta}`}
        title={`Location Map - ${partner.organizationName}`}
        src={mapSrc}
        className="w-full h-full border-0 pointer-events-auto"
        loading="lazy"
        tabIndex={-1}
      />

      {/* Top Location Pill */}
      <div className="absolute top-1 left-1.5 right-1.5 pointer-events-none flex items-center justify-between gap-1 z-20">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[6.5pt] font-extrabold uppercase tracking-tight bg-[#002B6D]/95 text-white backdrop-blur-xs border border-white/20 shadow-xs truncate max-w-[70%]">
          <MapPin className="w-2.5 h-2.5 text-rose-400 shrink-0" />
          <span className="truncate">{locationLabel} ({partner.address || 'Tarlac City'})</span>
        </span>
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[5.5pt] font-mono font-bold bg-emerald-950/80 text-emerald-300 border border-emerald-500/30">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          GEO-ACTIVE
        </span>
      </div>

      {/* Map Interactive Zoom & Navigation Controls */}
      <div className="absolute right-1.5 bottom-1.5 z-20 flex items-center gap-1">
        <div className="flex items-center bg-slate-900/90 backdrop-blur-xs border border-sky-400/40 rounded-md overflow-hidden shadow-sm">
          <button
            type="button"
            onClick={handleZoomIn}
            className="p-1 hover:bg-[#002B6D] text-sky-200 hover:text-white transition cursor-pointer"
            title="Zoom in on partner location"
            aria-label="Zoom In"
          >
            <ZoomIn className="w-3 h-3" />
          </button>
          <div className="w-[1px] h-3 bg-sky-800/60" />
          <button
            type="button"
            onClick={handleZoomOut}
            className="p-1 hover:bg-[#002B6D] text-sky-200 hover:text-white transition cursor-pointer"
            title="Zoom out"
            aria-label="Zoom Out"
          >
            <ZoomOut className="w-3 h-3" />
          </button>
          <div className="w-[1px] h-3 bg-sky-800/60" />
          <button
            type="button"
            onClick={handleResetZoom}
            className="p-1 hover:bg-[#002B6D] text-sky-200 hover:text-white transition cursor-pointer"
            title="Reset map view"
            aria-label="Reset View"
          >
            <RotateCcw className="w-2.5 h-2.5" />
          </button>
        </div>

        {/* Live Directions Link */}
        <a
          href={externalMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 px-1.5 py-1 rounded-md text-[6pt] font-black uppercase tracking-wider bg-[#002B6D]/95 hover:bg-sky-700 text-amber-300 hover:text-white border border-sky-400/40 shadow-sm transition-all cursor-pointer backdrop-blur-xs active:scale-95"
          title="Open live directions in Google Maps"
        >
          <Navigation className="w-2.5 h-2.5 shrink-0 text-emerald-400" />
          <span>Directions</span>
          <ExternalLink className="w-2 h-2 shrink-0 opacity-70" />
        </a>
      </div>
    </div>
  );
};
