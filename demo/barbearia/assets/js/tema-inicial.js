/* Tema aplicado antes da primeira pintura (sem piscar).
   Fica num arquivo, e não dentro do HTML, para a Política de Segurança de
   Conteúdo (CSP) poder proibir qualquer script embutido na página. */
(function () {
  var d = document.documentElement, t = null;
  d.classList.add('js');
  try { t = localStorage.getItem('bv-tema'); } catch (e) {}
  if (t !== 'claro' && t !== 'escuro') {
    t = window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches ? 'claro' : 'escuro';
  }
  d.setAttribute('data-theme', t);
})();
