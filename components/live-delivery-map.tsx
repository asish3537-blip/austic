"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, Marker, Polyline, LatLngBoundsLiteral, DivIcon } from "leaflet";
import {GoogleRoadMap} from "./google-road-map";
import {googleDirectionsEmbedUrl} from "@/lib/google-maps";
import { UiText, useUiLanguage } from "./ui-language";

type Point = { latitude: number; longitude: number };
type MapView = { map: LeafletMap; rider: Marker; dropoff: Marker; line: Polyline; riderIcon:DivIcon; makeMarker:(position:[number,number],icon:DivIcon)=>Marker };
const tiles = process.env.NEXT_PUBLIC_TRACKING_TILES || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const position = (point: Point): [number, number] => [point.latitude, point.longitude];

function fitMap(view: MapView) {
  const bounds = [view.rider, view.dropoff].filter((m):m is Marker=>!!m&&view.map.hasLayer(m)).map(marker => {
    const { lat, lng } = marker.getLatLng();
    return [lat, lng] as [number, number];
  }) as LatLngBoundsLiteral;
  if (bounds.length>1) view.map.fitBounds(bounds, { paddingTopLeft:[30,76],paddingBottomRight:[30,38], maxZoom: 17 });
  else if(bounds.length) view.map.setView(bounds[0], 16);
}

export function LiveDeliveryMap({ rider, dropoff, destinationLabel = "Drop-off" }: ({rider:Point;dropoff:Point|null}|{rider:null;dropoff:Point}) & {destinationLabel?:string}) {
  const { t } = useUiLanguage();
  const canvas = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<MapView | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [expanded,setExpanded]=useState(false);
  const [roadChoice,setRoadChoice]=useState<{destination:string;mode:"embed"|"traffic"}|null>(null);
  const jsKey=process.env.NEXT_PUBLIC_GOOGLE_MAPS_JS_API_KEY?.trim();
  const roadUrl=rider&&dropoff?googleDirectionsEmbedUrl(dropoff,rider,process.env.NEXT_PUBLIC_GOOGLE_MAPS_EMBED_API_KEY):null;
  const destinationKey=dropoff?dropoff.latitude+","+dropoff.longitude:"";
  const canRoad=!!(rider&&dropoff&&(jsKey||roadUrl));
  const roadMode=canRoad&&roadChoice?.destination===destinationKey?roadChoice.mode:null;
  const usingRoad=!!roadMode;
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
      const riderIcon=L.divIcon({ className: "live-map-dot live-map-rider", iconSize: [18, 18] });
      const makeMarker=(p:[number,number],icon:DivIcon)=>L.marker(p,{icon});
      const rider=makeMarker(position(initial.rider??initial.dropoff!),riderIcon);
      if(initial.rider)rider.addTo(map);
      const dropoff = L.marker(position(initial.dropoff ?? initial.rider!), { icon: L.divIcon({ className: "live-map-dot live-map-home", iconSize: [18, 18] }) });
      if (initial.dropoff) dropoff.addTo(map);
      const line = L.polyline(initial.dropoff && initial.rider ? [position(initial.rider), position(initial.dropoff)] : [], { color: "#ac3634", weight: 3, dashArray: "6 8" }).addTo(map);
      const next = { map, rider, dropoff, line, riderIcon, makeMarker };
      fitMap(next);
      setView(next);
    }).catch(() => { if (!disposed) setUnavailable(true); });
    return () => { disposed = true; map?.remove(); };
  }, []);

  useEffect(() => {
    if (!view||usingRoad) return;
    if(rider)view.rider.setLatLng(position(rider)).addTo(view.map);else view.rider.remove();
    if (dropoff) view.dropoff.setLatLng(position(dropoff)).addTo(view.map);
    else view.dropoff.remove();
    view.line.setLatLngs(dropoff && rider ? [position(rider), position(dropoff)] : []);
    const bounds=view.map.getBounds();
    if((rider&&!bounds.contains(view.rider.getLatLng()))||(dropoff&&!bounds.contains(view.dropoff.getLatLng())))fitMap(view);
  }, [rider, dropoff, view,usingRoad]);

  useEffect(()=>{
    if(!view||!canvas.current)return;
    const node=canvas.current;
    const observer=new ResizeObserver(()=>{if(node.clientWidth>0&&node.clientHeight>0){view.map.invalidateSize({pan:false});fitMap(view);}});
    observer.observe(node);
    return()=>observer.disconnect();
  },[view]);
  return <div className="live-delivery-map">
    {!usingRoad&&<button type="button" className="button button-quiet live-map-expand" aria-expanded={expanded} onClick={()=>setExpanded(value=>!value)}><UiText text={expanded?"Collapse map":"Expand map"}/></button>}
    {usingRoad?<button type="button" className="button button-quiet" onClick={()=>setRoadChoice(null)}><UiText text="Show live pins"/></button>:<>
      {roadUrl&&<button type="button" className="button button-quiet" onClick={()=>setRoadChoice({destination:destinationKey,mode:"embed"})}><UiText text="Show Google road route and ETA"/></button>}
      {canRoad&&jsKey&&<button type="button" className="button button-quiet" onClick={()=>setRoadChoice({destination:destinationKey,mode:"traffic"})}><UiText text="Traffic-aware live ETA"/></button>}
    </>}
    {canRoad&&!usingRoad&&<small><UiText text="Road directions share the two displayed pins with Google Maps. Travel time is an estimate."/></small>}
    {roadMode==="traffic"&&jsKey&&rider&&dropoff&&<GoogleRoadMap key={dropoff.latitude+","+dropoff.longitude} rider={rider} destination={dropoff} destinationLabel={destinationLabel} apiKey={jsKey}/>}
    {roadMode==="embed"&&roadUrl&&<div className="live-google-road"><iframe src={roadUrl} title={t("Google Maps road route and estimated travel time")} referrerPolicy="strict-origin-when-cross-origin" allowFullScreen loading="lazy"/><small><UiText text="Road directions share the two displayed pins with Google Maps. Travel time is an estimate."/></small></div>}
    <div hidden={usingRoad} className={"live-delivery-map-canvas"+(expanded?" live-map-expanded":"")} style={{position:"relative",minHeight:230,width:"100%",isolation:"isolate"}}>
      <div className="live-delivery-map-surface" style={{height:"100%",width:"100%"}} ref={canvas} role="region" aria-label={t(rider?"Live delivery map":destinationLabel)}/>
      {view && <div className="live-map-zoom">
        <button type="button" aria-label={t("Zoom in")} onClick={() => view.map.zoomIn()}>+</button>
        <button type="button" aria-label={t("Zoom out")} onClick={() => view.map.zoomOut()}>−</button>
        <button type="button" onClick={() => fitMap(view)}><UiText text="Fit map"/></button>
      </div>}
    </div>
    {!usingRoad&&(unavailable ? <small><UiText text="Map unavailable. Order updates are still available."/></small> : <div className="live-map-key">
      {rider&&<span><i className="live-map-rider" aria-hidden="true"/><UiText text="Rider"/></span>}
      {dropoff && <span><i className="live-map-home" aria-hidden="true"/><UiText text={destinationLabel}/></span>}
    </div>)}
  </div>;
}
