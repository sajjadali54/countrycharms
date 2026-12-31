import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { mockNavigate } from 'react-router-dom';
import { AuthContext } from '../components/AuthContext';
import SharePage from './SharePage';

// Leaflet has its own test
jest.mock('../components/map/LocationMap', () => ({ label, pins, onMove }) => (
  <button type="button" onClick={() => onMove?.({ lat: 1, lng: 2 })}>{label}: {pins.length}</button>
));

// The test browser has no object URLs
URL.revokeObjectURL = () => {};

const reply = (data, status = 200) => ({ ok: status < 400, status, json: async () => data });
const post = { id: 1, title: 'My weekend', body: 'x'.repeat(60), category: 'Food', country: 'Pakistan', city: 'Hyderabad', name: 'Sam', image: '/uploads/a.png', images: ['/uploads/a.png', '/uploads/b.png'], rating: 3, isMine: true, createdAt: '2025-01-01' };
const renderAs = (user, page) => render(<AuthContext.Provider value={{ user }}>{page}</AuthContext.Provider>);
const type = (label, name, value) => fireEvent.change(screen.getByLabelText(label), { target: { name, value } });

beforeEach(() => {
  window.scrollTo = jest.fn();
  mockNavigate.mockClear();
  sessionStorage.clear();
});

const place = {
  properties: { osm_key: 'tourism', osm_value: 'hotel', osm_type: 'W', osm_id: 1, name: 'Bryggen', city: 'Bergen', state: 'Vestland', country: 'Norway' },
  geometry: { coordinates: [5.32, 60.39] },
};

test('a guest is warned, then publishes with a place picked from the map suggestions', async () => {
  let sent;
  global.fetch = jest.fn(async (url, { body }) => {
    if (url.startsWith('https://photon')) return reply({ features: [place] });
    sent = body;
    return reply({ id: 7, title: body.get('title') }, 201);
  });
  renderAs(null, <SharePage />);
  screen.getByText(/Nobody can edit or delete a guest post later/);
  type('Where was it?', 'address', 'brygg');
  fireEvent.click(await screen.findByText('Bryggen'));
  expect(fetch.mock.calls[0][0]).toContain('q=brygg&');
  expect(screen.getByLabelText('Country').value).toBe('Norway');
  expect(screen.getByRole('button', { name: 'Hotel' }).getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByLabelText('Where was it?').value).toBe('Bryggen');
  expect(screen.getByLabelText('City (Optional)').value).toBe('Bergen');
  fireEvent.click(await screen.findByText('Chosen location: 1')); // Drags the pin
  type('Your Name (Optional)', 'name', 'Sam');
  screen.getByText('Draft saved in this tab');

  fireEvent.click(screen.getByText('Publish'));
  await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('1 star')));
  screen.getByText('Please write at least 20 characters');
  expect(sent).toBeUndefined();
  fireEvent.click(screen.getByLabelText('4 stars'));
  fireEvent.click(screen.getByText('No'));

  type('Your review', 'desc', 'Great tea, slow service.');
  fireEvent.click(screen.getByText('Publish'));
  await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/posts/7', { replace: true }));
  expect([sent.get('title'), sent.get('body'), sent.get('name')]).toEqual(['', 'Great tea, slow service.', 'Sam']);
  expect(sent.get('city')).toBe('Bergen');
  expect(sent.get('address')).toBe('Bryggen');
  expect([sent.get('lat'), sent.get('lng')]).toEqual(['1', '2']);
  expect([sent.get('rating'), sent.get('wouldReturn')]).toEqual(['4', 'false']);
  expect(sessionStorage.getItem('addPostDraft')).toBeNull();
});

test('typing an address without choosing a place is fine', async () => {
  global.fetch = jest.fn(async () => {
    throw new TypeError('offline');
  });
  renderAs(null, <SharePage />);
  type('Where was it?', 'address', 'The blue door');
  await screen.findByText(/You can still type the address/);

  global.fetch = jest.fn(async () => reply({ features: [place] }));
  type('Where was it?', 'address', 'The blue doors');
  fireEvent.click(await screen.findByText('None of these, keep what I typed'));
  expect(screen.queryByText('Bryggen')).toBeNull();
  expect(screen.getByLabelText('Where was it?').value).toBe('The blue doors');

  fireEvent.click(screen.getByText('Publish'));
  await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Country')));
  type('Country', 'country', 'Norway');
  expect(screen.getByLabelText('Where was it?').value).toBe('The blue doors');
});

test('fills in the location of the device when asked', async () => {
  global.fetch = jest.fn(async () => reply({ features: [place] }));
  const getCurrentPosition = jest.fn((onSuccess, onError) => onError(new Error('denied')));
  Object.defineProperty(navigator, 'geolocation', { value: { getCurrentPosition }, configurable: true });
  renderAs(null, <SharePage />);
  expect(getCurrentPosition).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Use my location'));
  await screen.findByText(/We could not get your location/);

  getCurrentPosition.mockImplementation((onSuccess) => onSuccess({ coords: { latitude: 60.4, longitude: 5.3 } }));
  fireEvent.click(screen.getByText('Use my location'));
  await screen.findByText('Chosen location: 1');
  expect(screen.getByLabelText('Country').value).toBe('Norway');
  expect(screen.getByLabelText('City (Optional)').value).toBe('Bergen');
  expect(screen.getByLabelText('Where was it?').value).toBe('Bryggen');
});

test('an owner edits a post', async () => {
  let sent;
  global.fetch = jest.fn(async (url, { method, body }) => {
    if (method !== 'PUT') return reply({ post });
    sent = body;
    return reply({ post });
  });
  renderAs({ alias: 'Traveler-5' }, <SharePage isEdit />);
  expect((await screen.findByLabelText('Title (Optional)')).value).toBe('My weekend');
  type('Title (Optional)', 'title', 'My long weekend');
  fireEvent.click(screen.getByLabelText('Remove photo 1'));
  fireEvent.click(screen.getByText('Save Changes'));
  await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/posts/1', { replace: true }));
  expect(sent.get('title')).toBe('My long weekend');
  expect(screen.queryByLabelText('Your Name (Optional)')).toBeNull();
  expect(sent.get('keepImages')).toBe('["/uploads/b.png"]');
  expect(sessionStorage.getItem('addPostDraft')).toBeNull();
});

test('other people cannot open the edit form', async () => {
  global.fetch = jest.fn(async () => reply({ post: { ...post, isMine: false } }));
  renderAs({ alias: 'Traveler-6' }, <SharePage isEdit />);
  await screen.findByText('Only the person who wrote this can edit it.');
  expect(screen.queryByLabelText('Title (Optional)')).toBeNull();
});
