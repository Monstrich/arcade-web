/* ============================================================================
   Monstrich Medley — central runtime config
   ----------------------------------------------------------------------------
   These are CLIENT identifiers and are safe to ship in the app / commit to a
   PRIVATE repo (AdMob unit IDs and Firebase web config are public by design;
   real secrets never live here). The values below are Google's official TEST
   IDs so the app works out of the box. Swap to your real IDs before release.
   ========================================================================== */
window.CONFIG = {
  debug: true,

  admob: {
    // initializeForTesting MUST be true until you ship; clicking real ads can
    // get your AdMob account banned. KEEP true through closed testing; flip to
    // false ONLY for the final production release build.
    testing: true,
    // Real Monstrich AdMob rewarded units. (iOS still on Google's test unit
    // until an iOS app is created in AdMob.)
    rewardedAndroid: 'ca-app-pub-1239154359228987/5687239238',
    rewardedIos:     'ca-app-pub-3940256099942544/1712485313'
  },

  // WEB build only: paste your Firebase web config object here to enable web
  // analytics. NATIVE (Android/iOS) uses google-services.json / GoogleService-Info.plist.
  firebase: null,

  // Optional: paste your Sentry DSN string to enable JS error reporting.
  sentryDsn: null
};
