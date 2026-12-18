// App entry (package.json "main"). Android home-screen widgets need their
// headless task registered before the router boots; this is a no-op unless
// the widget native module is in the build. `require` (not `import`) keeps
// the order — imports would be hoisted above the try block.
try {
  require('./src/lib/widgets/registerAndroidWidgets').registerAndroidWidgets();
} catch {
  // never block app start
}

// Notification actions that finish without opening the app ("A"–"D" on the
// question of the day, "Reply to Kito"): the categories and the response
// handler must exist before the UI does — iOS wakes the app in the background
// for an action and Android runs a headless task.
try {
  require('./src/lib/qotd/notificationActions').setupInteractiveNotifications();
  require('./src/lib/widgets/qotdWidget').installQotdWidgetBridge();
} catch {
  // never block app start
}

require('expo-router/entry');
