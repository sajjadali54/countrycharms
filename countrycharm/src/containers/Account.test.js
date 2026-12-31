import { fireEvent, render, screen } from '@testing-library/react';
import { AuthContext, AuthProvider } from '../components/AuthContext';
import AccountPage from './AccountPage';
import LoginPage from './LoginPage';

const reply = (data, status = 200) => ({ ok: status < 400, status, json: async () => data });

test('a visitor can create an account and is sent back', async () => {
  global.fetch = jest.fn(async (url) => {
    if (url.endsWith('/auth/register')) return reply({ user: { alias: 'Traveler-5' } }, 201);
    if (url.endsWith('/auth/login')) return reply({ error: 'Incorrect email or password' }, 401);
    return reply({ user: null });
  });
  render(<AuthProvider><LoginPage /></AuthProvider>);
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'me@example.com' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'longenough' } });
  fireEvent.click(screen.getByText('Continue'));
  await screen.findByText('Incorrect email or password');
  fireEvent.click(screen.getByText('Create account'));
  fireEvent.click(screen.getByText('Join now'));
  await screen.findByText('Redirected to /');
});

test('an owner can open the edit page and delete a post', async () => {
  let posts = [{ id: 3, title: 'My weekend', body: 'x'.repeat(60), category: 'Food', country: 'Pakistan', city: 'Hyderabad', name: 'Sam', image: '/uploads/a.png', createdAt: '2025-01-01' }];
  global.fetch = jest.fn(async (url, { method }) => {
    if (method === 'DELETE') {
      posts = [];
      return reply(null, 204);
    }
    return reply({ posts });
  });
  render(<AuthContext.Provider value={{ user: { alias: 'Traveler-5' } }}><AccountPage /></AuthContext.Provider>);

  expect((await screen.findByText('Edit')).getAttribute('href')).toBe('/posts/3/edit');
  fireEvent.click(screen.getByText('Delete'));
  fireEvent.click(await screen.findByText('Delete post'));
  await screen.findByText("You haven't shared anything yet. Posts you write while logged in appear here.");
});
