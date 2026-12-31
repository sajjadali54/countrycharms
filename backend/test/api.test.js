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
const { insertDemoData, insertDemoDataIfEmpty } = require("../data/demo");
const { isDisputed } = require("../utils/publicPosts");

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
    { email: "admin@example.com", passwordHash },
    { email: "user@example.com", passwordHash },
    { email: "owner@example.com", passwordHash },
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

test("login rejects bad input, and logout ends the session", async () => {
  const attempt = (body) => request("/api/auth/login", { method: "POST", body });
  assert.equal((await attempt({ email: "admin@example.com", password: "wrong" })).status, 401);
  assert.equal((await attempt({ email: "nobody@example.com", password: "wrong" })).status, 401);
  assert.equal((await attempt({ email: { $ne: null }, password: { $ne: null } })).status, 400);

  const headers = await login("admin@example.com");
  assert.equal((await request("/api/auth/me", { headers })).data.user.email, "admin@example.com");
  assert.equal((await request("/api/auth/logout", { method: "POST", headers })).status, 204);
  assert.equal((await request("/api/auth/me", { headers })).data.user, null);
});

test("other websites are blocked", async () => {
  const headers = { Origin: "https://evil.example" };
  assert.equal((await request("/api/auth/logout", { method: "POST", headers })).status, 403);
});

