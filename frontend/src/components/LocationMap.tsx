"use client";

import { useEffect } from "react";
import L from "leaflet";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";

const pin = L.divIcon({ className: "cosmic-map-pin", html: "<span></span>", iconSize: [24, 24], iconAnchor: [12, 22] });

function MapEvents({ latitude, longitude, onPick }: {
  latitude: number | null; longitude: number | null; onPick?: (lat: number, lon: number) => void;
}) {
  const map = useMapEvents({ click(e) { onPick?.(e.latlng.lat, e.latlng.lng); } });
  useEffect(() => {
    if (latitude != null && longitude != null) {
      map.setView([latitude, longitude], Math.max(map.getZoom(), 10), { animate: true });
    }
  }, [map, latitude, longitude]);
  return latitude != null && longitude != null ? <Marker position={[latitude, longitude]} icon={pin} draggable={Boolean(onPick)}
    eventHandlers={{ dragend(e) { const p = (e.target as L.Marker).getLatLng(); onPick?.(p.lat, p.lng); } }}/> : null;
}

export default function LocationMap(props: {
  latitude: number | null; longitude: number | null; onPick?: (lat: number, lon: number) => void;
}) {
  const center: [number, number] = props.latitude != null && props.longitude != null
    ? [props.latitude, props.longitude] : [20, 0];
  return <MapContainer center={center} zoom={props.latitude == null ? 2 : 10} className="interactive-location-map"
    scrollWheelZoom={false} minZoom={2}>
    <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'/>
    <MapEvents {...props}/>
  </MapContainer>;
}
