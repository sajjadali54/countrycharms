import { fireEvent, render, screen } from '@testing-library/react';
import AddPost from './AddPost';

afterEach(() => sessionStorage.clear());

test('restores a saved draft after a page refresh', () => {
  const draft = { category: 'Food', country: 'India', city: 'Agra', title: 'My draft', name: '', email: '', desc: '' };
  sessionStorage.setItem('addPostDraft', JSON.stringify(draft));
  render(<AddPost />);
  expect(screen.getByLabelText('Post Title').value).toBe('My draft');
  expect(screen.getByLabelText('City (Optional)').value).toBe('Agra');
});

test('leaving the page keeps the draft', () => {
  const { unmount } = render(<AddPost />);
  fireEvent.change(screen.getByLabelText('Post Title'), { target: { name: 'title', value: 'Keep me' } });
  unmount();
  expect(JSON.parse(sessionStorage.getItem('addPostDraft')).title).toBe('Keep me');
});

test('rejects files that are not supported images', () => {
  render(<AddPost />);
  const file = new File(['x'], 'notes.txt', { type: 'text/plain' });
  fireEvent.change(screen.getByLabelText('Add Photos (Optional)'), { target: { files: [file] } });
  expect(screen.getByText('Please choose a JPG, PNG, GIF or WebP image')).toBeTruthy();
});

test('previews photos, up to five, and removes them', () => {
  let next = 0;
  URL.createObjectURL = () => `blob:${next++}`;
  URL.revokeObjectURL = jest.fn();
  render(<AddPost />);
  const files = Array.from({ length: 6 }, (_, i) => new File(['x'], `${i}.png`, { type: 'image/png' }));
  fireEvent.change(screen.getByLabelText('Add Photos (Optional)'), { target: { files } });
  expect(screen.getAllByAltText(/^Chosen upload/).length).toBe(5);
  screen.getByText('You can add up to 5 photos');
  expect(screen.queryByLabelText('Add Photos (Optional)')).toBeNull();
  fireEvent.click(screen.getByLabelText('Remove photo 1'));
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:0');
  expect(screen.getAllByAltText(/^Chosen upload/).length).toBe(4);
});