test("search is literal and filters combine", async () => {
  await Post.create({ ...validPost, id: 1 });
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

test("a story page never shows private fields", async () => {
  const owner = await User.findOne({ email: "owner@example.com" });
  await Post.create([
    { ...validPost, id: 1, owner: owner._id },
    { ...validPost, id: 3 },
    { ...validPost, id: 4, country: "Pakistan" },
  ]);
  const { status, data } = await request("/api/posts/1");
  assert.equal(status, 200);
  for (const field of ["email", "owner"]) assert.ok(!(field in data.post));
  assert.equal(data.post.isMine, false);
  const headers = await login("owner@example.com");
  assert.equal((await request("/api/posts/1", { headers })).data.post.isMine, true);
  assert.deepEqual(data.related.map((post) => post.id), [3]);
  for (const id of ["99", "abc"]) assert.equal((await request(`/api/posts/${id}`)).status, 404);
});

const cookieFrom = (response) => ({ Cookie: response.headers.get("set-cookie").split(";")[0] });

test("anyone can register", async () => {
  const register = (body) => request("/api/auth/register", { method: "POST", body });
  const created = await register({ email: "New@Example.com", password: "longenough" });
  assert.equal(created.status, 201);
  assert.match(created.data.user.alias, /^Traveler-\d+$/);
  assert.equal((await request("/api/auth/me", { headers: cookieFrom(created) })).data.user.email, "new@example.com");
  assert.equal((await register({ email: "new@example.com", password: "longenough" })).status, 409);
  assert.equal((await register({ email: "other@example.com", password: "short" })).status, 400);
  assert.equal((await register({ email: { $gt: "" }, password: "longenough" })).status, 400);
});

test("each account has one reaction, and guests and authors have none", async () => {
  const owner = await User.findOne({ email: "owner@example.com" });
  await Post.create({ ...validPost, id: 1, owner: owner._id });
  const react = (value, headers) => request("/api/posts/1/reaction", { method: "PUT", body: { value }, headers });
  assert.equal((await react("like")).status, 401);
  assert.equal((await react("like", await login("owner@example.com"))).status, 403);

  const user = await login("user@example.com");
  const admin = await login("admin@example.com");
  assert.equal((await react("like", user)).data.likes, 1);
  assert.deepEqual((await react("dislike", user)).data, { likes: 0, dislikes: 1, mine: "dislike", disputed: false });
  assert.equal((await react("like", admin)).data.likes, 1);
  assert.equal((await request("/api/posts/1", { headers: user })).data.reactions.mine, "dislike");
  assert.equal((await request("/api/posts/1")).data.reactions.mine, null);
  assert.equal((await react(null, user)).data.dislikes, 0);
  assert.equal((await react("love", user)).status, 400);
});

test("posts most readers disagree with are labelled, not hidden", async () => {
  assert.equal(isDisputed({ likes: 0, dislikes: 4 }), false, "too few votes");
  assert.equal(isDisputed({ likes: 3, dislikes: 4 }), false);
  assert.equal(isDisputed({ likes: 2, dislikes: 3 }), true);

  const post = await Post.create({ ...validPost, id: 1 });
  await Reaction.create(
    Array.from({ length: 4 }, () => ({ post: post._id, user: new mongoose.Types.ObjectId(), value: "dislike" }))
  );
  assert.equal((await request("/api/posts")).data.posts[0].disputed, false);
  const headers = await login("user@example.com");
  await request("/api/posts/1/reaction", { method: "PUT", headers, body: { value: "dislike" } });
  assert.equal((await request("/api/posts")).data.posts[0].disputed, true);
});

test("comments need an account and support one level of replies", async () => {
  const owner = await User.findOne({ email: "owner@example.com" });
  const post = await Post.create({ ...validPost, id: 1, owner: owner._id });
  const url = "/api/posts/1/comments";
  assert.equal((await request(url, { method: "POST", body: { body: "Hello" } })).status, 401);

  const headers = await login("user@example.com");
  const add = (body, as = headers) => request(url, { method: "POST", headers: as, body });
  assert.equal((await add({ body: " " })).status, 400);
  assert.equal((await add({ body: { $gt: "" } })).status, 400);
  await Comment.create(Array.from({ length: 11 }, (_, i) => ({ post: post._id, body: `Comment ${i}` })));
  const { data: comment } = await add({ body: "All true.", name: "Fake name" });
  assert.match(comment.name, /^Traveler-/);

  const ownerHeaders = await login("owner@example.com");
  const { data: reply } = await add({ body: "Thanks!", parentId: comment.id }, ownerHeaders);
  assert.equal(reply.isAuthor, true);
  assert.equal((await add({ body: "Too deep", parentId: reply.id })).status, 404);
  assert.equal((await add({ body: "Bad parent", parentId: "nope" })).status, 404);

  const first = (await request(url)).data;
  assert.equal(first.count, 13);
  assert.equal(first.comments[0].id, comment.id);
  assert.equal(first.comments[0].replies[0].body, "Thanks!");
  assert.deepEqual(Object.keys(first.comments[0]).sort(), ["body", "createdAt", "id", "isAuthor", "isDeleted", "isEdited", "isMine", "name", "replies"]);
  const second = (await request(`${url}?before=${first.comments.at(-1).id}`)).data;
  assert.equal(second.comments.length, 2);
  assert.equal(second.hasMore, false);
});

test("sample stories are valid and never overwrite existing data", async () => {
  const count = await insertDemoData();
  for (const post of await Post.find()) await post.validate();
  for (const comment of await Comment.find()) await comment.validate();
  const { data } = await request("/api/posts?limit=100");
  assert.equal(data.count, 22);
  assert.equal(data.posts.filter((post) => post.disputed).length, 1);
  await insertDemoDataIfEmpty();
  assert.equal(await Post.countDocuments(), count);
  const response = await request("/api/auth/login", {
    method: "POST",
    body: { email: "guide@demo.local", password: "countrycharm-demo" },
  });
  assert.equal(response.data.user.alias, "Traveler-1002");
});

test("accounts from before aliases existed get a lasting one at login", async () => {
  await User.collection.updateOne({ email: "admin@example.com" }, { $unset: { alias: "" } });
  await login("admin@example.com");
  const first = await User.findOne({ email: "admin@example.com" }).lean();
  assert.match(first.alias, /^Traveler-/);
  await login("admin@example.com");
  assert.equal((await User.findOne({ email: "admin@example.com" }).lean()).alias, first.alias);
});

test("anyone can post, and it is public at once", async () => {
  assert.equal((await request("/api/posts")).data.count, 0); // This empty list is now cached
  const created = await request("/api/posts", { method: "POST", body: validPost });
  assert.equal(created.status, 201);
  const { data } = await request("/api/posts");
  assert.equal(data.count, 1, "the cache was cleared");
  assert.equal(data.posts[0].name, "Anonymous");
  assert.ok(!("email" in data.posts[0]));
  assert.ok(!("email" in (await Post.findOne().lean())), "emails are not collected");
});

test("a post can have an address, and typed cities match in any case", async () => {
  const body = { ...validPost, city: "Agra", address: " Mehtab Bagh " };
  const { data } = await request("/api/posts", { method: "POST", body });
  assert.equal((await request(`/api/posts/${data.id}`)).data.post.address, "Mehtab Bagh");
  assert.equal((await request("/api/posts?city=agra")).data.count, 1);
  assert.equal((await request("/api/posts?city=agr")).data.count, 0);
  assert.equal((await request("/api/posts?search=mehtab")).data.count, 1);
  const tooLong = await request("/api/posts", { method: "POST", body: { ...body, address: "x".repeat(161) } });
  assert.ok(tooLong.data.errors.address);
});

test("only the owner can edit or delete a post", async () => {
  const owner = await login("owner@example.com");
  const created = await request("/api/posts", { method: "POST", headers: owner, body: imageForm(PNG) });
  const url = `/api/account/posts/${created.data.id}`;
  const stored = () => Post.findOne({ id: created.data.id }).lean();
  assert.match((await stored()).name, /^Traveler-/);
  assert.equal((await request("/api/account/posts", { headers: owner })).data.posts.length, 1);

  const other = await login("admin@example.com");
  const edited = { ...validPost, title: "A better title", address: "Main Street 1" };
  assert.equal((await request(url, { method: "PUT", headers: other, body: edited })).status, 404);
  assert.equal((await request(url, { method: "DELETE", headers: other })).status, 404);
  assert.equal((await request(url, { method: "DELETE" })).status, 401);

  await request(url, { method: "PUT", headers: owner, body: edited });
  const { post } = (await request(`/api/posts/${created.data.id}`)).data;
  assert.equal(post.title, "A better title");
  assert.equal(post.address, "Main Street 1");
  assert.ok(post.editedAt, "readers can see it was edited");
  const imagePath = path.join(uploadDir, path.basename(post.image));
  assert.ok(fs.existsSync(imagePath), "the photo is kept");
  await request(url, { method: "PUT", headers: owner, body: { ...edited, removeImage: "true" } });
  assert.equal(fs.existsSync(imagePath), false);

  await request(`/api/posts/${created.data.id}/comments`, { method: "POST", headers: other, body: { body: "Nice" } });
  assert.equal((await request(url, { method: "DELETE", headers: owner })).status, 204);
  assert.equal(await stored(), null);
  assert.equal(await Comment.countDocuments(), 0);
});

test("a guest post belongs to nobody", async () => {
  const { data } = await request("/api/posts", { method: "POST", body: validPost });
  const headers = await login("user@example.com");
  assert.equal((await request(`/api/account/posts/${data.id}`, { method: "DELETE", headers })).status, 404);
  assert.equal((await request(`/api/posts/${data.id}`, { headers })).data.post.isMine, false);
});

test("only the writer can edit or delete a comment, and replies survive", async () => {
  await Post.create({ ...validPost, id: 1 });
  const url = "/api/posts/1/comments";
  const writer = await login("user@example.com");
  const other = await login("owner@example.com");
  const { data: comment } = await request(url, { method: "POST", headers: writer, body: { body: "First" } });
  const { data: reply } = await request(url, { method: "POST", headers: other, body: { body: "Reply", parentId: comment.id } });
  const commentUrl = `/api/comments/${comment.id}`;

  assert.equal((await request(commentUrl, { method: "PUT", headers: other, body: { body: "Hacked" } })).status, 404);
  assert.equal((await request(commentUrl, { method: "DELETE", headers: other })).status, 404);
  assert.equal((await request(commentUrl, { method: "DELETE" })).status, 401);
  assert.equal((await request(commentUrl, { method: "PUT", headers: writer, body: { body: "" } })).status, 400);
  await request(commentUrl, { method: "PUT", headers: writer, body: { body: "Second thoughts" } });
  let [shown] = (await request(url, { headers: writer })).data.comments;
  assert.equal(shown.body, "Second thoughts");
  assert.equal(shown.isEdited, true);
  assert.equal(shown.isMine, true);
  assert.equal(shown.replies[0].isMine, false);

  await request(commentUrl, { method: "DELETE", headers: writer });
  const after = (await request(url, { headers: writer })).data;
  [shown] = after.comments;
  assert.equal(after.count, 1);
  assert.deepEqual([shown.isDeleted, shown.body, shown.name, shown.isMine], [true, "", "", false]);
  assert.equal(shown.replies[0].body, "Reply");
  assert.ok(!JSON.stringify(await Comment.find().lean()).includes("Second thoughts"), "the text is really gone");

  await request(`/api/comments/${reply.id}`, { method: "DELETE", headers: other });
  assert.equal(await Comment.countDocuments(), 0, "the empty placeholder goes too");
});
