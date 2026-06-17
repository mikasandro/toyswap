const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

// Projet sous OneDrive : le watcher natif peut rater des fichiers → polling
process.env.CHOKIDAR_USEPOLLING = "true";

const projectRoot = __dirname;
const sharedPackage = path.resolve(projectRoot, "packages/shared");

const config = getDefaultConfig(projectRoot);

// OneDrive / Windows : polling fiable quand le watcher natif rate des changements
config.watcher = {
  ...config.watcher,
  healthCheck: {
    enabled: true,
    interval: 30000,
    timeout: 10000,
  },
};

// Package local @loopi/shared (monorepo) — sans disableHierarchicalLookup
// (casse la résolution npm sur EAS quand node_modules racine est absent)
config.watchFolders = [sharedPackage];
config.resolver.extraNodeModules = {
  "@loopi/shared": sharedPackage,
};
config.resolver.blockList = [/node_modules[\\/]@emnapi[\\/].*/];

module.exports = config;
