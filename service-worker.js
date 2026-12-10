const CACHE_NAME = "momo-money-v1";

const APP_FILES = [
    "./",
    "./index.html",
    "./manifest.json",

    "./css/styles.css",
    "./css/settings.css",
    "./css/achievements.css",

    "./js/revenue.js",
    "./js/tax.js",
    "./js/database.js",
    "./js/settings.js",
    "./js/achievements.js",
    "./js/backup.js",
    "./js/app.js"
];


/* INSTALL */

self.addEventListener("install", event => {

    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(APP_FILES))
    );

});


/* ACTIVATE */

self.addEventListener("activate", event => {

    event.waitUntil(

        caches.keys().then(keys =>

            Promise.all(

                keys
                    .filter(key =>
                        key.startsWith("momo-money-") &&
                        key !== CACHE_NAME
                    )
                    .map(key => caches.delete(key))

            )

        ).then(() => self.clients.claim())

    );

});


/* OFFLINE ACCESS */

self.addEventListener("fetch", event => {

    if (event.request.method !== "GET") return;

    const url = new URL(event.request.url);

    if (url.origin !== self.location.origin) return;

    if (event.request.mode === "navigate") {

        event.respondWith(

            fetch(event.request)
                .catch(() => caches.match("./index.html"))

        );

        return;

    }

    event.respondWith(

        caches.match(event.request)
            .then(cached => cached || fetch(event.request))

    );

});
