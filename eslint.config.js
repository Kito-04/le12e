// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    rules: {
      // Les écrans chargent leurs données dans un effet (et affichent « chargement… ») :
      // c'est voulu, on garde ces remarques en simple avertissement.
      'react-hooks/set-state-in-effect': 'warn',
      // Ne concerne que le React Compiler, pas activé dans ce projet.
      'react-hooks/preserve-manual-memoization': 'warn',
    },
  },
]);
