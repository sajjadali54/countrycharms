import { fireEvent, render, screen } from '@testing-library/react';
import { AuthContext } from '../components/AuthContext';
import Moderation from './Moderation';

const post = { id: 7, title: 'Hidden waterfall', body: 'Text', category: 'Place', country: 'India', name: 'Sam', email: 'sam@example.com', status: 'pending', moderationHistory: [], createdAt: '2025-01-01' };
const reply = (data) => ({ ok: true, status: 200, json: async () => data });
const queue = (posts) => ({ posts, count: posts.length, counts: { pending: posts.length, approved: 0, rejected: 0, changes_requested: 0, disputed: 0 } });

const renderAs = (user) =>
  render(<AuthContext.Provider value={{ user, setUser: () => {} }}><Moderation /></AuthContext.Provider>);

test('only moderators get in', () => {
  global.fetch = jest.fn();
  const { unmount } = renderAs(null);
  screen.getByText('Redirected to /login');
  unmount();
  renderAs({ alias: 'Traveler-1', role: 'user' });
  screen.getByText('Your account does not have access to moderation.');
  expect(fetch).not.toHaveBeenCalled();
});

test('a moderator must explain a rejection, and can approve a post', async () => {
  let pending = [post];
  let review;
  global.fetch = jest.fn(async (url, { method, body }) => {
    if (method === 'PATCH') {
      review = { url, body: JSON.parse(body) };
      pending = [];
      return reply({ id: 7, status: 'approved' });
    }
    return reply(queue(pending));
  });
  renderAs({ alias: 'Traveler-2', role: 'moderator' });

  await screen.findByText('Hidden waterfall');
  screen.getByText(/sam@example.com/);
  screen.getByText('Disputed (0)');
  fireEvent.click(screen.getByText('Reject'));
  await screen.findByText('Please add a note explaining this decision.');
  expect(review).toBeUndefined();

  fireEvent.click(screen.getByText('Approve'));
  await screen.findByText(/All caught up/);
  expect(review.url).toContain('/moderation/posts/7/status');
  expect(review.body.status).toBe('approved');
});

test('a moderator can hide a reported comment', async () => {
  let comments = [{ id: 'c1', name: 'Bot', body: 'Buy now', status: 'visible', reports: 2, createdAt: '2025-01-01', post: { id: 7, title: 'Hidden waterfall' } }];
  global.fetch = jest.fn(async (url, { method }) => {
    if (method === 'PATCH') comments = [];
    if (url.includes('/moderation/comments')) return reply({ comments, count: comments.length, counts: { reported: comments.length, hidden: 0, visible: 1 } });
    return reply(queue([]));
  });
  renderAs({ alias: 'Traveler-2', role: 'admin' });
  fireEvent.click(screen.getByText('Comments'));
  await screen.findByText('Buy now');
  fireEvent.click(screen.getByText('Hide'));
  await screen.findByText('No reported comments.');
});
