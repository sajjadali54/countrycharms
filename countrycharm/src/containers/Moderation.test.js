import { fireEvent, render, screen } from '@testing-library/react';
import Moderation from './Moderation';

jest.mock('react-router-dom', () => ({ Link: ({ children }) => <span>{children}</span> }), { virtual: true });

const post = { id: 7, title: 'Hidden waterfall', body: 'Text', category: 'Place', country: 'India', name: 'Sam', email: 'sam@example.com', status: 'pending', moderationHistory: [], createdAt: '2025-01-01' };

test('a moderator logs in, must explain a rejection, and approves a post', async () => {
  let pending = [post];
  let review;
  global.fetch = jest.fn(async (url, { method, body }) => {
    const reply = (data, status = 200) => ({ ok: status < 400, status, json: async () => data });
    if (url.endsWith('/auth/me')) return reply({ user: null });
    if (url.endsWith('/auth/login')) {
      return JSON.parse(body).password === 'right'
        ? reply({ user: { email: 'mod@example.com', role: 'admin' } })
        : reply({ error: 'Incorrect email or password' }, 401);
    }
    if (method === 'PATCH') {
      review = { url, body: JSON.parse(body) };
      pending = [];
      return reply({ id: 7, status: 'approved' });
    }
    return reply({ posts: pending, count: pending.length, counts: { pending: pending.length, approved: 0, rejected: 0, changes_requested: 0 } });
  });

  render(<Moderation />);
  fireEvent.change(await screen.findByLabelText('Email'), { target: { value: 'mod@example.com' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'wrong' } });
  fireEvent.click(screen.getByText('Log in'));
  await screen.findByText('Incorrect email or password');
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'right' } });
  fireEvent.click(screen.getByText('Log in'));

  await screen.findByText('Hidden waterfall');
  fireEvent.click(screen.getByText('Reject'));
  await screen.findByText('Please add a note explaining this decision.');
  expect(review).toBeUndefined();

  fireEvent.click(screen.getByText('Approve'));
  await screen.findByText(/All caught up/);
  expect(review.url).toContain('/moderation/posts/7/status');
  expect(review.body.status).toBe('approved');
});
