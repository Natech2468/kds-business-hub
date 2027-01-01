/* Maps the Tailwind classes used across the site onto the theme tokens in css/styles.css */
(function () {
  const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;
  const zinc = {};
  [100, 200, 300, 400, 500, 600, 700, 800, 900, 950].forEach((n) => (zinc[n] = v("z" + n)));

  tailwind.config = {
    theme: {
      extend: {
        colors: {
          page: v("page"), side: v("side"), card: v("card"), raised: v("raised"), line: v("line"),
          black: v("well"), white: v("ink"), zinc,
          yellow: { 300: "#FBB73C", 400: "#F59B0B", 500: "#D98807" },
          gold: { 300: "#FBC96B", 400: "#F59B0B", 500: "#D98807", 600: "#B36F05" }
        },
        textColor: {
          black: "#17120a",
          yellow: { 300: v("accent-text"), 400: v("accent-text") },
          emerald: { 300: v("good-text"), 400: v("good-text") },
          red: { 300: v("bad-text"), 400: v("bad-text") }
        }
      }
    }
  };
})();
