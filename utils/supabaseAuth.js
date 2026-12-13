function createSupabaseAuth({ env = process.env, fetchImpl = globalThis.fetch } = {}) {
  function getConfiguration() {
    const urlValue = env.SUPABASE_URL?.trim();
    const anonKey = (env.SUPABASE_ANON_KEY || env.SUPABASE_PUBLISHABLE_KEY)?.trim();
    if (!urlValue && !anonKey) return null;
    if (!urlValue || !anonKey) {
      throw new Error('Set both SUPABASE_URL and SUPABASE_ANON_KEY (or SUPABASE_PUBLISHABLE_KEY).');
    }

    let url;
    try {
      url = new URL(urlValue);
    } catch {
      throw new Error('SUPABASE_URL must be a valid HTTPS URL.');
    }
    const isLocalUrl = ['localhost', '127.0.0.1', '::1'].includes(url.hostname);
    if (
      (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLocalUrl))
      || url.username
      || url.password
      || url.pathname !== '/'
      || url.search
      || url.hash
    ) {
      throw new Error('SUPABASE_URL must be an origin using HTTPS except for localhost development.');
    }
    return { url: url.origin, anonKey };
  }

  function getPublicConfig() {
    const configuration = getConfiguration();
    return configuration
      ? { url: configuration.url, anonKey: configuration.anonKey }
      : null;
  }

  function validateConfiguration() {
    if (!getConfiguration()) {
      throw new Error('Set SUPABASE_URL and SUPABASE_ANON_KEY (or SUPABASE_PUBLISHABLE_KEY) for Google sign-in.');
    }
  }

  async function getUser(accessToken) {
    if (typeof accessToken !== 'string' || accessToken.length < 1 || accessToken.length > 8192) {
      return null;
    }
    const configuration = getConfiguration();
    if (!configuration) {
      throw new Error('Supabase Auth is not configured.');
    }
    if (typeof fetchImpl !== 'function') {
      throw new Error('Fetch is unavailable for Supabase Auth verification.');
    }

    const response = await fetchImpl(`${configuration.url}/auth/v1/user`, {
      headers: {
        apikey: configuration.anonKey,
        Authorization: `Bearer ${accessToken}`,
      },
      signal: AbortSignal.timeout(10000),
    });
    if (response.status === 401 || response.status === 403) return null;
    if (!response.ok) {
      const error = new Error(`Supabase Auth user lookup returned ${response.status}.`);
      error.status = 502;
      throw error;
    }

    const user = await response.json();
    return user && typeof user === 'object' && typeof user.id === 'string'
      ? user
      : null;
  }

  return {
    getPublicConfig,
    getUser,
    validateConfiguration,
  };
}

module.exports = createSupabaseAuth;
