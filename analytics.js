/* ============================================================================
   Monstrich Medley — analytics + error layer (drop-in)
   ----------------------------------------------------------------------------
   - Works on the WEB build and inside CAPACITOR (Android/iOS) with one API.
   - SAFELY NO-OPS until you supply keys: every call is wrapped in try/catch and
     falls back to console logging, so the games run fine standalone.
   - Wire real reporting by:
       1) Web: load the Firebase JS SDK (or gtag) before this file, OR a Sentry
          browser bundle, then call Analytics.init({...}).
       2) Native: install @capacitor-community/firebase-analytics (+ Crashlytics)
          and @sentry/capacitor; this file auto-detects the Capacitor plugins.
   ========================================================================== */
(function (global) {
  'use strict';

  var cfg = { firebase: false, sentry: false, debug: true, enabled: false };
  var nativeFA = null;

  var isNative = !!(global.Capacitor &&
                    typeof global.Capacitor.isNativePlatform === 'function' &&
                    global.Capacitor.isNativePlatform());

  /* Canonical event names — keep STABLE; dashboards & funnels depend on them. */
  var EVENTS = {
    SESSION_START:        'session_start',
    GAME_START:           'game_start',          // params: { game: 'quillstorm' | 'reroute' }
    TUTORIAL_COMPLETE:    'tutorial_complete',
    WAVE_CLEARED:         'wave_cleared',         // params: { game, wave }
    LEVEL_COMPLETE:       'level_complete',       // params: { game, level, stars }
    LEVEL_FAIL:           'level_fail',           // params: { game, level }
    RUN_END:              'run_end',              // params: { game, score }
    REWARD_AD_SHOWN:      'rewarded_ad_shown',    // params: { placement }
    REWARD_AD_COMPLETED:  'rewarded_ad_completed',// params: { placement }
    CONTINUE_USED:        'continue_used',        // params: { game }
    THEME_CHANGED:        'theme_changed',        // params: { theme: 'neon' | 'indie' }
    IAP_PURCHASE:         'iap_purchase',         // params: { sku, value, currency } (later)
    SCREENSAVER_IMPRESSION:'screensaver_impression'
  };

  function log()  { if (cfg.debug) try { console.log.apply(console, ['[analytics]'].concat([].slice.call(arguments))); } catch (e) {} }
  function warn() { if (cfg.debug) try { console.warn.apply(console, ['[analytics]'].concat([].slice.call(arguments))); } catch (e) {} }

  function init(options) {
    options = options || {};
    for (var k in options) if (options.hasOwnProperty(k)) cfg[k] = options[k];
    cfg.enabled = !!(cfg.firebase || cfg.sentry);

    try {
      if (isNative && global.Capacitor.Plugins && global.Capacitor.Plugins.FirebaseAnalytics) {
        nativeFA = global.Capacitor.Plugins.FirebaseAnalytics;
        if (nativeFA.setCollectionEnabled) nativeFA.setCollectionEnabled({ enabled: true });
        log('native Firebase Analytics detected');
      }
    } catch (e) { warn('init: native detection failed', e); }

    track(EVENTS.SESSION_START, { native: isNative });
    return EVENTS;
  }

  function track(name, params) {
    params = params || {};
    log(name, params);
    try {
      if (nativeFA && nativeFA.logEvent) {
        nativeFA.logEvent({ name: name, params: params });
      } else if (global.firebase && global.firebase.analytics) {
        global.firebase.analytics().logEvent(name, params);
      } else if (typeof global.gtag === 'function') {
        global.gtag('event', name, params);
      }
      // else: no provider yet → console-only (safe no-op)
    } catch (e) { warn('track failed', name, e); }
  }

  function trackError(err, context) {
    context = context || {};
    warn('error', err, context);
    try {
      if (global.Sentry && global.Sentry.captureException) {
        global.Sentry.captureException(err, { extra: context });
      } else if (nativeFA && nativeFA.logEvent) {
        nativeFA.logEvent({ name: 'app_error', params: { message: String(err && err.message || err) } });
      }
    } catch (e) { /* swallow — never let error reporting throw */ }
  }

  /* Auto-capture uncaught issues so you see crashes without manual try/catch. */
  if (global.addEventListener) {
    global.addEventListener('error', function (e) { trackError(e.error || e.message, { src: 'window.onerror' }); });
    global.addEventListener('unhandledrejection', function (e) { trackError(e.reason, { src: 'unhandledrejection' }); });
  }

  global.Analytics = { init: init, track: track, trackError: trackError, EVENTS: EVENTS };
})(typeof window !== 'undefined' ? window : this);
