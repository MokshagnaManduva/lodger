import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      /**
       * This site uses plain <img>, not next/image, on purpose.
       *
       * The site is a static export, so `images.unoptimized` is set and next/image does
       * no resizing or format conversion — it would add a component wrapper and give
       * nothing back. The images themselves are tiny (a 3 KB preview, a 58 KB sprite
       * sheet) and are pixel art that must be scaled with nearest-neighbour, which we
       * control directly with a plain element.
       *
       * The accessibility half of this rule's concern is covered independently:
       * scripts/verify-build.mjs fails the build on any <img> without an alt attribute.
       */
      "@next/next/no-img-element": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
