/* ============================================================================
   Monstrich Medley — rewarded ads + consent (AdMob via @capacitor-community/admob)
   ----------------------------------------------------------------------------
   - Rewarded video only (the format you chose). Opt-in, never forced.
   - Handles UMP consent (EU/UK/CH) on first launch.
   - On WEB or when AdMob isn't present, showReward() SIMULATES success so the
     games and web build keep working (and you can test the flow in a browser).
   - Plain-script friendly: uses the plugin via window.Capacitor.Plugins.AdMob and
     string event names. NOTE: verify method/event names against the AdMob plugin
     version you install (`@capacitor-community/admob`) — they shift between majors.
   ========================================================================== */
(function (global) {
  'use strict';

  function plat() { return (global.Capacitor && global.Capacitor.getPlatform && global.Capacitor.getPlatform()) || 'web'; }
  var isNative = !!(global.Capacitor && global.Capacitor.isNativePlatform && global.Capacitor.isNativePlatform());
  function admob() { return (global.Capacitor && global.Capacitor.Plugins && global.Capacitor.Plugins.AdMob) || null; }

  var cfg = { testing: true, rewardedAndroid: '', rewardedIos: '', debug: true };
  var ready = false, loading = false;

  function log() { if (cfg.debug) try { console.log.apply(console, ['[ads]'].concat([].slice.call(arguments))); } catch (e) {} }
  function unitId() { return plat() === 'ios' ? cfg.rewardedIos : cfg.rewardedAndroid; }
  function A(ev, p) { try { if (global.Analytics) global.Analytics.track(ev, p || {}); } catch (e) {} }

  async function init(options) {
    options = options || {};
    for (var k in options) if (options.hasOwnProperty(k)) cfg[k] = options[k];
    var AdMob = admob();
    if (!isNative || !AdMob) { log('web / no AdMob — rewarded ads will be simulated'); return; }
    try {
      await AdMob.initialize({ initializeForTesting: cfg.testing });
      await requestConsent(AdMob);
      preload();
    } catch (e) { log('init failed', e); }
  }

  // UMP consent — required for personalized ads in EU/UK/Switzerland.
  async function requestConsent(AdMob) {
    try {
      if (AdMob.requestConsentInfo) {
        var info = await AdMob.requestConsentInfo();
        if (info && info.isConsentFormAvailable && info.status === 'REQUIRED' && AdMob.showConsentForm) {
          await AdMob.showConsentForm();
        }
      }
    } catch (e) { log('consent flow skipped/failed', e); }
  }

  async function preload() {
    var AdMob = admob();
    if (!isNative || !AdMob || loading || ready) return;
    loading = true;
    try { await AdMob.prepareRewardVideoAd({ adId: unitId(), isTesting: cfg.testing }); ready = true; log('rewarded preloaded'); }
    catch (e) { log('preload failed', e); }
    loading = false;
  }

  /* Show a rewarded ad. onReward fires ONLY when the user earns it (watched to
     the end). onClose always fires after. */
  async function showReward(placement, onReward, onClose) {
    placement = placement || 'reward';
    A('rewarded_ad_shown', { placement: placement });
    var AdMob = admob();

    // Web / no AdMob → simulate so prototypes & web build still grant the reward.
    if (!isNative || !AdMob) {
      log('SIMULATED rewarded ad:', placement);
      A('rewarded_ad_completed', { placement: placement, simulated: true });
      if (onReward) onReward();
      if (onClose) onClose();
      return;
    }

    var earned = false, rl, dl;
    function cleanup() { try { rl && rl.remove(); } catch (e) {} try { dl && dl.remove(); } catch (e) {} }
    try {
      rl = AdMob.addListener('onRewardedVideoAdReward', function () { earned = true; });
      dl = AdMob.addListener('onRewardedVideoAdDismissed', function () {
        cleanup();
        if (earned) { A('rewarded_ad_completed', { placement: placement }); if (onReward) onReward(); }
        if (onClose) onClose();
        ready = false; preload(); // get the next one ready
      });
      if (!ready) await preload();
      await AdMob.showRewardVideoAd();
    } catch (e) {
      log('show failed', e); cleanup();
      if (onClose) onClose();
    }
  }

  global.Ads = { init: init, showReward: showReward, isReady: function () { return ready; } };
})(typeof window !== 'undefined' ? window : this);
