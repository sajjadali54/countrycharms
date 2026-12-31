// Address suggestions from Photon, a free search for OpenStreetMap data that needs no API key.
// It asks for fair use, so AddressField waits until people pause typing.
const PHOTON_URL = "https://photon.komoot.io";

// Where OpenStreetMap's English name differs from the one in Countries.js
const COUNTRY_NAMES = {
  Turkey: "Türkiye",
  "The Bahamas": "Bahamas",
  "The Gambia": "Gambia",
  "Cabo Verde": "Cape Verde",
  "Côte d'Ivoire": "Ivory Coast",
  "East Timor": "Timor-Leste",
  "Congo-Brazzaville": "Congo",
  "São Tomé and Príncipe": "Sao Tome and Principe",
  "Palestinian Territories": "Palestine",
};

// What kind of place it is, in our own categories. Streets and towns have none.
const FOOD = ["restaurant", "cafe", "fast_food", "food_court", "ice_cream", "bar", "pub", "bakery", "pastry", "confectionery"];
const HOTEL = ["hotel", "hostel", "guest_house", "motel", "apartment", "chalet", "resort"];
const SIGHTS = ["tourism", "historic", "leisure", "natural"];

const toCategory = ({ osm_key: key, osm_value: value }) => {
  if (["amenity", "shop"].includes(key) && FOOD.includes(value)) return "Food";
  if (["tourism", "leisure"].includes(key) && HOTEL.includes(value)) return "Hotel";
  return SIGHTS.includes(key) ? "Place" : null;
};

const toPlace = ({ properties, geometry }) => {
  const { name, housenumber, street, district, city, state, country, osm_type: type, osm_id: id } = properties;
  const road = [street, housenumber].filter(Boolean).join(" ");
  const [lng, lat] = geometry.coordinates;
  return {
    id: `${type}${id}`,
    address: [name, road].filter(Boolean).join(", ") || district || city,
    area: [...new Set([district, city, state, country])].filter(Boolean).join(", "),
    city,
    country: COUNTRY_NAMES[country] || country,
    category: toCategory(properties),
    location: { lat, lng },
  };
};

const request = async (path, params, signal) => {
  const response = await fetch(`${PHOTON_URL}${path}?${new URLSearchParams({ ...params, lang: "en" })}`, { signal });
  if (!response.ok) throw new Error("Place search is unavailable");
  const { features } = await response.json();
  return features.map(toPlace);
};

export const searchPlaces = async (text, signal) => {
  const places = await request("/api/", { q: text, limit: 5 }, signal);
  return places.filter((place) => place.address);
};

// The nearest known place, with the pin on the position itself
export const getPlaceAt = async ({ lat, lng }) => {
  const [place] = await request("/reverse", { lat, lon: lng, limit: 1 });
  // The nearest place may not be the one people mean, so it says nothing about the category
  return { address: "", ...place, category: null, location: { lat, lng } };
};
