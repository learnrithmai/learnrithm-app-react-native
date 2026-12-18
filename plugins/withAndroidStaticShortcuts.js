const fs = require('fs');
const path = require('path');
const { withAndroidManifest, withDangerousMod, withStringsXml, AndroidConfig } = require('@expo/config-plugins');

/**
 * Android app shortcuts (long-press the launcher icon).
 *
 * Static shortcuts are declared in res/xml/shortcuts.xml and open a
 * learnrithm:// deep link, which expo-router routes — so they work before
 * the app has ever run. The dynamic "Continue {course}" shortcut is added at
 * runtime by expo-quick-actions (src/lib/shortcuts/quickActions.ts), which
 * also uses the shortcut_course icon written here.
 *
 * Keep ids/routes in sync with src/lib/shortcuts/constants.ts.
 */
const SHORTCUTS = [
  { id: 'new_quiz', label: 'New quiz', long: 'Create a new quiz', icon: 'shortcut_quiz', link: 'learnrithm://quiz' },
  { id: 'snap_notes', label: 'Snap notes', long: 'Snap notes into a quiz', icon: 'shortcut_scan', link: 'learnrithm://scan-notes' },
  { id: 'learn_olivia', label: 'Learn with Olivia', long: 'Live lesson with Olivia', icon: 'shortcut_olivia', link: 'learnrithm://course/tutor?source=shortcut' },
];

const INDIGO = '#4F46E5';

// 24dp Material-style glyphs on a tinted circle (48dp viewport).
const GLYPHS = {
  shortcut_quiz:
    'M24,12a12,12 0,1 0,0 24a12,12 0,0 0,0 -24zM25.2,31.2h-2.4v-2.4h2.4zM27.7,22.9l-1.1,1.1c-0.9,0.9 -1.4,1.6 -1.4,3.4h-2.4v-0.6c0,-1.3 0.5,-2.5 1.4,-3.4l1.5,-1.5c0.4,-0.4 0.7,-1 0.7,-1.7a2.4,2.4 0,0 0,-4.8 0h-2.4a4.8,4.8 0,1 1,9.6 0c0,1.1 -0.4,2 -1.1,2.7z',
  shortcut_scan:
    'M14,19v-5h5v2h-3v3zM29,14h5v5h-2v-3h-3zM34,29v5h-5v-2h3v-3zM19,34h-5v-5h2v3h3zM18,20h12v2h-12zM18,24h12v2h-12zM18,28h8v2h-8z',
  // Person (head + shoulders) with a sound wave: a live, spoken lesson.
  shortcut_olivia:
    'M21,15a4,4 0,1 0,0 8a4,4 0,0 0,0 -8zM13,33c0,-4 3.6,-7 8,-7s8,3 8,7v1h-16zM30.5,17.5l1.5,-1.3c1.8,2 2.8,4.4 2.8,6.8s-1,4.8 -2.8,6.8l-1.5,-1.3c1.5,-1.6 2.3,-3.5 2.3,-5.5s-0.8,-3.9 -2.3,-5.5z',
  shortcut_course:
    'M24,15.5c-2,-1.5 -5,-2 -9,-2v17c4,0 7,0.5 9,2c2,-1.5 5,-2 9,-2v-17c-4,0 -7,0.5 -9,2zM23,29.4c-1.7,-0.8 -3.7,-1.2 -6,-1.3v-12.5c2.5,0.1 4.5,0.6 6,1.5zM31,28.1c-2.3,0.1 -4.3,0.5 -6,1.3v-12.3c1.5,-0.9 3.5,-1.4 6,-1.5z',
};

const drawableXml = (glyph) => `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="48dp"
    android:height="48dp"
    android:viewportWidth="48"
    android:viewportHeight="48">
  <path android:fillColor="#EEF2FF" android:pathData="M24,24m-22,0a22,22 0,1 1,44 0a22,22 0,1 1,-44 0" />
  <path android:fillColor="${INDIGO}" android:pathData="${glyph}" />
</vector>
`;

const shortcutsXml = (pkg) => `<?xml version="1.0" encoding="utf-8"?>
<shortcuts xmlns:android="http://schemas.android.com/apk/res/android">
${SHORTCUTS.map(
  (s) => `  <shortcut
      android:shortcutId="${s.id}"
      android:enabled="true"
      android:icon="@drawable/${s.icon}"
      android:shortcutShortLabel="@string/shortcut_${s.id}_short"
      android:shortcutLongLabel="@string/shortcut_${s.id}_long">
    <intent
        android:action="android.intent.action.VIEW"
        android:targetPackage="${pkg}"
        android:targetClass="${pkg}.MainActivity"
        android:data="${s.link}" />
  </shortcut>`
).join('\n')}
</shortcuts>
`;

const withAndroidStaticShortcuts = (config) => {
  config = withStringsXml(config, (cfg) => {
    for (const s of SHORTCUTS) {
      cfg.modResults = AndroidConfig.Strings.setStringItem(
        [
          { $: { name: `shortcut_${s.id}_short`, translatable: 'false' }, _: s.label },
          { $: { name: `shortcut_${s.id}_long`, translatable: 'false' }, _: s.long },
        ],
        cfg.modResults
      );
    }
    return cfg;
  });

  config = withAndroidManifest(config, (cfg) => {
    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(cfg.modResults);
    activity['meta-data'] = (activity['meta-data'] || []).filter(
      (item) => item.$['android:name'] !== 'android.app.shortcuts'
    );
    activity['meta-data'].push({
      $: { 'android:name': 'android.app.shortcuts', 'android:resource': '@xml/shortcuts' },
    });
    return cfg;
  });

  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const res = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res');
      const pkg = cfg.android?.package;
      if (!pkg) throw new Error('withAndroidStaticShortcuts: android.package is required');
      fs.mkdirSync(path.join(res, 'xml'), { recursive: true });
      fs.mkdirSync(path.join(res, 'drawable'), { recursive: true });
      fs.writeFileSync(path.join(res, 'xml', 'shortcuts.xml'), shortcutsXml(pkg));
      for (const [name, glyph] of Object.entries(GLYPHS)) {
        fs.writeFileSync(path.join(res, 'drawable', `${name}.xml`), drawableXml(glyph));
      }
      return cfg;
    },
  ]);

  return config;
};

module.exports = withAndroidStaticShortcuts;
module.exports.SHORTCUTS = SHORTCUTS;
