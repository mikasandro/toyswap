const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const projectRoot = __dirname;
const sharedPackage = path.resolve(projectRoot, "packages/shared");

const config = getDefaultConfig(projectRoot);

// Package local @loopi/shared (monorepo) — sans disableHierarchicalLookup
// (casse la résolution npm sur EAS quand node_modules racine est absent)
config.watchFolders = [sharedPackage];
config.resolver.extraNodeModules = {
  "@loopi/shared": sharedPackage,
};
config.resolver.blockList = [/node_modules[\\/]@emnapi[\\/].*/];

module.exports = config;
