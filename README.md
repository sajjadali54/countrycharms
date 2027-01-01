# Country Charm

A community travel site where people share honest reviews of places, hotels and food, and readers say whether those reviews are accurate. There are no moderators: everyone looks after their own posts and comments.

Built with React, Express, MongoDB and Redis. The whole project runs on your computer with one command.

**[Read the full guide (PDF)](docs/guide/Country_Charm.pdf)**: architecture, data model, security and API.

![Home page with search, categories and the latest stories](docs/screenshots/home.png)

| Stories on a map | A story page |
|---|---|
| ![World map with a pin for each story](docs/screenshots/map.png) | ![Story with its rating, map and reader votes](docs/screenshots/story.png) |

<details>
<summary>Sharing an experience</summary>

![Form filled in with a place picked from the map](docs/screenshots/share.png)

</details>

## Run it

You only need [Docker Desktop](https://www.docker.com/products/docker-desktop/). There is no need to install Node.js, MongoDB or Redis.

```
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
| Start again with fresh sample stories (deletes all posts, photos and accounts) | `docker compose down -v`, then `docker compose up --build` |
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

**Reading**

- Search, filters and sorting by newest, most trusted or most discussed, all kept in the page address
- A world map of the stories, with the same filters
- Members vote on whether a review is accurate. Doubtful ones are labelled "Disputed by readers", never removed
- Comments with replies, and a private list of saved stories

**Sharing**

- A place, a star rating and one sentence are enough. No account is needed
- Place search on a map while you type fills in the city, country and type. You can drag the pin or use your own location
- Up to five photos, "Would you go again?", and a draft that survives a page refresh

**Your content**

- Members appear under a nickname, and their email stays private
- Only you can edit or delete your posts and comments. Edited ones are marked, because people may have voted on the earlier version


## How it works

![Architecture: the browser talks to nginx, which passes requests to the Express API with MongoDB, Redis and photo storage](docs/guide/architecture.png)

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

## About this project

Country Charm began in 2022 as a React app I made at university, with sample posts in a JavaScript file. In December 2026 I rebuilt it as a full-stack project, because most of my professional work is private.

I used AI assistance to write much of the code. The product decisions are mine, such as replacing moderators with votes from readers. [CLAUDE.md](CLAUDE.md) holds the project notes the assistant worked from.
