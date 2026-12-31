import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Button, Form } from 'react-bootstrap';
import { Crosshair } from 'react-bootstrap-icons';
import { getPlaceAt, searchPlaces } from '../../data/places';
import './map.css';

// The map library is downloaded only when a map is needed
const LocationMap = lazy(() => import('./LocationMap'));

const MIN_LENGTH = 3;
const PAUSE = 400;

const getDevicePosition = () =>
  new Promise((resolve, reject) => {
    if (!navigator.geolocation) reject(new Error('Not supported'));
    else navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 10000 });
  });

// An address input that suggests places on a map. Picking one is optional.
function AddressField({ address, city, country, location, error, onChange, onPick, onMove, onRemovePin }) {
  const [isSearching, setIsSearching] = useState(false);
  const [places, setPlaces] = useState([]);
  const [message, setMessage] = useState('');
  const [isLocating, setIsLocating] = useState(false);

  useEffect(() => {
    setMessage('');
    if (!isSearching || address.trim().length < MIN_LENGTH) {
      setPlaces([]);
      return undefined;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const found = await searchPlaces({ address: address.trim(), city, country }, controller.signal);
        if (controller.signal.aborted) return;
        setPlaces(found);
        setMessage(found.length ? '' : 'Not found on the map. You can keep the address as you typed it.');
      } catch {
        if (controller.signal.aborted) return;
        setPlaces([]);
        setMessage('Map suggestions are not available right now. You can still type the address.');
      }
    }, PAUSE);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [isSearching, address, city, country]);

  const handleChange = (e) => {
    setIsSearching(true);
    onChange(e);
  };

  const handlePick = (place) => {
    setIsSearching(false);
    onPick(place);
  };

  // Runs only when someone asks for it; the browser then asks for permission too
  const handleLocate = async () => {
    setIsSearching(false);
    setIsLocating(true);
    setMessage('');
    try {
      const { coords } = await getDevicePosition();
      const here = { lat: coords.latitude, lng: coords.longitude };
      // Without the address search, the pin alone is still useful
      onPick(await getPlaceAt(here).catch(() => ({ address, location: here })));
    } catch {
      setMessage('We could not get your location. Allow it in your browser, or type the address.');
    }
    setIsLocating(false);
  };

  const hasOptions = !location && places.length > 0;
  const pins = location
    ? [{ ...location, title: address }]
    : places.map((place) => ({ ...place.location, title: `${place.address}, ${place.area}` }));

  return (
    <>
      <Form.Group controlId="postAddress">
        <div className="d-flex justify-content-between align-items-baseline gap-2">
          <Form.Label>Address or Place Name (Optional)</Form.Label>
          <Button variant="link" size="sm" className="flex-shrink-0 p-0" onClick={handleLocate} disabled={isLocating}>
            <Crosshair size={13} aria-hidden="true" /> {isLocating ? 'Locating...' : 'Use my location'}
          </Button>
        </div>
        <Form.Control
          name="address"
          value={address}
          onChange={handleChange}
          placeholder="A street, landmark, hotel or restaurant"
          autoComplete="off"
          maxLength={160}
          isInvalid={!!error}
          aria-describedby="addressHelp"
        />
        <Form.Control.Feedback type="invalid">{error}</Form.Control.Feedback>
        <Form.Text id="addressHelp">
          To find it on the map, your location details are sent to Photon, an OpenStreetMap search service.
        </Form.Text>
      </Form.Group>

      <div aria-live="polite">
        {hasOptions && <p className="mt-2 mb-0 small fw-semibold">Is it one of these? Choose from the list or the map.</p>}
        {message && <p className="text-muted small mt-2 mb-0">{message}</p>}
      </div>

      {hasOptions && (
        <>
          <ul className="place-options">
            {places.map((place) => (
              <li key={place.id}>
                <button type="button" onClick={() => handlePick(place)}>
                  {place.address}
                  <small>{place.area}</small>
                </button>
              </li>
            ))}
          </ul>
          <Button variant="link" size="sm" className="px-0 mb-2" onClick={() => setIsSearching(false)}>
            None of these, keep what I typed
          </Button>
        </>
      )}

      {pins.length > 0 && (
        <div className={location ? 'mt-2' : ''}>
          <Suspense fallback={<div className="location-map" />}>
            <LocationMap
              pins={pins}
              label={location ? 'Chosen location' : 'Suggested locations'}
              onSelect={location ? undefined : (index) => handlePick(places[index])}
              onMove={location ? onMove : undefined}
            />
          </Suspense>
        </div>
      )}
      {location && (
        <p className="small text-muted mt-2 mb-0">
          Drag the pin to the exact spot.{' '}
          <Button variant="link" size="sm" className="p-0 align-baseline" onClick={onRemovePin}>Remove pin</Button>
        </p>
      )}
    </>
  );
}

export default AddressField;
