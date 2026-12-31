import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AuthContext, AuthProvider } from '../components/AuthContext';
import AccountPage from './AccountPage';
import LoginPage from './LoginPage';

// The test browser has no object URLs
URL.revokeObjectURL = () => {};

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

test('an owner edits a post and deletes it', async () => {
  let posts = [{ id: 3, title: 'My weekend', body: 'x'.repeat(60), category: 'Food', country: 'Pakistan', city: 'Hyderabad', name: 'Sam', image: '/uploads/a.png', createdAt: '2025-01-01' }];
  let sent;
  global.fetch = jest.fn(async (url, { method, body }) => {
    if (method === 'PUT') {
      sent = body;
      posts = [{ ...posts[0], title: body.get('title') }];
      return reply({ post: posts[0] });
    }
    if (method === 'DELETE') {
      posts = [];
      return reply(null, 204);
    }
    return reply({ posts });
  });
  render(<AuthContext.Provider value={{ user: { alias: 'Traveler-5' } }}><AccountPage /></AuthContext.Provider>);

  fireEvent.click(await screen.findByText('Edit'));
  expect((await screen.findByLabelText('Post Title')).value).toBe('My weekend');
  fireEvent.change(screen.getByLabelText('Post Title'), { target: { name: 'title', value: 'My long weekend' } });
  fireEvent.click(screen.getByText('Remove photo'));
  fireEvent.click(screen.getByText('Save Changes'));
  await screen.findByText('Your changes are live.');
  expect(sent.get('title')).toBe('My long weekend');
  expect(sent.get('removeImage')).toBe('true');
  expect(sessionStorage.getItem('addPostDraft')).toBeNull();

  await waitFor(() => expect(screen.queryByText('Edit your post')).toBeNull());
  fireEvent.click(screen.getByText('Delete'));
  fireEvent.click(await screen.findByText('Delete post'));
  await screen.findByText("You haven't shared anything yet. Posts you write while logged in appear here.");
});
