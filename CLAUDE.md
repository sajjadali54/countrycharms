# Country Charm Project Context

This file is the reusable project handoff for a future ChatGPT, Copilot, Claude, or other coding assistant. Read this file before making changes.

## Project goal

Country Charm is a React travel/community project originally created during undergraduate study. The current goal is to turn it into a presentable full-stack portfolio project with:

- A React frontend
- An Express REST API
- MongoDB persistence
- Redis caching
- Local image uploads
- Accounts, reactions and comments, with no moderators
- A one-command local setup with Docker Compose

It is a portfolio project that people run locally. It will not be deployed.

The project should remain understandable to a junior/full-stack developer and demonstrate practical backend concepts without unnecessary complexity.

## Workspace

The workspace root is:

```text
C:\Users\SajjadAli\Documents\Personal\Codes\Web\web-engineering
```

Important folders:

```text
countrycharm/       React frontend
backend/            Express/MongoDB/Redis API
docker-compose.yml  Runs everything locally
README.md           For visitors: setup, demo accounts and features
docs/guide/         PDF guide and its LaTeX source (update it when features change)
CLAUDE.md           This project handoff file
```

The workspace root is a single Git repository containing both projects.

## Current frontend

Frontend folder:

```text
countrycharm/
```

Main technologies:

- React 19
- React Scripts 5
- React Router DOM
- React Bootstrap / Bootstrap
- React Toastify
- Class components and function components mixed together

Main frontend behavior:

- Loads 9 posts at a time; the server does all filtering, search and pagination
- Category, country, city and keyword filters combine and show as removable chips
- Filters and page live in the address bar, so results can be shared and Back returns to the same list
- Each post has its own story page at `/posts/:id` with reactions, comments and related stories
- Skeleton cards while loading, and an error state with a retry button
- `/share` and `/posts/:id/edit` show the post form (`AddPost.js` inside `SharePage.js`). Posts are public at once; guests are warned that they cannot change them later
- The city is free text with suggestions. The optional address gets suggestions from Photon (`data/places.js`, called from the browser, no key) shown on a Leaflet map (`components/map/`). Picking one stores `location: { lat, lng }`; editing the address text clears it
- The share form is one compact card (sizes in `addpost.css`): place search, country and city, then type, stars and "Go again?", the review, photos and an optional title. A picked place fills in the country and city, and suggests the type until someone chooses one
- Only guests can type a name. Members always post under their alias, and guests cannot use names like "Traveler-123"
- "Use my location" runs only on click, and needs HTTPS or localhost
- Photon and OpenStreetMap tiles are free under fair use: keep the typing pause, the attribution and the note under the field
- Every new post needs a 1-5 `rating`; "Would you go again?" (`wouldReturn`) is optional. Older posts have neither
- `sort` (newest, trusted, discussed) is kept in the address with the filters
- `/map` shows every post that has a `location`, using the same address filters as the list. Posts at the same spot share a pin
- `/saved` lists bookmarked stories, which are private to the account
- Up to 5 photos per post. `image` is the cover and equals `images[0]`; older posts only have `image`, so read photos with `getImages`
- Times show as an age such as "Yesterday at 3:45 PM" (`TimeAgo.jsx`, `formatAge`); the story page also shows the exact time
- Text drafts persist in `sessionStorage`; leaving the page keeps the draft
- Images are checked and previewed in the browser, then sent as `multipart/form-data`
- Posts without a photo (or with a broken one) show a drawn SVG scene from `PostArt.jsx`
- Design: colours, fonts, radii and shadows are CSS variables in `src/index.css`, which also themes Bootstrap. Reuse those variables instead of new hard-coded colours.
- Fonts (Fraunces for headings, DM Sans for text) are self-hosted through Fontsource
- `/login`, and `/account` for editing or deleting your own posts
- `AuthContext.js` holds the logged-in user. Page guards are only for convenience; the API does the real checks

Important frontend files:

