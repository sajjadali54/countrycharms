const mongoose = require("mongoose");

const postSchema = new mongoose.Schema(
  {
    id: { type: Number, required: true, unique: true },
    title: { type: String, required: true, trim: true, minlength: 5, maxlength: 120 },
    body: { type: String, required: true, trim: true, minlength: 50, maxlength: 5000 },
    category: {
      type: String,
      required: true,
      enum: ["Place", "Hotel", "Food"],
    },
    country: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    name: { type: String, trim: true, default: "Anonymous", maxlength: 80 },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 120,
      default: "",
    },
    image: { type: String, default: "" },
    tags: [{ type: String, trim: true }],
    views: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model("Post", postSchema);
