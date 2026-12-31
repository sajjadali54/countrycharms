import { fireEvent, render, screen } from '@testing-library/react';
import MapPage, { groupBySpot } from './MapPage';

// Leaflet has its own test
jest.mock('../components/map/LocationMap', () => ({ pins, onSelect, selectedIndex }) => (
  <ul>
    {pins.map((pin, index) => (
      <li key={pin.title}>
        <button type="button" aria-pressed={index === selectedIndex} onClick={() => onSelect(index)}>{pin.title}</button>
      </li>
    ))}
  </ul>
));

const post = { id: 1, title: 'Garden at dusk', category: 'Place', country: 'India', city: 'Agra', address: 'Mehtab Bagh', image: '', rating: 5, location: { lat: 27.18, lng: 78.04 } };
const posts = [post, { ...post, id: 2, title: 'Same garden' }, { ...post, id: 3, title: 'Tea house', city: 'Delhi', location: { lat: 28.65, lng: 77.23 } }];
const answerWith = (found) => {
  global.fetch = jest.fn(async () => ({ ok: true, status: 200, json: async () => ({ posts: found }) }));
};

beforeEach(() => {
  window.scrollTo = jest.fn();
});

test('stories at the same spot share a pin', () => {
  expect(groupBySpot(posts).map(({ title }) => title)).toEqual(['2 stories in Agra, India', 'Tea house']);
});

test('a pin opens its stories, and categories filter the map', async () => {
  answerWith(posts);
  render(<MapPage />);
  fireEvent.click(await screen.findByRole('button', { name: '2 stories in Agra, India' }));
  expect(screen.getByRole('link', { name: 'Same garden' }).getAttribute('href')).toBe('/posts/2');
  screen.getByRole('link', { name: 'Garden at dusk' });
  fireEvent.click(screen.getByLabelText('Close'));
  expect(screen.queryByRole('link', { name: 'Same garden' })).toBeNull();

  answerWith([]);
  fireEvent.click(screen.getByText('Food'));
  await screen.findByText(/No stories with a pin here yet/);
  expect(fetch.mock.calls[0][0]).toContain('/posts/map?category=Food');
  expect(screen.getByRole('link', { name: 'List' }).getAttribute('href')).toBe('/?category=Food');
});
