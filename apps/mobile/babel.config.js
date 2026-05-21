module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      // Per https://unistyl.es/v3/start/getting-started — root option points
      // Unistyles' AST transformer at our source dir. `react-native-worklets/plugin`
      // is already included by `babel-preset-expo` since SDK 50, so we don't add
      // it manually here.
      ['react-native-unistyles/plugin', { root: 'src' }],
    ],
  };
};
