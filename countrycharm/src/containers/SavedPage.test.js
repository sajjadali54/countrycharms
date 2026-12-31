import { render, screen } from '@testing-library/react';
import { AuthContext } from '../components/AuthContext';
import SavedPage from './SavedPage';

const post = { id: 4, title: 'Tea at dawn', body: 'Text', category: 'Food', country: 'India', city: '', name: 'Sam', image: '', rating: 4, commentCount: 1, createdAt: '2025-01-01' };
const renderWith = (posts, user = { alias: 'Traveler-1' }) => {
  global.fetch = jest.fn(async () => ({ ok: true, status: 200, json: async () => ({ posts }) }));
  render(<AuthContext.Provider value={{ user }}><SavedPage /></AuthContext.Provider>);
};

test('lists saved stories with their rating and comments', async () => {
  renderWith([post]);
  await screen.findByRole('link', { name: 'Tea at dawn' });
  screen.getByRole('img', { name: 'Rated 4 out of 5' });
  screen.getByText('comment');
});

test('explains an empty list, and sends guests to log in', async () => {
  renderWith([]);
  await screen.findByText(/Nothing saved yet/);
  renderWith([], null);
  await screen.findByText('Redirected to /login');
});
