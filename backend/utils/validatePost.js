const { CATEGORIES } = require("../models/Post");

// The writer may pick a spot on the map. Anything incomplete or impossible counts as "not picked".
function readLocation({ lat, lng }) {
  const isFilled = [lat, lng].every((value) => ["string", "number"].includes(typeof value) && value !== "");
  if (!isFilled) return null;
  const location = { lat: Number(lat), lng: Number(lng) };
  return Math.abs(location.lat) <= 90 && Math.abs(location.lng) <= 180 ? location : null;
}

const MAX_AUTO_TITLE = 80;

// Titles are optional: without one, the first sentence of the review is used.
function createTitle(body) {
  const text = body.replace(/\s+/g, " ");
  const firstSentence = text.match(/^.*?[.!?](?=\s|$)/)?.[0] || text;
  const title = firstSentence.length < 10 ? text : firstSentence; // "Wow!" alone says too little
  if (title.length <= MAX_AUTO_TITLE) return title;
  // Cut between words, unless there is only one very long word
  const cut = title.slice(0, MAX_AUTO_TITLE);
  return `${cut.includes(" ") ? cut.slice(0, cut.lastIndexOf(" ")) : cut}…`;
}

// Returns trimmed values plus an error message per invalid field.
function validatePost(input = {}) {
  // Anything that is not text (objects, arrays) is treated as empty.
  const text = (field) => (typeof input[field] === "string" ? input[field].trim() : "");
  const values = {
    title: text("title") || createTitle(text("body")),
    body: text("body"),
    category: text("category"),
    country: text("country"),
    city: text("city"),
    address: text("address"),
    location: readLocation(input),
    rating: Number(input.rating),
    // Optional: true, false, or null when not answered. Forms send text.
    wouldReturn: { true: true, false: false }[String(input.wouldReturn)] ?? null,
    name: text("name") || "Anonymous",
    tags: Array.isArray(input.tags)
      ? input.tags.filter((tag) => typeof tag === "string").slice(0, 10).map((tag) => tag.slice(0, 30))
      : [],
  };

  const errors = {};
  // With no title and no review, the message about the review is enough
  if (values.title.length < 5 && text("title")) errors.title = "Title must be at least 5 characters";
  else if (values.title.length > 120) errors.title = "Title must be 120 characters or fewer";
  if (values.body.length < 20) errors.body = "Your review must be at least 20 characters";
  else if (values.body.length > 5000) errors.body = "Your review must be 5000 characters or fewer";
  if (!CATEGORIES.includes(values.category)) errors.category = "Invalid category";
  if (![1, 2, 3, 4, 5].includes(values.rating)) errors.rating = "Please choose 1 to 5 stars";
  if (!values.country) errors.country = "Country is required";
  else if (values.country.length > 80) errors.country = "Country is too long";
  if (values.city.length > 80) errors.city = "City is too long";
  if (values.address.length > 160) errors.address = "Address must be 160 characters or fewer";
  if (values.name.length > 80) errors.name = "Name must be 80 characters or fewer";
  return { values, errors };
}

module.exports = validatePost;
