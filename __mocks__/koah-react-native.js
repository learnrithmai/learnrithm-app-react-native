/**
 * Test stand-in for koah-react-native (its published source isn't Jest-
 * transformable). Koah.init returns nothing, so code under test sees "Koah not
 * available" and behaves Hola-only; tests that need Koah mock it themselves.
 */
const React = require('react');

module.exports = {
  Koah: { init: () => undefined },
  KoahProvider: ({ children }) => React.createElement(React.Fragment, null, children),
  KoahBrowserModal: () => null,
  KoahTextAdComponent: () => null,
  KoahAdContext: {
    conversation: (p) => ({ kind: 'conversation', ...p }),
    article: (p) => ({ kind: 'article', ...p }),
    feed: (p) => ({ kind: 'feed', ...p }),
    static: () => ({ kind: 'static' }),
  },
  KoahAxisSize: { range: (p) => ({ kind: 'range', ...p }), fixed: (dp) => ({ kind: 'fixed', dp }), fill: () => ({ kind: 'fill' }) },
};
