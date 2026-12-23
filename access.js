const form = document.querySelector('#unlockForm');
const input = document.querySelector('#password');
const error = document.querySelector('#error');
const submit = form.querySelector('button[type="submit"]');

document.querySelector('#reveal').addEventListener('click', (event) => {
  const visible = input.type === 'text';
  input.type = visible ? 'password' : 'text';
  event.currentTarget.textContent = visible ? 'Show' : 'Hide';
  event.currentTarget.setAttribute('aria-label', visible ? 'Show passphrase' : 'Hide passphrase');
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  error.textContent = '';
  submit.disabled = true;
  submit.querySelector('span').textContent = 'Checking passphrase…';
  try {
    const response = await fetch('/api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: input.value }), signal: AbortSignal.timeout(15000) });
    const data = await response.json().catch(() => null);
    if (!data && response.status === 404) throw new Error('The login server is missing from this Vercel deployment. Redeploy the full Cineglass project, including its api folder.');
    if (!data) throw new Error(`The login server returned an unreadable response (${response.status}).`);
    if (!response.ok) throw new Error(data.error || 'Could not unlock the site.');
    const requested = new URLSearchParams(location.search).get('next') || '/';
    const target = requested.startsWith('/') && !requested.startsWith('//') ? requested : '/';
    location.assign(target);
  } catch (err) {
    error.textContent = err.name === 'TimeoutError' || err.name === 'AbortError' ? 'The login server took too long to reply. Check the latest Vercel deployment, then try again.' : (err.message || 'Could not connect. Please try again.');
    document.querySelector('.access-card').classList.remove('shake');
    void document.querySelector('.access-card').offsetWidth;
    document.querySelector('.access-card').classList.add('shake');
    input.select();
  } finally {
    submit.disabled = false;
    submit.querySelector('span').textContent = 'Unlock the cinema';
  }
});
