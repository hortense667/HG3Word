const cache='hg3mini-'+self.registration.scope+'-010';
self.oninstall=e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(['./','index.html','app.js','app.webmanifest','192.png','512.png'])));
self.onactivate=e=>e.waitUntil(clients.claim());
self.onfetch=e=>{if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope))e.respondWith(caches.open(cache).then(async c=>await c.match(e.request,{ignoreSearch:true})||fetch(e.request)))};
