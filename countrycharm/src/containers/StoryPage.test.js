import { fireEvent, render, screen } from '@testing-library/react';
import StoryPage from './StoryPage';

const post = { id: 1, title: 'A quiet valley', body: 'First.\nSecond.', category: 'Place', country: 'India', city: 'Agra', name: 'Sam', image: '', createdAt: '2025-01-01' };
const comment = (id, body) => ({ id, name: 'Asha', body, createdAt: '2025-01-02' });
const reply = (data, status = 200) => ({ ok: status < 400, status, json: async () => data });

beforeEach(() => {
  window.scrollTo = jest.fn();
});

test('shows a story and lets visitors react, comment, page and report', async () => {
  global.fetch = jest.fn(async (url, { method, body }) => {
    if (url.endsWith('/reaction')) {
      const { value } = JSON.parse(body);
      return reply({ likes: value ? 4 : 3, dislikes: 1, mine: value });
    }
    if (url.endsWith('/report')) return reply(null, 204);
    if (method === 'POST') return reply(comment('c9', JSON.parse(body).body), 201);
    if (url.includes('before=c1')) return reply({ comments: [comment('c0', 'Oldest')], hasMore: false, count: 3 });
    if (url.includes('/comments')) return reply({ comments: [comment('c1', 'Loved it')], hasMore: true, count: 2 });
    return reply({ post, reactions: { likes: 3, dislikes: 1, mine: null }, related: [{ ...post, id: 2, title: 'Nearby lake' }] });
  });

  render(<StoryPage />);
  await screen.findByRole('heading', { name: 'A quiet valley' });
  expect(document.title).toBe('A quiet valley · Country Charm');
  expect(screen.getByRole('link', { name: 'Nearby lake' }).getAttribute('href')).toBe('/posts/2');

  screen.getByText('75% of 4 readers say yes');
  fireEvent.click(screen.getByRole('button', { name: /^Accurate/ }));
  await screen.findByText('80% of 5 readers say yes');
  expect(screen.getByRole('button', { name: /^Accurate/ }).getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(screen.getByRole('button', { name: /^Accurate/ }));
  await screen.findByText('75% of 4 readers say yes');

  await screen.findByText('Loved it');
  fireEvent.change(screen.getByLabelText('Add a comment'), { target: { value: 'So true' } });
  fireEvent.click(screen.getByText('Post comment'));
  await screen.findByText('Comments (3)');
  screen.getByText('So true');
  fireEvent.click(await screen.findByText('Show older comments'));
  await screen.findByText('Oldest');

  fireEvent.click(screen.getAllByText('Report')[0]);
  await screen.findByText('Reported. Thank you.');
});

test('explains when a story does not exist', async () => {
  global.fetch = jest.fn(async () => reply({ error: 'Post not found' }, 404));
  render(<StoryPage />);
  await screen.findByText('Story not found');
});
