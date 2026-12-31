// Address suggestions from Photon, a free search for OpenStreetMap data that needs no API key.
// It asks for fair use, so AddressField waits until people pause typing.
const SEARCH_URL = "https://photon.komoot.io/api/";

const toPlace = ({ properties, geometry }) => {
  const { name, housenumber, street, district, city, state, country, osm_type: type, osm_id: id } = properties;
  const road = [street, housenumber].filter(Boolean).join(" ");
  const [lng, lat] = geometry.coordinates;
  return {
    id: `${type}${id}`,
    address: [name, road].filter(Boolean).join(", ") || district || city,
    area: [...new Set([district, city, state, country])].filter(Boolean).join(", "),
    city,
    country,
    location: { lat, lng },
  };
};

export const searchPlaces = async ({ address, city, country }, signal) => {
  const params = new URLSearchParams({ q: [address, city, country].filter(Boolean).join(", "), limit: 5, lang: "en" });
  const response = await fetch(`${SEARCH_URL}?${params}`, { signal });
  if (!response.ok) throw new Error("Place search is unavailable");
  const { features } = await response.json();
  return features.map(toPlace).filter((place) => place.address);
};
