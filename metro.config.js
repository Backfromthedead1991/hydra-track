const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Provide empty module for native-only packages on web
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web' && moduleName === 'react-native-ble-plx') {
    return {
      filePath: require.resolve('./src/services/ble-web-stub.js'),
      type: 'sourceFile',
    };
  }
  if (platform === 'web' && moduleName === 'expo-notifications') {
    return {
      filePath: require.resolve('./src/services/notifications-web-stub.js'),
      type: 'sourceFile',
    };
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
