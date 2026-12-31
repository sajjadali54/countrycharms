// Creates an admin, or resets the password if the email already exists.
// Usage: npm run create-admin
require("dotenv").config();
const readline = require("readline/promises");
const mongoose = require("mongoose");
const User = require("../models/User");
const { hashPassword } = require("../utils/password");

async function main() {
  let email = process.env.ADMIN_EMAIL;
  let password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    const prompt = readline.createInterface({ input: process.stdin, output: process.stdout });
    email = await prompt.question("Admin email: ");
    password = await prompt.question("Password (12+ characters, shown as you type): ");
    prompt.close();
  }
  email = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Invalid email");
  if (password.length < 12 || password.length > 200) {
    throw new Error("Password must be 12 to 200 characters");
  }

  await mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/countrycharm");
  await User.findOneAndUpdate(
    { email },
    { $set: { passwordHash: await hashPassword(password), role: "admin" } },
    { upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
  console.log(`Admin ready: ${email}`);
}

main()
  .catch((error) => {
    console.error("Could not create admin:", error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
