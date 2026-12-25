/* The embed form of this page: with #embed in the address the page shows the component alone, without its own heading
   and ground, and tells the page that frames it how tall it is. Used by the homepage draft. */
(function () {
  var script = document.currentScript, key = script ? script.getAttribute('data-key') : '';
  var asked = /(?:^|[#&])embed(?:=([a-z-]+))?/.exec(location.hash);
  if (!asked) return;
  var root = document.documentElement;
  root.classList.add('is-embed');
  if (asked[1]) root.classList.add('is-embed-' + asked[1]);
  if (window.parent === window) return;
  function post() {
    if (!document.body) return;
    window.parent.postMessage({moEmbed: key, height: Math.ceil(document.body.getBoundingClientRect().height)}, '*');
  }
  function start() {
    post();
    if ('ResizeObserver' in window) new ResizeObserver(post).observe(document.body);
    window.addEventListener('resize', post);
    setTimeout(post, 400);
    setTimeout(post, 1600);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.addEventListener('load', post);
})();
