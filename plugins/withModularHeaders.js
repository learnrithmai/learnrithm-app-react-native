const { withPodfile } = require('@expo/config-plugins');

module.exports = function withModularHeaders(config) {
  return withPodfile(config, (config) => {
    const podfile = config.modResults;
    
    // Add use_modular_headers! at the top of the Podfile
    if (!podfile.includes('use_modular_headers!')) {
      podfile = 'use_modular_headers!\n\n' + podfile;
    }
    
    config.modResults = podfile;
    return config;
  });
};
