const role = document.body.dataset.authRole;
const signInButton = document.querySelector('#google-sign-in');
const message = document.querySelector('#login-message, #admin-login-message');
const storageKey = 'boses-supabase-auth';

if (['student', 'officer'].includes(role) && signInButton && message) {
  let supabaseClient = null;
  let busy = false;

  function showMessage(text) {
    message.textContent = text;
  }

  function clearOAuthStorage() {
    window.sessionStorage.removeItem(storageKey);
    window.sessionStorage.removeItem(`${storageKey}-code-verifier`);
  }

  function clearCallbackUrl() {
    window.history.replaceState({}, document.title, window.location.pathname);
  }

  async function verifySignedInUser(session) {
    if (!session?.access_token) {
      clearOAuthStorage();
      clearCallbackUrl();
      showMessage('Google sign-in could not be completed. Please try again.');
      return;
    }

    const response = await fetch('/api/auth/google/verify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'BOSES-Client',
      },
      credentials: 'same-origin',
      body: JSON.stringify({ accessToken: session.access_token, role }),
    });
    const result = await response.json();
    if (!response.ok) {
      clearOAuthStorage();
      clearCallbackUrl();
      showMessage(result.error || 'Google sign-in could not be completed. Please try again.');
      return;
    }

    clearOAuthStorage();
    showMessage('Sign-in successful. Redirecting...');
    window.location.assign(role === 'officer' ? '/admin' : '/dashboard');
  }

  async function initialize() {
    signInButton.disabled = true;
    try {
      const response = await fetch('/api/auth/google/config', { cache: 'default' });
      const configuration = await response.json();
      if (!response.ok) {
        showMessage(configuration.error || 'Google sign-in is not available right now.');
        return;
      }
      if (!window.supabase?.createClient) {
        throw new Error('The Supabase sign-in client did not load.');
      }

      supabaseClient = window.supabase.createClient(configuration.url, configuration.anonKey, {
        auth: {
          flowType: 'pkce',
          autoRefreshToken: false,
          detectSessionInUrl: true,
          persistSession: true,
          storage: window.sessionStorage,
          storageKey,
        },
      });

      const query = new URLSearchParams(window.location.search);
      if (query.has('error')) {
        clearOAuthStorage();
        showMessage(query.get('error_description') || 'Google sign-in was cancelled or failed.');
        clearCallbackUrl();
        return;
      }
      if (!query.has('code')) {
        signInButton.disabled = false;
        return;
      }

      busy = true;
      showMessage('Completing secure sign-in...');
      const { data, error } = await supabaseClient.auth.getSession();
      if (error) {
        clearOAuthStorage();
        clearCallbackUrl();
        showMessage(error.message || 'Google sign-in could not be completed. Please try again.');
        return;
      }
      await verifySignedInUser(data.session);
    } catch (error) {
      console.error('Google sign-in initialization failed:', error);
      const query = new URLSearchParams(window.location.search);
      if (query.has('code')) {
        clearOAuthStorage();
        clearCallbackUrl();
      }
      showMessage('Google sign-in is temporarily unavailable. Please try again later.');
    } finally {
      busy = false;
      signInButton.disabled = !supabaseClient;
    }
  }

  signInButton.addEventListener('click', async () => {
    if (!supabaseClient || busy) return;
    busy = true;
    signInButton.disabled = true;
    showMessage('Redirecting to Google...');
    try {
      const { error } = await supabaseClient.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}${window.location.pathname}`,
          scopes: 'openid email profile',
          queryParams: { prompt: 'select_account' },
        },
      });
      if (error) throw error;
    } catch (error) {
      console.error('Google sign-in redirect failed:', error);
      clearOAuthStorage();
      showMessage(error.message || 'Could not start Google sign-in. Please try again.');
      busy = false;
      signInButton.disabled = false;
    }
  });

  initialize();
}
