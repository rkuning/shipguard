try {
  var savedTheme = localStorage.getItem("shipguard-theme");
  var meta = document.querySelector('meta[name="color-scheme"]');
  if (meta && (savedTheme === "light" || savedTheme === "dark")) {
    meta.setAttribute("content", savedTheme);
    document.documentElement.dataset.theme = savedTheme;
  }
} catch {
  // Ignore storage restrictions in private browsing sessions.
}
