/* ==========================================================================
   Painel — componentes de interface próprios (sem dependências)
   Lista de opções, calendário, controle segmentado, chave, caixa de seleção,
   avisos, dicas, menus, confirmação e gaveta lateral. Nenhum controle nativo
   aparece sem estilo.
   ========================================================================== */
(function () {
  'use strict';

  var doc = document, root = doc.documentElement;
  var U = window.BV.util;
  var $ = function (s, el) { return (el || doc).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || doc).querySelectorAll(s)); };
  var reduz = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var celular = window.matchMedia('(max-width: 760px)');
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  var DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  var seq = 0;

  function uid(p) { return (p || 'u') + (++seq); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function cap(s) { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); }
  function ic(id, cls) { return '<svg class="ic' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><use href="#' + id + '"/></svg>'; }
  function norm(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
  function extenso(iso) { var d = U.deIso(iso); return DIAS[d.getDay()] + ', ' + d.getDate() + ' de ' + MESES[d.getMonth()] + ' de ' + d.getFullYear(); }
  function curta(iso) { var d = U.deIso(iso); return DIAS_CURTOS[d.getDay()] + ', ' + U.dataBR(iso); }

  /* ---------- Rolagem travada (gaveta, folhas no celular) ---------- */
  var travas = 0;
  function travar() { travas++; root.classList.add('travado'); }
  function destravar() { travas = Math.max(0, travas - 1); if (!travas) root.classList.remove('travado'); }

  /* ---------- Véu das folhas no celular ---------- */
  function abrirVeu(aoClicar) {
    if (!celular.matches) return null;
    var v = doc.createElement('div'); v.className = 'folha-veu'; v.addEventListener('click', aoClicar);
    doc.body.appendChild(v); travar(); return v;
  }
  function fecharVeu(v) { if (v && v.parentNode) { v.parentNode.removeChild(v); destravar(); } }
  function posicionar(painel, ancora) {
    painel.classList.remove('para-cima', 'pela-direita');
    if (celular.matches) return;
    var a = ancora.getBoundingClientRect(), p = painel.getBoundingClientRect();
    if (a.bottom + p.height + 16 > innerHeight && a.top - p.height - 16 > 0) painel.classList.add('para-cima');
    if (a.left + p.width > innerWidth - 16) painel.classList.add('pela-direita');
  }

  /* ==========================================================================
     Lista de opções (combobox + listbox, WAI-ARIA)
     cfg: { opcoes:[{valor, texto, sub, icone}], valor, vazio, iconeVazio, rotulo, rotuloId, aoMudar, compacto }
     ========================================================================== */
  function select(el, cfg) {
    var id = uid('sel');
    el.classList.add('select'); if (cfg.compacto) el.classList.add('select--compacto');
    el.innerHTML = '<button type="button" class="campo select__gatilho" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-controls="' + id + '"' +
      (cfg.rotuloId ? ' aria-labelledby="' + cfg.rotuloId + '"' : cfg.rotulo ? ' aria-label="' + esc(cfg.rotulo) + '"' : '') + (cfg.idGatilho ? ' id="' + cfg.idGatilho + '"' : '') + '>' +
      '<span class="select__valor"></span>' + ic('i-chevron', 'select__seta') + '</button>' +
      '<div class="flutua select__painel" hidden><div class="flutua__alca" aria-hidden="true"></div><ul class="select__lista" role="listbox" id="' + id + '" tabindex="-1"></ul></div>';
    var gatilho = el.firstChild, painel = el.children[1], lista = $('ul', painel), valorEl = $('.select__valor', el);
    if (cfg.desativado) { gatilho.disabled = true; el.classList.add('select--off'); }
    var opcoes = cfg.opcoes || [], valor = cfg.valor == null ? null : cfg.valor, ativo = 0, aberto = false, busca = '', buscaT = 0, veu = null;

    function idx(v) { for (var i = 0; i < opcoes.length; i++) if (opcoes[i].valor === v) return i; return -1; }
    function pintar(animar) {
      var i = idx(valor);
      if (i < 0) { valorEl.className = 'select__valor select__valor--vazio'; valorEl.innerHTML = (cfg.iconeVazio ? ic(cfg.iconeVazio) : '') + '<span>' + esc(cfg.vazio || 'Escolher') + '</span>'; }
      else { valorEl.className = 'select__valor'; valorEl.innerHTML = (opcoes[i].icone ? ic(opcoes[i].icone) : '') + '<span>' + esc(opcoes[i].texto) + '</span>'; }
      if (animar) { void valorEl.offsetWidth; valorEl.classList.add('novo'); }
    }
    function render() {
      lista.innerHTML = opcoes.map(function (o, i) {
        return '<li class="select__op' + (i === ativo ? ' ativa' : '') + '" role="option" id="' + id + '-' + i + '" aria-selected="' + (o.valor === valor) + '" data-i="' + i + '">' +
          (o.icone ? ic(o.icone) : '') + '<span>' + esc(o.texto) + '</span>' + (o.sub ? '<small>' + esc(o.sub) + '</small>' : '') + ic('i-check', 'select__check') + '</li>';
      }).join('');
      gatilho.setAttribute('aria-activedescendant', id + '-' + ativo);
    }
    function mover(i) {
      ativo = Math.max(0, Math.min(opcoes.length - 1, i));
      $$('.select__op', lista).forEach(function (li, j) { li.classList.toggle('ativa', j === ativo); });
      gatilho.setAttribute('aria-activedescendant', id + '-' + ativo);
      var li = lista.children[ativo]; if (li) li.scrollIntoView({ block: 'nearest' });
    }
    function abrir() {
      if (aberto) return; aberto = true; ativo = Math.max(0, idx(valor)); render();
      painel.hidden = false; gatilho.setAttribute('aria-expanded', 'true'); posicionar(painel, gatilho);
      veu = abrirVeu(function () { fechar(true); }); doc.addEventListener('pointerdown', fora, true);
      var li = lista.children[ativo]; if (li) li.scrollIntoView({ block: 'nearest' });
    }
    function fechar(focar) {
      if (!aberto) return; aberto = false; painel.hidden = true;
      gatilho.setAttribute('aria-expanded', 'false'); gatilho.removeAttribute('aria-activedescendant');
      fecharVeu(veu); veu = null; doc.removeEventListener('pointerdown', fora, true);
      if (focar) gatilho.focus();
    }
    function fora(e) { if (!el.contains(e.target) && e.target !== veu) fechar(false); }
    function escolher(i) {
      var mudou = opcoes[i].valor !== valor; valor = opcoes[i].valor; pintar(mudou); fechar(true);
      gatilho.classList.remove('tem-erro');
      if (mudou && cfg.aoMudar) cfg.aoMudar(valor);
    }
    gatilho.addEventListener('click', function () { aberto ? fechar(true) : abrir(); });
    gatilho.addEventListener('keydown', function (e) {
      var k = e.key;
      if (!aberto) { if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'Enter' || k === ' ') { e.preventDefault(); abrir(); } return; }
      if (k === 'ArrowDown') { e.preventDefault(); mover(ativo + 1); }
      else if (k === 'ArrowUp') { e.preventDefault(); mover(ativo - 1); }
      else if (k === 'Home') { e.preventDefault(); mover(0); }
      else if (k === 'End') { e.preventDefault(); mover(opcoes.length - 1); }
      else if (k === 'Enter' || k === ' ') { e.preventDefault(); escolher(ativo); }
      else if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(true); }
      else if (k === 'Tab') fechar(false);
      else if (k.length === 1 && /\S/.test(k)) {
        clearTimeout(buscaT); busca = (busca === k.toLowerCase() ? '' : busca) + k.toLowerCase();
        buscaT = setTimeout(function () { busca = ''; }, 600);
        var ini = busca.length === 1 ? ativo + 1 : ativo;
        for (var j = 0; j < opcoes.length; j++) { var t = (ini + j) % opcoes.length; if (norm(opcoes[t].texto).indexOf(norm(busca)) === 0) { mover(t); break; } }
      }
    });
    lista.addEventListener('pointermove', function (e) { var li = e.target.closest('.select__op'); if (li && +li.dataset.i !== ativo) mover(+li.dataset.i); });
    lista.addEventListener('click', function (e) { var li = e.target.closest('.select__op'); if (li) escolher(+li.dataset.i); });
    pintar(false);
    return {
      definir: function (v) { valor = v; pintar(true); },
      opcoes: function (o) { opcoes = o; if (idx(valor) < 0) valor = null; pintar(false); },
      valor: function () { return valor; },
      erro: function (m) { gatilho.classList.toggle('tem-erro', !!m); if (m) { gatilho.classList.remove('tremeu'); void gatilho.offsetWidth; } },
      focar: function () { gatilho.focus(); }
    };
  }

  /* ==========================================================================
     Calendário em botão
     cfg: { valor: iso|null, aoMudar(iso), motivo(iso) -> '' ou texto, vazio, rotulo, atalhos: [{r, d}], compacto, formato(iso) }
     ========================================================================== */
  function data(el, cfg) {
    var pid = uid('cal');
    el.classList.add('data', 'pn-data'); if (cfg.compacto) el.classList.add('pn-data--compacto');
    el.innerHTML = '<button type="button" class="campo pn-data__gatilho" aria-haspopup="dialog" aria-expanded="false" aria-controls="' + pid + '"' + (cfg.rotulo ? ' aria-label="' + esc(cfg.rotulo) + '"' : '') + (cfg.idGatilho ? ' id="' + cfg.idGatilho + '"' : '') + '>' +
      ic('i-calendario', 'data__ic') + '<span class="pn-data__valor"></span>' + ic('i-chevron', 'select__seta') + '</button>' +
      '<div class="flutua data__painel' + (cfg.atalhos ? '' : ' data__painel--so') + '" id="' + pid + '" role="dialog" aria-modal="false" aria-label="' + esc(cfg.rotulo || 'Escolher data') + '" hidden>' +
      '<div class="flutua__alca" aria-hidden="true"></div>' + (cfg.atalhos ? '<div class="data__atalhos"></div>' : '') +
      '<div class="data__cal"><div class="data__cab"><button type="button" class="icone-btn" data-ant aria-label="Mês anterior">' + ic('i-esq') + '</button>' +
      '<p class="data__mes" aria-live="polite"></p><button type="button" class="icone-btn" data-prox aria-label="Próximo mês">' + ic('i-dir') + '</button></div>' +
      '<div class="data__semana" aria-hidden="true"><span>D</span><span>S</span><span>T</span><span>Q</span><span>Q</span><span>S</span><span>S</span></div>' +
      '<div class="data__dias" role="grid"></div><div class="data__pe"><span data-rodape></span><button type="button" class="link-btn" data-irhoje>Ir para hoje</button></div></div></div>';
    var gatilho = el.firstChild, painel = el.children[1], grade = $('.data__dias', painel), mesEl = $('.data__mes', painel), atalhosEl = $('.data__atalhos', painel);
    var valorEl = $('.pn-data__valor', el), rodape = $('[data-rodape]', painel);
    var sel = cfg.valor || null, foco = sel || U.hojeIso(), mes = foco.slice(0, 8) + '01', aberto = false, veu = null;
    function motivo(iso) { return cfg.motivo ? cfg.motivo(iso) : ''; }
    function pintar() {
      valorEl.textContent = sel ? (cfg.formato ? cfg.formato(sel) : curta(sel)) : (cfg.vazio || 'Escolher data');
      valorEl.classList.toggle('select__valor--vazio', !sel);
    }
    function renderAtalhos() {
      if (!atalhosEl) return;
      var vistos = {};
      atalhosEl.innerHTML = cfg.atalhos().filter(function (a) { if (!a.d || vistos[a.d]) return false; vistos[a.d] = 1; return true; }).map(function (a) {
        var m = motivo(a.d);
        return '<button type="button" class="data__atalho' + (a.d === sel ? ' atual' : '') + '" data-at="' + a.d + '"' + (m ? ' disabled' : '') + '><span>' + esc(a.r) + '</span><small>' + (m ? 'fechado' : U.dataBR(a.d).slice(0, 5)) + '</small></button>';
      }).join('');
    }
    function render(dir) {
      var d0 = U.deIso(mes), m = d0.getMonth(), h = U.hojeIso();
      mesEl.innerHTML = cap(MESES[m]) + '<span>' + d0.getFullYear() + '</span>';
      var inicio = U.somaDias(mes, -d0.getDay()), html = '';
      for (var w = 0; w < 6; w++) {
        html += '<div class="data__linha" role="row">';
        for (var k = 0; k < 7; k++) {
          var dia = U.somaDias(inicio, w * 7 + k), mo = motivo(dia), dd = U.deIso(dia);
          html += '<button type="button" role="gridcell" class="dia' + (dd.getMonth() !== m ? ' fora' : '') + (dia === h ? ' hoje' : '') + '" tabindex="' + (dia === foco ? 0 : -1) + '" aria-selected="' + (dia === sel) + '"' + (mo ? ' aria-disabled="true"' : '') +
            ' aria-label="' + cap(extenso(dia)) + (dia === h ? ', hoje' : '') + (mo ? ', indisponível' : '') + '" data-d="' + dia + '">' + dd.getDate() + '</button>';
        }
        html += '</div>';
      }
      grade.innerHTML = html;
      if (dir) { grade.classList.remove('desliza-esq', 'desliza-dir'); void grade.offsetWidth; grade.classList.add(dir > 0 ? 'desliza-esq' : 'desliza-dir'); }
      rodape.textContent = sel ? cap(extenso(sel)) : 'Nenhuma data escolhida';
      renderAtalhos();
    }
    function irPara(d, focar) {
      var dir = 0, novoMes = d.slice(0, 8) + '01';
      if (novoMes !== mes) { dir = novoMes > mes ? 1 : -1; mes = novoMes; }
      foco = d; render(dir);
      if (focar) { var b = $('[data-d="' + d + '"]', grade); if (b) b.focus(); }
    }
    function abrir() {
      if (aberto) return; aberto = true; foco = sel || U.hojeIso(); mes = foco.slice(0, 8) + '01'; render(0);
      painel.hidden = false; gatilho.setAttribute('aria-expanded', 'true'); posicionar(painel, gatilho);
      veu = abrirVeu(function () { fechar(true); }); doc.addEventListener('pointerdown', fora, true);
      var b = $('[tabindex="0"]', grade); if (b) b.focus({ preventScroll: true });
    }
    function fechar(focar) {
      if (!aberto) return; aberto = false; painel.hidden = true; gatilho.setAttribute('aria-expanded', 'false');
      fecharVeu(veu); veu = null; doc.removeEventListener('pointerdown', fora, true);
      if (focar) gatilho.focus();
    }
    function fora(e) { if (!el.contains(e.target) && e.target !== veu) fechar(false); }
    function escolher(d) {
      var m = motivo(d); if (m) { toast(m, { tipo: 'erro' }); return; }
      var mudou = d !== sel; sel = d; pintar(); fechar(true);
      gatilho.classList.remove('tem-erro');
      if (mudou && cfg.aoMudar) cfg.aoMudar(sel);
    }
    gatilho.addEventListener('click', function () { aberto ? fechar(true) : abrir(); });
    gatilho.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown' && !aberto) { e.preventDefault(); abrir(); } });
    $('[data-ant]', painel).addEventListener('click', function () { var d = U.deIso(mes); d.setMonth(d.getMonth() - 1); mes = U.iso(d); foco = mes; render(-1); });
    $('[data-prox]', painel).addEventListener('click', function () { var d = U.deIso(mes); d.setMonth(d.getMonth() + 1); mes = U.iso(d); foco = mes; render(1); });
    $('[data-irhoje]', painel).addEventListener('click', function () { irPara(U.hojeIso(), true); });
    if (atalhosEl) atalhosEl.addEventListener('click', function (e) { var b = e.target.closest('[data-at]'); if (b && !b.disabled) escolher(b.dataset.at); });
    grade.addEventListener('click', function (e) { var b = e.target.closest('.dia'); if (b) escolher(b.dataset.d); });
    painel.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(true); } });
    grade.addEventListener('keydown', function (e) {
      var k = e.key, d = null;
      if (k === 'ArrowRight') d = U.somaDias(foco, 1); else if (k === 'ArrowLeft') d = U.somaDias(foco, -1);
      else if (k === 'ArrowDown') d = U.somaDias(foco, 7); else if (k === 'ArrowUp') d = U.somaDias(foco, -7);
      else if (k === 'Home') d = U.somaDias(foco, -U.diaSemana(foco)); else if (k === 'End') d = U.somaDias(foco, 6 - U.diaSemana(foco));
      else if (k === 'PageDown' || k === 'PageUp') { var x = U.deIso(foco); x.setMonth(x.getMonth() + (k === 'PageDown' ? 1 : -1)); d = U.iso(x); }
      else if (k === 'Enter' || k === ' ') { e.preventDefault(); escolher(foco); return; }
      if (d) { e.preventDefault(); irPara(d, true); }
    });
    pintar();
    return {
      definir: function (d) { sel = d; pintar(); },
      valor: function () { return sel; },
      erro: function (m) { gatilho.classList.toggle('tem-erro', !!m); },
      focar: function () { gatilho.focus(); }
    };
  }

  /* ==========================================================================
     Controle segmentado (radiogroup com indicador que desliza)
     ========================================================================== */
  var aoSegs = {};
  function seg(nome, opcoes, valor, cls) {
    return '<div class="pn-seg' + (cls ? ' ' + cls : '') + '" role="radiogroup" data-seg="' + esc(nome) + '"' + (opcoes.rotulo ? ' aria-label="' + esc(opcoes.rotulo) + '"' : '') + '><span class="pn-seg__ind" aria-hidden="true"></span>' +
      opcoes.map(function (o) {
        var on = o.valor === valor;
        return '<button type="button" role="radio" aria-checked="' + on + '" tabindex="' + (on ? 0 : -1) + '" data-valor="' + esc(o.valor) + '"' + (o.dica ? ' data-dica="' + esc(o.dica) + '"' : '') + '>' +
          (o.icone ? ic(o.icone) : '') + (o.foto ? '<img src="' + esc(o.foto) + '" alt="" width="22" height="22">' : '') + '<span>' + esc(o.texto) + '</span>' + (o.n != null ? '<small>' + esc(o.n) + '</small>' : '') + '</button>';
      }).join('') + '</div>';
  }
  function moverInd(s, animar) {
    var b = $('[aria-checked="true"]', s), ind = $('.pn-seg__ind', s);
    if (!b || !ind) { if (ind) ind.style.opacity = 0; return; }
    if (!animar) ind.style.transition = 'none';
    ind.style.opacity = 1; ind.style.width = b.offsetWidth + 'px'; ind.style.height = b.offsetHeight + 'px';
    ind.style.transform = 'translate(' + b.offsetLeft + 'px,' + b.offsetTop + 'px)';
    if (!animar) { void ind.offsetWidth; ind.style.transition = ''; }
  }
  function ligarSegs(raiz) { $$('.pn-seg', raiz || doc).forEach(function (s) { moverInd(s, false); }); }
  function aoSeg(nome, fn) { aoSegs[nome] = fn; }
  function marcarSeg(s, b, focar) {
    $$('[role="radio"]', s).forEach(function (x) { var on = x === b; x.setAttribute('aria-checked', on); x.tabIndex = on ? 0 : -1; });
    moverInd(s, true); if (focar) b.focus();
    var fn = aoSegs[s.getAttribute('data-seg')]; if (fn) fn(b.getAttribute('data-valor'));
  }
  doc.addEventListener('click', function (e) {
    var b = e.target.closest('.pn-seg [role="radio"]'); if (!b || b.getAttribute('aria-checked') === 'true') return;
    marcarSeg(b.closest('.pn-seg'), b, false);
  });
  doc.addEventListener('keydown', function (e) {
    var b = e.target.closest && e.target.closest('.pn-seg [role="radio"]'); if (!b) return;
    var k = e.key, s = b.closest('.pn-seg'), todos = $$('[role="radio"]', s), i = todos.indexOf(b), n = -1;
    if (k === 'ArrowRight' || k === 'ArrowDown') n = (i + 1) % todos.length;
    else if (k === 'ArrowLeft' || k === 'ArrowUp') n = (i - 1 + todos.length) % todos.length;
    else if (k === 'Home') n = 0; else if (k === 'End') n = todos.length - 1;
    if (n > -1) { e.preventDefault(); marcarSeg(s, todos[n], true); }
  });
  window.addEventListener('resize', function () { ligarSegs(); });

  /* ---------- Chave e caixa de seleção ---------- */
  function chave(attrs, ligado, rotulo) {
    return '<button type="button" class="pn-chave" role="switch" aria-checked="' + !!ligado + '"' + (rotulo ? ' aria-label="' + esc(rotulo) + '"' : '') + ' ' + (attrs || '') + '><span class="pn-chave__bola" aria-hidden="true"></span></button>';
  }
  function caixa(attrs, marcado, texto) {
    return '<button type="button" class="pn-caixa" role="checkbox" aria-checked="' + !!marcado + '" ' + (attrs || '') + '><span class="pn-caixa__quadro" aria-hidden="true">' + ic('i-check') + '</span><span>' + esc(texto) + '</span></button>';
  }

  /* ==========================================================================
     Campo de PIN (n caixas, um número por caixa, aceita colar)
     ========================================================================== */
  function pinCampo(el, n, aoCompletar) {
    el.classList.add('pn-pin');
    var html = '';
    for (var i = 1; i <= n; i++) html += '<input type="password" inputmode="numeric" pattern="[0-9]*" maxlength="' + n + '" autocomplete="off" aria-label="Número ' + i + ' de ' + n + ' do PIN">';
    el.innerHTML = html;
    var ins = $$('input', el);
    function valor() { return ins.map(function (x) { return x.value; }).join(''); }
    ins.forEach(function (inp, i) {
      inp.addEventListener('input', function () {
        var d = inp.value.replace(/\D/g, '');
        if (d.length > 1) { d.split('').slice(0, n - i).forEach(function (x, k) { ins[i + k].value = x; }); ins[Math.min(n - 1, i + d.length)].focus(); }
        else { inp.value = d; if (d && i < n - 1) ins[i + 1].focus(); }
        el.classList.remove('tem-erro');
        if (valor().length === n && aoCompletar) aoCompletar(valor());
      });
      inp.addEventListener('keydown', function (e) {
        if (e.key === 'Backspace' && !inp.value && i > 0) { e.preventDefault(); ins[i - 1].value = ''; ins[i - 1].focus(); }
        else if (e.key === 'ArrowLeft' && i > 0) { e.preventDefault(); ins[i - 1].focus(); }
        else if (e.key === 'ArrowRight' && i < n - 1) { e.preventDefault(); ins[i + 1].focus(); }
      });
      inp.addEventListener('focus', function () { inp.select(); });
    });
    return {
      valor: valor,
      limpar: function () { ins.forEach(function (x) { x.value = ''; }); },
      focar: function () { (ins.filter(function (x) { return !x.value; })[0] || ins[n - 1]).focus(); },
      erro: function (on) { el.classList.toggle('tem-erro', !!on); if (on) { el.classList.remove('tremeu'); void el.offsetWidth; el.classList.add('tremeu'); } }
    };
  }

  /* ==========================================================================
     Avisos (toasts) com ação opcional
     ========================================================================== */
  function toast(msg, opts) {
    opts = opts || {};
    var caixaT = $('[data-toasts]'); if (!caixaT) return;
    var t = doc.createElement('div');
    t.className = 'toast' + (opts.tipo ? ' toast--' + opts.tipo : '');
    t.setAttribute('role', opts.tipo === 'erro' ? 'alert' : 'status');
    t.innerHTML = '<span class="ponto" aria-hidden="true"></span><span class="toast__txt">' + esc(msg) + (opts.sub ? '<small>' + esc(opts.sub) + '</small>' : '') + '</span>' +
      (opts.acao ? '<button type="button" class="toast__acao">' + esc(opts.acao.texto) + '</button>' : '');
    caixaT.appendChild(t);
    while (caixaT.children.length > 3) caixaT.removeChild(caixaT.firstChild);
    var timer = setTimeout(fechar, opts.tempo || (opts.acao ? 6500 : 4200));
    if (opts.acao) $('.toast__acao', t).addEventListener('click', function () { fechar(); opts.acao.fn(); });
    t.addEventListener('pointerenter', function () { clearTimeout(timer); });
    t.addEventListener('pointerleave', function () { timer = setTimeout(fechar, 2500); });
    function fechar() {
      clearTimeout(timer); if (!t.parentNode) return;
      t.classList.add('saindo'); setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 260);
    }
    return fechar;
  }

  /* ==========================================================================
     Dicas (tooltips) — delegadas, valem para conteúdo criado depois
     ========================================================================== */
  var dica = null, dicaT = 0, dicaAlvo = null;
  function mostrarDica(el) {
    dica = dica || $('[data-dica-el]'); if (!dica || !doc.body.contains(el)) return;
    dicaAlvo = el; dica.textContent = el.getAttribute('data-dica'); dica.hidden = false; dica.className = 'dica';
    var r = el.getBoundingClientRect(), d = dica.getBoundingClientRect();
    var x = r.left + r.width / 2 - d.width / 2, y = r.top - d.height - 10;
    if (y < 8) { y = r.bottom + 10; dica.classList.add('embaixo'); }
    var xc = Math.max(8, Math.min(x, innerWidth - d.width - 8));
    dica.style.setProperty('--seta-x', (r.left + r.width / 2 - xc) + 'px');
    dica.style.left = xc + 'px'; dica.style.top = y + 'px';
    el.setAttribute('aria-describedby', 'dica');
  }
  function esconderDica() { clearTimeout(dicaT); if (dicaAlvo) dicaAlvo.removeAttribute('aria-describedby'); dicaAlvo = null; if (dica) dica.hidden = true; }
  doc.addEventListener('pointerover', function (e) {
    var el = e.target.closest && e.target.closest('[data-dica]');
    if (!el || el === dicaAlvo) return;
    if (e.pointerType === 'touch') return;
    esconderDica(); dicaT = setTimeout(function () { mostrarDica(el); }, 320);
  });
  doc.addEventListener('pointerout', function (e) {
    var el = e.target.closest && e.target.closest('[data-dica]'); if (!el) return;
    if (e.relatedTarget && el.contains(e.relatedTarget)) return;
    esconderDica();
  });
  doc.addEventListener('focusin', function (e) { var el = e.target.closest && e.target.closest('[data-dica]'); if (el && el.matches(':focus-visible')) mostrarDica(el); });
  doc.addEventListener('focusout', esconderDica);
  doc.addEventListener('click', esconderDica, true);
  window.addEventListener('scroll', esconderDica, { passive: true, capture: true });

  /* ==========================================================================
     Popover ancorado (menus, confirmações, escolhas rápidas)
     ========================================================================== */
  var popAtual = null;
  function fecharPop(focar) {
    if (!popAtual) return;
    var p = popAtual; popAtual = null;
    doc.removeEventListener('pointerdown', p.fora, true);
    window.removeEventListener('scroll', p.rolou, true);
    fecharVeu(p.veu);
    if (p.el.parentNode) p.el.parentNode.removeChild(p.el);
    if (p.ancora) p.ancora.setAttribute('aria-expanded', 'false');
    if (focar && p.ancora && doc.body.contains(p.ancora)) p.ancora.focus();
  }
  function pop(ancora, html, montar, cfg) {
    cfg = cfg || {};
    if (popAtual && popAtual.ancora === ancora) { fecharPop(true); return null; }
    fecharPop(false);
    var el = doc.createElement('div');
    el.className = 'flutua pn-pop' + (cfg.cls ? ' ' + cfg.cls : '');
    el.setAttribute('role', cfg.role || 'dialog');
    if (cfg.rotulo) el.setAttribute('aria-label', cfg.rotulo);
    el.innerHTML = '<div class="flutua__alca" aria-hidden="true"></div>' + html;
    doc.body.appendChild(el);
    var p = { el: el, ancora: ancora };
    if (!celular.matches) {
      var a = ancora.getBoundingClientRect(), r = el.getBoundingClientRect();
      var x = cfg.alinhar === 'esq' ? a.left : a.right - r.width;
      x = Math.max(12, Math.min(x, innerWidth - r.width - 12));
      var y = a.bottom + 8;
      if (y + r.height > innerHeight - 12 && a.top - r.height - 8 > 12) { y = a.top - r.height - 8; el.style.transformOrigin = 'bottom right'; }
      el.style.left = x + 'px'; el.style.top = y + 'px';
    }
    p.veu = abrirVeu(function () { fecharPop(true); });
    p.fora = function (e) { if (!el.contains(e.target) && e.target !== ancora && !ancora.contains(e.target) && e.target !== p.veu) fecharPop(false); };
    p.rolou = function (e) { if (!celular.matches && !el.contains(e.target)) fecharPop(false); };
    doc.addEventListener('pointerdown', p.fora, true);
    window.addEventListener('scroll', p.rolou, true);
    el.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fecharPop(true); } });
    ancora.setAttribute('aria-expanded', 'true');
    popAtual = p;
    if (montar) montar(el, function (focar) { fecharPop(focar !== false); });
    var f = $('[data-foco-inicial]', el) || $('button:not([disabled]), [href], input', el);
    if (f) f.focus({ preventScroll: true });
    return el;
  }
  /* itens: [{ texto, icone, fn, perigo, href, sub }] */
  function menu(ancora, itens, rotulo) {
    var html = '<div class="pn-menu" role="menu"' + (rotulo ? ' aria-label="' + esc(rotulo) + '"' : '') + '>' + itens.map(function (it, i) {
      if (it.separador) return '<div class="pn-menu__sep" role="separator"></div>';
      var conteudo = (it.icone ? ic(it.icone) : '') + '<span>' + esc(it.texto) + (it.sub ? '<small>' + esc(it.sub) + '</small>' : '') + '</span>';
      return it.href
        ? '<a class="pn-menu__item" role="menuitem" href="' + esc(it.href) + '" target="_blank" rel="noopener" data-i="' + i + '">' + conteudo + '</a>'
        : '<button type="button" class="pn-menu__item' + (it.perigo ? ' perigo' : '') + '" role="menuitem" data-i="' + i + '">' + conteudo + '</button>';
    }).join('') + '</div>';
    return pop(ancora, html, function (el, fechar) {
      var itensEl = $$('.pn-menu__item', el);
      el.addEventListener('click', function (e) {
        var b = e.target.closest('.pn-menu__item'); if (!b) return;
        var it = itens[+b.dataset.i]; fechar(false);
        if (it.fn) it.fn();
      });
      el.addEventListener('keydown', function (e) {
        var i = itensEl.indexOf(doc.activeElement);
        if (e.key === 'ArrowDown') { e.preventDefault(); itensEl[(i + 1) % itensEl.length].focus(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); itensEl[(i - 1 + itensEl.length) % itensEl.length].focus(); }
        else if (e.key === 'Tab') fechar(false);
      });
    }, { role: 'presentation', cls: 'pn-pop--menu' });
  }
  /* Confirmação no próprio lugar (o navegador não mostra confirm()) */
  function confirmar(ancora, cfg, fn) {
    var html = '<div class="pn-confirma"><p class="pn-confirma__titulo">' + esc(cfg.titulo || 'Tem certeza?') + '</p>' + (cfg.texto ? '<p class="pn-confirma__texto">' + esc(cfg.texto) + '</p>' : '') +
      '<div class="pn-confirma__acoes"><button type="button" class="btn btn--linha btn--p" data-nao>Voltar</button><button type="button" class="btn btn--principal btn--p" data-sim data-foco-inicial>' + esc(cfg.botao || 'Confirmar') + '</button></div></div>';
    return pop(ancora, html, function (el, fechar) {
      $('[data-nao]', el).addEventListener('click', function () { fechar(true); });
      $('[data-sim]', el).addEventListener('click', function () { fechar(false); fn(); });
    }, { role: 'alertdialog', rotulo: cfg.titulo || 'Confirmar', cls: 'pn-pop--confirma' });
  }

  /* ==========================================================================
     Gaveta lateral (vira folha que sobe no celular)
     cfg: { titulo, sobre, render(corpo, pe), larga, aoFechar }
     ========================================================================== */
  var G = { cfg: null, antes: null };
  function gavetaEl() { return $('[data-gaveta]'); }
  function gavetaAberta() { var g = gavetaEl(); return !!(g && !g.hidden && G.cfg); }
  function renderGaveta() {
    var g = gavetaEl(), corpo = $('[data-gaveta-corpo]', g), pe = $('[data-gaveta-pe]', g);
    $('[data-gaveta-titulo]', g).textContent = G.cfg.titulo || '';
    var sobre = $('[data-gaveta-sobre]', g); sobre.textContent = G.cfg.sobre || ''; sobre.hidden = !G.cfg.sobre;
    pe.innerHTML = ''; pe.hidden = true;
    G.cfg.render(corpo, pe);
    pe.hidden = !pe.innerHTML.trim();
    ligarSegs(g);
  }
  function abrirGaveta(cfg) {
    var g = gavetaEl(), jaAberta = gavetaAberta();
    fecharPop(false);
    G.cfg = cfg;
    if (!jaAberta) G.antes = doc.activeElement;
    g.classList.toggle('pn-gaveta--larga', !!cfg.larga);
    renderGaveta();
    var corpo = $('[data-gaveta-corpo]', g); corpo.scrollTop = 0;
    if (!jaAberta) {
      g.hidden = false; g.classList.remove('saindo'); travar();
      ligarSegs(g);
      setTimeout(function () { var f = $('[data-foco-inicial]', g) || $('.pn-gaveta__caixa', g); f.focus({ preventScroll: true }); }, 40);
    } else {
      var caixaG = $('.pn-gaveta__caixa', g); caixaG.classList.remove('trocou'); void caixaG.offsetWidth; caixaG.classList.add('trocou');
    }
  }
  function atualizarGaveta() { if (gavetaAberta()) { var corpo = $('[data-gaveta-corpo]', gavetaEl()), y = corpo.scrollTop; renderGaveta(); corpo.scrollTop = y; } }
  function fecharGaveta() {
    if (!gavetaAberta()) return;
    var g = gavetaEl(), cfg = G.cfg; G.cfg = null;
    fecharPop(false);
    g.classList.add('saindo'); destravar();
    setTimeout(function () { if (!G.cfg) { g.hidden = true; g.classList.remove('saindo'); $('[data-gaveta-corpo]', g).innerHTML = ''; } }, reduz ? 0 : 260);
    if (G.antes && doc.body.contains(G.antes)) G.antes.focus({ preventScroll: true });
    if (cfg.aoFechar) cfg.aoFechar();
  }
  doc.addEventListener('click', function (e) { if (e.target.closest('[data-gaveta-fechar]')) fecharGaveta(); });
  doc.addEventListener('keydown', function (e) {
    if (!gavetaAberta()) return;
    if (e.key === 'Escape' && !popAtual && !$('.flutua:not([hidden]):not(.pn-pop)', gavetaEl())) { e.preventDefault(); fecharGaveta(); return; }
    if (e.key === 'Tab') {
      var caixaG = $('.pn-gaveta__caixa', gavetaEl());
      var foc = $$('button:not([disabled]), [href], input:not([disabled]), textarea, [tabindex="0"]', caixaG).filter(function (x) { return x.offsetParent !== null; });
      if (!foc.length) return;
      var i = foc.indexOf(doc.activeElement);
      if (e.shiftKey && (i <= 0)) { e.preventDefault(); foc[foc.length - 1].focus(); }
      else if (!e.shiftKey && i === foc.length - 1) { e.preventDefault(); foc[0].focus(); }
    }
  });

  /* ---------- Copiar texto ---------- */
  function copiar(txt) {
    return new Promise(function (ok, falhou) {
      function plano() {
        var t = doc.createElement('textarea'); t.value = txt; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
        doc.body.appendChild(t); t.select();
        try { doc.execCommand('copy') ? ok() : falhou(); } catch (e) { falhou(); }
        doc.body.removeChild(t);
      }
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(ok, plano); else plano();
    });
  }

  window.PNUI = {
    $: $, $$: $$, esc: esc, cap: cap, ic: ic, norm: norm, uid: uid, extenso: extenso, curta: curta,
    MESES: MESES, DIAS: DIAS, DIAS_CURTOS: DIAS_CURTOS, reduz: reduz, celular: celular,
    select: select, data: data, seg: seg, pinCampo: pinCampo, ligarSegs: ligarSegs, aoSeg: aoSeg, chave: chave, caixa: caixa,
    toast: toast, pop: pop, fecharPop: fecharPop, menu: menu, confirmar: confirmar,
    abrirGaveta: abrirGaveta, fecharGaveta: fecharGaveta, atualizarGaveta: atualizarGaveta, gavetaAberta: gavetaAberta,
    travar: travar, destravar: destravar, copiar: copiar
  };
})();
