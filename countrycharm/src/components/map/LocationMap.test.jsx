import { fireEvent, render, screen } from '@testing-library/react';
import LocationMap from './LocationMap';

const pins = [{ lat: 27.1, lng: 78, title: 'One' }, { lat: 27.2, lng: 78.1, title: 'Two <b>' }];

test('draws pins that can be chosen, and cleans up', () => {
  const onSelect = jest.fn();
  const { rerender, unmount } = render(<LocationMap pins={pins} onSelect={onSelect} label="Places" />);
  screen.getByRole('region', { name: 'Places' });
  screen.getByText('OpenStreetMap');
  fireEvent.click(screen.getByTitle('Two <b>'));
  expect(onSelect).toHaveBeenCalledWith(1);

  rerender(<LocationMap pins={pins} onSelect={onSelect} selectedIndex={1} label="Places" />);
  expect(screen.getByTitle('Two <b>').classList.contains('selected')).toBe(true);
  expect(screen.getByTitle('One').classList.contains('selected')).toBe(false);

  rerender(<LocationMap pins={[pins[0]]} onMove={() => {}} label="Places" />);
  expect(screen.queryByTitle('Two <b>')).toBeNull();
  expect(screen.getByTitle('One').classList.contains('leaflet-marker-draggable')).toBe(true);
  unmount();
});
