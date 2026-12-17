/* Guia da equipe: tema, progresso de leitura, seção atual no sumário e respostas que abrem e fecham. */
(function () {
  'use strict';
  var doc = document, raiz = doc.documentElement;
  var reduzir = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Tema: o mesmo do site e do painel (bv-tema) */
  var botaoTema = doc.querySelector('[data-tema]');
  function rotuloTema() {
    if (!botaoTema) return;
    botaoTema.setAttribute('aria-label', raiz.getAttribute('data-theme') === 'escuro' ? 'Usar tema claro' : 'Usar tema escuro');
  }
  if (botaoTema) {
    rotuloTema();
    botaoTema.addEventListener('click', function () {
      var novo = raiz.getAttribute('data-theme') === 'escuro' ? 'claro' : 'escuro';
      raiz.setAttribute('data-theme', novo);
      try { localStorage.setItem('bv-tema', novo); } catch (e) { /* sem armazenamento: vale só nesta visita */ }
      rotuloTema();
    });
  }

  /* Progresso de leitura */
  var barra = doc.querySelector('[data-progresso]'), pedido = 0;
  function pintarProgresso() {
    pedido = 0;
    if (!barra) return;
    var max = raiz.scrollHeight - window.innerHeight;
    barra.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0) + ')';
  }
  window.addEventListener('scroll', function () { if (!pedido) pedido = requestAnimationFrame(pintarProgresso); }, { passive: true });
  window.addEventListener('resize', pintarProgresso);
  pintarProgresso();

  /* Seção atual no sumário */
  var links = [].slice.call(doc.querySelectorAll('[data-sumario] a'));
  var secoes = links.map(function (a) { return doc.getElementById(a.getAttribute('href').slice(1)); }).filter(Boolean);
  var lista = doc.querySelector('[data-sumario]'), atual = null;
  function marcar(id) {
    if (id === atual) return;
    atual = id;
    links.forEach(function (a) {
      var sim = a.getAttribute('href') === '#' + id;
      if (sim) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      /* No celular, o trilho de pílulas acompanha a leitura sem mexer na página */
      if (sim && lista && lista.scrollWidth > lista.clientWidth) {
        var alvo = a.parentNode.offsetLeft - (lista.clientWidth - a.parentNode.offsetWidth) / 2;
        lista.scrollTo({ left: Math.max(0, alvo), behavior: reduzir ? 'auto' : 'smooth' });
      }
    });
  }
  function secaoAtual() {
    var linha = window.innerHeight * 0.32, escolhida = secoes.length ? secoes[0].id : null;
    for (var i = 0; i < secoes.length; i++) { if (secoes[i].getBoundingClientRect().top - linha <= 0) escolhida = secoes[i].id; }
    if (window.innerHeight + window.scrollY >= raiz.scrollHeight - 4 && secoes.length) escolhida = secoes[secoes.length - 1].id;
    marcar(escolhida);
  }
  var pedidoSec = 0;
  window.addEventListener('scroll', function () { if (!pedidoSec) pedidoSec = requestAnimationFrame(function () { pedidoSec = 0; secaoAtual(); }); }, { passive: true });
  secaoAtual();

  /* Seções aparecem com um leve movimento ao entrar na tela */
  var todas = [].slice.call(doc.querySelectorAll('.g-sec'));
  if ('IntersectionObserver' in window && !reduzir) {
    var obs = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('visto'); obs.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.04 });
    todas.forEach(function (s) { obs.observe(s); });
  } else {
    todas.forEach(function (s) { s.classList.add('visto'); });
  }
  /* Link direto para uma seção (#ajustes): ela já aparece pronta */
  window.addEventListener('hashchange', function () {
    var s = location.hash && doc.getElementById(location.hash.slice(1));
    var sec = s && (s.classList.contains('g-sec') ? s : s.closest('.g-sec'));
    if (sec) sec.classList.add('visto');
  });
  (function () {
    var s = location.hash && doc.getElementById(location.hash.slice(1));
    var sec = s && (s.classList.contains('g-sec') ? s : s.closest('.g-sec'));
    if (sec) sec.classList.add('visto');
  })();

  /* Atalhos e sumário: a seção já fica visível (sem o deslocamento da entrada) antes de a página
     rolar até ela, para parar exatamente abaixo do topo */
  doc.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]'); if (!a) return;
    var alvo = doc.getElementById(a.getAttribute('href').slice(1)); if (!alvo) return;
    var sec = alvo.classList.contains('g-sec') ? alvo : alvo.closest('.g-sec');
    if (sec && !sec.classList.contains('visto')) {
      sec.style.transition = 'none'; sec.classList.add('visto'); void sec.offsetHeight; sec.style.transition = '';
    }
  });

  /* Perguntas: uma resposta aberta por vez */
  var acordeao = doc.querySelector('[data-acordeao]');
  if (acordeao) {
    acordeao.addEventListener('click', function (e) {
      var b = e.target.closest('button[aria-expanded]'); if (!b) return;
      var abrir = b.getAttribute('aria-expanded') !== 'true';
      [].forEach.call(acordeao.querySelectorAll('button[aria-expanded="true"]'), function (o) {
        if (o !== b) { o.setAttribute('aria-expanded', 'false'); o.parentNode.classList.remove('aberto'); }
      });
      b.setAttribute('aria-expanded', abrir ? 'true' : 'false');
      b.parentNode.classList.toggle('aberto', abrir);
    });
  }
})();
