const { CATEGORIES } = require("../models/Post");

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
  if (!values.country) errors.country = "Country is required";
  else if (values.country.length > 80) errors.country = "Country is too long";
  if (values.city.length > 80) errors.city = "City is too long";
  if (values.address.length > 160) errors.address = "Address must be 160 characters or fewer";
  if (values.name.length > 80) errors.name = "Name must be 80 characters or fewer";
  return { values, errors };
}

module.exports = validatePost;
