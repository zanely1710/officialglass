const API = '/api/tmdb';
const IMG = 'https://image.tmdb.org/t/p/';
const CINESRC = 'https://cinesrc.st';
const state = { trending: [], movies: [], tv: [], topMovies: [], genres: [], genreType: 'movie', selectedGenre: null, trailerCache: new Map(), heroSequence: 0, searchSequence: 0, peopleSequence: 0, peopleTimer: 0, currentHero: null, activeView: 'home', searchTimer: 0, detail: null, episode: 1, season: 1, seasons: [], watchlist: loadList() };
const $ = (selector) => document.querySelector(selector);
const toast = $('#toast');
let toastTimer;

function loadList() { try { return JSON.parse(localStorage.getItem('cineglass-list') || '[]'); } catch { return []; } }
function persistList() { localStorage.setItem('cineglass-list', JSON.stringify(state.watchlist)); $('#listCount').textContent = String(state.watchlist.length); }
function notice(message) { toast.textContent = message; toast.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('show'), 3200); }
function imageUrl(path, size = 'w500') { return path ? `${IMG}${size}${path}` : ''; }
function titleOf(item) { return item.title || item.name || 'Untitled'; }
function yearOf(item) { return (item.release_date || item.first_air_date || '').slice(0, 4) || '—'; }
function mediaType(item) { return item.media_type || item.type || (item.first_air_date ? 'tv' : 'movie'); }
function safeText(el, value) { el.textContent = value || ''; }

async function api(params) {
  const url = new URL(API, location.origin);
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== '') url.searchParams.set(key, value);
  const response = await fetch(url);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `TMDB request failed (${response.status}).`);
  return data;
}

