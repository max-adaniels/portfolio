(function () {
  var d = document.documentElement;
  var ids = ['drawing-office', 'first-light', 'matchday', 'save-point', 'simple'];
  var t = null;
  d.setAttribute('data-js', '');
  try {
    t = new URLSearchParams(location.search).get('world');
    if (ids.indexOf(t) < 0) t = localStorage.getItem('theme');
  } catch {
    /* storage blocked: open the simple world */
  }
  // Everyone starts in the simple world. The 3D ones are there for whoever picks one.
  if (ids.indexOf(t) < 0) t = 'simple';
  d.setAttribute('data-theme', t);
  // Fetch the world's own lettering with the page, so words don't change shape after they appear.
  var fonts = {
    'drawing-office': ['worlds/drawing-office/NationalPark-600'],
    'first-light': ['worlds/first-light/dela-gothic-one-latin-400-normal'],
    matchday: [
      'worlds/matchday/SairaExtraCondensed-800',
      'worlds/matchday/SairaExtraCondensed-500',
    ],
    'save-point': ['worlds/save-point/Jersey20'],
    simple: ['Archivo-Expanded'],
  };
  fonts[t].forEach(function (name) {
    var link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'font';
    link.type = 'font/woff2';
    link.crossOrigin = '';
    link.href = '/fonts/' + name + '.woff2';
    document.head.appendChild(link);
  });
  // The home page lays itself out around the 3D. Decide on that before the first paint, or every
  // word jumps when the scene starts. Same rules as wants3d(); the engine takes over the canvas.
  if (t === 'simple' || !/^\/(index\.html)?$/.test(location.pathname)) return;
  var want = new URLSearchParams(location.search).get('3d');
  try {
    want = want || localStorage.getItem('3d');
  } catch {
    /* storage blocked: go by the device's settings */
  }
  var saves = navigator.connection && navigator.connection.saveData;
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (want ? want === 'off' : saves || calm) return;
  var canvas = document.createElement('canvas');
  var context = canvas.getContext('webgl2', {
    alpha: false,
    antialias: true,
    powerPreference: 'high-performance',
    // Software rendering would crawl, so those devices keep the plain page.
    failIfMajorPerformanceCaveat: want !== 'force',
  });
  if (!context) return;
  window.worldCanvas = canvas;
  d.setAttribute('data-world-on', '');
})();
