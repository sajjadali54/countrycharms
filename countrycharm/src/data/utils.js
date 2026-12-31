export const PLACE = "Place";
export const FOOD = "Food";
export const HOTEL = "Hotel";
export const ALL = "All";

const formatTime = (date) => date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

// "31 Dec 2026, 3:45 PM", in the reader's own time zone
export const formatDateTime = (value) => {
  const date = new Date(value);
  return `${date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}, ${formatTime(date)}`;
};

const ago = (count, unit) => `${count} ${unit}${count === 1 ? "" : "s"} ago`;
const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

// "5 minutes ago", "Today at 3:45 PM", "Yesterday at 3:45 PM", "3 days ago", "2 months ago"
export const formatAge = (value, now = new Date()) => {
  const date = new Date(value);
  const minutes = Math.floor((now - date) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return ago(minutes, "minute");

  // Counts calendar days. Rounding covers days that are an hour longer or shorter (clock changes).
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86400000);
  if (days === 0) return `Today at ${formatTime(date)}`;
  if (days === 1) return `Yesterday at ${formatTime(date)}`;
  if (days < 7) return ago(days, "day");
  if (days < 30) return ago(Math.floor(days / 7), "week");
  if (days < 365) return ago(Math.floor(days / 30.5) || 1, "month");
  return ago(Math.floor(days / 365.25) || 1, "year");
};

export const formatLocation = ({ city, country }) => [city, country].filter(Boolean).join(", ");

// Opens Google Maps with a search, or at the exact spot the writer picked. This needs no API key.
export const getMapUrl = ({ location, address, city, country }) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    location ? `${location.lat},${location.lng}` : [address, city, country].filter(Boolean).join(", ")
  )}`;

// True when the API made the title from the start of the review, sometimes shortened with "…"
export const hasAutoTitle = ({ title, body }) =>
  body.replace(/\s+/g, " ").startsWith(title.replace(/…$/, ""));

// Avoids showing the first sentence twice when it is also the title
export const getTextAfterTitle = ({ title, body }) =>
  body.startsWith(title) ? body.slice(title.length).trim() : body;

// Older posts hold a single "image"
export const getImages = ({ image, images }) => (images?.length ? images : [image].filter(Boolean));
