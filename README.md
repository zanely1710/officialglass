# Cineglass · Vercel family edition

A glassy, cinematic movie and series discovery page with TMDB catalog data, movie and TV details, trailer previews, genre browsing, a saved list, and CineSrc playback embeds.

## Deploy to Vercel

1. Upload/import this `cineglass-vercel` folder as a Vercel project, or put its files at the root of a Git repository and import that repository into Vercel.
2. In the Vercel project, open **Settings → Environment Variables** and add the variables below for Production (and Preview if you want to test there).
3. Redeploy after adding or changing environment variables.

| Variable | What to enter |
| --- | --- |
| `TMDB_API_KEY` | Your TMDB API key, or leave empty if using the read token below. |
| `TMDB_READ_ACCESS_TOKEN` | Optional TMDB API Read Access Token. The server uses this when present. |
| `FAMILY_PASSWORD` | The shared passphrase you give to family members. |
| `SESSION_SECRET` | A long, random secret used to sign browser sessions. Keep it private. |

The TMDB credentials are used only in the `/api/tmdb` Vercel function. They are not sent to the browser. Never put secret values in `app.js`, `index.html`, or a public Git repository. The file `.env.example` is only a list of variable names and placeholders.

The family passphrase is the same for everyone. After a successful login, that browser receives a signed, HttpOnly cookie that lasts 24 hours, then the passphrase is required again. Access is not tied to IP addresses. To change the passphrase, update `FAMILY_PASSWORD` in Vercel and redeploy. To invalidate existing sessions too, also change `SESSION_SECRET` and redeploy.

## Local preview

Install Node.js, then from this folder run:

```sh
npm install
npx vercel login
npx vercel link
npx vercel env pull .env.local
npm run dev
```

The environment variable values can also be entered locally in `.env.local`. Keep that file private; it is ignored by Git. Deploy from the Vercel CLI with `npm run deploy` after linking the project.

## Notes

- The movie catalog and artwork come from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.
- Playback uses the CineSrc embed URLs described in the supplied CineSrc documentation. Availability and playback are controlled by that provider.
- Hover previews use YouTube trailer embeds when TMDB has a trailer; browsers may block autoplay, and titles without trailers simply show their artwork.
- TMDB title logos are used when available. Standard text remains as the accessible fallback when a title has no logo artwork.

## Latest Cineglass update

- Search switches directly to a full results view near the top of the page, so the first matching title is visible without scrolling past the featured hero.
- Added People browsing for actors, directors, and creators, with selected film and series credits.
- Added a top-rated films row alongside trending, popular movies, series, genres, and My List.
- Closing the player unloads the embedded frame to stop its playback and audio.
- The player is provided by CineSrc. Ads served inside that third-party player are controlled by CineSrc and cannot be removed by this site.

Keep `.env.local` out of GitHub. For the deployed Vercel site, use the project’s Environment Variables settings.
