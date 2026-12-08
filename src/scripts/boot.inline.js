(function () {
  var d = document.documentElement;
  d.setAttribute('data-js', '');
  try {
    var t = localStorage.getItem('theme');
    if (t === 'dark' || t === 'light') d.setAttribute('data-theme', t);
  } catch {
    /* storage blocked: follow the system theme */
  }
  var v = null;
  var m = /[?&]simple=([01])(?:&|$)/.exec(location.search);
  if (m) {
    v = m[1] === '1' ? 'simple' : 'standard';
    try {
      localStorage.setItem('view', v);
    } catch {
      /* storage blocked: the URL choice lasts for this page */
    }
  } else {
    try {
      v = localStorage.getItem('view');
    } catch {
      /* storage blocked: standard view */
    }
  }
  if (v === 'simple') d.setAttribute('data-view', 'simple');
})();
