# Country Charm

A community travel site where people share honest reviews of places, hotels and food, and readers say whether those reviews are accurate.

Built with React, Express, MongoDB and Redis. The whole project runs on your computer with one command.

<!-- Add screenshots here: home page, story page, moderation -->

## Run it

You only need [Docker Desktop](https://www.docker.com/products/docker-desktop/). There is no need to install Node.js, MongoDB or Redis.

```
docker compose up --build
```

The first start takes a few minutes. Then open **http://localhost:3000**. Sample stories are added automatically.

| Demo account | Email | Password |
|---|---|---|
| Member | `traveler@demo.local` | `countrycharm-demo` |
| Moderator | `moderator@demo.local` | `countrycharm-demo` |

These accounts exist only in your own local copy.

| To do this | Run |
|---|---|
| Stop | `docker compose down` |
| Stop and delete all data | `docker compose down -v` |
| Use another port | Set `WEB_PORT=8080` in a file named `.env` next to `docker-compose.yml` |

## Things to try

1. Search for "tea", filter by country, then share the page address: the filters are part of it.
2. Open the "Lake view" hotel in Agra, which readers have marked as disputed.
3. Log in as the member. React, reply to a comment, and find a moderator's note under **My posts**.
4. Share a post, then log in as the moderator to approve it.

## Features

- **Stories:** search, filters, photo uploads and a shareable page for each story
- **Reactions:** members vote on whether a review is accurate; doubtful reviews are labelled, not removed
- **Comments:** one level of replies, author badges and reporting
- **Accounts:** public nicknames, private emails, and edit or delete for your own posts
- **Moderation:** every new or edited post is reviewed, and every decision is recorded

## How it works

```
Browser ──> web (nginx + React) ──> api (Express) ──> MongoDB   posts, accounts, sessions
                                                 └──> Redis     cached post lists
```

Only the website is reachable from outside Docker. The API still works if Redis is down, just without the cache.

Some decisions worth a look:

- Passwords are hashed with scrypt, and sessions use cookies that page scripts cannot read.
- Public responses contain only listed fields, so private data stays private by default.
- Uploads are checked by their content, not just their name, and are saved under random names.
- Editing an approved post sends it back to review, so approved content cannot be swapped.

## Develop without Docker

You need Node.js 22 or newer and MongoDB. Redis is optional.

```
cd backend
npm install
npm run seed      # replaces all posts, comments and reactions with the sample stories
npm start
```

```
cd countrycharm
npm install
npm start
```

Copy `backend/.env.example` to `backend/.env` to change settings. `npm run create-admin` in `backend` creates your own admin account.

Run `npm test` in either folder. The backend tests need MongoDB and use their own database.
