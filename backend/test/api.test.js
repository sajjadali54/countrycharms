// Needs MongoDB. Uses its own database and upload folder, and deletes both afterwards.
const os = require("os");
const fs = require("fs");
const path = require("path");
const uploadDir = fs.mkdtempSync(path.join(os.tmpdir(), "countrycharm-test-"));
process.env.UPLOAD_DIR = uploadDir;
process.env.SESSION_SECRET = "test-secret";
process.env.CORS_ORIGINS = "http://localhost:3000";

const assert = require("node:assert/strict");
const { after, before, beforeEach, test } = require("node:test");
const mongoose = require("mongoose");
const createApp = require("../app");
const Comment = require("../models/Comment");
const Post = require("../models/Post");
const Reaction = require("../models/Reaction");
const User = require("../models/User");
const { hashPassword } = require("../utils/password");

const PASSWORD = "correct horse battery";
const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
const validPost = {
  title: "A quiet valley",
  body: "A long enough description (really) for the validation rules to accept it.",
  category: "Place",
  country: "India",
  email: "secret@example.com",
};

// Stands in for Redis and yields an empty batch, as the real client sometimes does.
const cache = new Map();
const redis = {
  isReady: true,
  get: async (key) => cache.get(key) ?? null,
  set: async (key, value) => cache.set(key, value),
  del: async (keys) => {
    assert.ok(keys.length, "DEL needs at least one key");
    keys.forEach((key) => cache.delete(key));
  },
  async *scanIterator() {
    yield [];
    yield [...cache.keys()];
  },
};

let server;
let base;

