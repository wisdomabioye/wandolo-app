// Metro config for pnpm monorepo. Pattern from Tenda's apps/mobile/metro.config.js
// + Expo monorepo guide (https://docs.expo.dev/guides/monorepos/).
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

// Watch the whole monorepo so workspace package edits hot-reload.
config.watchFolders = [workspaceRoot];

// Resolve in this order: local node_modules, then workspace root's.
// `disableHierarchicalLookup` stops Metro climbing the tree (pnpm hoist quirks).
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];
config.resolver.disableHierarchicalLookup = true;

// Pin shared singletons to apps/mobile's copy so duplicate React/RN modules
// can't sneak in via workspace packages.
config.resolver.extraNodeModules = {
  react: path.resolve(projectRoot, 'node_modules/react'),
  'react-dom': path.resolve(projectRoot, 'node_modules/react-dom'),
  'react-native': path.resolve(projectRoot, 'node_modules/react-native'),
};

module.exports = config;
