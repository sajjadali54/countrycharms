import { getPlaceAt, searchPlaces } from './places';

const feature = {
  properties: { osm_key: 'amenity', osm_value: 'restaurant', osm_type: 'N', osm_id: 1, name: 'Le-Pi', street: 'Serasker Caddesi', city: 'Istanbul', country: 'Turkey' },
  geometry: { coordinates: [29.02, 40.98] },
};
const answerWith = (features) => {
  global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ features }) }));
};

test('uses the country names from our own list', async () => {
  answerWith([feature]);
  const [place] = await searchPlaces('le-pi');
  expect(place).toMatchObject({ address: 'Le-Pi, Serasker Caddesi', city: 'Istanbul', country: 'Türkiye', category: 'Food', location: { lat: 40.98, lng: 29.02 } });
});

test('a device position keeps its own coordinates, even where nothing is known', async () => {
  const here = { lat: 40.99, lng: 29.03 };
  answerWith([feature]);
  expect(await getPlaceAt(here)).toMatchObject({ city: 'Istanbul', location: here });
  answerWith([]);
  expect(await getPlaceAt(here)).toEqual({ address: '', category: null, location: here });
});
