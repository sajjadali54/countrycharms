import { fireEvent, render, screen } from '@testing-library/react';
import { AuthContext } from '../components/AuthContext';
import StoryPage from './StoryPage';

jest.mock('../components/map/LocationMap', () => ({ label }) => <p>{label}</p>);

const post = { id: 1, title: 'A quiet valley', body: 'First.\nSecond.', category: 'Place', country: 'India', city: 'Agra', address: 'Mehtab Bagh', name: 'Sam', image: '/uploads/a.png', images: ['/uploads/a.png', '/uploads/b.png'], rating: 4, wouldReturn: false, location: { lat: 27.18, lng: 78.04 }, disputed: false, createdAt: '2025-01-01' };
const comment = (id, body) => ({ id, name: 'Asha', body, createdAt: '2025-01-02', isAuthor: false, isMine: false, isEdited: false, isDeleted: false, replies: [] });
const reply = (data, status = 200) => ({ ok: status < 400, status, json: async () => data });

const renderAs = (user) =>
  render(<AuthContext.Provider value={{ user, isChecking: false }}><StoryPage /></AuthContext.Provider>);

beforeEach(() => {
  window.scrollTo = jest.fn();
  global.fetch = jest.fn(async (url, { method, body }) => {
    if (url.endsWith('/saved')) return reply({ isSaved: method === 'PUT' });
    if (url.endsWith('/reaction')) {
      const { value } = JSON.parse(body);
      return value === 'dislike'
        ? reply({ likes: 2, dislikes: 3, mine: value, disputed: true })
        : reply({ likes: value ? 3 : 2, dislikes: 2, mine: value, disputed: false });
    }
    if (method === 'DELETE') return reply(null, 204);
    if (method === 'PUT') return reply({ body: JSON.parse(body).body, isEdited: true });
    if (method === 'POST') {
      const sent = JSON.parse(body);
      return reply({ ...comment(`new-${sent.body}`, sent.body), isAuthor: Boolean(sent.parentId), isMine: true }, 201);
    }
    if (url.includes('before=c1')) return reply({ comments: [comment('c0', 'Oldest')], hasMore: false, count: 3 });
    if (url.includes('/comments')) return reply({ comments: [comment('c1', 'Loved it')], hasMore: true, count: 2 });
    return reply({ post, reactions: { likes: 2, dislikes: 2, mine: null }, related: [{ ...post, id: 2, title: 'Nearby lake' }] });
  });
});

test('guests can read everything but must log in to take part', async () => {
  renderAs(null);
  await screen.findByRole('heading', { name: 'A quiet valley' });
  await screen.findByText('Loved it');
  expect(document.title).toBe('A quiet valley · Country Charm');
  expect(screen.getByRole('link', { name: 'Nearby lake' }).getAttribute('href')).toBe('/posts/2');
  expect(screen.getByRole('button', { name: /^Accurate/ }).disabled).toBe(true);
  screen.getByText('Log in to have your say');
  expect(screen.getByRole('link', { name: /View on map/ }).href).toContain('query=27.18%2C78.04');
  expect(screen.queryByLabelText('Add a comment')).toBeNull();
  expect(screen.queryByText('Reply')).toBeNull();
});

test('shows the rating, map and photos, and members can save it', async () => {
  renderAs({ alias: 'Traveler-1' });
  await screen.findByText('Would not go again');
  await screen.findByText('Map of Mehtab Bagh');
  fireEvent.click(screen.getByLabelText('Enlarge photo 2 of 2'));
  expect((await screen.findByAltText('Photo 2 of 2')).src).toBe('http://localhost:5000/uploads/b.png');
  fireEvent.click(screen.getByText('Save for later'));
  fireEvent.click(await screen.findByText('Saved'));
  await screen.findByText('Save for later');
});

test('members can react, and see when a story becomes disputed', async () => {
  renderAs({ alias: 'Traveler-1' });
  await screen.findByText('50% of 4 readers say yes');
  fireEvent.click(screen.getByRole('button', { name: /^Accurate/ }));
  await screen.findByText('60% of 5 readers say yes');
  expect(screen.getByRole('button', { name: /^Accurate/ }).getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(screen.getByRole('button', { name: /^Accurate/ }));
  await screen.findByText('50% of 4 readers say yes');
  expect(screen.queryByText('Disputed by readers.')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /^Not accurate/ }));
  await screen.findByText('Disputed by readers.');
});

test('members can comment, reply and load more', async () => {
  renderAs({ alias: 'Traveler-1' });
  await screen.findByText('Loved it');
  fireEvent.change(screen.getByLabelText('Add a comment'), { target: { value: 'So true' } });
  fireEvent.click(screen.getByText('Post comment'));
  await screen.findByText('Comments (3)');

  fireEvent.click(screen.getAllByText('Reply')[1]);
  fireEvent.change(screen.getByLabelText('Reply to Asha', { selector: 'textarea' }), { target: { value: 'Thanks!' } });
  fireEvent.click(screen.getByText('Post reply'));
  await screen.findByText('Comments (4)');
  expect(document.querySelector('.comment-replies').textContent).toContain('Thanks!');
  screen.getByText('Author');

  fireEvent.click(screen.getByText('Show older comments'));
  await screen.findByText('Oldest');
});

test('members can edit and delete only their own comments', async () => {
  renderAs({ alias: 'Traveler-1' });
  await screen.findByText('Loved it');
  expect(screen.queryByText('Edit')).toBeNull();
  fireEvent.change(screen.getByLabelText('Add a comment'), { target: { value: 'So true' } });
  fireEvent.click(screen.getByText('Post comment'));

  fireEvent.click(await screen.findByText('Edit'));
  fireEvent.change(screen.getByLabelText('Edit your comment'), { target: { value: 'Mostly true' } });
  fireEvent.click(screen.getByText('Save'));
  await screen.findByText('· edited');
  screen.getByText('Mostly true');

  fireEvent.click(screen.getAllByText('Reply')[0]);
  fireEvent.change(screen.getByLabelText('Reply to Asha', { selector: 'textarea' }), { target: { value: 'A reply' } });
  fireEvent.click(screen.getByText('Post reply'));
  await screen.findByText('Comments (4)');

  fireEvent.click(screen.getAllByText('Delete')[0]);
  fireEvent.click(screen.getByText('Yes, delete'));
  await screen.findByText('This comment was deleted by its writer.');
  screen.getByText('A reply');
  fireEvent.click(screen.getByText('Delete'));
  fireEvent.click(screen.getByText('Yes, delete'));
  await screen.findByText('Comments (2)');
  expect(screen.queryByText('This comment was deleted by its writer.')).toBeNull();
});

test('authors cannot rate their own story', async () => {
  const normalFetch = global.fetch;
  global.fetch = jest.fn(async (url, options) =>
    url.endsWith('/posts/1')
      ? reply({ post: { ...post, isMine: true, editedAt: '2025-02-01' }, reactions: { likes: 0, dislikes: 0, mine: null }, related: [] })
      : normalFetch(url, options)
  );
  renderAs({ alias: 'Traveler-1' });
  await screen.findByText('Only other readers can rate your story.');
  expect(screen.getByRole('button', { name: /^Accurate/ }).disabled).toBe(true);
  expect(screen.getByRole('link', { name: 'Edit' }).getAttribute('href')).toBe('/posts/1/edit');
  screen.getByText(/^Edited/);
});

test('explains when a story does not exist', async () => {
  global.fetch = jest.fn(async () => reply({ error: 'Post not found' }, 404));
  renderAs(null);
  await screen.findByText('Story not found');
});