```text
countrycharm/src/index.js                     routes
countrycharm/src/index.css                    design tokens and shared styles
countrycharm/src/containers/App.js            public page and filter state
countrycharm/src/containers/SharePage.js
countrycharm/src/containers/AddPost.js          the form itself
countrycharm/src/containers/SearchPost.js
countrycharm/src/containers/StoryPage.js
countrycharm/src/containers/LoginPage.js
countrycharm/src/containers/AccountPage.js
countrycharm/src/containers/SavedPage.js
countrycharm/src/containers/MapPage.js
countrycharm/src/data/api.js                  shared fetch helper and image URLs
countrycharm/src/data/posts.js
countrycharm/src/data/account.js
countrycharm/src/data/story.js
countrycharm/src/components/AuthContext.js
countrycharm/src/components/hero/              hero with keyword search
countrycharm/src/components/post/
countrycharm/src/components/story/            reactions and comments
```

Current API URL:

```text
REACT_APP_API_URL
```

Default:

```text
http://localhost:5000/api
```

The frontend build assumes GitHub Pages home path `/countrycharm/`.

## Current backend

Main technologies: Express 5, Mongoose/MongoDB, Redis (optional cache), Multer, express-session with connect-mongo, Helmet, CORS, express-rate-limit, dotenv.

Structure:

```text
backend/server.js             connects to MongoDB and Redis, then starts the app
backend/app.js                middleware, routes and error handling
backend/routes/               posts, discussion (reactions, comments), auth, account
backend/middleware/           upload, session, auth (loadUser, requireUser)
backend/models/               Post, Comment, Reaction, Saved, User
backend/utils/                cache, pagination, password, publicPosts, scores, validatePost
backend/data/                 sample stories and demo accounts
backend/test/api.test.js
```

API:

```text
GET   /api/health
GET   /api/posts                          newest first
GET   /api/posts/map                      posts with a pin, without texts (max 500)
GET   /api/posts/:id                      { post, reactions, related }
PUT   /api/posts/:id/reaction             { value: "like" / "dislike" / null } (accounts)
PUT   /api/posts/:id/saved                bookmark; DELETE removes it (accounts)
GET   /api/posts/:id/comments             ?before=<last comment id>
POST  /api/posts/:id/comments             { body, parentId? } (accounts)
PUT   /api/comments/:id                   { body } (own comments)
DELETE /api/comments/:id                  own comments
POST  /api/posts                          publish a post; returns id, title
POST  /api/auth/register
POST  /api/auth/login
GET   /api/auth/me
POST  /api/auth/logout
GET   /api/account/posts                  own posts
GET   /api/account/saved                  bookmarked posts
PUT   /api/account/posts/:id              edit; sets editedAt
DELETE /api/account/posts/:id
```

`GET /api/posts` accepts `category`, `country`, `city`, `search`, `sort`, `page` and `limit` (max 100). `trustScore` (Wilson score), `commentCount` and `disputed` are stored on the post by `utils/scores.js` after every vote or comment.

Photos are sent as `images`. An edit also sends `keepImages`, a JSON list of the stored photos to keep.

