import { fireEvent, render, screen } from '@testing-library/react';
import App from './App';
import { readParams, writeParams } from '../data/posts';

const post = { id: 1, title: 'A quiet valley', body: 'Text', category: 'Place', country: 'India', city: '', name: 'Sam', image: '/uploads/a.png', createdAt: '2025-01-01' };
const reply = (data) => ({ ok: true, status: 200, json: async () => data });

beforeEach(() => {
  window.scrollTo = jest.fn();
  global.fetch = jest.fn(async () => reply({ posts: [post], count: 20 }));
});

const lastUrl = () => fetch.mock.calls[fetch.mock.calls.length - 1][0];

test('filters, searches and pages through the API', async () => {
  render(<App />);
  await screen.findByText('Showing 1–9 of 20 posts');
  expect(lastUrl()).toContain('page=1&limit=9');

  fireEvent.click(screen.getByLabelText('Page 3'));
  await screen.findByText('Showing 19–20 of 20 posts');
  expect(lastUrl()).toContain('page=3');

  fireEvent.click(screen.getByText('Food'));
  await screen.findByText('Showing 1–9 of 20 posts');
  expect(lastUrl()).toContain('category=Food');

  fireEvent.change(screen.getByLabelText('Search posts'), { target: { value: ' lake ' } });
  fireEvent.click(screen.getByText('Search'));
  await screen.findByLabelText('Remove filter: lake');
  expect(lastUrl()).toContain('category=Food&search=lake');

  fireEvent.click(screen.getByText('Filters'));
  fireEvent.change(await screen.findByLabelText('Country'), { target: { name: 'country', value: 'India' } });
  fireEvent.click(screen.getByText('Show posts'));
  await screen.findByLabelText('Remove filter: India');
  expect(lastUrl()).toContain('search=lake');
  expect(lastUrl()).toContain('country=India');
});

test('links each card to its story', async () => {
  render(<App />);
  const link = await screen.findByRole('link', { name: 'A quiet valley' });
  expect(link.getAttribute('href')).toBe('/posts/1');
  expect(document.querySelector('.post-card-image').src).toBe('http://localhost:5000/uploads/a.png');
});

test('offers a retry when the API is down', async () => {
  fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));
  render(<App />);
  fireEvent.click(await screen.findByText('Try Again'));
  expect(await screen.findByText('A quiet valley')).toBeTruthy();
});

test('shows a drawn scene when a photo fails to load', async () => {
  render(<App />);
  await screen.findByText('A quiet valley');
  fireEvent.error(document.querySelector('img.post-card-image'));
  expect(document.querySelector('svg.post-card-image')).toBeTruthy();
});

test('filters survive a round trip through the address bar', () => {
  const filters = { category: 'Food', country: 'India', city: '', search: 'a & b' };
  const params = new URLSearchParams(writeParams(filters, 3).toString());
  expect(readParams(params)).toEqual({ filters, page: 3 });
  expect(writeParams(readParams(new URLSearchParams()).filters, 1).toString()).toBe('');
});

test('a guest is warned about ownership, and a new post shows up at once', async () => {
  let posts = [post];
  global.fetch = jest.fn(async (url, { method, body }) => {
    if (method === 'POST') {
      posts = [{ ...post, id: 2, title: body.get('title') }, post];
      return reply({ id: 2, title: body.get('title') });
    }
    return reply({ posts, count: posts.length });
  });
  render(<App />);
  await screen.findByText('A quiet valley');
  fireEvent.click(screen.getByText('Write your story'));
  await screen.findByText(/Nobody can edit or delete a guest post later/);
  fireEvent.change(screen.getByLabelText('Post Title'), { target: { name: 'title', value: 'Brand new story' } });
  fireEvent.change(screen.getByLabelText('Description'), { target: { name: 'desc', value: 'x'.repeat(60) } });
  fireEvent.click(screen.getByText('Publish'));
  await screen.findByRole('link', { name: 'Brand new story' });
});
