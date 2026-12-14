(function () {
  'use strict';
  var input = document.getElementById('q');
  var sections = Array.prototype.slice.call(document.querySelectorAll('.region'));
  var info = document.getElementById('result-info');
  var none = document.getElementById('no-results');
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.regions-nav a'));

  // Normalise Persian/Arabic variants so searches match regardless of keyboard.
  function norm(s) {
    return (s || '')
      .toLowerCase()
      .replace(/[\u064A\u0649]/g, '\u06CC')   // ي ى -> ی
      .replace(/\u0643/g, '\u06A9')           // ك -> ک
      .replace(/[\u200C\u200F\u200E]/g, ' ')  // ZWNJ
      .replace(/[\u0622\u0623\u0625]/g, '\u0627') // آ أ إ -> ا
      .replace(/[\u064B-\u0652]/g, '')
      .replace(/[۰-۹]/g, function (d) { return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)); })
      .replace(/@/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }
  var faDigits = '۰۱۲۳۴۵۶۷۸۹';
  function fa(n) { return String(n).replace(/\d/g, function (d) { return faDigits[+d]; }); }

  var cards = [];
  sections.forEach(function (sec) {
    sec.querySelectorAll('.card').forEach(function (card) {
      cards.push({ el: card, sec: sec, key: norm(card.getAttribute('data-search') + ' ' + card.textContent) });
    });
  });

  function apply() {
    var q = norm(input.value);
    var terms = q ? q.split(' ') : [];
    var shown = 0;
    cards.forEach(function (c) {
      var ok = terms.every(function (t) { return c.key.indexOf(t) !== -1; });
      c.el.hidden = !ok;
      if (ok) shown++;
    });
    sections.forEach(function (sec) {
      var any = Array.prototype.some.call(sec.querySelectorAll('.card'), function (c) { return !c.hidden; });
      sec.hidden = !any;
      var link = document.querySelector('.regions-nav a[data-region="' + sec.getAttribute('data-region') + '"]');
      if (link) link.style.opacity = any ? '' : '.35';
    });
    none.hidden = shown !== 0;
    info.textContent = q ? fa(shown) + ' نتیجه برای «' + input.value.trim() + '»' : '';
  }
  if (input) {
    input.addEventListener('input', apply);
    input.addEventListener('search', apply);
  }

  // Highlight the region currently in view in the quick-nav.
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          var r = en.target.getAttribute('data-region');
          navLinks.forEach(function (a) { a.classList.toggle('active', a.getAttribute('data-region') === r); });
        }
      });
    }, { rootMargin: '-40% 0px -55% 0px' });
    sections.forEach(function (s) { io.observe(s); });
  }

  // ---------------------------------------------------------------------
  // Logo format fallback + in-browser ZIP.
  // For each logo the page looks for <username>.png, then .jpg, then .jpeg,
  // then .webp in the same region folder, so an uploaded same-named .png
  // overrides the original .jpg without deleting anything.
  // Probes use fetch() rather than <img>, so a missing .png never shows a
  // broken-image icon; the browser may still log the 404 in the console.
  // ---------------------------------------------------------------------
  var EXTS = ['png', 'jpg', 'jpeg', 'webp'];
  var VERSION = String(Math.floor(Date.now() / 3600000)); // changes hourly (cache-busting)
  function bust(url) { return url + (url.indexOf('?') === -1 ? '?' : '&') + 'v=' + VERSION; }

  var logos = [];
  Array.prototype.forEach.call(document.querySelectorAll('article.card'), function (card) {
    var img = card.querySelector('a.logo img');
    if (!img) return; // e.g. Tarbiat Modares (no logo)
    var link = img.parentNode;
    var src = (img.getAttribute('src') || '').split('?')[0];
    var m = src.match(/^(logos\/(region-(\d+))\/)(.+)\.(?:jpe?g|png|webp)$/i);
    if (!m) return;
    var dl = card.querySelector('a.btn-dl');
    var uniEl = card.querySelector('h3.uni');
    logos.push({
      card: card, img: img, link: link, dl: dl,
      dir: m[1], region: m[2], num: m[3], user: m[4],
      uni: uniEl ? uniEl.textContent.trim() : m[4],
      origSrc: src,
      dlName: dl ? (dl.getAttribute('download') || '') : '',
      result: null, resolved: null
    });
  });

  function looksLikeImage(resp) {
    var ct = (resp.headers.get('content-type') || '').toLowerCase();
    return resp.ok && (ct.indexOf('image/') === 0 || ct === '' || ct.indexOf('octet-stream') !== -1);
  }

  function probe(entry, i) {
    if (i >= EXTS.length) {
      return Promise.resolve({ ext: 'jpg', path: entry.origSrc, blob: null });
    }
    var path = entry.dir + entry.user + '.' + EXTS[i];
    return fetch(bust(path)).then(function (resp) {
      if (!looksLikeImage(resp)) return probe(entry, i + 1);
      return resp.blob().then(function (blob) {
        if (blob.type && blob.type.indexOf('image/') !== 0) return probe(entry, i + 1);
        return { ext: EXTS[i], path: path, blob: blob };
      });
    }, function () { return probe(entry, i + 1); });
  }

  function applyResult(entry, res) {
    entry.result = res;
    var url = bust(res.path);
    if ((entry.img.getAttribute('src') || '') !== url) entry.img.setAttribute('src', url);
    if (entry.link && entry.link.tagName === 'A') entry.link.setAttribute('href', url);
    if (entry.dl) {
      entry.dl.setAttribute('href', url);
      var base = entry.dlName ? entry.dlName.replace(/\.[A-Za-z0-9]+$/, '') : (entry.uni + '-@' + entry.user);
      entry.dl.setAttribute('download', base + '.' + res.ext);
    }
    entry.card.setAttribute('data-logo-ext', res.ext);
    var hq = res.ext === 'png';
    entry.card.classList.toggle('card-hq', hq);
    var badge = entry.card.querySelector('.hq-badge');
    if (hq && !badge) {
      badge = document.createElement('span');
      badge.className = 'hq-badge';
      badge.textContent = '★ کیفیت بالا';
      badge.title = 'لوگو با کیفیت بالاتر (PNG)';
      entry.card.insertBefore(badge, entry.card.firstChild);
    } else if (!hq && badge) {
      badge.parentNode.removeChild(badge);
    }
  }

  function resolveLogo(entry) {
    if (!entry.resolved) {
      entry.resolved = probe(entry, 0).then(function (res) { applyResult(entry, res); return res; });
    }
    return entry.resolved;
  }

  // Resolve as cards approach the viewport.
  if ('IntersectionObserver' in window) {
    var lio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        lio.unobserve(en.target);
        for (var k = 0; k < logos.length; k++) if (logos[k].card === en.target) resolveLogo(logos[k]);
      });
    }, { rootMargin: '600px 0px' });
    logos.forEach(function (e) { lio.observe(e.card); });
  } else {
    logos.forEach(resolveLogo);
  }
  window.addEventListener('load', function () {
    setTimeout(function () { logos.forEach(resolveLogo); }, 1500);
  });

  // If a download is clicked before the logo was resolved, wait for the right file.
  logos.forEach(function (e) {
    if (!e.dl) return;
    e.dl.addEventListener('click', function (ev) {
      if (e.result || e.dl.__scmedRetry) return;
      ev.preventDefault();
      resolveLogo(e).then(function () {
        e.dl.__scmedRetry = true;
        e.dl.click();
        e.dl.__scmedRetry = false;
      });
    });
  });

  // ---------------- Full ZIP, generated in the browser ----------------
  var zipBtn = document.querySelector('.actions a[href*="SCMED-logos-by-region.zip"]');
  var jszipLoading = null;
  function loadJSZip() {
    if (window.JSZip) return Promise.resolve(window.JSZip);
    if (!jszipLoading) {
      jszipLoading = new Promise(function (ok, fail) {
        var s = document.createElement('script');
        s.src = 'assets/vendor/jszip.min.js';
        s.onload = function () { window.JSZip ? ok(window.JSZip) : fail(new Error('JSZip missing')); };
        s.onerror = function () { jszipLoading = null; fail(new Error('JSZip load failed')); };
        document.head.appendChild(s);
      });
    }
    return jszipLoading;
  }

  function saveBlob(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name; a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 4000);
  }

  function imageSize(blob) {
    return new Promise(function (ok) {
      var url = URL.createObjectURL(blob);
      var im = new Image();
      im.onload = function () { ok([im.naturalWidth, im.naturalHeight]); URL.revokeObjectURL(url); };
      im.onerror = function () { ok(null); URL.revokeObjectURL(url); };
      im.src = url;
    });
  }

  // Minimal CSV parser/serialiser (handles quoted fields).
  function parseCSV(text) {
    var rows = [], row = [], f = '', q = false, i = 0;
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    for (; i < text.length; i++) {
      var c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
        else f += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(f); rows.push(row); row = []; f = '';
      } else f += c;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    return rows;
  }
  function csvField(v) { v = String(v == null ? '' : v); return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function toCSV(rows) { return '\uFEFF' + rows.map(function (r) { return r.map(csvField).join(','); }).join('\n') + '\n'; }

  function buildZip(setLabel) {
    var JSZipLib;
    return loadJSZip().then(function (J) {
      JSZipLib = J;
      return Promise.all([
        fetch(bust('downloads/SCMED-logos-by-region.zip')).then(function (r) { if (!r.ok) throw new Error('zip ' + r.status); return r.arrayBuffer(); }),
        fetch(bust('data/committees.json')).then(function (r) { if (!r.ok) throw new Error('json ' + r.status); return r.json(); })
      ]);
    }).then(function (parts) {
      return JSZipLib.loadAsync(parts[0]).then(function (zip) { return { zip: zip, data: parts[1] }; });
    }).then(function (ctx) {
      var zip = ctx.zip;
      // username -> zip path of the original logo, and folder
      var byUser = {};
      (ctx.data.committees || []).forEach(function (c) {
        if (c.telegram_username && c.logo_source_file) byUser[c.telegram_username] = c.logo_source_file;
      });
      var done = 0, total = logos.length, changed = {};
      setLabel('در حال ساخت فایل… ' + fa(0) + '/' + fa(total));
      // Resolve sequentially-limited in parallel (all at once is fine for ~70 small files).
      return Promise.all(logos.map(function (e) {
        return resolveLogo(e).then(function (res) {
          var blobP = res.blob ? Promise.resolve(res.blob)
            : fetch(bust(res.path)).then(function (r) { return r.blob(); });
          return blobP.then(function (blob) {
            var orig = byUser[e.user];
            var folder, base;
            if (orig) {
              folder = orig.split('/')[0];
              base = orig.split('/')[1].replace(/\.[^.]+$/, '');
            } else {
              folder = 'کلان‌منطقه-' + e.num;
              base = e.uni.replace(/^دانشگاه /, '') + '__' + e.user;
            }
            // Remove any existing file for this committee with another extension.
            ['jpg', 'jpeg', 'png', 'webp'].forEach(function (x) {
              var p = folder + '/' + base + '.' + x;
              if (zip.file(p)) zip.remove(p);
            });
            if (orig && zip.file(orig)) zip.remove(orig);
            var newPath = folder + '/' + base + '.' + res.ext;
            zip.file(newPath, blob);
            return imageSize(blob).then(function (sz) {
              changed[e.user] = { path: newPath, size: sz };
              done++;
              setLabel('در حال ساخت فایل… ' + fa(done) + '/' + fa(total));
            });
          });
        });
      })).then(function () { return { zip: zip, changed: changed }; });
    }).then(function (ctx) {
      var csvFile = ctx.zip.file('index.csv');
      var p = csvFile ? csvFile.async('string') : fetch(bust('downloads/index.csv')).then(function (r) { return r.text(); });
      return p.then(function (text) {
        var rows = parseCSV(text);
        var h = rows[0] || [];
        var iu = h.indexOf('telegram_username'), ip = h.indexOf('image_file'), iw = h.indexOf('width'), ih = h.indexOf('height');
        for (var r = 1; r < rows.length; r++) {
          var u = iu >= 0 ? rows[r][iu] : '';
          var ch = ctx.changed[u];
          if (!ch) continue;
          if (ip >= 0) rows[r][ip] = ch.path;
          if (ch.size) { if (iw >= 0) rows[r][iw] = ch.size[0]; if (ih >= 0) rows[r][ih] = ch.size[1]; }
        }
        var csv = toCSV(rows);
        ctx.zip.file('index.csv', csv);
        ctx.csv = csv;
        return ctx;
      });
    }).then(function (ctx) {
      return ctx.zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } })
        .then(function (blob) { return { blob: blob, csv: ctx.csv }; });
    });
  }

  if (zipBtn) {
    var zipLabel = zipBtn.innerHTML;
    var zipBusy = false;
    zipBtn.addEventListener('click', function (ev) {
      ev.preventDefault();
      if (zipBusy) return;
      zipBusy = true;
      zipBtn.setAttribute('aria-busy', 'true');
      zipBtn.classList.add('is-busy');
      var setLabel = function (t) { zipBtn.textContent = '⏳ ' + t; };
      setLabel('در حال ساخت فایل…');
      buildZip(setLabel).then(function (out) {
        saveBlob(out.blob, 'SCMED-logos-by-region.zip');
        zipBtn.innerHTML = zipLabel;
      }).catch(function (err) {
        // Fallback: download the static ZIP shipped with the site.
        if (window.console) console.warn('ZIP generation failed, using static file:', err);
        saveBlobFallback();
        zipBtn.innerHTML = zipLabel;
      }).then(function () {
        zipBusy = false;
        zipBtn.removeAttribute('aria-busy');
        zipBtn.classList.remove('is-busy');
      });
    });
    function saveBlobFallback() {
      var a = document.createElement('a');
      a.href = zipBtn.getAttribute('href');
      a.download = 'SCMED-logos-by-region.zip';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
    }
  }
})();
