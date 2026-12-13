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
})();
