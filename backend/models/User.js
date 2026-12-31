const crypto = require("crypto");
const mongoose = require("mongoose");

// The only name other people see, so an email address never becomes public.
const createAlias = () => `Traveler-${crypto.randomInt(1000, 1000000)}`;

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, trim: true, lowercase: true, maxlength: 120 },
    // sparse: accounts created before aliases existed get one the next time they log in.
    alias: { type: String, unique: true, sparse: true, default: createAlias },
    // select: false keeps the hash out of every query that does not ask for it.
    passwordHash: { type: String, required: true, select: false },
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model("User", userSchema);
