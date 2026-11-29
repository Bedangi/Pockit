const STORAGE_KEY = 'pockit_app_state_v2';
let saveQueue = Promise.resolve();

export async function load() {
  try {
    return await loadRemoteState();
  } catch (error) {
    if (error.status !== 401) throw error;
  }

  let serialized;

  try {
    serialized = window.localStorage.getItem(STORAGE_KEY);
  } catch (error) {
    throw new Error('Browser storage is unavailable.', { cause: error });
  }

  if (!serialized) return null;

  try {
    const state = JSON.parse(serialized);
    return state?.isDemo ? state : null;
  } catch (error) {
    throw new Error('Saved Pockit data is not valid JSON.', { cause: error });
  }
}

export async function save(state) {
  const snapshot = JSON.parse(JSON.stringify(state));
  saveQueue = saveQueue.catch(() => undefined).then(async () => {
    if (!snapshot.isDemo && snapshot.user) {
      await request('/api/state', {
        method: 'PUT',
        body: snapshot,
      });
      return;
    }

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  });
  return saveQueue;
}

export async function register({ name, email, password }) {
  await request('/api/auth/signup', {
    method: 'POST',
    body: { name, email, password },
  });
  return loadRemoteState();
}

export async function signIn({ email, password }) {
  await request('/api/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  return loadRemoteState();
}

export async function clearSession() {
  await request('/api/auth/logout', { method: 'POST' });
}

export function clearLocalState() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    throw new Error('Could not clear locally saved Pockit data.', { cause: error });
  }
}

async function loadRemoteState() {
  const result = await request('/api/state');
  return result.state;
}

async function request(path, { method = 'GET', body } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const response = await fetch(path, {
    method,
    headers,
    credentials: 'same-origin',
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  let result;
  try {
    result = await response.json();
  } catch (error) {
    throw new Error('The Pockit API returned an invalid response.', { cause: error });
  }

  if (!response.ok) {
    const apiError = new Error(result.error || 'The Pockit API request failed.');
    apiError.status = response.status;
    throw apiError;
  }
  return result;
}
