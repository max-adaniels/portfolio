(function () {
  var d = document.documentElement;
  d.setAttribute('data-js', '');
  try {
    var t = localStorage.getItem('theme');
    if (t === 'dark' || t === 'light') d.setAttribute('data-theme', t);
  } catch {
    /* storage blocked: follow the system theme */
  }
})();
