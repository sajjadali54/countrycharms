import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { mockNavigate } from 'react-router-dom';
import { AuthContext } from '../components/AuthContext';
import SharePage from './SharePage';

// The test browser has no object URLs
URL.revokeObjectURL = () => {};

const reply = (data, status = 200) => ({ ok: status < 400, status, json: async () => data });
const post = { id: 1, title: 'My weekend', body: 'x'.repeat(60), category: 'Food', country: 'Pakistan', city: 'Hyderabad', name: 'Sam', image: '/uploads/a.png', isMine: true, createdAt: '2025-01-01' };
const renderAs = (user, page) => render(<AuthContext.Provider value={{ user }}>{page}</AuthContext.Provider>);
const type = (label, name, value) => fireEvent.change(screen.getByLabelText(label), { target: { name, value } });

beforeEach(() => {
  window.scrollTo = jest.fn();
  mockNavigate.mockClear();
  sessionStorage.clear();
});

test('a guest is warned, then publishes with an address and any city', async () => {
  let sent;
  global.fetch = jest.fn(async (url, { body }) => {
    sent = body;
    return reply({ id: 7, title: body.get('title') }, 201);
  });
  renderAs(null, <SharePage />);
  screen.getByText(/Nobody can edit or delete a guest post later/);
  type('Country', 'country', 'Norway');
  type('City (Optional)', 'city', 'Bergen');
  type('Address or Place Name (Optional)', 'address', 'Bryggen');
  expect(screen.getByText('Check it on the map').href).toContain('query=Bryggen%2C%20Bergen%2C%20Norway');
  type('Post Title', 'title', 'Brand new story');

  fireEvent.click(screen.getByText('Publish'));
  await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Description')));
  expect(fetch).not.toHaveBeenCalled();

  type('Description', 'desc', 'x'.repeat(60));
  fireEvent.click(screen.getByText('Publish'));
  await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/posts/7', { replace: true }));
  expect(sent.get('city')).toBe('Bergen');
  expect(sent.get('address')).toBe('Bryggen');
  expect(sessionStorage.getItem('addPostDraft')).toBeNull();
});

test('an owner edits a post', async () => {
  let sent;
  global.fetch = jest.fn(async (url, { method, body }) => {
    if (method !== 'PUT') return reply({ post });
    sent = body;
    return reply({ post });
  });
  renderAs({ alias: 'Traveler-5' }, <SharePage isEdit />);
  expect((await screen.findByLabelText('Post Title')).value).toBe('My weekend');
  type('Post Title', 'title', 'My long weekend');
  fireEvent.click(screen.getByText('Remove photo'));
  fireEvent.click(screen.getByText('Save Changes'));
  await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/posts/1', { replace: true }));
  expect(sent.get('title')).toBe('My long weekend');
  expect(sent.get('removeImage')).toBe('true');
  expect(sessionStorage.getItem('addPostDraft')).toBeNull();
});

test('other people cannot open the edit form', async () => {
  global.fetch = jest.fn(async () => reply({ post: { ...post, isMine: false } }));
  renderAs({ alias: 'Traveler-6' }, <SharePage isEdit />);
  await screen.findByText('Only the person who wrote this can edit it.');
  expect(screen.queryByLabelText('Post Title')).toBeNull();
});
