(() => {
  const transitionTargetKey = 'publicPageTransitionTarget';

  try {
    const navigation = performance.getEntriesByType('navigation')[0];
    const authEntry = ['/login', '/admin/login'].includes(window.location.pathname)
      && navigation
      && ['navigate', 'reload'].includes(navigation.type);
    const linkedTransition = navigation?.type === 'navigate'
      && sessionStorage.getItem(transitionTargetKey) === window.location.href;

    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches
      && (authEntry || linkedTransition)) {
      document.documentElement.classList.add('public-transition-pending');
      window.setTimeout(() => {
        document.documentElement.classList.remove('public-transition-pending');
      }, 1200);
    }
  } catch (error) {
    console.error('Unable to prepare the public page transition.', error);
  }
})();