function loadingRail(id, amount = 7) { const rail = document.getElementById(id); rail.replaceChildren(...Array.from({length: amount}, () => { const s = document.createElement('div'); s.className = 'skeleton'; return s; })); }
function createCard(item, index = 0) {
  const type = mediaType(item);
  if (!['movie', 'tv'].includes(type)) return null;
  const card = document.createElement('article'); card.className = 'movie-card'; card.tabIndex = 0; card.setAttribute('aria-label', `${titleOf(item)}, ${yearOf(item)}`);
  const poster = document.createElement('div'); poster.className = 'poster';
  const posterPath = item.poster_path;
  if (posterPath) { const img = document.createElement('img'); img.src = imageUrl(posterPath, 'w500'); img.alt = `${titleOf(item)} poster`; img.loading = index > 4 ? 'lazy' : 'eager'; img.decoding = 'async'; img.onerror = () => { img.remove(); }; poster.append(img); }
  const preview = document.createElement('div'); preview.className = 'preview-layer'; preview.setAttribute('aria-hidden', 'true');
  const previewTitle = document.createElement('div'); previewTitle.className = 'preview-head'; previewTitle.textContent = titleOf(item); preview.append(previewTitle);
  const previewLabel = document.createElement('div'); previewLabel.className = 'preview-label'; previewLabel.textContent = 'PREVIEW'; preview.append(previewLabel); poster.append(preview);
  const tag = document.createElement('span'); tag.className = 'poster-tag'; tag.textContent = type === 'tv' ? 'SERIES' : 'FILM'; poster.append(tag);
  const rating = document.createElement('span'); rating.className = 'poster-rating'; const star = document.createElement('b'); star.textContent = '✦ '; rating.append(star, document.createTextNode(Number(item.vote_average || 0).toFixed(1))); poster.append(rating);
  const save = document.createElement('button'); save.className = 'card-save'; save.type = 'button'; save.setAttribute('aria-label', 'Add to my list'); save.textContent = '＋';
  const key = `${type}:${item.id}`; const saved = state.watchlist.some((x) => `${x.type}:${x.id}` === key); if (saved) { save.classList.add('saved'); save.textContent = '✓'; save.setAttribute('aria-label', 'Remove from my list'); }
  save.addEventListener('click', (event) => { event.stopPropagation(); toggleSaved(item, type); }); poster.append(save);
  const info = document.createElement('div'); info.className = 'card-info'; const name = document.createElement('div'); name.className = 'card-title'; name.textContent = titleOf(item); const sub = document.createElement('div'); sub.className = 'card-sub'; sub.textContent = `${yearOf(item)}  ·  ${type === 'tv' ? 'Series' : 'Movie'}`; info.append(name, sub);
  let previewTimer = 0;
  card.addEventListener('pointerenter', () => { if (!matchMedia('(hover: hover) and (pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return; previewTimer = setTimeout(() => loadTrailerPreview(item, type, preview), 520); });
  card.addEventListener('pointerleave', () => { clearTimeout(previewTimer); stopTrailerPreview(preview); });
  card.append(poster, info); card.addEventListener('click', () => openDetails(item, type)); card.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openDetails(item, type); } }); return card;
}
async function previewFor(item, type) {
  const cacheKey = `${type}:${item.id}`;
  if (!state.trailerCache.has(cacheKey)) state.trailerCache.set(cacheKey, api({action:'preview', type, id:item.id}).catch(() => ({ trailer: null, logo: null })));
  return state.trailerCache.get(cacheKey);
}
async function loadTrailerPreview(item, type, preview) {
  if (!preview.isConnected || preview.querySelector('iframe')) return;
  const { trailer, logo } = await previewFor(item, type);
  if (logo?.file_path && !preview.querySelector('.preview-title-logo')) { const image = document.createElement('img'); image.className = 'preview-title-logo'; image.src = imageUrl(logo.file_path, 'w300'); image.alt = titleOf(item); image.onerror = () => image.remove(); preview.prepend(image); }
  if (!trailer?.key || !preview.isConnected || !preview.closest('.movie-card')?.matches(':hover')) return;
  const iframe = document.createElement('iframe'); iframe.title = `${titleOf(item)} trailer preview`; iframe.allow = 'autoplay; encrypted-media; picture-in-picture'; iframe.referrerPolicy = 'strict-origin-when-cross-origin';
  iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(trailer.key)}?autoplay=1&mute=1&controls=0&playsinline=1&loop=1&playlist=${encodeURIComponent(trailer.key)}&rel=0&modestbranding=1`;
  preview.prepend(iframe); preview.classList.add('active');
}
function stopTrailerPreview(preview) { preview.classList.remove('active'); preview.querySelector('iframe')?.remove(); }
function renderRail(id, items) { const rail = document.getElementById(id); const cards = items.map(createCard).filter(Boolean); rail.replaceChildren(...cards); if (!cards.length) rail.innerHTML = '<p class="empty-list">Nothing to show just yet.</p>'; }
function setHero(item) {
  if (!item) return; state.currentHero = item;
  const sequence = ++state.heroSequence; const logo = $('#heroLogo'); logo.classList.add('hidden'); logo.removeAttribute('src'); $('#heroTitle').classList.remove('hidden');
  const backdrop = $('#heroBackdrop'); backdrop.style.backgroundImage = item.backdrop_path ? `url("${imageUrl(item.backdrop_path, 'w1280')}")` : 'radial-gradient(ellipse at 75% 35%, #454533, #20201e 63%)';
  const name = titleOf(item); safeText($('#heroTitle'), name);
  $('#heroTitle').innerHTML = '';
  const first = document.createElement('span'); first.textContent = name; $('#heroTitle').append(first);
  safeText($('#heroDescription'), item.overview || 'A good story is waiting. Find out what happens next.');
  safeText($('#heroOverline'), `${mediaType(item) === 'tv' ? 'SERIES' : 'FEATURED FILM'} · ${yearOf(item)} · ✦ ${Number(item.vote_average || 0).toFixed(1)}`);
  $('#heroPlay').disabled = false; $('#heroDetails').disabled = false;
  $('#heroDots').replaceChildren(...state.trending.slice(0, 5).map((entry, index) => { const dot = document.createElement('button'); dot.className = entry.id === item.id && mediaType(entry) === mediaType(item) ? 'active' : ''; dot.setAttribute('aria-label', `Feature ${titleOf(entry)}`); dot.addEventListener('click', () => setHero(entry)); return dot; }));
  $('#heroTitle').classList.remove('hero-swap'); void $('#heroTitle').offsetWidth; $('#heroTitle').classList.add('hero-swap');
  previewFor(item, mediaType(item)).then(({logo: artwork}) => { if (sequence !== state.heroSequence || !artwork?.file_path) return; logo.src = imageUrl(artwork.file_path, 'w500'); logo.alt = name; logo.onload = () => { if (sequence === state.heroSequence) { logo.classList.remove('hidden'); $('#heroTitle').classList.add('hidden'); } }; logo.onerror = () => logo.removeAttribute('src'); });
}
function toggleSaved(item, type = mediaType(item)) {
  const key = `${type}:${item.id}`; const exists = state.watchlist.some((x) => `${x.type}:${x.id}` === key);
  if (exists) state.watchlist = state.watchlist.filter((x) => `${x.type}:${x.id}` !== key);
  else state.watchlist.unshift({ id: item.id, type, title: titleOf(item), name: item.name, poster_path: item.poster_path, backdrop_path: item.backdrop_path, overview: item.overview, release_date: item.release_date, first_air_date: item.first_air_date, vote_average: item.vote_average });
  persistList(); if (state.activeView === 'list') renderList();
  const saveButton = $('#saveTitle'); if (state.detail?.id === item.id) updateSaveButton(item, type);
  notice(exists ? 'Removed from your list.' : 'Saved for a movie night.');
}
function updateSaveButton(item, type) { const exists = state.watchlist.some((x) => x.id === item.id && x.type === type); $('#saveTitle').innerHTML = exists ? '<span>✓</span> In my list' : '<span>＋</span> Add to my list'; }

async function openDetails(item, type = mediaType(item)) {
  try {
    state.detail = { ...item, type }; $('#detailTitle').textContent = titleOf(item); $('#detailOverview').textContent = item.overview || 'Loading a little more about this one…'; $('#detailMeta').replaceChildren(); $('#detailBackdrop').style.backgroundImage = item.backdrop_path ? `url("${imageUrl(item.backdrop_path, 'w1280')}")` : '';
    $('#detailTag').textContent = type === 'tv' ? 'SERIES · READY TO EXPLORE' : 'FEATURE FILM · READY TO PLAY'; $('#episodeControls').classList.toggle('hidden', type !== 'tv'); $('#detailDialog').showModal(); updateSaveButton(item, type);
    const data = await api({action: 'details', type, id: item.id}); state.detail = {...data, type};
    $('#detailTitle').textContent = titleOf(data); $('#detailLogo').classList.add('hidden'); $('#detailLogo').removeAttribute('src'); $('#detailTitle').classList.remove('hidden');
    const logo = (data.images?.logos || []).filter((entry) => entry.file_path).sort((a,b) => Number(b.iso_639_1 === 'en') - Number(a.iso_639_1 === 'en'))[0];
    if (logo) { $('#detailLogo').src = imageUrl(logo.file_path, 'w500'); $('#detailLogo').alt = titleOf(data); $('#detailLogo').onload = () => { $('#detailLogo').classList.remove('hidden'); $('#detailTitle').classList.add('hidden'); }; }
    $('#detailOverview').textContent = data.overview || 'No synopsis is available yet.';
    const meta = [yearOf(data), data.runtime ? `${data.runtime} min` : (data.number_of_seasons ? `${data.number_of_seasons} seasons` : ''), ...(data.genres || []).slice(0, 3).map((g) => g.name), `✦ ${Number(data.vote_average || 0).toFixed(1)}`].filter(Boolean);
    $('#detailMeta').textContent = meta.join('  ·  '); if (data.backdrop_path) $('#detailBackdrop').style.backgroundImage = `url("${imageUrl(data.backdrop_path, 'w1280')}")`;
    if (type === 'tv') { state.seasons = (data.seasons || []).filter((season) => season.season_number > 0); await populateSeasons(); }
  } catch (error) { $('#detailOverview').textContent = error.message; }
}
async function populateSeasons() {
  const select = $('#seasonSelect'); select.replaceChildren(...state.seasons.map((season) => { const opt = document.createElement('option'); opt.value = season.season_number; opt.textContent = season.name || `Season ${season.season_number}`; return opt; }));
  state.season = Number(select.value || 1); await loadEpisodes(state.season); select.onchange = () => { state.season = Number(select.value); loadEpisodes(state.season); };
}
async function loadEpisodes(seasonNumber) {
  const select = $('#episodeSelect'); select.replaceChildren(); const wait = document.createElement('option'); wait.textContent = 'Loading…'; select.append(wait);
  try { const data = await api({action:'season', id: state.detail.id, season: seasonNumber}); select.replaceChildren(...(data.episodes || []).map((episode) => { const option = document.createElement('option'); option.value = episode.episode_number; option.textContent = `E${String(episode.episode_number).padStart(2,'0')} · ${episode.name || 'Episode'}`; return option; })); state.episode = Number(select.value || 1); select.onchange = () => { state.episode = Number(select.value); }; }
  catch { select.replaceChildren(); const opt = document.createElement('option'); opt.value='1'; opt.textContent='Episode 1'; select.append(opt); }
}
function playCurrent() {
  if (!state.detail) return; const detail = state.detail; $('#detailDialog').close();
  const season = Number($('#seasonSelect').value || state.season || 1); const episode = Number($('#episodeSelect').value || state.episode || 1);
  const url = new URL(`${CINESRC}/embed/${detail.type}/${detail.id}`);
  url.searchParams.set('autoplay','true'); url.searchParams.set('color','#d8f34e'); url.searchParams.set('back','close');
  if (detail.type === 'tv') { url.searchParams.set('s', String(season)); url.searchParams.set('e', String(episode)); url.searchParams.set('autonext','true'); }
  $('#streamPlayer').src = 'about:blank'; $('#playerTitle').textContent = detail.type === 'tv' ? `${titleOf(detail)} · S${season} E${episode}` : titleOf(detail);
  $('#playerFallback').classList.add('hidden'); $('#playerStatus').textContent = 'Connecting to player…'; $('#streamPlayer').src = url.toString(); $('#playerDialog').showModal();
}

async function loadHome() {
  ['trendingRail','topMoviesRail','moviesRail','tvRail'].forEach((id) => loadingRail(id));
  try {
    const [trending, movies, tv, topMovies] = await Promise.all([api({action:'trending'}), api({action:'popular', type:'movie'}), api({action:'popular', type:'tv'}), api({action:'top-rated', type:'movie'}), loadGenres()]);
    state.trending = (trending.results || []).filter((item) => item.adult !== true); state.movies = (movies.results || []).filter((item) => item.adult !== true); state.tv = (tv.results || []).filter((item) => item.adult !== true); state.topMovies = (topMovies.results || []).filter((item) => item.adult !== true);
    setHero(state.trending.find((item) => item.backdrop_path) || state.trending[0]); renderRail('trendingRail', state.trending); renderRail('topMoviesRail', state.topMovies); renderRail('moviesRail', state.movies); renderRail('tvRail', state.tv);
  } catch (error) { ['trendingRail','topMoviesRail','moviesRail','tvRail'].forEach((id) => { document.getElementById(id).replaceChildren(); }); notice(`${error.message} Add your TMDB credentials in Vercel to load the catalog.`); }
}
async function loadGenres() {
  try { const data = await api({action:'genres'}); state.genres = data.genres || []; renderGenres(); }
  catch { state.genres = []; }
}
function renderGenres() {
  const chips = $('#genreChips'); const all = document.createElement('button'); all.className = `genre-chip ${state.selectedGenre ? '' : 'selected'}`; all.dataset.genre = 'all'; all.innerHTML = '<span class="chip-icon">✳</span> All moods'; all.addEventListener('click', () => chooseGenre(null));
  const icon = {Action:'⚡',Adventure:'✦',Animation:'✿',Comedy:'☻',Crime:'◈',Documentary:'◎',Drama:'◒',Family:'⌂',Fantasy:'✧',History:'⌛',Horror:'☾',Music:'♫',Mystery:'⌕',Romance:'♡',Science:'✳',Thriller:'◉',War:'✹',Western:'✷'};
  const buttons = state.genres.filter((genre) => genre.type === state.genreType).map((genre) => { const button = document.createElement('button'); button.className = `genre-chip ${state.selectedGenre?.id === genre.id && state.selectedGenre?.type === genre.type ? 'selected' : ''}`; const mark = document.createElement('span'); mark.className = 'chip-icon'; mark.textContent = icon[genre.name] || '✧'; button.append(mark, document.createTextNode(` ${genre.name}`)); button.addEventListener('click', () => chooseGenre(genre)); return button; });
  chips.replaceChildren(all, ...buttons);
}
async function chooseGenre(genre) {
  state.selectedGenre = genre; renderGenres(); $('#searchInput').value = ''; $('#searchSummary').textContent = '';
  if (!genre) { $('#railHeadMovies').textContent = 'Movies worth the night'; $('#railHeadTv').textContent = 'Series to settle into'; showView('home'); return; }
  state.activeView = 'genre'; document.querySelectorAll('.nav-link').forEach((button)=>button.classList.remove('selected')); $('#sectionHeading').textContent = `In a ${genre.name.toLowerCase()} mood.`; $('#railTrending').classList.add('hidden'); $('#railTopMovies').classList.add('hidden'); $('#railList').classList.add('hidden'); $('#railSearch').classList.add('hidden'); $('#railArtists').classList.add('hidden'); $('#railMovies').classList.remove('hidden'); $('#railTv').classList.remove('hidden');
  state.genreType = genre.type; renderGenres(); document.querySelectorAll('[data-genre-type]').forEach((button)=>button.classList.toggle('active',button.dataset.genreType===genre.type));
  $('#railHeadMovies').textContent = `${genre.name} movies`; $('#railHeadTv').textContent = `${genre.name} series`; $('#railMovies').classList.toggle('hidden', genre.type !== 'movie'); $('#railTv').classList.toggle('hidden', genre.type !== 'tv');
  const target = genre.type === 'tv' ? 'tvRail' : 'moviesRail'; loadingRail(target,5);
  try { const data = await api({action:'genre',type:genre.type,genre:genre.id}); renderRail(target,(data.results||[]).filter((x)=>!x.adult)); }
  catch(error){notice(error.message);}
}
function renderList() { $('#listCount').textContent = String(state.watchlist.length); const grid = $('#listGrid'); grid.replaceChildren(...state.watchlist.map((item, i) => createCard(item, i)).filter(Boolean)); $('#emptyList').classList.toggle('hidden', state.watchlist.length > 0); }
async function search(query) {
  const clean = query.trim();
  if (!clean) { state.searchSequence++; $('#searchSummary').textContent = ''; $('#searchInput').value = ''; showView('home'); return; }
  const sequence = ++state.searchSequence; const firstSearch = !$('#home').classList.contains('search-mode');
  $('#home').classList.add('search-mode'); state.activeView = 'search';
  $('#railSearch').classList.remove('hidden'); $('#railArtists').classList.add('hidden'); $('#railTrending').classList.add('hidden'); $('#railMovies').classList.add('hidden'); $('#railTv').classList.add('hidden'); $('#railList').classList.add('hidden'); $('#searchHeading').textContent = `Results for “${clean}”`; $('#searchSummary').textContent = 'Finding your titles…'; $('#searchGrid').replaceChildren(...Array.from({length:6},()=>{const x=document.createElement('div');x.className='skeleton';return x;})); $('#emptySearch').classList.add('hidden');
  if (firstSearch) requestAnimationFrame(() => $('#railSearch').scrollIntoView({behavior:'smooth',block:'start'}));
  try { const data = await api({action:'search', query:clean}); if (sequence !== state.searchSequence) return; const results = (data.results || []).filter((item) => !item.adult && ['movie','tv'].includes(item.media_type)); const cards=results.map(createCard).filter(Boolean); $('#searchGrid').replaceChildren(...cards); $('#emptySearch').classList.toggle('hidden', cards.length > 0); $('#searchSummary').textContent = `${data.total_results || cards.length} titles found`; }
  catch (error) { if (sequence !== state.searchSequence) return; $('#searchGrid').replaceChildren(); $('#searchSummary').textContent = ''; $('#emptySearch').textContent=error.message; $('#emptySearch').classList.remove('hidden'); }
}
function renderPeople(items) {
  const cards = (items || []).filter((person) => person.profile_path && !person.adult).slice(0, 24).map((person) => {
    const card = document.createElement('button'); card.type = 'button'; card.className = 'person-card';
    const photo = document.createElement('img'); photo.src = imageUrl(person.profile_path, 'w300'); photo.alt = `${person.name} portrait`; photo.loading = 'lazy'; photo.onerror = () => { photo.src = ''; photo.classList.add('portrait-missing'); };
    const name = document.createElement('strong'); name.textContent = person.name || 'Artist';
    const role = document.createElement('span'); role.textContent = person.known_for_department || 'Performer';
    const known = document.createElement('small'); known.textContent = (person.known_for || []).slice(0, 2).map(titleOf).join(' · ') || 'Explore credits';
    card.append(photo, name, role, known); card.addEventListener('click', () => openPerson(person)); return card;
  });
  $('#peopleGrid').replaceChildren(...cards); $('#emptyPeople').classList.toggle('hidden', cards.length > 0);
}
async function searchPeople(query) {
  const clean = query.trim(); const sequence = ++state.peopleSequence;
  $('#personFilmography').classList.add('hidden'); $('#peopleGrid').classList.remove('hidden');
  if (!clean) { $('#peopleGrid').replaceChildren(); $('#emptyPeople').textContent = 'Search for an actor, director, or creator to explore their work.'; $('#emptyPeople').classList.remove('hidden'); return; }
  $('#emptyPeople').classList.add('hidden'); $('#peopleGrid').replaceChildren(...Array.from({length:6},()=>{const item=document.createElement('div');item.className='person-skeleton';return item;}));
  try { const data = await api({action:'people', query:clean}); if (sequence !== state.peopleSequence) return; renderPeople(data.results || []); if (!data.results?.length) { $('#emptyPeople').textContent = `No people found for “${clean}”.`; $('#emptyPeople').classList.remove('hidden'); } }
  catch (error) { if (sequence !== state.peopleSequence) return; $('#peopleGrid').replaceChildren(); $('#emptyPeople').textContent = error.message; $('#emptyPeople').classList.remove('hidden'); }
}
async function openPerson(person) {
  $('#peopleGrid').classList.add('hidden'); $('#emptyPeople').classList.add('hidden'); $('#personFilmography').classList.remove('hidden'); $('#personCreditHeading').textContent = `${person.name} · Filmography`; $('#peopleFilmographyGrid').replaceChildren(...Array.from({length:6},()=>{const item=document.createElement('div');item.className='skeleton';return item;}));
  try { const data = await api({action:'person', id:person.id}); const credits = [...(data.credits?.cast || []), ...(data.credits?.crew || [])].filter((item) => !item.adult && ['movie','tv'].includes(item.media_type)); const unique = [...new Map(credits.map((item) => [`${item.media_type}:${item.id}`, item])).values()].sort((a,b) => Number(b.popularity || 0) - Number(a.popularity || 0)).slice(0, 30); $('#personCreditHeading').textContent = `${data.person?.name || person.name} · Selected work`; $('#peopleFilmographyGrid').replaceChildren(...unique.map(createCard).filter(Boolean)); if (!unique.length) $('#peopleFilmographyGrid').innerHTML = '<p class="empty-list">No public film and series credits found.</p>'; }
  catch (error) { $('#peopleFilmographyGrid').replaceChildren(); const message = document.createElement('p'); message.className = 'empty-list'; message.textContent = error.message; $('#peopleFilmographyGrid').append(message); }
}
function showView(view) {
  if (view !== 'search') state.searchSequence++;
  state.selectedGenre = null; renderGenres(); document.querySelectorAll('[data-genre-type]').forEach((button)=>button.classList.toggle('active',button.dataset.genreType===state.genreType)); $('#railHeadMovies').textContent = 'Movies worth the night'; $('#railHeadTv').textContent = 'Series to settle into';
  $('#home').classList.toggle('search-mode', view === 'search'); $('#home').classList.toggle('browse-mode', view === 'artists');
  state.activeView=view; document.querySelectorAll('.nav-link').forEach((button)=>button.classList.toggle('selected',button.dataset.view===view));
  const searching = view === 'search'; $('#railSearch').classList.toggle('hidden', !searching); $('#railArtists').classList.toggle('hidden', view !== 'artists'); $('#railList').classList.toggle('hidden', view !== 'list');
  $('#railTrending').classList.toggle('hidden', ['list','movies','tv','search','artists'].includes(view)); $('#railTopMovies').classList.toggle('hidden', ['list','tv','search','artists'].includes(view)); $('#railMovies').classList.toggle('hidden', ['list','tv','search','artists'].includes(view)); $('#railTv').classList.toggle('hidden', ['list','movies','search','artists'].includes(view));
  const heading = {home:'A little bit of everything.',movies:'A movie for the mood.',tv:'A series to settle into.',artists:'People who make the stories.',list:'Saved for later.',search:'Search'}[view] || 'A little bit of everything.'; $('#sectionHeading').textContent=heading;
  if(view==='list')renderList(); if(view==='movies')document.getElementById('railMovies').scrollIntoView({behavior:'smooth',block:'start'}); if(view==='tv')document.getElementById('railTv').scrollIntoView({behavior:'smooth',block:'start'}); if(view==='artists')document.getElementById('railArtists').scrollIntoView({behavior:'smooth',block:'start'});
}

document.querySelectorAll('.nav-link').forEach((button)=>button.addEventListener('click',()=>{ $('#searchInput').value=''; $('#searchSummary').textContent=''; showView(button.dataset.view); }));
$('#heroPlay').addEventListener('click',()=>state.currentHero&&openDetails(state.currentHero,mediaType(state.currentHero)).then(()=>setTimeout(()=>playCurrent(),350)));
$('#heroDetails').addEventListener('click',()=>state.currentHero&&openDetails(state.currentHero,mediaType(state.currentHero)));
$('#detailPlay').addEventListener('click',playCurrent); $('#saveTitle').addEventListener('click',()=>state.detail&&toggleSaved(state.detail,state.detail.type));
document.querySelectorAll('[data-close]').forEach((button)=>button.addEventListener('click',()=>document.getElementById(button.dataset.close).close()));
document.querySelectorAll('dialog').forEach((dialog)=>dialog.addEventListener('click',(event)=>{if(event.target===dialog)dialog.close();}));
$('#searchInput').addEventListener('input',(event)=>{clearTimeout(state.searchTimer);const value=event.target.value;state.searchTimer=setTimeout(()=>search(value),320);});
$('#peopleSearchInput').addEventListener('input',(event)=>{clearTimeout(state.peopleTimer);const value=event.target.value;state.peopleTimer=setTimeout(()=>searchPeople(value),320);});
$('#backToPeople').addEventListener('click',()=>{state.peopleSequence++;$('#personFilmography').classList.add('hidden');$('#peopleGrid').classList.remove('hidden');searchPeople($('#peopleSearchInput').value);});
$('#mobileSearch').addEventListener('click',()=>{$('.searchbox').classList.toggle('open');$('#searchInput').focus();});
$('#profileButton').addEventListener('click',()=>notice('Cineglass · a tiny independent movie-night concept.'));
$('#genrePrev').addEventListener('click',()=>$('#genreChips').scrollBy({left:-360,behavior:'smooth'})); $('#genreNext').addEventListener('click',()=>$('#genreChips').scrollBy({left:360,behavior:'smooth'}));
document.querySelectorAll('[data-genre-type]').forEach((button)=>button.addEventListener('click',()=>{state.genreType=button.dataset.genreType;state.selectedGenre=null;renderGenres();document.querySelectorAll('[data-genre-type]').forEach((item)=>item.classList.toggle('active',item===button));if(state.activeView==='genre')showView('home');}));
document.querySelectorAll('[data-scroll]').forEach((button)=>button.addEventListener('click',()=>document.getElementById(button.dataset.scroll).scrollBy({left:Number(button.dataset.dir)*520,behavior:'smooth'})));
$('#streamPlayer').addEventListener('load',()=>{if($('#streamPlayer').src){$('#playerStatus').textContent='Player loaded · choose play if the stream does not start automatically';}});
$('#playerDialog').addEventListener('close',()=>{ $('#streamPlayer').src='about:blank'; $('#playerFallback').classList.add('hidden'); $('#playerStatus').textContent='Playback stopped'; });
window.addEventListener('message',(event)=>{if(event.origin!==CINESRC)return;const data=event.data||{};if(data.type==='cinesrc:ready')$('#playerStatus').textContent='Player ready';if(data.type==='cinesrc:play')$('#playerStatus').textContent='Now playing';if(data.type==='cinesrc:error'){ $('#playerStatus').textContent='Stream unavailable';$('#playerFallback').classList.remove('hidden');}if(data.type==='cinesrc:close')$('#playerDialog').close();if(data.type==='cinesrc:ended')$('#playerStatus').textContent='Playback ended';});
document.addEventListener('keydown',(event)=>{if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'){event.preventDefault();$('#searchInput').focus();$('.searchbox').classList.add('open');}if(event.key==='Escape'){if($('#playerDialog').open)$('#playerDialog').close();if($('#detailDialog').open)$('#detailDialog').close();}});
window.addEventListener('beforeunload',()=>{if($('#streamPlayer').src)$('#streamPlayer').src='about:blank';});
persistList(); loadHome();
