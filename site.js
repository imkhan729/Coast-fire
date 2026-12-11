/* Coast FIRE Calculator — consent (Consent Mode v2), GA4, Adsterra loader.
   Nothing loads until the visitor accepts. Calculator inputs never leave the browser. */
(function () {
  'use strict';
  var GA_ID = 'G-58W8RE8J4X';
  var CONSENT_KEY = 'cfc-consent-v1';
  var POP_KEY = 'cfc-popunder-last';
  var script = document.currentScript;
  var pageType = (script && script.getAttribute('data-page-type')) || 'guide';
  var adsMode = (script && script.getAttribute('data-ads')) || 'full'; // full | native | none

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = window.gtag || gtag;
  gtag('consent', 'default', {
    ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
    analytics_storage: 'denied', wait_for_update: 500
  });

  var calcUsed = false, calcSent = false, gaLoaded = false;
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (!t || !/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName)) return;
    if (calcUsed) return;
    calcUsed = true;
    sendCalcEvent();
  }, true);
  function sendCalcEvent() {
    if (!calcUsed || calcSent || !gaLoaded) return;
    calcSent = true;
    gtag('event', 'calculator_used', { page_path: location.pathname, page_type: pageType });
  }

  function loadGA() {
    if (gaLoaded) return;
    gaLoaded = true;
    gtag('consent', 'update', {
      ad_storage: 'granted', ad_user_data: 'granted',
      ad_personalization: 'granted', analytics_storage: 'granted'
    });
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    document.head.appendChild(s);
    gtag('js', new Date());
    gtag('config', GA_ID);
    sendCalcEvent();
  }

  /* ---- Adsterra (exact unit codes; one banner per page so atOptions never collides) ---- */
  var NATIVE = { src: 'https://bauval.org/21/16385f52ce225b26f39d01e7d970f25a', container: 'container-16385f52ce225b26f39d01e7d970f25a' };
  var BANNERS = {
    home: { key: '203e95a59022cf5db4eee45f5d9d0348', src: 'https://bauval.org/22/203e95a59022cf5db4eee45f5d9d0348', height: 250, width: 300 },
    desktop: { key: '1991ae5c6423996cc49e8506f26de371', src: 'https://bauval.org/22/1991ae5c6423996cc49e8506f26de371', height: 90, width: 728 },
    mobile: { key: '46fd63c45afa7eac6c7114e22ca1aa8c', src: 'https://bauval.org/22/46fd63c45afa7eac6c7114e22ca1aa8c', height: 50, width: 320 }
  };
  var POPUNDER_SRC = 'https://abscloud.org/1/0896d2d1d7d2afa5fa2c3f4e406f79d4';

  function collapseIfEmpty(slot, check) {
    setTimeout(function () { if (!check()) slot.classList.add('ad-collapsed'); }, 6000);
  }
  function fillNative(slot) {
    var holder = document.createElement('div');
    holder.id = NATIVE.container;
    slot.appendChild(holder);
    var s = document.createElement('script');
    s.async = true; s.setAttribute('data-cfasync', 'false'); s.src = NATIVE.src;
    slot.appendChild(s);
    collapseIfEmpty(slot, function () { return holder.children.length > 0 || holder.offsetHeight > 20; });
  }
  function fillBanner(slot) {
    var cfg = pageType === 'home' ? BANNERS.home
      : (window.matchMedia('(max-width:760px)').matches ? BANNERS.mobile : BANNERS.desktop);
    slot.style.minHeight = (cfg.height + 16) + 'px';
    window.atOptions = { key: cfg.key, format: 'iframe', height: cfg.height, width: cfg.width, params: {} };
    var s = document.createElement('script');
    s.src = cfg.src;
    slot.appendChild(s);
    collapseIfEmpty(slot, function () { return !!slot.querySelector('iframe'); });
  }
  function loadAds() {
    if (adsMode === 'none') return;
    var slots = document.querySelectorAll('.ad-slot[data-ad]');
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          io.unobserve(en.target);
          if (en.target.getAttribute('data-ad') === 'native') fillNative(en.target);
          else fillBanner(en.target);
        });
      }, { rootMargin: '400px 0px' });
      slots.forEach(function (slot) { io.observe(slot); });
    } else {
      slots.forEach(function (slot) {
        if (slot.getAttribute('data-ad') === 'native') fillNative(slot); else fillBanner(slot);
      });
    }
    // Popunder: guide/content pages only, never home or calculator tool pages, max 1 per 24h.
    if (pageType === 'guide' && adsMode === 'full') {
      var last = 0;
      try { last = parseInt(localStorage.getItem(POP_KEY) || '0', 10) || 0; } catch (e) {}
      if (Date.now() - last > 24 * 60 * 60 * 1000) {
        try { localStorage.setItem(POP_KEY, String(Date.now())); } catch (e) {}
        var p = document.createElement('script');
        p.src = POPUNDER_SRC;
        document.body.appendChild(p);
      }
    }
  }

  function activate() { loadGA(); loadAds(); }

  function showBanner() {
    var box = document.createElement('div');
    box.className = 'cfc-consent';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Cookie consent');
    box.innerHTML = '<p>We use cookies for <strong>Google Analytics</strong> (traffic measurement) and ' +
      '<strong>Adsterra</strong> (advertising). Your calculator inputs stay in your browser and are never sent to us. ' +
      'See our <a href="/privacy-policy">Privacy Policy</a>.</p>' +
      '<div class="cfc-consent-btns"><button type="button" class="cfc-accept">Accept</button>' +
      '<button type="button" class="cfc-decline">Decline</button></div>';
    document.body.appendChild(box);
    box.querySelector('.cfc-accept').addEventListener('click', function () {
      try { localStorage.setItem(CONSENT_KEY, 'accepted'); } catch (e) {}
      box.remove(); activate();
    });
    box.querySelector('.cfc-decline').addEventListener('click', function () {
      try { localStorage.setItem(CONSENT_KEY, 'declined'); } catch (e) {}
      box.remove();
    });
  }

  var choice = null;
  try { choice = localStorage.getItem(CONSENT_KEY); } catch (e) {}
  if (choice === 'accepted') activate();
  else if (choice !== 'declined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', showBanner);
    else showBanner();
  }
})();
