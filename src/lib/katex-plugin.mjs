// Sätteri mdast plugin: renders $inline$ and $$display$$ math to KaTeX HTML at
// build time, so no math JavaScript ships to the browser. Parsing is turned on
// with `features.math` in astro.config.mjs; the KaTeX stylesheet is imported
// in ProjectLayout.astro.
import katex from 'katex';

/** @param {string} tex @param {boolean} displayMode */
const render = (tex, displayMode) =>
  katex.renderToString(tex, { displayMode, throwOnError: true, output: 'htmlAndMathml' });

export const katexPlugin = {
  name: 'katex',
  math(node, ctx) {
    ctx.replaceNode(node, { type: 'html', value: render(node.value, true) });
  },
  inlineMath(node, ctx) {
    ctx.replaceNode(node, { type: 'html', value: render(node.value, false) });
  },
};