Ownership (this replaced moderation, at the user's request):

- There are no moderators, roles, review queues or reports. Do not add them back unless asked.
- Everything is public at once. Only the account that wrote a post or comment can edit or delete it.
- Guests can publish posts, but nobody owns those, so they cannot be changed later.
- Edited posts and comments are marked as edited, because people may have voted on the earlier version.
- Emails are collected only for login, never with a post.

Reactions and comments:

- Reactions answer "Was this review accurate?": `like` means accurate, `dislike` means not accurate.
- Reactions, comments and replies need an account. Reading and submitting posts do not.
- One reaction per account per post, enforced by a unique index. Authors cannot rate their own post.
- A post with 5+ votes and 60%+ "not accurate" is labelled "Disputed by readers" (`utils/publicPosts.js`). It is never hidden. This is how the community warns about poor reviews.
- Comments are plain text and show the alias of the writer. Replies are one level deep.
- Deleting a comment that has replies leaves an empty placeholder, which goes when its last reply is deleted.

Validation:

- Title optional (5-120 characters; without one the first sentence of the review is used), body 20-5000, category Place/Hotel/Food, country required, city and address (max 160) optional
- Images: up to 5, JPG, PNG, GIF or WebP, max 5 MB each, and the first bytes must match the type

Security decisions:

- Public responses include only `PUBLIC_FIELDS` in `models/Post.js`. Never return owner IDs or emails publicly.
- Logins use an HttpOnly, SameSite=Lax session cookie, stored in MongoDB because Redis is optional.
- The CORS allowlist rejects unknown origins with 403, which also protects against CSRF.
- Passwords are hashed with scrypt. Failed logins are rate limited.
- The database stores `/uploads/<name>` paths; image URLs sent by clients are ignored, so a post cannot point at an outside image.
- In production `SESSION_SECRET` is required, cookies need HTTPS, and one proxy is trusted.

Caching: Redis caches public lists for `REDIS_CACHE_TTL` seconds and is cleared whenever a post is added, changed, deleted, voted on or commented on. The API works without Redis.

Local setup:

```powershell
cd backend
Copy-Item .env.example .env
npm install
npm run seed            # replaces all posts, comments and reactions with the sample stories
npm start
```

```powershell
cd countrycharm
npm install
npm start
```

Environment variables: `PORT`, `MONGODB_URI`, `REDIS_URL`, `CORS_ORIGINS`, `REDIS_CACHE_TTL`, `SESSION_SECRET`, and optionally `UPLOAD_DIR`.

Docker: `docker compose up --build` serves everything at `http://localhost:3000`. nginx serves React and passes `/api` and `/uploads` to the API. `DEMO_DATA=true` adds sample stories and demo accounts only when the database is empty. `NODE_ENV` is left unset there because production mode needs HTTPS cookies.

Tests: `npm test` in `backend` (needs MongoDB; uses its own `countrycharm_test` database) and in `countrycharm`.

## Current known behavior and constraints

- Anyone can register as a normal user. There is no email verification or password reset.
- Visitor and login cookies need the frontend and API on the same site in production (for example, two subdomains).
- Static hosts such as GitHub Pages need a fallback to `index.html` for direct links such as `/posts/:id`.
- Files uploaded to `backend/uploads/` are not production-safe; use cloud storage in production.
- With no moderators, spam is limited only by rate limits and the "Disputed" label.

## Earlier planning notes

The sections from here to the implementation order are older ideas. Where they mention moderation, the ownership rules above replace them.

## User-requested future direction

The user wants Country Charm to become a stronger portfolio project with:

1. Public post creation with review/moderation.
2. No public edit ability for everyone.
3. A decision between:
   - Account-based ownership with hidden public identity
   - Anonymous comment/history system without accounts
4. Better UI and app features.
5. Security and security-oriented presentation.
6. Dockerized MongoDB and Redis so users only run Docker images/Compose.

## Future option A: account-based ownership with hidden public identity

Goal:

- A user creates an account.
- The account owns posts.
- Owner can edit/delete their own posts.
- Public visitors still cannot see the account identity.
- Public users see an anonymous/public label instead of email/name/account ID.

Suggested account fields:

```text
accountId
email
passwordHash
displayName
publicAlias
role
createdAt
```

Suggested ownership fields on post:

```text
ownerAccountId
publicAlias
```

Public API should never expose:

- Email
- Account ID
- Password hash
- Authentication token
- Private profile details

Suggested behavior:

- Owner can edit/delete own posts.
- Owner cannot edit/delete another account's posts.
- Admin/moderator can moderate.
- Public post card shows anonymous alias or `"Community Member"`.
- Account-based identity remains private.
- Optional anonymous alias can be generated, for example `"Traveler-4821"`.

Authentication options:

- JWT with short-lived access token + refresh cookie
- Session cookie with server-side session
- OAuth later if desired

For a portfolio project, a session cookie or JWT with secure HttpOnly refresh cookie is preferable to storing tokens in localStorage.

## Future option B: anonymous comments with preserved history

Goal:

- A post cannot be edited after publication.
- Anyone can comment without an account.
- Comments can extend reviews or counter arguments.
- A post author can comment as an anonymous participant.
- The author can change perspective through a new comment.
- Comment history preserves how the review evolved.

Suggested comment fields:

```text
commentId
postId
body
authorLabel
createdAt
parentCommentId
status
```

Suggested author labels:

```text
Community Member
Original Poster
Traveler-4821
```

Important:

- Original Poster should be an anonymous label, not a real identity.
- Without accounts, proving that a commenter is the original poster is difficult.
- A public anonymous comment system cannot cryptographically prove original-post authorship unless a secret/claim token is issued when the post is created.
- A secret claim token could be stored only by the creator/browser, but that is still weak and not account-grade ownership.
- If original poster identity must be proven, account-based ownership is better.

Suggested comment behavior:

- Comments are append-only.
- Comments can reply to comments.
- Comments can be reported.
- Comments can be hidden by moderator.
- Comment editing should be limited or unavailable.
- Comment deletion should be soft-delete/hide, not physical deletion.
- Comment history remains visible when appropriate.

## Recommended hybrid direction

For the strongest portfolio project:

1. Add account-based ownership for edit/delete.
2. Keep public identity hidden using generated public aliases.
3. Add anonymous comments for discussion.
4. Add moderation/review for public post submission.
5. Preserve append-only comment history.
6. Never expose account email, account ID, password hash, or auth token.

This hybrid gives:

- Proven ownership
- Private account identity
- Anonymous public presence
- Edit/delete for the owner
- Anonymous discussion
- Moderation
- Strong portfolio presentation

If the user wants maximum simplicity for a first portfolio release, account-based ownership can be added after moderation/comments. Authentication is the largest future feature.

## Future UI and app features

Suggested improvements:

- Modern responsive dashboard layout
- Better post card and article design
- Image preview before publishing
- Drag-and-drop upload
- Image compression/client-side validation
- Loading skeletons
- Empty/error states
- Toast/accessibility improvements
- Keyboard navigation
- Accessible modal/dialog behavior
- Better mobile navigation
- Country/city autocomplete
- Search by keyword
- Sorting by newest/popular
- Popular posts/views
- Favorites/bookmarks
- Report post/comment
- Moderation dashboard
- Admin review queue
- Public status page
- Post submission confirmation
- Submission history for account users
- Anonymous public alias
- Comment threads
- Pagination/infinite scrolling
- SEO metadata
- Open Graph image metadata

## Future security improvements

Suggested security work:

- Authentication and authorization
- Role-based access: user, moderator, admin
- Secure password hashing
- HttpOnly secure cookies or short-lived JWT + refresh cookie
- CSRF protection for cookie auth
- Rate limiting for POST/login/comment
- Login brute-force protection
- Input validation and sanitization
- MongoDB query injection protection
- CORS allowlist
- Helmet security headers
- Content Security Policy
- File MIME validation
- File extension validation
- Image decoding/verification
- Image dimension/size limits
- Virus/malware scanning for production
- Uploaded filename randomization
- Cloud storage signed URLs
- Comment/report abuse controls
- Audit logs for moderation
- Soft delete instead of destructive delete
- Secrets in environment variables
- Production HTTPS
- Error logging without sensitive data
- Automated security tests

## Suggested future implementation order

Steps 1-11 are done, except CSRF tokens (the CORS allowlist and SameSite cookies cover this). Steps 12-13 are not planned, because the project is not being deployed.

1. Add moderation status and admin/moderator queue.
2. Add public submit confirmation and pending review status.
3. Add moderation API with role authorization.
4. Add account/authentication system.
5. Add owner edit/delete for own posts.
6. Hide account identity with generated public aliases.
7. Add anonymous comments/replies.
8. Add reporting and moderator comment hiding.
9. Improve UI/UX/accessibility.
10. Add security headers, CSRF, audit logs, and tests.
11. Add Docker Compose for MongoDB/Redis/API/frontend.
12. Add cloud storage for production uploads.
13. Add production deployment and hosted MongoDB/Redis.

## Instructions for future assistants

- Read this file before changing the project.
- Prefer surgical changes.
- Preserve current behavior unless the user requests a change.
- Do not claim a feature is implemented unless it was tested.
- Use Windows paths with backslashes for PowerShell commands.
- Use `npm run build` for React validation.
- Use `node --check` for backend syntax validation.
- Run the smallest relevant test/build.
- Do not delete unrelated files.
- Do not reset Git or revert user changes.
- Explain a future architecture decision before implementing if it significantly affects behavior.
- For account/authentication work, ask whether the user wants session cookies or JWT.
- For comments, ask whether original-post authorship must be provable.
- For Docker, ask whether the target is development Compose or production Compose.
- For cloud uploads, ask whether the user wants Cloudinary, AWS S3, Azure Blob, or another provider.
- Keep portfolio clarity and beginner readability over unnecessary abstraction.
