/* The live components of the homepage draft. Each <div class="live" data-live="ask|replay|method"> gets the page of that
   component in its embed form as a frame (ask: the page motion-ask-ink, the question in the look of the ink diorama). The frame reports its height in a message; a box with data-design-width draws
   the frame at that width and scales it to the box. */
(function () {
  const FILE = location.protocol === 'file:';
  const TITLES = {
    ask: 'Ask the scene: a SimSpace question with the quantities of its scene state',
    replay: 'Case replay: the program of a workflow runs against its picture',
    method: 'The method overview as a diagram that runs as a loop',
  };
  const PAGES = {ask: 'motion-ask-ink'};   // a part whose page is not motion-<key>
  const FRAME_KEY = '?v=21';   // changes with the pages in the frames
  const frames = new Map();
  function address(key, form) {
    const page = PAGES[key] || `motion-${key}`;
    return `${page}.html` + (FILE ? '' : FRAME_KEY) + '#embed' + (form ? `=${form}` : '');
  }
  function fit(box) {
    const frame = box.querySelector('iframe');
    if (!frame) return;
    const above = Number(box.dataset.designAbove) || 0, height = Number(box.dataset.h) || 0;
    const design = above && window.innerWidth < above ? 0 : Number(box.dataset.designWidth) || 0;   // in a narrow window the frame takes the width of its box
    if (design) {
      const width = box.clientWidth;
      if (!width) return;
      const scale = width / design;
      frame.style.width = `${design}px`;
      frame.style.transform = `scale(${scale})`;
      if (height) {
        frame.style.height = `${height}px`;
        box.style.height = `${Math.ceil(height * scale)}px`;
      }
    } else {
      frame.style.width = '';
      frame.style.transform = '';
      box.style.height = '';
      if (height) frame.style.height = `${height}px`;
    }
  }
  function mount(box) {
    if (box.querySelector('iframe')) return;
    const key = box.dataset.live;
    if (!TITLES[key]) return;
    const frame = document.createElement('iframe');
    frame.title = TITLES[key];
    frame.setAttribute('scrolling', 'no');
    frame.loading = box.dataset.eager ? 'eager' : 'lazy';
    frame.src = address(key, box.dataset.form || '');
    box.append(frame);
    frames.set(frame, box);
    fit(box);
  }
  window.addEventListener('message', event => {
    const data = event.data;
    if (!data || typeof data !== 'object' || !data.moEmbed || !(data.height > 0)) return;
    frames.forEach((box, frame) => {
      if (frame.contentWindow !== event.source) return;
      box.dataset.h = String(Math.round(data.height));
      box.classList.add('is-ready');
      fit(box);
      box.dispatchEvent(new CustomEvent('liveheight'));
    });
  });
  window.addEventListener('resize', () => frames.forEach(box => fit(box)));
  const start = () => document.querySelectorAll('.live[data-live]').forEach(mount);
  window.LiveFrames = {mount, fit};
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.addEventListener('load', start);
})();
