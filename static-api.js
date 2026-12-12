/* elyaro — HAZIR NƏTİCƏLƏR VERSİYASI (server və ML yoxdur).
   A binasının v3 dataseti (Dataset_2025_ENERGY_AI_HACKATHON_v3.xlsx + avadanlıq faylı) əvvəlcədən analiz olunub;
   bütün /api/ cavabları static-api/ qovluğundan oxunur. Sayt açılanda fayllar "yüklənmiş" görünür və nəticə dərhal göstərilir.
   Yeni fayl analizi, real Telegram/email göndərişi və AI (LLM) rejimi server versiyasında işləyir. */
(function () {
  'use strict';
  var BASE = new URL('static-api/', document.currentScript.src).href;
  var realFetch = window.fetch.bind(window);
  var manifestPromise = realFetch(BASE + 'routes.json').then(function (r) { return r.json(); });
  var pointers = {};
  var secondModelStarted = false;

  function jsonResponse(status, data) {
    return new Response(JSON.stringify(data), { status: status, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
  }
  function entryResponse(entry) {
    var source = typeof entry.text === 'string' ? Promise.resolve(new TextEncoder().encode(entry.text).buffer)
      : realFetch(BASE + entry.file).then(function (r) { return r.arrayBuffer(); });
    return source.then(function (buffer) {
      var headers = { 'Content-Type': entry.type || 'application/octet-stream' };
      if (entry.disposition) { headers['Content-Disposition'] = entry.disposition; }
      return new Response(buffer, { status: entry.status, headers: headers });
    });
  }
  function delay(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
  function normalize(path) { return path.replace(/\/api\/results\/[^/?]+/, '/api/results/{rid}'); }

  function route(method, apiPath, init, manifest) {
    var path = normalize(apiPath);
    var bare = path.split('?')[0];
    var entries = manifest.entries;
    var analysis = entries.filter(function (e) { return e.path === '/api/analyze'; })[0];
    var byPath = function (p) { return entries.filter(function (e) { return e.method === method && e.path.split('?')[0] === p; }); };

    if (bare === '/api/analyze') {
      var form = init && init.body;
      var file = form && typeof form.get === 'function' ? form.get('dataset') : null;
      if (file && file.name !== manifest.dataset.name) {
        return Promise.resolve(jsonResponse(403, { detail: 'Bu versiyada yalnız əvvəlcədən yüklənmiş ' + manifest.dataset.name + ' faylının hazır nəticəsi göstərilir. Yeni faylı analiz etmək üçün server versiyası lazımdır.' }));
      }
      return delay(500).then(function () { return entryResponse(analysis); });
    }
    if (bare === '/api/sample' || bare === '/api/latest') { return delay(bare === '/api/sample' ? 500 : 0).then(function () { return entryResponse(analysis); }); }
    if (bare === '/api/inspect') { return Promise.resolve(jsonResponse(403, { detail: 'Hazır nəticələr versiyası: sütun yoxlaması server tələb edir' })); }
    if (bare === '/api/assistant/status') { return Promise.resolve(jsonResponse(200, { llm_available: false, reason: 'public' })); }
    if (bare === '/api/assistant/ask') { return Promise.resolve(jsonResponse(403, { detail: 'AI (LLM) rejimi bu versiyada bağlıdır; oflayn köməkçi işləyir' })); }
    if (bare === '/api/results/{rid}/second-model') {
      if (method === 'POST') { secondModelStarted = true; return Promise.resolve(jsonResponse(200, { status: 'running' })); }
      if (!secondModelStarted) { return Promise.resolve(jsonResponse(200, { status: 'idle' })); }
      return realFetch(BASE + 'second_model_done.json').then(function (r) { return r.json(); }).then(function (d) { return jsonResponse(200, d); });
    }
    var candidates = byPath(bare);
    if (!candidates.length) {
      return Promise.resolve(jsonResponse(method === 'GET' ? 404 : 403, { detail: 'Hazır nəticələr versiyası: bu əməliyyat server tələb edir' }));
    }
    var body = init && typeof init.body === 'string' ? init.body : null;
    var exact = candidates.filter(function (e) { return e.path === path && (method === 'GET' || e.body === body); });
    if (exact.length) { return entryResponse(exact[exact.length - 1]); }
    if (method === 'GET') {
      var query = new URLSearchParams(path.split('?')[1] || '');
      var key = query.get('finding');
      var similar = key ? candidates.filter(function (e) { return e.path.indexOf('finding=' + key + '&') >= 0 || e.path.slice(-('finding=' + key).length) === 'finding=' + key; }) : [];
      return entryResponse(similar[0] || candidates[0]);
    }
    var index = pointers[bare] || 0;
    pointers[bare] = (index + 1) % candidates.length;
    return entryResponse(candidates[index]);
  }

  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || String(input);
    var absolute = new URL(url, location.href);
    var at = absolute.pathname.indexOf('/api/');
    if (at < 0) { return realFetch(input, init); }
    var method = ((init && init.method) || (input && input.method) || 'GET').toUpperCase();
    var apiPath = absolute.pathname.slice(at) + absolute.search;
    return manifestPromise.then(function (manifest) { return route(method, apiPath, init, manifest); });
  };

  /* Excel / CSV / PDF yükləmə keçidləri: cavab hazır fayldan götürülüb brauzerdə endirilir */
  document.addEventListener('click', function (event) {
    var link = event.target.closest && event.target.closest('a[href*="/api/"]');
    if (!link) { return; }
    event.preventDefault();
    window.fetch(link.getAttribute('href')).then(function (response) {
      var match = (response.headers.get('Content-Disposition') || '').match(/filename\*?=(?:UTF-8'')?"?([^";]+)/i);
      return response.blob().then(function (blob) {
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = match ? decodeURIComponent(match[1]) : (link.getAttribute('download') || 'elyaro');
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
      });
    });
  }, true);

  /* Əsas səhifə: fayllar əvvəlcədən "yüklənmiş" görünür və hazır nəticə dərhal açılır */
  if (window.top === window && document.querySelector('script[src*="static-api"]') && !/twin\.html|building\.html|example-twin\.html/.test(location.pathname)) {
    document.addEventListener('DOMContentLoaded', function () {
      manifestPromise.then(function (manifest) {
        var bar = document.createElement('div');
        bar.setAttribute('role', 'note');
        bar.style.cssText = 'position:fixed;left:50%;bottom:10px;transform:translateX(-50%);z-index:99999;background:rgba(10,30,24,.88);color:#e8fff4;font:500 12.5px/1.35 Inter,system-ui,sans-serif;padding:7px 14px;border-radius:999px;box-shadow:0 4px 18px rgba(0,0,0,.25);backdrop-filter:blur(6px);max-width:92vw;text-align:center;pointer-events:none';
        bar.textContent = 'Hazır nəticələr · A binası, v3 dataseti əvvəlcədən analiz olunub · yeni fayl analizi server versiyasındadır';
        document.body.appendChild(bar);
        function prefill(id, meta) {
          var input = document.getElementById(id);
          if (!input || !meta || typeof DataTransfer === 'undefined') { return; }
          var transfer = new DataTransfer();
          transfer.items.add(new File([new Uint8Array(meta.size)], meta.name, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
          input.files = transfer.files;
          input.dispatchEvent(new Event('change'));
        }
        prefill('dataset-input', manifest.dataset);
        prefill('equipment-input', manifest.equipment);
        var tries = 0;
        var timer = setInterval(function () {
          tries += 1;
          var analyze = document.getElementById('analyze-button');
          var sample = document.getElementById('sample-button');
          if (analyze && !analyze.disabled) { clearInterval(timer); analyze.click(); return; }
          if (tries > 24 && sample && !sample.disabled) { clearInterval(timer); sample.click(); return; }
          if (tries > 60) { clearInterval(timer); }
        }, 250);
      });
    });
  }
})();
