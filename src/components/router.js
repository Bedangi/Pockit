const validRoutes = new Set(['/login', '/dashboard', '/goals']);

let isAuthenticated = () => false;
let onRouteChange = () => {};
let listening = false;

export function configureRouter(options) {
  isAuthenticated = options.isAuthenticated;
  onRouteChange = options.onRouteChange;

  if (!listening) {
    window.addEventListener('popstate', () => resolveCurrentRoute());
    listening = true;
  }
}

function getAllowedPath(pathname) {
  const authenticated = isAuthenticated();
  if (!validRoutes.has(pathname)) {
    return authenticated ? '/dashboard' : '/login';
  }
  if (!authenticated && pathname !== '/login') return '/login';
  if (authenticated && pathname === '/login') return '/dashboard';
  return pathname;
}

export function resolveCurrentRoute() {
  const requestedPath = window.location.pathname === '/'
    ? (isAuthenticated() ? '/dashboard' : '/login')
    : window.location.pathname;
  const path = getAllowedPath(requestedPath);

  if (window.location.pathname !== path) {
    window.history.replaceState({}, '', path);
  }
  onRouteChange(path);
}

export function navigateTo(path) {
  const destination = getAllowedPath(path);
  if (window.location.pathname !== destination) {
    window.history.pushState({}, '', destination);
  }
  onRouteChange(destination);
}
