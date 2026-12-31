const { CATEGORIES } = require("../models/Post");

// The writer may pick a spot on the map. Anything incomplete or impossible counts as "not picked".
function readLocation({ lat, lng }) {
  const isFilled = [lat, lng].every((value) => ["string", "number"].includes(typeof value) && value !== "");
  if (!isFilled) return null;
  const location = { lat: Number(lat), lng: Number(lng) };
  return Math.abs(location.lat) <= 90 && Math.abs(location.lng) <= 180 ? location : null;
}

// Returns trimmed values plus an error message per invalid field.
function validatePost(input = {}) {
  // Anything that is not text (objects, arrays) is treated as empty.
  const text = (field) => (typeof input[field] === "string" ? input[field].trim() : "");
  const values = {
    title: text("title"),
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
  if (values.title.length < 5) errors.title = "Title must be at least 5 characters";
  else if (values.title.length > 120) errors.title = "Title must be 120 characters or fewer";
  if (values.body.length < 50) errors.body = "Description must be at least 50 characters";
  else if (values.body.length > 5000) errors.body = "Description must be 5000 characters or fewer";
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
