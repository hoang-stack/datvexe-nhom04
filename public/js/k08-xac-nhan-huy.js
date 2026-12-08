// Token nằm trong fragment, không đi qua access log hay referrer của HTTP.
const match = /^#([A-Z0-9]{8})\.([A-Za-z0-9_-]{43})$/.exec(window.location.hash);
if (match) {
  document.querySelector('#k08-ma').value = match[1];
  document.querySelector('#k08-token').value = match[2];
  window.history.replaceState(null, '', window.location.pathname);
}
