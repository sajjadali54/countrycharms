# Country Charm

A community travel site where people share honest reviews of places, hotels and food, and readers say whether those reviews are accurate. There are no moderators: everyone looks after their own posts and comments.

Built with React, Express, MongoDB and Redis. The whole project runs on your computer with one command.

<!-- Add screenshots here: home page, story page, My posts -->

## Run it

You only need [Docker Desktop](https://www.docker.com/products/docker-desktop/). There is no need to install Node.js, MongoDB or Redis.

```
docker compose down -v
docker compose up --build
```

The first start takes a few minutes. Then open **http://localhost:3000**. Sample stories are added automatically.

| Demo account | Email | Password |
|---|---|---|
| Member | `traveler@demo.local` | `countrycharm-demo` |
| Second member | `guide@demo.local` | `countrycharm-demo` |

These accounts exist only in your own local copy.

| To do this | Run |
|---|---|
| Stop | `docker compose down` |
| Stop and delete all data | `docker compose down -v` |
| Use another port | Set `WEB_PORT=8080` in a file named `.env` next to `docker-compose.yml` |

## Things to try

1. Search for "tea", filter by country, then share the page address: the filters are part of it.
2. Choose **Map** to see stories around the world, then pick a pin.
3. Open the "Lake view" hotel in Agra, which readers have marked as disputed.
4. Sort by "Most trusted". One vote out of one ranks below 19 out of 20.
5. Log in as the member. Save a story, react to a story, reply to a comment, then edit or delete your own.
6. Share an experience. Start typing an address, such as "Eiffel", and pick it on the map. It is public at once, and you can change it under **My posts**.
7. Log in as the second member to see that you cannot change other people's content.

## Features

- **Stories:** search, filters, photo uploads and a shareable page for each story
- **Quick to share:** a place, stars and a sentence are enough; the map fills in the city, country and type
- **Ratings:** 1 to 5 stars and "Would you go again?"
- **Sorting:** newest, most trusted or most discussed
- **Locations:** address suggestions on a map while you type, a pin you can drag, "Use my location", and a Google Maps link (no API keys needed)
- **Map:** every story with a pin on one map, with the same filters as the list
- **Photos:** up to five per story, with a full-size viewer
- **Saved stories:** a private list for your next trip
- **Reactions:** members vote on whether a review is accurate; doubtful reviews are labelled "Disputed by readers", never removed
- **Comments:** one level of replies and author badges; edit or delete your own at any time
- **Accounts:** public nicknames, private emails, and edit or delete for your own posts
- **Honest edits:** changed posts and comments are marked as edited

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
- Only the writer can change a post or comment, and the API checks this on every request.
- Deleting a comment that has replies erases its text but keeps other people's replies.
- "Most trusted" uses the Wilson score, so a few lucky votes cannot beat many good ones.

Maps use [OpenStreetMap](https://www.openstreetmap.org/copyright) data, with address search by [Photon](https://photon.komoot.io). Location details entered in the form, and your position if you choose "Use my location", are sent to Photon. Without internet access, everything else still works.

## Develop without Docker

You need Node.js 22 or newer and MongoDB. Redis is optional.

```
cd backend
npm install
npm run seed      # replaces all posts, comments, reactions and saved stories with the sample stories
npm start
```

```
cd countrycharm
npm install
npm start
```

Copy `backend/.env.example` to `backend/.env` to change settings.

Run `npm test` in either folder. The backend tests need MongoDB and use their own database.
