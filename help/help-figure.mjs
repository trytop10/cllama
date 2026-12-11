// Shared markup helper for the help copy (see help/content/*.mjs).
//
// One screenshot + its caption; every locale only supplies the alt text and the
// caption, so the markup (and the class names hub.css styles) stays in one place.
// Screenshots are always taken in the English UI on purpose — they show where a
// control lives, not what it says in the reader's language.

/**
 * @param {string} name - File under help/screens (no extension)
 * @param {string} alt - Alternative text for screen readers
 * @param {string} caption - One line under the image
 * @returns {string} figure markup
 */
export const figure = (name, alt, caption) => `
      <figure class="help-figure">
        <img src="/help/screens/${name}.webp" alt="${alt}" loading="lazy">
        <figcaption>${caption}</figcaption>
      </figure>`;
