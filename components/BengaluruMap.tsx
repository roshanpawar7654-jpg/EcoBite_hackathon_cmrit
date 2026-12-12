"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export interface MapListingItem {
  id: string;
  title: string;
  discounted_price_inr: number;
  original_price_inr: number;
  discount_percent: number;
  distanceKm: number;
  pickup_window_end: string;
  quantity_available: number;
  vendor: {
    business_name: string;
    business_type: string;
    user: {
      location_lat: number;
      location_lng: number;
      address: string;
    };
  };
}

interface BengaluruMapProps {
  listings: MapListingItem[];
  userLocation: { lat: number; lng: number; label: string };
  onSelectListing: (listingId: string) => void;
}

export default function BengaluruMap({
  listings,
  userLocation,
  onSelectListing,
}: BengaluruMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [userLocation.lat, userLocation.lng],
      zoom: 12,
      scrollWheelZoom: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 18,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    map.setView([userLocation.lat, userLocation.lng], 12, { animate: true });

    // User location pin
    const userIcon = L.divIcon({
      className: "ecobite-pin",
      html: `<div style="width:18px;height:18px;border-radius:9999px;background:#E76F51;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></div>`,
      iconSize: [18, 18],
      iconAnchor: [9, 9],
    });
    L.marker([userLocation.lat, userLocation.lng], { icon: userIcon })
      .bindPopup(
        `<div style="font-size:12px;"><strong>Your Location</strong><br/>${userLocation.label}</div>`
      )
      .addTo(group);

    // Vendor listing pins
    for (const item of listings) {
      const lat = item.vendor.user.location_lat;
      const lng = item.vendor.user.location_lng;
      const pinIcon = L.divIcon({
        className: "ecobite-pin",
        html: `<div style="background:#1B4332;color:#fff;font-weight:800;font-size:11px;padding:4px 8px;border-radius:9999px;border:2px solid #D8F3DC;box-shadow:0 3px 10px rgba(0,0,0,0.28);white-space:nowrap;">-${item.discount_percent}% • ₹${item.discounted_price_inr}</div>`,
        iconSize: [86, 28],
        iconAnchor: [43, 14],
      });

      const endStr = new Date(item.pickup_window_end).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });

      const popupEl = document.createElement("div");
      popupEl.style.minWidth = "210px";
      popupEl.innerHTML = `
        <div style="font-family:sans-serif;">
          <div style="font-size:10px;font-weight:700;color:#2D6A4F;text-transform:uppercase;">${item.vendor.business_name}</div>
          <div style="font-size:13px;font-weight:700;color:#111827;margin:3px 0;">${item.title}</div>
          <div style="font-size:11px;color:#4B5563;margin-bottom:6px;">
            ${item.distanceKm} km away • Pickup by ${endStr} • ${item.quantity_available} left
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;margin-top:6px;">
            <span style="font-size:14px;font-weight:800;color:#1B4332;">₹${item.discounted_price_inr} <s style="font-size:11px;color:#9CA3AF;font-weight:500;">₹${item.original_price_inr}</s></span>
            <button data-reserve-id="${item.id}" style="background:#E76F51;color:#fff;border:none;border-radius:8px;padding:5px 10px;font-size:11px;font-weight:700;cursor:pointer;">Reserve</button>
          </div>
        </div>
      `;

      const btn = popupEl.querySelector("button[data-reserve-id]");
      if (btn) {
        btn.addEventListener("click", () => onSelectListing(item.id));
      }

      L.marker([lat, lng], { icon: pinIcon }).bindPopup(popupEl).addTo(group);
    }
  }, [listings, userLocation, onSelectListing]);

  return (
    <div className="relative rounded-2xl overflow-hidden border border-emerald-900/15 shadow-sm bg-emerald-50">
      <div ref={containerRef} className="w-full h-[460px] sm:h-[520px]" />
      <div className="absolute top-3 right-3 z-[400] bg-white/95 backdrop-blur px-3 py-1.5 rounded-xl shadow text-xs font-semibold text-[#1B4332] border border-emerald-100">
        {listings.length} Bengaluru Surplus Pins
      </div>
    </div>
  );
}
