// Turns the network off inside a practice-terminal worker. Runs after the runtime has loaded.
// The page that serves this file also sends a Content-Security-Policy that blocks outside connections;
// this is a second lock, so even a bug in one of them does not open the network.
(function () {
  var deny = function () { throw new Error("Blocked: the practice terminal has no network access."); };
  var names = ["fetch", "XMLHttpRequest", "WebSocket", "WebSocketStream", "WebTransport", "EventSource",
    "importScripts", "Worker", "SharedWorker", "BroadcastChannel", "caches", "indexedDB"];
  names.forEach(function (k) {
    try { Object.defineProperty(self, k, { value: k === "caches" || k === "indexedDB" ? undefined : deny, writable: false, configurable: false }); } catch (e) { /* already locked */ }
  });
})();
