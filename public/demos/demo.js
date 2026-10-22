// Idioma de las páginas de entrada de las demos, con la misma regla que el portafolio:
// ?lang= en la URL, luego la preferencia guardada y por último el idioma del navegador.
(function () {
  var lang = new URLSearchParams(location.search).get("lang");
  if (lang !== "es" && lang !== "en") {
    try {
      lang = localStorage.getItem("portafolio.lang");
    } catch (e) {
      lang = null;
    }
  }
  if (lang !== "es" && lang !== "en") {
    lang = (navigator.language || "es").toLowerCase().indexOf("es") === 0 ? "es" : "en";
  }
  if (lang !== "en") return;
  document.documentElement.lang = "en";
  var es = document.querySelector('main[lang="es"]');
  var en = document.querySelector('main[lang="en"]');
  if (!es || !en) return;
  es.hidden = true;
  en.hidden = false;
  if (en.dataset.title) document.title = en.dataset.title;
})();