before(async () => {
  await mongoose.connect("mongodb://127.0.0.1:27017/countrycharm_test", {
    serverSelectionTimeoutMS: 5000,
  });
  await mongoose.connection.dropDatabase();
  await Promise.all([Post.init(), User.init(), Reaction.init(), Comment.init()]);
  const passwordHash = await hashPassword(PASSWORD);
  await User.create([
    { email: "admin@example.com", passwordHash, role: "admin" },
    { email: "user@example.com", passwordHash, role: "user" },
  ]);
  server = createApp({ redis }).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(async () => {
  cache.clear();
  await Promise.all([Post.deleteMany({}), Comment.deleteMany({}), Reaction.deleteMany({})]);
});

after(async () => {
  server?.closeAllConnections();
  server?.close();
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  fs.rmSync(uploadDir, { recursive: true, force: true });
});

async function request(url, { method = "GET", body, headers = {} } = {}) {
  const isForm = body instanceof FormData;
  const response = await fetch(base + url, {
    method,
    headers: { ...(body && !isForm ? { "Content-Type": "application/json" } : {}), ...headers },
    body: isForm || !body ? body : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, headers: response.headers, data: text ? JSON.parse(text) : null };
}

async function login(email) {
  const response = await request("/api/auth/login", { method: "POST", body: { email, password: PASSWORD } });
  assert.equal(response.status, 200);
  return { Cookie: response.headers.get("set-cookie").split(";")[0] };
}

function imageForm(bytes, filename = "photo.png") {
  const form = new FormData();
  Object.entries(validPost).forEach(([key, value]) => form.append(key, value));
  form.append("image", new Blob([bytes], { type: "image/png" }), filename);
  return form;
}

test("a post becomes public only after approval", async () => {
  const created = await request("/api/posts", { method: "POST", body: { ...validPost, status: "approved" } });
  assert.equal(created.status, 201);
  assert.equal(created.data.status, "pending", "a visitor cannot approve their own post");
  assert.equal((await request("/api/posts")).data.count, 0);

  const headers = await login("admin@example.com");
  const queue = await request("/api/moderation/posts", { headers });
  assert.equal(queue.data.counts.pending, 1);
  assert.equal(queue.data.posts[0].email, "secret@example.com");

  const url = `/api/moderation/posts/${created.data.id}/status`;
  const approved = await request(url, { method: "PATCH", headers, body: { status: "approved" } });
  assert.equal(approved.status, 200);

  // The empty list was cached above, so this also proves the cache was cleared.
  const list = await request("/api/posts");
  assert.equal(list.data.count, 1);
  for (const field of ["email", "status", "moderationHistory"]) assert.ok(!(field in list.data.posts[0]));

  assert.equal((await request(url, { method: "PATCH", headers, body: { status: "rejected" } })).status, 400);
  await request(url, { method: "PATCH", headers, body: { status: "rejected", note: "Spam" } });
  assert.equal((await request("/api/posts")).data.count, 0);
  assert.equal((await Post.findOne().lean()).moderationHistory.length, 2);
});

test("moderation needs a moderator", async () => {
  assert.equal((await request("/api/moderation/posts")).status, 401);
  const headers = await login("user@example.com");
  assert.equal((await request("/api/moderation/posts", { headers })).status, 403);
});

test("login rejects bad input, and logout ends the session", async () => {
  const attempt = (body) => request("/api/auth/login", { method: "POST", body });
  assert.equal((await attempt({ email: "admin@example.com", password: "wrong" })).status, 401);
  assert.equal((await attempt({ email: "nobody@example.com", password: "wrong" })).status, 401);
  assert.equal((await attempt({ email: { $ne: null }, password: { $ne: null } })).status, 400);

  const headers = await login("admin@example.com");
  assert.equal((await request("/api/auth/me", { headers })).data.user.role, "admin");
  assert.equal((await request("/api/auth/logout", { method: "POST", headers })).status, 204);
  assert.equal((await request("/api/auth/me", { headers })).data.user, null);
});

test("other websites are blocked", async () => {
  const headers = { Origin: "https://evil.example" };
  assert.equal((await request("/api/auth/logout", { method: "POST", headers })).status, 403);
});

test("posts from before moderation stay public", async () => {
  await Post.collection.insertOne({ ...validPost, id: 1, createdAt: new Date() });
  assert.equal((await request("/api/posts")).data.count, 1);
});

test("search is literal and filters combine", async () => {
  await Post.create({ ...validPost, id: 1, status: "approved" });
  const count = async (query) => (await request(`/api/posts?${query}`)).data.count;
  assert.equal(await count("search=(really)"), 1);
  assert.equal(await count("search=.*"), 0);
  assert.equal(await count("search=VALLEY&category=Place&country=India"), 1);
  assert.equal(await count("search=valley&category=Food"), 0);
});

test("uploads must be real images", async () => {
  const fake = await request("/api/posts", { method: "POST", body: imageForm("<script>1</script>") });
  assert.equal(fake.status, 400);
  assert.equal(fs.readdirSync(uploadDir).length, 0);

  const real = await request("/api/posts", { method: "POST", body: imageForm(PNG, "evil.html") });
  assert.equal(real.status, 201);
  const { image } = await Post.findOne().lean();
  assert.match(image, /^\/uploads\/[\w-]+\.png$/);
  const file = await fetch(base + image);
  assert.equal(file.headers.get("x-content-type-options"), "nosniff");
  assert.equal(file.headers.get("cross-origin-resource-policy"), "cross-origin");
});

test("invalid posts return an error per field", async () => {
  const body = { title: { a: 1 }, body: "x".repeat(5001), category: "Nope" };
  const { status, data } = await request("/api/posts", { method: "POST", body });
  assert.equal(status, 400);
  assert.deepEqual(Object.keys(data.errors).sort(), ["body", "category", "country", "title"]);
});

test("a story page shows only approved posts and never private fields", async () => {
  await Post.create([
    { ...validPost, id: 1, status: "approved" },
    { ...validPost, id: 2, status: "pending" },
    { ...validPost, id: 3, status: "approved" },
    { ...validPost, id: 4, status: "approved", country: "Pakistan" },
  ]);
  const { status, data } = await request("/api/posts/1");
  assert.equal(status, 200);
  for (const field of ["email", "status", "moderationHistory"]) assert.ok(!(field in data.post));
  assert.deepEqual(data.related.map((post) => post.id), [3]);
  for (const id of ["2", "99", "abc"]) assert.equal((await request(`/api/posts/${id}`)).status, 404);
  assert.equal((await request("/api/posts/2/comments", { method: "POST", body: { body: "Hello" } })).status, 404);
});

test("each visitor has one reaction, which can change or be removed", async () => {
  await Post.create({ ...validPost, id: 1, status: "approved" });
  const react = (value, headers) => request("/api/posts/1/reaction", { method: "PUT", body: { value }, headers });

  const first = await react("like");
  const headers = { Cookie: first.headers.get("set-cookie").split(";")[0] };
  assert.deepEqual(first.data, { likes: 1, dislikes: 0, mine: "like" });
  assert.deepEqual((await react("dislike", headers)).data, { likes: 0, dislikes: 1, mine: "dislike" });
  assert.deepEqual((await react("like")).data, { likes: 1, dislikes: 1, mine: "like" }, "another visitor");
  assert.equal((await request("/api/posts/1", { headers })).data.reactions.mine, "dislike");
  assert.deepEqual((await react(null, headers)).data, { likes: 1, dislikes: 0, mine: null });
  assert.equal((await react("love", headers)).status, 400);

  // cookie-parser turns "j:{...}" into an object, which must never reach a query.
  const forged = { Cookie: `countrycharm.visitor=${encodeURIComponent('j:{"$ne":null}')}` };
  assert.equal((await request("/api/posts/1", { headers: forged })).data.reactions.mine, null);
});

test("comments can be posted, paged, reported and hidden", async () => {
  const post = await Post.create({ ...validPost, id: 1, status: "approved" });
  const url = "/api/posts/1/comments";
  assert.equal((await request(url, { method: "POST", body: { body: " " } })).status, 400);
  assert.equal((await request(url, { method: "POST", body: { body: { $gt: "" } } })).status, 400);
  await Comment.create(Array.from({ length: 11 }, (_, i) => ({ post: post._id, body: `Comment ${i}` })));
  const created = await request(url, { method: "POST", body: { body: "Went last week, all true." } });
  assert.equal(created.status, 201);
  assert.equal(created.data.name, "Anonymous");

  const first = (await request(url)).data;
  assert.equal(first.count, 12);
  assert.equal(first.comments[0].id, created.data.id);
  assert.deepEqual(Object.keys(first.comments[0]).sort(), ["body", "createdAt", "id", "name"]);
  const second = (await request(`${url}?before=${first.comments.at(-1).id}`)).data;
  assert.equal(second.comments.length, 2);
  assert.equal(second.hasMore, false);

  const reportUrl = `/api/comments/${created.data.id}/report`;
  const report = await request(reportUrl, { method: "POST" });
  assert.equal(report.status, 204);
  const visitor = { Cookie: report.headers.get("set-cookie").split(";")[0] };
  await request(reportUrl, { method: "POST", headers: visitor });

  assert.equal((await request("/api/moderation/comments")).status, 401);
  const headers = await login("admin@example.com");
  const queue = (await request("/api/moderation/comments", { headers })).data;
  assert.equal(queue.count, 1);
  assert.equal(queue.comments[0].reports, 1, "the same visitor counts once");
  assert.equal(queue.comments[0].post.title, validPost.title);

  const moderate = (status) =>
    request(`/api/moderation/comments/${created.data.id}/status`, { method: "PATCH", headers, body: { status } });
  await moderate("hidden");
  assert.equal((await request(url)).data.count, 11);
  await moderate("visible");
  assert.equal((await request(url)).data.count, 12);
  assert.equal((await request("/api/moderation/comments", { headers })).data.counts.reported, 0);
});
