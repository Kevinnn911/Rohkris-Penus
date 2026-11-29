// File: eslint.config.mjs

import withNuxt from "./.nuxt/eslint.config.mjs";

export default withNuxt({
  ignores: [
    ".nuxt/**",
    ".output/**",
    "node_modules/**",
    "Rohkris_Pelita_Nusantara_Docs/**",
    "storage/**",
    ".worktrees/**",
    ".superpowers/**",
  ],
});
