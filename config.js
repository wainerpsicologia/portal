// Configuração pública do Portal Wainer. Não há segredo aqui: a chave abaixo é a chave pública
// do Supabase, feita para ficar no navegador. Quem protege os dados são as regras de acesso do banco.
window.PORTAL_CONFIG = {
  supabaseUrl: "https://udrkosneptkoidnxyqjx.supabase.co",
  // chave pública do push (Web Push / VAPID); a privada fica no Vault do Supabase
  vapidPublica: "BIXg2WHnNKCxRfzuQfRV646QmJG2FvvwIbPLiMoTxOdEvKHK_MSUT5_JxdBHnqCuTOKKgK9N5c0jYShrdou5Om4",
  supabaseKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVkcmtvc25lcHRrb2lkbnh5cWp4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwNDU1OTUsImV4cCI6MjExMTYyMTU5NX0.gQwwY63eV4_vFqeqluHDF_llRnJEevPomqFCm9KZlCI"
};
