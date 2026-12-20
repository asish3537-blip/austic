"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, Marker, LatLngBoundsLiteral } from "leaflet";
import "leaflet/dist/leaflet.css";
import { UiText, useUiLanguage } from "./ui-language";

type Point = { latitude: number; longitude: number };
type MapView = { map: LeafletMap; rider: Marker; dropoff: Marker };
const tiles = process.env.NEXT_PUBLIC_TRACKING_TILES || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const position = (point: Point): [number, number] => [point.latitude, point.longitude];

function fitMap(view: MapView) {
  const bounds = [view.rider, view.dropoff].map(marker => {
    const { lat, lng } = marker.getLatLng();
    return [lat, lng] as [number, number];
  }) as LatLngBoundsLiteral;
  if (view.map.hasLayer(view.dropoff)) view.map.fitBounds(bounds, { padding: [35, 45], maxZoom: 17 });
  else view.map.setView(view.rider.getLatLng(), 16);
}

export function LiveDeliveryMap({ rider, dropoff }: { rider: Point; dropoff: Point | null }) {
  const { t } = useUiLanguage();
  const canvas = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<MapView | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const latest = useRef({ rider, dropoff });
  useEffect(() => { latest.current = { rider, dropoff }; }, [rider, dropoff]);

  useEffect(() => {
    let disposed = false;
    let map: LeafletMap | undefined;
    void import("leaflet").then(L => {
      if (disposed || !canvas.current) return;
      const initial = latest.current;
      map = L.map(canvas.current, { zoomControl: false, scrollWheelZoom: false, minZoom: 8, maxZoom: 19 });
      L.tileLayer(tiles, { attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors', referrerPolicy: "origin" }).addTo(map);
      const rider = L.marker(position(initial.rider), { icon: L.divIcon({ className: "live-map-dot live-map-rider", iconSize: [18, 18] }) }).addTo(map);
      const dropoff = L.marker(position(initial.dropoff ?? initial.rider), { icon: L.divIcon({ className: "live-map-dot live-map-home", iconSize: [18, 18] }) });
      if (initial.dropoff) dropoff.addTo(map);
      const next = { map, rider, dropoff };
      fitMap(next);
      setView(next);
    }).catch(() => { if (!disposed) setUnavailable(true); });
    return () => { disposed = true; map?.remove(); };
  }, []);

  useEffect(() => {
    if (!view) return;
    view.rider.setLatLng(position(rider));
    if (dropoff) view.dropoff.setLatLng(position(dropoff)).addTo(view.map);
    else view.dropoff.remove();
  }, [rider, dropoff, view]);

  return <div className="live-delivery-map">
    <div className="live-delivery-map-canvas">
      <div className="live-delivery-map-surface" ref={canvas} role="region" aria-label={t("Live delivery map")}/>
      {view && <div className="live-map-zoom">
        <button type="button" aria-label={t("Zoom in")} onClick={() => view.map.zoomIn()}>+</button>
        <button type="button" aria-label={t("Zoom out")} onClick={() => view.map.zoomOut()}>−</button>
        <button type="button" onClick={() => fitMap(view)}><UiText text="Fit map"/></button>
      </div>}
    </div>
    {unavailable ? <small><UiText text="Map unavailable. Order updates are still available."/></small> : <div className="live-map-key">
      <span><i className="live-map-rider" aria-hidden="true"/><UiText text="Rider"/></span>
      {dropoff && <span><i className="live-map-home" aria-hidden="true"/><UiText text="Drop-off"/></span>}
    </div>}
  </div>;
}
