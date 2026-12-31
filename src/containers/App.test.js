import { fireEvent, render, screen } from '@testing-library/react';
import App from './App';

// Jest 27 cannot load React Router 7, and App only needs its Link
jest.mock('react-router-dom', () => ({ Link: ({ children }) => <span>{children}</span> }), { virtual: true });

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

  fireEvent.click(screen.getByText('Search'));
  fireEvent.change(screen.getByLabelText('Keyword'), { target: { name: 'search', value: ' lake ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Search Posts' }));
  await screen.findByLabelText('Remove filter: lake');
  expect(lastUrl()).toContain('category=Food&search=lake');
});

test('opens a post with its uploaded image', async () => {
  render(<App />);
  fireEvent.click(await screen.findByLabelText('Read more: A quiet valley'));
  expect(await screen.findByText(/Shared by Sam/)).toBeTruthy();
  expect(document.querySelector('.modal-image').src).toBe('http://localhost:5000/uploads/a.png');
});

test('offers a retry when the API is down', async () => {
  fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));
  render(<App />);
  fireEvent.click(await screen.findByText('Try Again'));
  expect(await screen.findByText('A quiet valley')).toBeTruthy();
});
