import { formatAge, getMapUrl, getTextAfterTitle, hasAutoTitle } from './utils';

test('says how old a post is', () => {
  const now = new Date(2026, 11, 31, 15, 45);
  const age = (...parts) => formatAge(new Date(2026, ...parts), now);
  expect(age(11, 31, 15, 45, 30)).toBe('Just now'); // The server clock can be slightly ahead
  expect(age(11, 31, 15, 44)).toBe('1 minute ago');
  expect(age(11, 31, 15, 0)).toBe('45 minutes ago');
  expect(age(11, 31, 9, 5)).toMatch(/^Today at .*9:05/);
  expect(age(11, 30, 23, 50)).toMatch(/^Yesterday at .*50/);
  expect(age(11, 29, 23, 50)).toBe('2 days ago');
  expect(age(11, 24, 12)).toBe('1 week ago');
  expect(age(11, 1, 12)).toBe('1 month ago');
  expect(age(5, 1, 12)).toBe('6 months ago');
  expect(formatAge(new Date(2024, 0, 1), now)).toBe('2 years ago');
  // Shortly after midnight, minutes say more than "yesterday"
  expect(formatAge(new Date(2026, 11, 30, 23, 55), new Date(2026, 11, 31, 0, 5))).toBe('10 minutes ago');
});

test('does not repeat a sentence that became the title', () => {
  expect(getTextAfterTitle({ title: 'Great tea.', body: 'Great tea. Go early.' })).toBe('Go early.');
  expect(getTextAfterTitle({ title: 'Tea house', body: 'Great tea.' })).toBe('Great tea.');
});

test('recognises titles made from the review', () => {
  expect(hasAutoTitle({ title: 'Great tea and…', body: 'Great  tea and slow service' })).toBe(true);
  expect(hasAutoTitle({ title: 'Tea house', body: 'Great tea.' })).toBe(false);
});

test('map links are safe for any address', () => {
  expect(getMapUrl({ address: 'Café & Bar #2', city: '', country: 'Italy' }))
    .toBe('https://www.google.com/maps/search/?api=1&query=Caf%C3%A9%20%26%20Bar%20%232%2C%20Italy');
});
