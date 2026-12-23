const API = 'https://api.themoviedb.org/3';
const json = (status, data) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store' } });
const typeFor = (value) => value === 'tv' ? 'tv' : 'movie';

async function fetchTmdb(endpoint, apiKey, token, params = {}) {
  const url = new URL(`${API}${endpoint}`);
  url.searchParams.set('language', 'en-US');
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== '') url.searchParams.set(key, value);
  if (!token) url.searchParams.set('api_key', apiKey);
  const response = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}`, Accept: 'application/json' } : { Accept: 'application/json' }, signal: AbortSignal.timeout(20_000) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.status_message || `TMDB returned HTTP ${response.status}.`);
  return data;
}

export async function GET(request) {
  if (request.method !== 'GET') return json(405, { error: 'Use GET for catalog requests.' });
  const apiKey = process.env.TMDB_API_KEY;
  const token = process.env.TMDB_READ_ACCESS_TOKEN;
  if (!apiKey && !token) return json(503, { error: 'TMDB is not connected yet. Add TMDB_API_KEY or TMDB_READ_ACCESS_TOKEN in Vercel and redeploy.' });

  const incoming = new URL(request.url);
  const action = incoming.searchParams.get('action') || 'trending';
  const type = typeFor(incoming.searchParams.get('type'));
  const id = incoming.searchParams.get('id');
  const query = (incoming.searchParams.get('query') || '').trim().slice(0, 100);

  try {
    if (action === 'genres') {
      const [movies, shows] = await Promise.all([fetchTmdb('/genre/movie/list', apiKey, token), fetchTmdb('/genre/tv/list', apiKey, token)]);
      const genres = [...(movies.genres || []).map((x) => ({ ...x, type: 'movie' })), ...(shows.genres || []).map((x) => ({ ...x, type: 'tv' }))];
      return json(200, { genres });
    }
    if (action === 'trending') return json(200, await fetchTmdb('/trending/all/week', apiKey, token));
    if (action === 'popular') return json(200, await fetchTmdb(`/${type}/popular`, apiKey, token));
    if (action === 'top-rated') return json(200, await fetchTmdb(`/${type}/top_rated`, apiKey, token));
    if (action === 'search') {
      if (!query) return json(400, { error: 'Type a title or name to search.' });
      return json(200, await fetchTmdb('/search/multi', apiKey, token, { query, include_adult: 'false' }));
    }
    if (action === 'people') {
      if (!query) return json(400, { error: 'Enter an actor, director, or creator name.' });
      return json(200, await fetchTmdb('/search/person', apiKey, token, { query, include_adult: 'false' }));
    }
    if (action === 'person') {
      if (!/^\d+$/.test(id || '')) return json(400, { error: 'That person ID is not valid.' });
      const [person, credits] = await Promise.all([fetchTmdb(`/person/${id}`, apiKey, token), fetchTmdb(`/person/${id}/combined_credits`, apiKey, token)]);
      return json(200, { person, credits });
    }
    if (action === 'genre') {
      const genre = incoming.searchParams.get('genre');
      if (!/^\d+$/.test(genre || '')) return json(400, { error: 'Choose a valid genre.' });
      return json(200, await fetchTmdb(`/discover/${type}`, apiKey, token, { with_genres: genre, sort_by: 'popularity.desc', include_adult: 'false' }));
    }
    if (action === 'details' || action === 'videos' || action === 'artwork') {
      if (!/^\d+$/.test(id || '')) return json(400, { error: 'That title ID is not valid.' });
      if (action === 'videos') return json(200, await fetchTmdb(`/${type}/${id}/videos`, apiKey, token));
      if (action === 'artwork') return json(200, await fetchTmdb(`/${type}/${id}/images`, apiKey, token, { include_image_language: 'en,null' }));
      return json(200, await fetchTmdb(`/${type}/${id}`, apiKey, token, { append_to_response: 'credits,videos,similar,images', include_image_language: 'en,null' }));
    }
    if (action === 'preview') {
      if (!/^\d+$/.test(id || '')) return json(400, { error: 'That title ID is not valid.' });
      const [videos, artwork] = await Promise.all([fetchTmdb(`/${type}/${id}/videos`, apiKey, token), fetchTmdb(`/${type}/${id}/images`, apiKey, token, { include_image_language: 'en,null' })]);
      const trailer = (videos.results || []).filter((video) => video.site === 'YouTube' && ['Trailer', 'Teaser', 'Clip'].includes(video.type)).sort((a, b) => Number(b.official) - Number(a.official))[0] || null;
      const logos = (artwork.logos || []).filter((logo) => logo.file_path).sort((a, b) => Number(b.iso_639_1 === 'en') - Number(a.iso_639_1 === 'en'));
      return json(200, { trailer, logo: logos[0] || null });
    }
    if (action === 'season') {
      const season = incoming.searchParams.get('season') || '1';
      if (type !== 'tv' || !/^\d+$/.test(id || '') || !/^\d+$/.test(season)) return json(400, { error: 'That season is not valid.' });
      return json(200, await fetchTmdb(`/tv/${id}/season/${season}`, apiKey, token));
    }
    return json(400, { error: 'Unknown TMDB action.' });
  } catch (error) {
    return json(error?.name === 'TimeoutError' ? 504 : 502, { error: error.message || 'Could not reach TMDB.' });
  }
}
