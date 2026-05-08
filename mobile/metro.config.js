const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// CSS support for NativeWind (manual — avoids withNativeWind ESM issue on Windows)
config.resolver.sourceExts.push('css');

module.exports = config;
