import { fireEvent, render, screen } from '@testing-library/react';
import AddPost from './AddPost';

afterEach(() => sessionStorage.clear());

test('restores a saved draft after a page refresh', () => {
  const draft = { category: 'Food', country: 'India', city: 'Agra', title: 'My draft', name: '', email: '', desc: '' };
  sessionStorage.setItem('addPostDraft', JSON.stringify(draft));
  render(<AddPost trigger />);
  expect(screen.getByLabelText('Post Title').value).toBe('My draft');
  expect(screen.getByLabelText('City (Optional)').value).toBe('Agra');
});

test('closing the form keeps the draft', () => {
  render(<AddPost trigger onClose={() => {}} />);
  fireEvent.change(screen.getByLabelText('Post Title'), { target: { name: 'title', value: 'Keep me' } });
  fireEvent.click(screen.getByText('Cancel'));
  expect(JSON.parse(sessionStorage.getItem('addPostDraft')).title).toBe('Keep me');
});

test('rejects files that are not supported images', () => {
  render(<AddPost trigger />);
  const file = new File(['x'], 'notes.txt', { type: 'text/plain' });
  fireEvent.change(screen.getByLabelText('Add a Photo (Optional)'), { target: { files: [file] } });
  expect(screen.getByText('Please choose a JPG, PNG, GIF or WebP image')).toBeTruthy();
});
