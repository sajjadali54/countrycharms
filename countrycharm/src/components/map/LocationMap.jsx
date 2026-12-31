import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './map.css';

const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const STREET_ZOOM = 16;

const pinIcon = L.divIcon({
  className: 'map-pin',
  html: '<svg viewBox="0 0 30 40"><path d="M15 0a15 15 0 0 0-15 15c0 11 15 25 15 25s15-14 15-25A15 15 0 0 0 15 0z"/><circle cx="15" cy="15" r="5.5"/></svg>',
  iconSize: [30, 40],
  iconAnchor: [15, 40],
});

// Shows one or more pins: [{ lat, lng, title }].
// onSelect(index) makes pins clickable, and onMove({ lat, lng }) makes them draggable.
function LocationMap({ pins, onSelect, onMove, label }) {
  const box = useRef(null);
  const map = useRef(null);
  const wasDragged = useRef(false);
  const handlers = useRef({});
  handlers.current = { onSelect, onMove };

  useEffect(() => {
    // Scrolling the page should not zoom the map by accident
    map.current = L.map(box.current, { scrollWheelZoom: false });
    L.tileLayer(TILES, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(map.current);
    return () => map.current.remove();
  }, []);

  const canSelect = Boolean(onSelect);
  const canMove = Boolean(onMove);
  const pinsKey = JSON.stringify(pins); // Changes only when a pin does, not on every render
  useEffect(() => {
    const shown = JSON.parse(pinsKey);
    const markers = shown.map(({ lat, lng, title }, index) => {
      const marker = L.marker([lat, lng], {
        icon: pinIcon,
        title,
        alt: title,
        interactive: canSelect || canMove,
        keyboard: canSelect,
        draggable: canMove,
      });
      if (canSelect) marker.on('click', () => handlers.current.onSelect(index));
      if (canMove) {
        marker.on('dragend', () => {
          const position = marker.getLatLng().wrap();
          wasDragged.current = true; // The map is already where the person wants it
          handlers.current.onMove({ lat: position.lat, lng: position.lng });
        });
      }
      return marker;
    });
    const group = L.featureGroup(markers).addTo(map.current);
    if (markers.length && !wasDragged.current) {
      map.current.fitBounds(group.getBounds(), { maxZoom: STREET_ZOOM, padding: [45, 45], animate: false });
    }
    wasDragged.current = false;
    return () => group.remove();
  }, [pinsKey, canSelect, canMove]);

  return <div ref={box} className="location-map" role="region" aria-label={label} />;
}

export default LocationMap;
