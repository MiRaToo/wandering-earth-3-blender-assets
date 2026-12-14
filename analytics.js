// Count only visits to the published GitHub Pages site, never offline copies.
(() => {
  if (location.protocol !== 'https:' || location.hostname !== 'miratoo.github.io' ||
      !/^\/wandering-earth-3-blender-assets(?:\/|$)/.test(location.pathname)) return;
  const beacon = document.createElement('script');
  beacon.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  beacon.async = true;
  beacon.setAttribute('data-cf-beacon', JSON.stringify({ token: '0feaa72d560040f6bcc9c8d93f981b45' }));
  document.body.appendChild(beacon);
})();
