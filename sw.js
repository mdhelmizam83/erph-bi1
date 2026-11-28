/* e-RPH Bright Minds — service worker
   Strategi:
   - index.html / navigasi  -> AMBIL DARI INTERNET DULU (supaya versi baharu terus masuk)
   - ikon & manifest        -> ambil dari simpanan dulu (laju)
   - panggilan Apps Script  -> tidak pernah disimpan (data mesti terkini)
   Tukar VERSI setiap kali fail dikemas kini. */
var VERSI = 'erph-v12';
var SHELL = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', function(e){
  self.skipWaiting();
  e.waitUntil(caches.open(VERSI).then(function(c){
    return Promise.all(SHELL.map(function(u){ return c.add(u).catch(function(){}); }));
  }));
});

self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(ks){
    return Promise.all(ks.filter(function(k){ return k !== VERSI; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});

// Halaman boleh suruh service worker ini berundur serta-merta.
self.addEventListener('message', function(e){
  if (e.data === 'kemaskini') self.skipWaiting();
});

self.addEventListener('fetch', function(e){
  var req = e.request;
  if (req.method !== 'GET') return;
  if (req.url.indexOf('script.google.com') > -1) return;   // data API: jangan sentuh

  var htmlKah = req.mode === 'navigate' ||
                (req.headers.get('accept') || '').indexOf('text/html') > -1;

  if (htmlKah) {
    // Internet dulu. Kalau tiada talian, baru guna salinan lama.
    // Hanya halaman utama disimpan sebagai salinan. Halaman lain (cth kemaskini.html)
    // tidak pernah disimpan supaya ia sentiasa diambil segar dari internet.
    var laluan = new URL(req.url).pathname;
    var utama = /\/$|\/index\.html$/.test(laluan);
    e.respondWith(
      fetch(req).then(function(res){
        if (utama){
          var salin = res.clone();
          caches.open(VERSI).then(function(c){ c.put('./index.html', salin); });
        }
        return res;
      }).catch(function(){
        if (!utama) throw new Error('tiada talian');
        return caches.match('./index.html').then(function(r){ return r || caches.match('./'); });
      })
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(function(r){
      return r || fetch(req).then(function(res){
        if (res && res.status === 200 && res.type === 'basic'){
          var salin = res.clone();
          caches.open(VERSI).then(function(c){ c.put(req, salin); });
        }
        return res;
      });
    })
  );
});
