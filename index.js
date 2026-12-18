// App entry (package.json "main"). Android home-screen widgets need their
// headless task registered before the router boots; this is a no-op unless
// the widget native module is in the build. `require` (not `import`) keeps
// the order — imports would be hoisted above the try block.
try {
  require('./src/lib/widgets/registerAndroidWidgets').registerAndroidWidgets();
} catch {
  // never block app start
}

require('expo-router/entry');
