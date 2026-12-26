# Ngọc Kiên · Portfolio

Public portfolio for [Ngọc Kiên](https://github.com/ngkien-webdev). The site uses the profile repository’s [`profile/config.json`](https://github.com/ngkien-webdev/ngkien-webdev/blob/main/profile/config.json) and chibi artwork. GitHub Actions fetches public GitHub activity before each deployment and refreshes the site daily.

Run `node build.mjs --preview` beside the local `profile` directory to create `dist/`. Set `PROFILE_DIR` to the profile directory if it lives elsewhere. The published build requires GitHub data and won’t deploy placeholder numbers.
