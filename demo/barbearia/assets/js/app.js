/* ==========================================================================
   Barbearia Vitor Sousa — comportamento do site (sem dependências)
   Dados vêm de window.SITE (assets/js/config.js).
   ========================================================================== */
(function () {
  'use strict';

  var C = window.SITE || {};
  var B = window.BV || null;   // sistema de agendamento (assets/js/dados.js)
  var U = B ? B.util : null;
  // Fase 1: com o endereço do Supabase em config.js, agenda e conta passam pelo banco (dados.js > servidor.site).
  var SRV = !!(B && B.servidor && B.servidor.ativo);
  if (B) {
    // Horários e regras vêm do sistema (editáveis no painel).
    var AJ = B.dados().ajustes;
    C.horarios = AJ.horarios; C.intervaloAgenda = AJ.intervalo; C.diasAgendaveis = AJ.diasAgendaveis; C.antecedenciaMinima = AJ.antecedencia;
  }
  var doc = document;
  var root = doc.documentElement;
  var $ = function (s, el) { return (el || doc).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || doc).querySelectorAll(s)); };
  var reduz = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var celular = window.matchMedia('(max-width: 760px)');
  var mouseFino = window.matchMedia('(hover: hover) and (pointer: fine)');

  var DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  var DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var SERVICOS = B ? B.servicos(true) : (C.servicos || []).slice();
  var EQUIPE = B ? B.equipe(true).map(function (m) {
    var cfg = (C.equipe || []).filter(function (x) { return x.id === m.id; })[0] || {};
    return { id: m.id, nome: m.nome, rotulo: m.rotulo || cfg.rotulo, foto: m.foto || cfg.foto, retrato: cfg.retrato || '', instagram: cfg.instagram };
  }) : (C.equipe || []).slice();
  var INTERVALO = C.intervaloAgenda || 30;
  var MAX_DIAS = C.diasAgendaveis || 45;
  var ICONES = { tesoura: 'i-tesoura', navalha: 'i-navalha', combo: 'i-combo', sobrancelha: 'i-sobrancelha', pigmento: 'i-pigmento', gota: 'i-gota', maquina: 'i-maquina', onda: 'i-onda', pinca: 'i-pinca', brilho: 'i-brilho' };

  /* ---------- utilidades ---------- */
  function get(obj, path) { return path.split('.').reduce(function (o, k) { return o == null ? o : o[k]; }, obj); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ic(id, cls) { return '<svg class="ic' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><use href="#' + id + '"/></svg>'; }
  function logo(cls) { return '<svg class="logo' + (cls ? ' ' + cls : '') + '" viewBox="0 0 1860 2850" aria-hidden="true"><use href="#i-logo"/></svg>'; }
  function limitar(v) { return Math.max(0, Math.min(1, v)); }
  function numero(v) { return v.toLocaleString('pt-BR', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }); }
  function moeda(v) { return 'R$ ' + numero(v); }
  function temPreco(s) { return s && typeof s.preco === 'number' && isFinite(s.preco); }
  function numOk(v) { return typeof v === 'number' && isFinite(v); }
  /* Preço e duração conforme o profissional (o Vitor tem valores próprios em alguns serviços). */
  function precoDe(s, prof) { return !s ? null : B ? B.precoServico(s, prof || '') : s.preco; }
  function duracaoDe(s, prof) { return !s ? INTERVALO : B ? B.duracaoServico(s, prof || '') : (s.duracao || INTERVALO); }
  function gruposPreco(s) { return B ? B.precosDoServico(s) : [{ preco: s.preco, duracao: s.duracao, profs: [] }]; }
  function nomesDe(ids) { var n = ids.map(function (id) { var m = membro(id); return m ? m.nome : ''; }).filter(Boolean); return n.length > 1 ? n.slice(0, -1).join(', ') + ' e ' + n[n.length - 1] : n[0] || ''; }
  /* Texto curto do preço: "R$ 60", "a partir de R$ 60", "R$ 130 com Vitor" ou "Sob consulta". */
  function precoCurto(s) {
    var g = gruposPreco(s), nums = g.filter(function (x) { return numOk(x.preco); });
    if (!nums.length) return 'Sob consulta';
    if (nums.length < g.length) return nums.map(function (x) { return moeda(x.preco) + ' com ' + nomesDe(x.profs); }).join(' · ');
    var vals = nums.map(function (x) { return x.preco; }), min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
    return min === max ? moeda(min) : 'a partir de ' + moeda(min);
  }
  function fmtData(d) { return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear(); }
  function fmtCurta(d) { return pad(d.getDate()) + '/' + pad(d.getMonth() + 1); }
  function extenso(d) { return DIAS[d.getDay()] + ', ' + d.getDate() + ' de ' + MESES[d.getMonth()] + ' de ' + d.getFullYear(); }
  function paraMin(hhmm) { var p = String(hhmm).split(':'); return (+p[0]) * 60 + (+p[1] || 0); }
  function paraHora(m) { return pad(Math.floor(m / 60)) + ':' + pad(m % 60); }
  function zera(d) { var x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
  function soma(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function mesmoDia(a, b) { return a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
  function hoje() { return zera(new Date()); }
  function agoraMin() { var a = new Date(); return a.getHours() * 60 + a.getMinutes(); }
  function faixa(dow) { var h = (C.horarios || [])[dow]; return h ? [paraMin(h[0]), paraMin(h[1])] : null; }
  function servico(id) { for (var i = 0; i < SERVICOS.length; i++) if (SERVICOS[i].id === id) return SERVICOS[i]; return null; }
  function membro(id) { for (var i = 0; i < EQUIPE.length; i++) if (EQUIPE[i].id === id) return EQUIPE[i]; return null; }
  function frase(arr) { return arr.length > 1 ? arr.slice(0, -1).join(', ') + ' e ' + arr[arr.length - 1] : (arr[0] || ''); }
  function rolarAte(el, bloco) { if (el) el.scrollIntoView({ behavior: reduz ? 'auto' : 'smooth', block: bloco || 'start' }); }
  function numeroWhats() { return String(C.whatsapp || '').replace(/\D/g, ''); }
  function temWhats() { var n = numeroWhats(); return n.length >= 10 && !/^550+$/.test(n); }
  function linkWhats(msg) { return 'https://wa.me/' + numeroWhats() + (msg ? '?text=' + encodeURIComponent(msg) : ''); }
  function porFrame(fn) { var f = 0, ultimo; return function (e) { ultimo = e; if (f) return; f = requestAnimationFrame(function () { f = 0; fn(ultimo); }); }; }
  function corVar(nome) { return getComputedStyle(root).getPropertyValue(nome).trim(); }

  /* ==========================================================================
     Toasts e dicas
     ========================================================================== */
  var caixaToasts = $('[data-toasts]');
  function toast(msg, opts) {
    opts = opts || {};
    var t = doc.createElement('div');
    t.className = 'toast' + (opts.tipo ? ' toast--' + opts.tipo : '');
    t.setAttribute('role', opts.tipo === 'erro' ? 'alert' : 'status');
    t.innerHTML = '<span class="ponto" aria-hidden="true"></span><span>' + esc(msg) + (opts.sub ? '<small>' + esc(opts.sub) + '</small>' : '') + '</span>';
    caixaToasts.appendChild(t);
    while (caixaToasts.children.length > 3) caixaToasts.removeChild(caixaToasts.firstChild);
    var timer = setTimeout(fechar, opts.tempo || 4200);
    function fechar() {
      clearTimeout(timer);
      if (!t.parentNode) return;
      t.classList.add('saindo');
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 260);
    }
  }

  var dica = $('[data-dica-el]'), dicaTimer = 0, dicaAlvo = null;
  function mostrarDica(el) {
    dicaAlvo = el; dica.textContent = el.getAttribute('data-dica'); dica.hidden = false; dica.className = 'dica';
    var r = el.getBoundingClientRect(), d = dica.getBoundingClientRect();
    var x = r.left + r.width / 2 - d.width / 2, y = r.top - d.height - 10;
    if (y < 8) { y = r.bottom + 10; dica.classList.add('embaixo'); }
    var xc = Math.max(8, Math.min(x, innerWidth - d.width - 8));
    dica.style.setProperty('--seta-x', (r.left + r.width / 2 - xc) + 'px');
    dica.style.left = xc + 'px'; dica.style.top = y + 'px';
    el.setAttribute('aria-describedby', 'dica');
  }
  function esconderDica() { clearTimeout(dicaTimer); if (dicaAlvo) dicaAlvo.removeAttribute('aria-describedby'); dicaAlvo = null; dica.hidden = true; }
  function ligarDica(el) {
    el.addEventListener('pointerenter', function (e) { if (e.pointerType === 'touch') return; clearTimeout(dicaTimer); dicaTimer = setTimeout(function () { mostrarDica(el); }, 350); });
    el.addEventListener('pointerleave', esconderDica);
    el.addEventListener('focus', function () { if (el.matches(':focus-visible')) mostrarDica(el); });
    el.addEventListener('blur', esconderDica);
    el.addEventListener('click', esconderDica);
  }
  $$('[data-dica]').forEach(ligarDica);
  window.addEventListener('scroll', function () { if (dicaAlvo) esconderDica(); }, { passive: true });

  function copiarTexto(txt) {
    return new Promise(function (ok, falhou) {
      function fallback() {
        var t = doc.createElement('textarea'); t.value = txt; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
        doc.body.appendChild(t); t.select();
        try { doc.execCommand('copy') ? ok() : falhou(); } catch (e) { falhou(); }
        doc.body.removeChild(t);
      }
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(ok, fallback); else fallback();
    });
  }

  /* ==========================================================================
     Dados da configuração na página
     ========================================================================== */
  function preencherConfig() {
    $$('[data-cfg]').forEach(function (el) { var v = get(C, el.getAttribute('data-cfg')); if (v != null && v !== '') el.textContent = v; });
    var nome = C.nome || 'Barbearia';
    doc.title = nome + ' · Corte com ' + ((C.heroPalavras || [])[0] || 'excelência');
    $$('.marca').forEach(function (a, i) { a.setAttribute('aria-label', nome + (i ? ', voltar ao início' : ', início')); });
    var anoEl = $('[data-ano]'); if (anoEl) anoEl.textContent = new Date().getFullYear();

    // Equipe na frase do topo
    var lead = $('[data-hero-lead]');
    if (lead && EQUIPE.length) lead.textContent = frase(EQUIPE.map(function (m) { return m.nome; })) + ' na cadeira. Corte, barba e acabamento no detalhe — escolha serviço, profissional e horário e garanta sua cadeira na hora.';

    // Selo e letreiros gigantes
    var selo = $('[data-selo-texto]'); if (selo) selo.textContent = 'AGENDE SEU HORÁRIO • ' + nome.toUpperCase() + ' • ';
    var gig = $('[data-rodape-gigante]');
    if (gig) gig.innerHTML = String(get(C, 'marca.curta') || 'Vitor').toUpperCase().split('').map(function (l) { return '<span>' + esc(l) + '</span>'; }).join('');

    // WhatsApp
    var msg = 'Olá, ' + nome + '! Vim pelo site e queria tirar uma dúvida.';
    $$('[data-whats]').forEach(function (a) { if (temWhats()) a.href = linkWhats(msg); else a.hidden = true; });
    $$('[data-whats-breve]').forEach(function (el) { el.hidden = temWhats(); });

    // Instagram
    var insta = String(C.instagram || '').replace(/^@/, '').trim();
    $$('[data-insta-link]').forEach(function (a) { if (!insta) { a.hidden = true; return; } a.href = 'https://instagram.com/' + encodeURIComponent(insta); });
    $$('[data-insta-handle]').forEach(function (el) { if (insta) el.textContent = '@' + insta; });

    // Endereço
    var e = C.endereco || {};
    var completo = [e.rua, e.bairro, e.cidadeUf, e.cep].filter(Boolean).join(', ');
    $$('[data-maps]').forEach(function (a) { a.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(completo); });
    var l2 = $('[data-endereco-linha2]'); if (l2) l2.textContent = [e.bairro, e.cidadeUf].filter(Boolean).join(' · ') + (e.referencia ? ' · ' + e.referencia : '');
  }

  /* ==========================================================================
     Horário de funcionamento
     ========================================================================== */
  function fechadoNoDia(dia) { return !!(B && B.bloqueioCasa(U.iso(dia))); }
  function statusAgora() {
    var d = new Date(), m = d.getHours() * 60 + d.getMinutes(), h = fechadoNoDia(d) ? null : faixa(d.getDay());
    if (h && m >= h[0] && m < h[1]) {
      var falta = h[1] - m;
      if (falta <= 60) return { estado: 'fechando', texto: 'Aberto · fecha em ' + falta + ' min' };
      return { estado: 'aberto', texto: 'Aberto agora · até ' + paraHora(h[1]) };
    }
    for (var i = 0; i < 8; i++) {
      var dia = soma(hoje(), i), f = fechadoNoDia(dia) ? null : faixa(dia.getDay());
      if (!f || (i === 0 && m >= f[0])) continue;
      var quando = i === 0 ? 'hoje' : i === 1 ? 'amanhã' : DIAS[dia.getDay()].replace('-feira', '');
      return { estado: 'fechado', texto: 'Fechado · abre ' + quando + ' às ' + paraHora(f[0]) };
    }
    return { estado: 'fechado', texto: 'Fechado agora' };
  }
  function atualizarStatus() {
    var s = statusAgora();
    $$('[data-status]').forEach(function (el) { el.setAttribute('data-estado', s.estado); var t = $('[data-status-texto]', el); if (t) t.textContent = s.texto; });
  }
  function preencherHorarios() {
    var ordem = [2, 3, 4, 5, 6, 0, 1], grupos = [];
    ordem.forEach(function (dow) {
      var f = faixa(dow), chave = f ? f.join('-') : 'x', ult = grupos[grupos.length - 1];
      if (ult && ult.chave === chave) ult.dias.push(dow); else grupos.push({ chave: chave, f: f, dias: [dow] });
    });
    // junta todos os fechados num grupo só, no fim
    var abertos = grupos.filter(function (g) { return g.f; }), fechados = [];
    grupos.forEach(function (g) { if (!g.f) fechados = fechados.concat(g.dias); });
    function rot(dias) {
      var nomes = dias.map(function (d) { return cap(DIAS[d].replace('-feira', '')); });
      if (dias.length > 2 && dias.every(function (d, i) { return !i || d === dias[i - 1] + 1; })) return nomes[0] + ' a ' + nomes[nomes.length - 1].toLowerCase();
      return nomes.length > 1 ? nomes.slice(0, -1).join(', ') + ' e ' + nomes[nomes.length - 1].toLowerCase() : nomes[0];
    }
    var hj = new Date().getDay();
    var html = abertos.map(function (g) {
      return '<li class="' + (g.dias.indexOf(hj) > -1 ? 'hoje' : '') + '"><span>' + rot(g.dias) + '</span><span class="faixa-h">' + paraHora(g.f[0]) + '–' + paraHora(g.f[1]) + '</span></li>';
    }).join('');
    if (fechados.length) {
      fechados.sort(function (a, b) { return a - b; });
      html += '<li class="fechado' + (fechados.indexOf(hj) > -1 ? ' hoje' : '') + '"><span>' + rot(fechados) + '</span><span class="faixa-h">Fechado</span></li>';
    }
    var ul = $('[data-horas]'); if (ul) ul.innerHTML = html;
  }

  /* ==========================================================================
     Topo: palavra que troca no título
     ========================================================================== */
  function iniciarPalavras() {
    var caixa = $('[data-palavras]'), palavras = (C.heroPalavras || []).filter(Boolean);
    var leitor = $('[data-palavra-leitor]');
    if (!caixa || !palavras.length) return;
    caixa.firstElementChild.textContent = palavras[0];
    if (leitor) leitor.textContent = palavras[0];
    if (reduz || palavras.length < 2) return;
    var i = 0;
    setInterval(function () {
      if (doc.hidden) return;
      i = (i + 1) % palavras.length;
      var velha = caixa.lastElementChild, nova = doc.createElement('span');
      nova.className = 'destaque entra'; nova.textContent = palavras[i];
      velha.classList.add('sai');
      caixa.appendChild(nova);
      setTimeout(function () { if (velha.parentNode) velha.parentNode.removeChild(velha); }, 540);
    }, 2800);
  }

  /* ==========================================================================
     Símbolo vivo: o "V" de tesoura em partículas + anel de texto em 3D.
     Passe o mouse para afastar as partículas; clique (ou toque) para cortar.
     ========================================================================== */
  function iniciarParticulas() {
    var cv = $('[data-particulas]'), caixa = $('[data-hero-visual]'), caminhoEl = $('#i-logo path');
    if (!cv || !cv.getContext || !caminhoEl || typeof Path2D === 'undefined') return;
    var ctx = cv.getContext('2d'), forma = new Path2D(caminhoEl.getAttribute('d'));
    var bolha = $('[data-clique]');
    var W = 0, H = 0, dpr = Math.min(2, window.devicePixelRatio || 1);
    var parts = [], cores = [], letras = [], base = 0, giro = .0022, raf = 0, ativo = false, visivel = true, corteFx = null;
    var mouse = { x: -1e4, y: -1e4, dentro: false };
    var bx = 0, by = 0;
    var PALAVRAS = ['CORTE', 'IMAGEM', 'ESTILO', 'BARBA'];

    function lerCores() { cores = [corVar('--tinta'), corVar('--tinta-2'), corVar('--tinta-3')]; }

    function montar() {
      var r = caixa.getBoundingClientRect();
      W = Math.round(r.width); H = Math.round(r.height);
      if (!W || !H) return false;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // amostra o desenho do logo num canvas fora da tela
      var lh = Math.min(H * .84, W * .9 * 2850 / 1860), lw = lh * 1860 / 2850;
      var ox = (W - lw) / 2 + W * .02, oy = (H - lh) / 2 - H * .02;
      var off = doc.createElement('canvas'); off.width = W; off.height = H;
      var c2 = off.getContext('2d');
      c2.translate(ox, oy); c2.scale(lw / 1860, lh / 2850); c2.fill(forma, 'evenodd');
      var img = c2.getImageData(0, 0, W, H).data, area = 0, i;
      for (i = 3; i < img.length; i += 16) if (img[i] > 128) area += 4;
      var alvo = W < 520 ? 1900 : 3200;
      var passo = Math.max(2.2, Math.sqrt(area / alvo));
      var pts = [];
      for (var y = passo / 2; y < H; y += passo) for (var x = passo / 2; x < W; x += passo) {
        var jx = x + (Math.random() - .5) * passo * .7, jy = y + (Math.random() - .5) * passo * .7, ix = jx | 0, iy = jy | 0;
        if (ix < 0 || iy < 0 || ix >= W || iy >= H) continue;
        if (img[(iy * W + ix) * 4 + 3] > 128) pts.push([jx, jy]);
      }
      // reaproveita as partículas que já existem (sem "piscar" no redimensionar)
      var novas = pts.map(function (p, k) {
        var velha = parts[k], tom = Math.random();
        return {
          x: velha ? velha.x : p[0] + (Math.random() - .5) * W * 1.1,
          y: velha ? velha.y : p[1] + (Math.random() - .5) * H * 1.1,
          vx: 0, vy: 0, tx: p[0], ty: p[1],
          s: passo * (.42 + Math.random() * .5) * (Math.random() < .06 ? 1.6 : 1),
          c: tom < .74 ? 0 : tom < .93 ? 1 : 2,
          f: Math.random() * 6.283, pisca: Math.random() < .22
        };
      });
      novas.sort(function (a, b) { return a.c - b.c; });
      parts = novas;

      // anel de texto: letras espaçadas por comprimento de arco (sem amontoar nas laterais)
      var rx = W * .5, ry = rx * .27, AM = 720, tab = [0], th0, acc = 0;
      for (i = 1; i <= AM; i++) {
        var t1 = (i - 1) / AM * 6.2832, t2 = i / AM * 6.2832;
        acc += Math.hypot(rx * (Math.cos(t2) - Math.cos(t1)), ry * (Math.sin(t2) - Math.sin(t1)));
        tab.push(acc);
      }
      var tam = Math.max(10, Math.min(15, W / 42));
      var seq = [];
      PALAVRAS.forEach(function (p) { seq = seq.concat(p.split('').concat([' ', '*', ' '])); });
      var voltas = Math.max(1, Math.round(acc / (tam * 1.25) / seq.length)), out = [];
      for (i = 0; i < voltas; i++) out = out.concat(seq);
      letras = { lista: out, cx: W * .52, cy: H * .58, rx: rx, ry: ry, tam: tam, tilt: -.2, tab: tab, per: acc, passo: acc / out.length };
      return true;
    }

    function estrela(x, y, r) {
      ctx.beginPath();
      ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r);
      ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r); ctx.fill();
    }

    function anguloDoArco(s) {
      var L = letras, tab = L.tab, lo = 0, hi = tab.length - 1;
      s = ((s % L.per) + L.per) % L.per;
      while (hi - lo > 1) { var md = (lo + hi) >> 1; if (tab[md] < s) lo = md; else hi = md; }
      var fr = (s - tab[lo]) / ((tab[hi] - tab[lo]) || 1);
      return (lo + fr) / (tab.length - 1) * 6.2832;
    }
    function desenharAnel(frente) {
      var L = letras, n = L.lista.length, ct = Math.cos(L.tilt), stt = Math.sin(L.tilt), desloc = base * L.per / 6.2832;
      for (var i = 0; i < n; i++) {
        var ch = L.lista[i]; if (ch === ' ') continue;
        var th = anguloDoArco(desloc - i * L.passo), sn = Math.sin(th), cs = Math.cos(th);
        var naFrente = sn > 0; if (naFrente !== frente) continue;
        var ex = L.rx * cs, ey = L.ry * sn;
        var x = L.cx + ex * ct - ey * stt, y = L.cy + ex * stt + ey * ct;
        var tx = L.rx * sn, ty = -L.ry * cs;
        var ang = Math.atan2(tx * stt + ty * ct, tx * ct - ty * stt);
        var prof = (sn + 1) / 2, tam = L.tam * (.72 + .45 * prof);
        ctx.save(); ctx.translate(x, y);
        if (naFrente) ctx.rotate(ang); else { ctx.rotate(ang + Math.PI); ctx.scale(-1, 1); }
        ctx.globalAlpha = naFrente ? .45 + .55 * prof : .16 + .2 * prof;
        ctx.fillStyle = naFrente ? cores[0] : cores[2];
        if (ch === '*') estrela(0, -tam * .33, tam * .42);
        else { ctx.font = '700 ' + tam.toFixed(1) + 'px Manrope, system-ui, sans-serif'; ctx.fillText(ch, 0, 0); }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    function passoFisica() {
      var R = Math.min(110, W * .16), R2 = R * R, k = .055, am = .84;
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i], ax = (p.tx - p.x) * k, ay = (p.ty - p.y) * k;
        if (mouse.dentro) {
          var dx = p.x - mouse.x, dy = p.y - mouse.y, d2 = dx * dx + dy * dy;
          if (d2 < R2) { var d = Math.sqrt(d2) || 1, f = (1 - d / R) * 5.5; ax += dx / d * f; ay += dy / d * f; }
        }
        p.vx = (p.vx + ax) * am; p.vy = (p.vy + ay) * am; p.x += p.vx; p.y += p.vy;
      }
    }

    function desenhar(t) {
      ctx.clearRect(0, 0, W, H);
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      desenharAnel(false);
      var corAtual = -1;
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        if (p.c !== corAtual) { corAtual = p.c; ctx.fillStyle = cores[p.c]; }
        ctx.globalAlpha = p.pisca ? .45 + .55 * (.5 + .5 * Math.sin(t * .003 + p.f)) : 1;
        ctx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
      }
      ctx.globalAlpha = 1;
      desenharAnel(true);
      if (corteFx) {
        var vida = 1 - (t - corteFx.t0) / 520;
        if (vida <= 0) corteFx = null;
        else {
          ctx.save(); ctx.globalAlpha = vida; ctx.strokeStyle = cores[0]; ctx.lineWidth = 2.5 * vida + .5; ctx.lineCap = 'round';
          var L = Math.hypot(W, H), ext = (1 - vida * vida) * L;
          ctx.beginPath();
          ctx.moveTo(corteFx.x - corteFx.ux * ext, corteFx.y - corteFx.uy * ext);
          ctx.lineTo(corteFx.x + corteFx.ux * ext, corteFx.y + corteFx.uy * ext);
          ctx.stroke(); ctx.restore();
        }
      }
    }

    function quadro(t) {
      raf = 0;
      if (!ativo) return;
      passoFisica();
      base += giro; giro += (.0022 - giro) * .03;
      desenhar(t);
      if (bolha && mouse.dentro) {
        bx += (mouse.x - bx) * .25; by += (mouse.y - by) * .25;
        caixa.style.setProperty('--cx', bx.toFixed(1) + 'px'); caixa.style.setProperty('--cy', by.toFixed(1) + 'px');
      }
      raf = requestAnimationFrame(quadro);
    }
    function ligar() { if (reduz || ativo || !visivel || doc.hidden) return; ativo = true; raf = requestAnimationFrame(quadro); }
    function desligar() { ativo = false; if (raf) cancelAnimationFrame(raf); raf = 0; }

    function estatico() {
      parts.forEach(function (p) { p.x = p.tx; p.y = p.ty; p.pisca = false; });
      base = .6; desenhar(0);
    }

    function cortar(x, y) {
      var a = -1.05 + (Math.random() - .5) * .5, ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;
      parts.forEach(function (p) {
        var lado = (p.x - x) * nx + (p.y - y) * ny > 0 ? 1 : -1;
        var forca = 7 + Math.random() * 9;
        p.vx += nx * lado * forca + ux * (Math.random() - .5) * 6;
        p.vy += ny * lado * forca + uy * (Math.random() - .5) * 6;
      });
      corteFx = { x: x, y: y, ux: ux, uy: uy, t0: performance.now() };
      giro = .03;
    }

    function local(e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    caixa.addEventListener('pointermove', function (e) {
      var p = local(e); mouse.x = p.x; mouse.y = p.y;
      if (!mouse.dentro) { mouse.dentro = true; bx = p.x; by = p.y; if (mouseFino.matches && e.pointerType !== 'touch') caixa.classList.add('mira'); }
    });
    caixa.addEventListener('pointerleave', function () { mouse.dentro = false; mouse.x = mouse.y = -1e4; caixa.classList.remove('mira', 'apertou'); });
    caixa.addEventListener('pointerdown', function (e) {
      var p = local(e); caixa.classList.add('apertou');
      if (reduz) return;
      cortar(p.x, p.y);
    });
    caixa.addEventListener('pointerup', function () { caixa.classList.remove('apertou'); });

    var dicaEl = $('.hero__dica');
    if (dicaEl && !mouseFino.matches) dicaEl.lastChild.textContent = 'Toque no símbolo para cortar';
    if (!montar()) return;
    lerCores();
    if (reduz) estatico();
    new MutationObserver(function () { lerCores(); if (reduz) estatico(); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    if ('ResizeObserver' in window) {
      var rw = 0;
      new ResizeObserver(function () {
        var r = caixa.getBoundingClientRect();
        if (Math.abs(r.width - rw) < 2 && Math.abs(r.height - H) < 2) return;
        rw = r.width; montar(); if (reduz) estatico();
      }).observe(caixa);
    }
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { visivel = es[0].isIntersecting; visivel ? ligar() : desligar(); }).observe(cv);
    doc.addEventListener('visibilitychange', function () { doc.hidden ? desligar() : ligar(); });
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { if (reduz) estatico(); });
    ligar();
  }

  /* ==========================================================================
     Serviços
     ========================================================================== */
  var CATEGORIAS = [['cabelo', 'Cortes'], ['combo', 'Combos'], ['barba', 'Barba e rosto'], ['tratamento', 'Tratamentos']];
  var abaServ = '';
  function categoriasUsadas() { return CATEGORIAS.filter(function (c) { return SERVICOS.some(function (s) { return s.categoria === c[0]; }); }); }
  /* Linha discreta: preço e duração de quem cobra diferente, ou "Só com o Vitor". */
  function precoExtra(s) {
    var g = gruposPreco(s);
    if (g.length === 1) return g[0].profs.length && g[0].profs.length < EQUIPE.length ? 'Só com ' + nomesDe(g[0].profs) : '';
    return g.slice(1).map(function (x) { return nomesDe(x.profs) + ' ' + (numOk(x.preco) ? moeda(x.preco) : 'sob consulta') + (x.duracao !== g[0].duracao ? ' · ' + x.duracao + ' min' : ''); }).join(' · ');
  }
  function renderServicos() {
    var lista = $('[data-servicos]'); if (!lista) return;
    var cats = categoriasUsadas(), abas = $('[data-servicos-abas]');
    if (!abaServ && cats.length) abaServ = cats[0][0];
    var numCat = {};
    lista.innerHTML = SERVICOS.map(function (s) {
      var g = gruposPreco(s)[0] || {}, extra = precoExtra(s), cat = s.categoria || '';
      var n = numCat[cat] = (numCat[cat] || 0) + 1;
      var preco = numOk(g.preco) ? '<strong>' + moeda(g.preco) + '</strong>' : '<strong class="servico__consulta">Sob consulta</strong>';
      return '<li data-cat="' + esc(cat) + '"' + (cats.length > 1 && s.categoria !== abaServ ? ' hidden' : '') + '><button type="button" class="servico" data-servico="' + esc(s.id) + '" data-icone="' + esc(ICONES[s.icone] || 'i-tesoura') + '">' +
        '<span class="servico__num" aria-hidden="true">' + pad(n) + '</span>' +
        '<span class="servico__txt"><span class="servico__nome">' + esc(s.nome) + '</span>' + (s.descricao ? '<span class="servico__desc">' + esc(s.descricao) + '</span>' : '') + '</span>' +
        '<span class="servico__dur">' + (g.duracao || s.duracao) + ' min</span>' +
        '<span class="servico__preco">' + preco + (extra ? '<small>' + esc(extra) + '</small>' : '') + '</span>' +
        '<span class="servico__cta" aria-hidden="true">Agendar<i>' + ic('i-seta-diag') + '</i></span>' +
        '<span class="so-leitor">: agendar este serviço</span></button></li>';
    }).join('');
    if (abas) {
      abas.hidden = cats.length < 2;
      abas.innerHTML = '<span class="abas__ind" aria-hidden="true"></span>' + cats.map(function (c) {
        var n = SERVICOS.filter(function (s) { return s.categoria === c[0]; }).length;
        return '<button type="button" class="abas__aba" role="tab" id="aba-serv-' + c[0] + '" aria-controls="servicos-painel" aria-selected="' + (c[0] === abaServ) + '" tabindex="' + (c[0] === abaServ ? 0 : -1) + '" data-aba="' + c[0] + '">' + esc(c[1]) + '<small>' + n + '</small></button>';
      }).join('');
      var painel = $('#servicos-painel'); if (painel && cats.length > 1) painel.setAttribute('aria-labelledby', 'aba-serv-' + abaServ);
      requestAnimationFrame(moverIndicador);
    }
  }
  function moverIndicador() {
    var abas = $('[data-servicos-abas]'), at = abas && $('.abas__aba[aria-selected="true"]', abas), ind = abas && $('.abas__ind', abas);
    if (!at || !ind) return;
    ind.style.width = at.offsetWidth + 'px'; ind.style.transform = 'translateX(' + at.offsetLeft + 'px)';
    fimAbas();
  }
  /* No celular as abas rolam de lado: a aba ativa fica à vista e a borda some quando chega ao fim. */
  function fimAbas() { var abas = $('[data-servicos-abas]'); if (abas) abas.classList.toggle('no-fim', abas.scrollLeft + abas.clientWidth >= abas.scrollWidth - 4); }
  function trocarAba(cat, focar) {
    var abas = $('[data-servicos-abas]');
    if (!cat || !abas || abas.hidden) return;
    if (cat === abaServ) { if (focar) { var b0 = $('[data-aba="' + cat + '"]', abas); if (b0) b0.focus(); } return; }
    abaServ = cat;
    $$('.abas__aba', abas).forEach(function (b) { var on = b.getAttribute('data-aba') === cat; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; if (on && focar) b.focus(); });
    $('#servicos-painel').setAttribute('aria-labelledby', 'aba-serv-' + cat);
    var n = 0;
    $$('[data-servicos] > li').forEach(function (li) {
      var on = li.getAttribute('data-cat') === cat; li.hidden = !on;
      if (on && !reduz) { var b = $('.servico', li); b.classList.remove('entrando'); b.style.setProperty('--i', n++); void b.offsetWidth; b.classList.add('entrando'); }
    });
    var atual = $('.abas__aba[aria-selected="true"]', abas);
    if (atual && abas.scrollWidth > abas.clientWidth) abas.scrollTo({ left: Math.max(0, atual.offsetLeft - 24), behavior: reduz ? 'auto' : 'smooth' });
    moverIndicador();
  }
  /* Rodapé do cardápio: formas de pagamento e prazo de cancelamento, direto do config. */
  function pintarNotaServicos() {
    var el = $('[data-servicos-nota]'); if (!el) return;
    var tipos = [];
    (C.formasPagamento || []).forEach(function (f) {
      var t = /cr[ée]dito|d[ée]bito/i.test(f.tipo) ? 'cartão' : String(f.tipo || '').toLowerCase();
      if (t === 'pix') t = 'Pix';
      if (t && tipos.indexOf(t) < 0) tipos.push(t);
    });
    var partes = [];
    if (tipos.length) partes.push('Pague com ' + (tipos.length > 1 ? tipos.slice(0, -1).join(', ') + ' ou ' + tipos[tipos.length - 1] : tipos[0]));
    var h = horasAntecedencia();
    if (h) partes.push('cancele pelo site até ' + h + ' h antes');
    if (!partes.length) return;
    el.textContent = partes.join(' · ');
    el.hidden = false;
  }

  /* A ferramenta do serviço acompanha o cursor pela lista (só com mouse e sem "reduzir movimento"). */
  function iniciarFerramenta(lista) {
    var painel = $('#servicos-painel');
    if (!painel || !mouseFino.matches || reduz) return;
    var f = doc.createElement('span'); f.className = 'servicos__ferramenta'; f.setAttribute('aria-hidden', 'true');
    f.innerHTML = '<span class="servicos__disco"></span>'; painel.appendChild(f);
    var disco = f.firstChild, x = 0, y = 0, tx = 0, ty = 0, rot = 0, raf = 0, ativo = false, icone = '';
    function quadro() {
      var dx = tx - x, dy = ty - y;
      x += dx * .18; y += dy * .18;
      rot += (Math.max(-24, Math.min(24, dx * .4)) - rot) * .14;
      f.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) rotate(' + rot.toFixed(2) + 'deg)';
      raf = ativo || Math.abs(dx) + Math.abs(dy) > .6 || Math.abs(rot) > .3 ? requestAnimationFrame(quadro) : 0;
    }
    lista.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var b = e.target.closest('.servico'); if (!b) return;
      var r = painel.getBoundingClientRect();
      tx = e.clientX - r.left + 34; ty = e.clientY - r.top - 58;
      if (!ativo) { ativo = true; x = tx; y = ty; f.classList.add('visivel'); }
      var novo = b.getAttribute('data-icone');
      if (novo !== icone) { icone = novo; disco.innerHTML = ic(novo); f.classList.remove('troca'); void f.offsetWidth; f.classList.add('troca'); }
      if (!raf) raf = requestAnimationFrame(quadro);
    });
    lista.addEventListener('pointerleave', function () { ativo = false; f.classList.remove('visivel'); });
  }

  function iniciarServicos() {
    renderServicos();
    pintarNotaServicos();
    var lista = $('[data-servicos]'); if (!lista) return;
    iniciarFerramenta(lista);
    lista.addEventListener('click', function (e) {
      var b = e.target.closest('[data-servico]'); if (!b) return;
      escolherServico(b.getAttribute('data-servico'), true);
      rolarAte($('#agenda'));
      toast(servico(b.getAttribute('data-servico')).nome + ' escolhido.', { sub: 'Agora é só escolher profissional, data e horário.' });
    });
    var abas = $('[data-servicos-abas]'); if (!abas) return;
    abas.addEventListener('click', function (e) { var b = e.target.closest('[data-aba]'); if (b) trocarAba(b.getAttribute('data-aba')); });
    abas.addEventListener('keydown', function (e) {
      var bs = $$('.abas__aba', abas), i = bs.indexOf(doc.activeElement); if (i < 0) return;
      var j = e.key === 'ArrowRight' ? (i + 1) % bs.length : e.key === 'ArrowLeft' ? (i - 1 + bs.length) % bs.length : e.key === 'Home' ? 0 : e.key === 'End' ? bs.length - 1 : -1;
      if (j < 0) return;
      e.preventDefault(); trocarAba(bs[j].getAttribute('data-aba'), true);
    });
    window.addEventListener('resize', porFrame(moverIndicador));
    abas.addEventListener('scroll', porFrame(fimAbas), { passive: true });
  }

  /* ==========================================================================
     Portal: o logo se desenha com a rolagem e a câmera "entra" na cadeira
     ========================================================================== */
  function iniciarPortal() {
    var sec = $('[data-portal]'); if (!sec) return;
    var fixo = $('.portal__fixo', sec);
    function aplicar(v) { Object.keys(v).forEach(function (k) { fixo.style.setProperty('--p-' + k, v[k]); }); }
    if (reduz) { aplicar({ traco: 0, preenche: 1, zoom: 1, titulo: 1, saida: 0 }); return; }
    var atualizar = porFrame(function () {
      var r = sec.getBoundingClientRect(), total = sec.offsetHeight - innerHeight;
      if (r.bottom < 0 || r.top > innerHeight) return;
      var p = limitar(-r.top / total);
      aplicar({
        traco: (1 - limitar(p / .5)).toFixed(4),
        preenche: limitar((p - .42) / .2).toFixed(3),
        zoom: (p > .66 ? 1 + Math.pow((p - .66) / .34, 2.4) * 18 : 1).toFixed(3),
        titulo: (1 - limitar((p - .58) / .14)).toFixed(3),
        saida: limitar((p - .88) / .12).toFixed(3)
      });
    });
    window.addEventListener('scroll', atualizar, { passive: true });
    window.addEventListener('resize', atualizar);
    atualizar();
  }

  /* ==========================================================================
     Equipe
     ========================================================================== */
  /* Escolhe o profissional na agenda e leva o cliente até ela (equipe e trabalhos). */
  function agendarCom(id) {
    var m = membro(id); if (!m) return;
    escolherProf(id); rolarAte($('#agenda'));
    toast('Profissional: ' + m.nome + '.', { sub: 'Escolha o serviço, a data e o horário.' });
  }

  /* Fotos em preto e branco ganham cor: com mouse, ao passar por cima (CSS);
     no toque, quando a foto está quase toda à vista (inclusive dentro de faixas que rolam de lado). */
  function corAoVer(els) {
    if (mouseFino.matches || !('IntersectionObserver' in window) || !els.length) return;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { e.target.classList.toggle('cor', e.intersectionRatio >= .7); });
    }, { threshold: [0, .7, 1] });
    els.forEach(function (el) { io.observe(el); });
  }

  function iniciarEquipe() {
    var caixa = $('[data-equipe]'); if (!caixa) return;
    if (!EQUIPE.length) { $('#equipe').hidden = true; return; }
    var comRetrato = EQUIPE.some(function (m) { return m.retrato; });
    caixa.classList.toggle('equipe__cartoes--retratos', comRetrato);
    caixa.innerHTML = EQUIPE.map(function (m, i) {
      var visual = m.retrato
        ? '<div class="membro__retrato"><img src="' + esc(m.retrato) + '" alt="Retrato de ' + esc(m.nome) + '" width="1000" height="1250" loading="lazy" decoding="async" draggable="false"></div>'
        : '<span class="membro__marca" aria-hidden="true">' + logo() + '</span>' +
          '<div class="membro__foto">' + (m.foto ? '<img src="' + esc(m.foto) + '" alt="Foto de ' + esc(m.nome) + '" width="640" height="640" loading="lazy">' : logo()) + '</div>';
      return '<article class="membro' + (m.retrato ? ' membro--retrato' : '') + (i === 0 ? ' ativo' : '') + '" data-membro="' + esc(m.id) + '">' +
        '<span class="membro__num">' + pad(i + 1) + '</span>' +
        '<span class="membro__nome-fundo" aria-hidden="true">' + esc(m.nome) + '</span>' + visual +
        '<div class="membro__info"><span class="membro__rotulo">' + esc(m.rotulo || 'Barbeiro') + '</span><h3 class="membro__nome">' + esc(m.nome) + '</h3>' +
        '<button type="button" class="btn btn--principal btn--p btn--seta membro__cta" data-agendar-com="' + esc(m.id) + '">Agendar com ' + esc(m.nome) +
        '<span class="btn__circulo" aria-hidden="true">' + ic('i-seta-diag') + '</span></button></div></article>';
    }).join('');
    function ativar(card) { $$('.membro', caixa).forEach(function (c) { c.classList.toggle('ativo', c === card); }); }
    caixa.addEventListener('pointerover', function (e) { var c = e.target.closest('.membro'); if (c && mouseFino.matches) ativar(c); });
    caixa.addEventListener('focusin', function (e) { var c = e.target.closest('.membro'); if (c) ativar(c); });
    caixa.addEventListener('click', function (e) {
      var b = e.target.closest('[data-agendar-com]');
      if (b) { agendarCom(b.getAttribute('data-agendar-com')); return; }
      var c = e.target.closest('.membro'); if (c) ativar(c);
    });
    /* No celular os retratos rolam de lado: o que fica no centro ganha cor e o botão de agendar. */
    var pilha = window.matchMedia('(max-width: 980px)');
    if (comRetrato && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        if (!pilha.matches) return;
        es.forEach(function (e) { if (e.intersectionRatio >= .6) ativar(e.target); });
      }, { threshold: [.6] });
      $$('.membro', caixa).forEach(function (c) { io.observe(c); });
    }
  }

  /* ==========================================================================
     Trabalhos: galeria que rola de lado, com filtro por barbeiro
     ========================================================================== */
  function iniciarTrabalhos() {
    var sec = $('[data-trabalhos]'); if (!sec) return;
    var itens = (C.trabalhos || []).filter(function (t) { return t && t.foto; });
    if (!itens.length) { $$('[data-link-trabalhos]').forEach(function (a) { a.hidden = true; }); return; }
    sec.hidden = false;
    var trilho = $('[data-trabalhos-trilho]', sec), lista = $('[data-trabalhos-lista]', sec), filtros = $('[data-trabalhos-filtros]', sec);
    var ant = $('[data-trabalhos-ant]', sec), prox = $('[data-trabalhos-prox]', sec), contador = $('[data-trabalhos-contador]', sec), barra = $('[data-trabalhos-barra]', sec);

    lista.innerHTML = itens.map(function (t, i) {
      var m = t.prof ? membro(t.prof) : null;
      return '<li class="trabalho" data-prof="' + esc(m ? m.id : '') + '">' +
        '<figure><img src="' + esc(t.foto) + '" alt="' + esc(t.alt || t.titulo || 'Trabalho feito na barbearia') + '" width="900" height="1125" loading="lazy" decoding="async" draggable="false">' +
        '<figcaption>' + (m ? '<span class="trabalho__prof">' + esc(m.nome) + '</span>' : '') +
        '<strong class="trabalho__titulo">' + esc(t.titulo || '') + '</strong></figcaption></figure>' +
        '<span class="trabalho__num" aria-hidden="true">' + pad(i + 1) + '</span>' +
        (m ? '<button type="button" class="trabalho__agendar" data-agendar-com="' + esc(m.id) + '" aria-label="Agendar com ' + esc(m.nome) + '" data-dica="Agendar com ' + esc(m.nome) + '">' + ic('i-seta-diag') + '</button>' : '') +
        '</li>';
    }).join('');
    $$('[data-dica]', lista).forEach(ligarDica);

    // Filtro: "Todos" + quem tem foto na galeria
    var profs = EQUIPE.filter(function (m) { return itens.some(function (t) { return t.prof === m.id; }); });
    var ops = [{ id: '', nome: 'Todos', n: itens.length }].concat(profs.map(function (m) {
      return { id: m.id, nome: m.nome, n: itens.filter(function (t) { return t.prof === m.id; }).length };
    }));
    filtros.hidden = profs.length < 2;
    filtros.innerHTML = '<span class="abas__ind" aria-hidden="true"></span>' + ops.map(function (o) {
      return '<button type="button" class="abas__aba" aria-pressed="' + (o.id === '') + '" data-filtro="' + esc(o.id) + '">' + esc(o.nome) + '<small>' + o.n + '</small></button>';
    }).join('');
    function moverInd() {
      var at = $('.abas__aba[aria-pressed="true"]', filtros), ind = $('.abas__ind', filtros);
      if (!at || !ind) return;
      ind.style.width = at.offsetWidth + 'px'; ind.style.transform = 'translateX(' + at.offsetLeft + 'px)';
    }

    function visiveis() { return $$('.trabalho', lista).filter(function (li) { return !li.hidden; }); }
    function passo() { var v = visiveis(); return v.length > 1 ? v[1].offsetLeft - v[0].offsetLeft : trilho.clientWidth; }
    function desativar(b, sim) { b.setAttribute('aria-disabled', String(sim)); }
    function atualizar() {
      var v = visiveis(), max = Math.max(0, trilho.scrollWidth - trilho.clientWidth), x = trilho.scrollLeft;
      var i = x >= max - 4 && max > 0 ? v.length - 1 : Math.min(v.length - 1, Math.round(x / (passo() || 1)));
      contador.textContent = pad(i + 1) + ' / ' + pad(v.length);
      desativar(ant, x <= 4); desativar(prox, x >= max - 4);
      var parte = trilho.scrollWidth ? Math.min(1, trilho.clientWidth / trilho.scrollWidth) : 1;
      barra.style.width = (parte * 100).toFixed(2) + '%';
      barra.style.transform = 'translateX(' + (max > 0 ? (x / max) * (1 / parte - 1) * 100 : 0).toFixed(2) + '%)';
    }
    function irPara(dx) { trilho.scrollBy({ left: dx, behavior: reduz ? 'auto' : 'smooth' }); }
    ant.addEventListener('click', function () { if (ant.getAttribute('aria-disabled') !== 'true') irPara(-passo()); });
    prox.addEventListener('click', function () { if (prox.getAttribute('aria-disabled') !== 'true') irPara(passo()); });
    trilho.addEventListener('scroll', porFrame(atualizar), { passive: true });
    window.addEventListener('resize', porFrame(function () { moverInd(); atualizar(); }));

    filtros.addEventListener('click', function (e) {
      var b = e.target.closest('[data-filtro]'); if (!b || b.getAttribute('aria-pressed') === 'true') return;
      var id = b.getAttribute('data-filtro'), k = 0;
      $$('.abas__aba', filtros).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      moverInd();
      $$('.trabalho', lista).forEach(function (li) {
        var mostra = !id || li.getAttribute('data-prof') === id;
        li.hidden = !mostra;
        li.classList.remove('entra');
        if (mostra && !reduz) { li.style.setProperty('--k', String(Math.min(k++, 6))); void li.offsetWidth; li.classList.add('entra'); }
      });
      trilho.scrollLeft = 0;
      atualizar();
    });

    // Arrastar com o mouse (no toque, a rolagem já é nativa)
    if (mouseFino.matches) {
      var arr = null, acabouDeArrastar = false;
      trilho.addEventListener('pointerdown', function (e) {
        if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('button')) return;
        arr = { x: e.clientX, s: trilho.scrollLeft, moveu: false, id: e.pointerId };
      });
      trilho.addEventListener('pointermove', function (e) {
        if (!arr) return;
        var dx = e.clientX - arr.x;
        if (!arr.moveu && Math.abs(dx) > 6) { arr.moveu = true; trilho.setPointerCapture(arr.id); trilho.classList.add('arrastando'); }
        if (arr.moveu) trilho.scrollLeft = arr.s - dx;
      });
      var soltar = function () {
        if (!arr) return;
        var moveu = arr.moveu; arr = null;
        if (!moveu) return;
        acabouDeArrastar = true; setTimeout(function () { acabouDeArrastar = false; }, 0);
        var p = passo() || 1, alvo = Math.round(trilho.scrollLeft / p) * p;
        trilho.classList.remove('arrastando');
        trilho.scrollTo({ left: alvo, behavior: reduz ? 'auto' : 'smooth' });
      };
      trilho.addEventListener('pointerup', soltar);
      trilho.addEventListener('pointercancel', soltar);
      trilho.addEventListener('click', function (e) { if (acabouDeArrastar) { e.preventDefault(); e.stopPropagation(); } }, true);
    }

    lista.addEventListener('click', function (e) {
      var b = e.target.closest('[data-agendar-com]'); if (b) agendarCom(b.getAttribute('data-agendar-com'));
    });

    corAoVer($$('.trabalho', lista));
    requestAnimationFrame(function () { moverInd(); atualizar(); });
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { moverInd(); atualizar(); });
  }

  /* ==========================================================================
     O espaço: fotos da fachada e da casa, em "Onde estamos"
     ========================================================================== */
  function iniciarEspaco() {
    var ul = $('[data-espaco]'); if (!ul) return;
    var fotos = (C.espaco || []).filter(function (f) { return f && f.foto; });
    if (!fotos.length) return;
    ul.innerHTML = fotos.map(function (f, i) {
      return '<li class="espaco__item revelar" style="--i:' + (i + 1) + '"><figure>' +
        '<img src="' + esc(f.foto) + '" alt="' + esc(f.alt || f.titulo || 'Foto da barbearia') + '" width="' + (+f.largura || 900) + '" height="' + (+f.altura || 1125) + '" loading="lazy" decoding="async">' +
        '<figcaption><strong>' + esc(f.titulo || '') + '</strong>' + (f.texto ? '<span>' + esc(f.texto) + '</span>' : '') + '</figcaption></figure></li>';
    }).join('');
    ul.hidden = false;
    corAoVer($$('.espaco__item', ul));
  }

  /* ==========================================================================
     Painéis flutuantes (Select e DatePicker)
     ========================================================================== */
  var veuAtual = null;
  function abrirVeu(aoClicar) { if (!celular.matches) return; veuAtual = doc.createElement('div'); veuAtual.className = 'folha-veu'; veuAtual.addEventListener('click', aoClicar); doc.body.appendChild(veuAtual); root.style.overflow = 'hidden'; }
  function fecharVeu() { if (veuAtual && veuAtual.parentNode) veuAtual.parentNode.removeChild(veuAtual); veuAtual = null; root.style.overflow = ''; }
  function posicionar(painel, ancora) {
    painel.classList.remove('para-cima', 'pela-direita');
    if (celular.matches) return;
    var a = ancora.getBoundingClientRect(), p = painel.getBoundingClientRect();
    if (a.bottom + p.height + 16 > innerHeight && a.top - p.height - 16 > 0) painel.classList.add('para-cima');
    if (a.left + p.width > innerWidth - 16) painel.classList.add('pela-direita');
  }

  function criarSelect(raiz, opcoes, vazio, aoMudar) {
    var gatilho = $('.select__gatilho', raiz), painel = $('[data-select-painel]', raiz), lista = $('[data-select-lista]', raiz), valorEl = $('[data-select-valor]', raiz);
    var valor = null, ativo = 0, aberto = false, busca = '', buscaTimer = 0, idBase = lista.id;
    gatilho.setAttribute('role', 'combobox');
    function idx(v) { for (var i = 0; i < opcoes.length; i++) if (opcoes[i].valor === v) return i; return -1; }
    function pintar(animar) {
      var i = idx(valor);
      if (i < 0) { valorEl.className = 'select__valor select__valor--vazio'; valorEl.innerHTML = ic('i-tesoura') + '<span>' + esc(vazio) + '</span>'; }
      else { valorEl.className = 'select__valor'; valorEl.innerHTML = opcoes[i].icone + '<span>' + esc(opcoes[i].texto) + '</span>'; }
      if (animar) { void valorEl.offsetWidth; valorEl.classList.add('novo'); }
    }
    function render() {
      var grupo = '';
      lista.innerHTML = opcoes.map(function (o, i) {
        var cab = '';
        if (o.grupo && o.grupo !== grupo) { grupo = o.grupo; cab = '<li class="select__grupo" role="presentation">' + esc(grupo) + '</li>'; }
        return cab + '<li class="select__op' + (i === ativo ? ' ativa' : '') + '" role="option" id="' + idBase + '-' + i + '" aria-selected="' + (o.valor === valor) + '" data-i="' + i + '">' +
          o.icone + '<span>' + esc(o.texto) + '</span>' + (o.sub ? '<small>' + esc(o.sub) + '</small>' : '') + ic('i-check', 'select__check') + '</li>';
      }).join('');
      gatilho.setAttribute('aria-activedescendant', idBase + '-' + ativo);
    }
    function mover(i) {
      ativo = Math.max(0, Math.min(opcoes.length - 1, i));
      $$('.select__op', lista).forEach(function (li, j) { li.classList.toggle('ativa', j === ativo); });
      gatilho.setAttribute('aria-activedescendant', idBase + '-' + ativo);
      var li = $$('.select__op', lista)[ativo]; if (li) li.scrollIntoView({ block: 'nearest' });
    }
    function abrir() {
      if (aberto) return; aberto = true; ativo = Math.max(0, idx(valor)); render();
      painel.hidden = false; gatilho.setAttribute('aria-expanded', 'true'); posicionar(painel, gatilho);
      abrirVeu(function () { fechar(true); }); doc.addEventListener('pointerdown', fora, true);
    }
    function fechar(focar) {
      if (!aberto) return; aberto = false; painel.hidden = true;
      gatilho.setAttribute('aria-expanded', 'false'); gatilho.removeAttribute('aria-activedescendant');
      fecharVeu(); doc.removeEventListener('pointerdown', fora, true);
      if (focar) gatilho.focus();
    }
    function fora(e) { if (!raiz.contains(e.target) && !(veuAtual && e.target === veuAtual)) fechar(false); }
    function escolher(i) { var mudou = opcoes[i].valor !== valor; valor = opcoes[i].valor; pintar(mudou); fechar(true); aoMudar(valor); }
    gatilho.addEventListener('click', function () { aberto ? fechar(true) : abrir(); });
    gatilho.addEventListener('keydown', function (e) {
      var k = e.key;
      if (!aberto) { if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'Enter' || k === ' ') { e.preventDefault(); abrir(); } return; }
      if (k === 'ArrowDown') { e.preventDefault(); mover(ativo + 1); }
      else if (k === 'ArrowUp') { e.preventDefault(); mover(ativo - 1); }
      else if (k === 'Home') { e.preventDefault(); mover(0); }
      else if (k === 'End') { e.preventDefault(); mover(opcoes.length - 1); }
      else if (k === 'PageDown') { e.preventDefault(); mover(ativo + 5); }
      else if (k === 'PageUp') { e.preventDefault(); mover(ativo - 5); }
      else if (k === 'Enter' || k === ' ') { e.preventDefault(); escolher(ativo); }
      else if (k === 'Escape') { e.preventDefault(); fechar(true); }
      else if (k === 'Tab') fechar(false);
      else if (k.length === 1 && /\S/.test(k)) {
        clearTimeout(buscaTimer); busca = (busca === k.toLowerCase() ? '' : busca) + k.toLowerCase();
        buscaTimer = setTimeout(function () { busca = ''; }, 600);
        var norm = function (s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };
        var ini = busca.length === 1 ? ativo + 1 : ativo;
        for (var j = 0; j < opcoes.length; j++) { var t = (ini + j) % opcoes.length; if (norm(opcoes[t].texto).indexOf(norm(busca)) === 0) { mover(t); break; } }
      }
    });
    lista.addEventListener('pointermove', function (e) { var li = e.target.closest('.select__op'); if (li && +li.dataset.i !== ativo) mover(+li.dataset.i); });
    lista.addEventListener('click', function (e) { var li = e.target.closest('.select__op'); if (li) escolher(+li.dataset.i); });
    pintar(false);
    return { definir: function (v) { valor = v; pintar(true); }, opcoes: function (novas) { opcoes = novas; if (idx(valor) < 0) valor = null; pintar(false); } };
  }

  function criarDatePicker(raiz, aoMudar) {
    var input = $('[data-data-input]', raiz), caixa = $('[data-data-caixa]', raiz), btn = $('[data-data-abrir]', raiz);
    var painel = $('[data-data-painel]', raiz), grade = $('[data-data-dias]', raiz), mesEl = $('[data-data-mes]', raiz);
    var ant = $('[data-data-ant]', raiz), prox = $('[data-data-prox]', raiz), atalhosEl = $('[data-data-atalhos]', raiz);
    var rodape = $('[data-data-rodape]', raiz), limpar = $('[data-data-limpar]', raiz), extensoEl = $('[data-data-extenso]', raiz);
    var erroEl = $('[data-erro="data"]', raiz), erroTxt = $('[data-erro-texto]', erroEl);
    var ajudaPadrao = extensoEl.textContent;
    var sel = null, foco = hoje(), mes = new Date(foco.getFullYear(), foco.getMonth(), 1), aberto = false;

    function mostrarErro(msg) {
      if (msg) { erroTxt.textContent = msg; erroEl.hidden = false; caixa.classList.add('tem-erro'); input.setAttribute('aria-invalid', 'true'); }
      else { erroEl.hidden = true; caixa.classList.remove('tem-erro'); input.removeAttribute('aria-invalid'); }
    }
    function atalhos() {
      var h = hoje(), livre = proximosDiasLivres(1)[0], vistos = [];
      var lista = [{ r: 'Hoje', d: h }, { r: 'Amanhã', d: soma(h, 1) }, { r: 'Em 7 dias', d: soma(h, 7) }];
      if (livre) lista.push({ r: 'Próximo dia livre', d: livre });
      return lista.filter(function (a) { var t = a.d.getTime(); if (vistos.indexOf(t) > -1) return false; vistos.push(t); return true; });
    }
    function renderAtalhos() {
      atalhosEl.innerHTML = atalhos().map(function (a, i) {
        var ok = disponivel(a.d);
        return '<button type="button" class="data__atalho' + (mesmoDia(a.d, sel) ? ' atual' : '') + '" data-at="' + i + '"' + (ok ? '' : ' disabled') + '><span>' + a.r + '</span><small>' + (ok ? fmtCurta(a.d) : 'fechado') + '</small></button>';
      }).join('');
    }
    function render(direcao) {
      var ano = mes.getFullYear(), m = mes.getMonth();
      mesEl.innerHTML = cap(MESES[m]) + '<span>' + ano + '</span>';
      var inicio = soma(mes, -mes.getDay()), h = hoje(), html = '';
      for (var w = 0; w < 6; w++) {
        html += '<div class="data__linha" role="row">';
        for (var d = 0; d < 7; d++) {
          var dia = soma(inicio, w * 7 + d), ok = disponivel(dia);
          html += '<button type="button" role="gridcell" class="dia' + (dia.getMonth() !== m ? ' fora' : '') + (mesmoDia(dia, h) ? ' hoje' : '') + '" tabindex="' + (mesmoDia(dia, foco) ? 0 : -1) + '" aria-selected="' + mesmoDia(dia, sel) + '"' + (ok ? '' : ' aria-disabled="true"') +
            ' aria-label="' + cap(extenso(dia)) + (mesmoDia(dia, h) ? ', hoje' : '') + (ok ? '' : ', indisponível') + '" data-t="' + dia.getTime() + '">' + dia.getDate() + '</button>';
        }
        html += '</div>';
      }
      grade.innerHTML = html;
      if (direcao) { grade.classList.remove('desliza-esq', 'desliza-dir'); void grade.offsetWidth; grade.classList.add(direcao > 0 ? 'desliza-esq' : 'desliza-dir'); }
      var mMin = new Date(h.getFullYear(), h.getMonth(), 1), mx = soma(h, MAX_DIAS), mMax = new Date(mx.getFullYear(), mx.getMonth(), 1);
      ant.disabled = mes <= mMin; prox.disabled = mes >= mMax;
      rodape.textContent = sel ? extenso(sel) : 'Nenhuma data escolhida';
      renderAtalhos();
    }
    function irPara(d, focar) {
      var dir = 0;
      if (d.getMonth() !== mes.getMonth() || d.getFullYear() !== mes.getFullYear()) { dir = d > mes ? 1 : -1; mes = new Date(d.getFullYear(), d.getMonth(), 1); }
      foco = d; render(dir);
      if (focar) { var b = $('[data-t="' + d.getTime() + '"]', grade); if (b) b.focus(); }
    }
    function abrir(focarGrade) {
      if (aberto) return; aberto = true;
      foco = sel || proximosDiasLivres(1)[0] || hoje(); mes = new Date(foco.getFullYear(), foco.getMonth(), 1); render(0);
      painel.hidden = false; btn.setAttribute('aria-expanded', 'true'); caixa.setAttribute('aria-expanded', 'true');
      posicionar(painel, caixa); abrirVeu(function () { fechar(true); }); doc.addEventListener('pointerdown', fora, true);
      if (focarGrade) { var b = $('[tabindex="0"]', grade); if (b) b.focus({ preventScroll: true }); }
    }
    function fechar(focar) {
      if (!aberto) return; aberto = false; painel.hidden = true;
      btn.setAttribute('aria-expanded', 'false'); caixa.removeAttribute('aria-expanded');
      fecharVeu(); doc.removeEventListener('pointerdown', fora, true);
      if (focar) input.focus();
    }
    function fora(e) { if (!raiz.contains(e.target) && !(veuAtual && e.target === veuAtual)) fechar(false); }
    function escolher(d, silencioso) {
      sel = d ? zera(d) : null; input.value = sel ? fmtData(sel) : ''; extensoEl.textContent = sel ? cap(extenso(sel)) : ajudaPadrao;
      mostrarErro('');
      if (sel && !silencioso) { caixa.classList.remove('confirmou'); void caixa.offsetWidth; caixa.classList.add('confirmou'); }
      aoMudar(sel);
    }
    function interpretar(v) {
      var m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v); if (!m) return null;
      var d = new Date(+m[3], +m[2] - 1, +m[1]);
      return d.getDate() === +m[1] && d.getMonth() === +m[2] - 1 ? d : null;
    }
    function validarDigitado() {
      var v = input.value.trim();
      if (!v) { if (sel) escolher(null); return; }
      var d = interpretar(v);
      if (!d) { mostrarErro('Data inválida. Use DD/MM/AAAA.'); if (sel) { sel = null; aoMudar(null); } return; }
      var motivo = motivoIndisponivel(d);
      if (motivo) { mostrarErro(motivo); if (sel) { sel = null; aoMudar(null); } return; }
      if (!mesmoDia(d, sel)) escolher(d);
    }
    input.addEventListener('input', function () {
      var dig = input.value.replace(/\D/g, '').slice(0, 8), out = dig;
      if (dig.length > 4) out = dig.slice(0, 2) + '/' + dig.slice(2, 4) + '/' + dig.slice(4); else if (dig.length > 2) out = dig.slice(0, 2) + '/' + dig.slice(2);
      input.value = out; mostrarErro('');
      var d = interpretar(out); if (d && aberto) irPara(d, false);
    });
    input.addEventListener('blur', function () { if (!aberto) validarDigitado(); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); validarDigitado(); }
      else if (e.key === 'ArrowDown' && (e.altKey || !input.value)) { e.preventDefault(); abrir(true); }
      else if (e.key === 'Escape' && aberto) { e.preventDefault(); fechar(true); }
    });
    caixa.addEventListener('click', function (e) { if (e.target === caixa || e.target.closest('.data__ic')) input.focus(); });
    btn.addEventListener('click', function () { aberto ? fechar(true) : abrir(true); });
    ant.addEventListener('click', function () { mes = new Date(mes.getFullYear(), mes.getMonth() - 1, 1); foco = new Date(mes); render(-1); });
    prox.addEventListener('click', function () { mes = new Date(mes.getFullYear(), mes.getMonth() + 1, 1); foco = new Date(mes); render(1); });
    limpar.addEventListener('click', function () { escolher(null); render(0); });
    atalhosEl.addEventListener('click', function (e) { var b = e.target.closest('[data-at]'); if (!b || b.disabled) return; escolher(atalhos()[+b.dataset.at].d); fechar(true); });
    grade.addEventListener('click', function (e) {
      var b = e.target.closest('.dia'); if (!b) return;
      var d = new Date(+b.dataset.t);
      if (b.getAttribute('aria-disabled') === 'true') { toast(motivoIndisponivel(d), { tipo: 'erro' }); return; }
      escolher(d); fechar(true);
    });
    grade.addEventListener('keydown', function (e) {
      var k = e.key, d = null;
      if (k === 'ArrowRight') d = soma(foco, 1); else if (k === 'ArrowLeft') d = soma(foco, -1);
      else if (k === 'ArrowDown') d = soma(foco, 7); else if (k === 'ArrowUp') d = soma(foco, -7);
      else if (k === 'Home') d = soma(foco, -foco.getDay()); else if (k === 'End') d = soma(foco, 6 - foco.getDay());
      else if (k === 'PageDown' || k === 'PageUp') { d = new Date(foco); d.setMonth(d.getMonth() + (k === 'PageDown' ? 1 : -1) * (e.shiftKey ? 12 : 1)); }
      else if (k === 'Enter' || k === ' ') { e.preventDefault(); if (disponivel(foco)) { escolher(foco); fechar(true); } else toast(motivoIndisponivel(foco), { tipo: 'erro' }); return; }
      else if (k === 'Escape') { e.preventDefault(); fechar(true); return; }
      if (d) { e.preventDefault(); irPara(d, true); }
    });
    return {
      definir: function (d) { escolher(d, true); },
      erro: mostrarErro,
      revalidar: function () { if (sel && !disponivel(sel)) { var m = motivoIndisponivel(sel); sel = null; input.value = ''; extensoEl.textContent = ajudaPadrao; aoMudar(null); mostrarErro(m); } }
    };
  }

  /* ==========================================================================
     Agenda: regras
     ========================================================================== */
  var S = { servico: '', prof: '', data: null, hora: '', nome: '', tel: '', marketing: false };
  function duracao() { return duracaoDe(servico(S.servico), profEfetivo()); }
  /* Quem vai atender: o escolhido ou, em "sem preferência", quem a agenda vai pôr no horário escolhido. */
  function profEfetivo() {
    if (S.prof) return S.prof;
    if (B && S.servico && S.data && S.hora) return B.profPara(U.iso(S.data), S.servico, S.hora, '') || '';
    return '';
  }
  /* Valor do agendamento: do profissional definido ou, sem ele, o menor valor do serviço. */
  function precoAtual() {
    var s = servico(S.servico); if (!s) return null;
    var p = profEfetivo(); if (p) return precoDe(s, p);
    var nums = gruposPreco(s).map(function (x) { return x.preco; }).filter(numOk);
    return nums.length ? Math.min.apply(null, nums) : null;
  }
  function precoAtualTexto() {
    var s = servico(S.servico); if (!s) return '';
    if (profEfetivo()) { var v = precoDe(s, profEfetivo()); return numOk(v) ? moeda(v) : 'Sob consulta'; }
    return precoCurto(s);
  }
  function slotsDoDia(d, dur) {
    if (B) return B.slots(U.iso(d), S.servico, S.prof);
    var f = faixa(d.getDay()); if (!f) return [];
    var limite = mesmoDia(d, new Date()) ? agoraMin() + (C.antecedenciaMinima || 0) : -1, out = [];
    for (var m = f[0]; m + dur <= f[1]; m += INTERVALO) out.push({ min: m, hora: paraHora(m), livre: m >= limite });
    return out;
  }
  function motivoIndisponivel(d) {
    if (!d) return 'Informe a data.';
    if (B) return B.motivoDia(U.iso(d), S.servico, S.prof);
    if (d < hoje()) return 'Essa data já passou.';
    if (d > soma(hoje(), MAX_DIAS)) return 'A agenda está aberta até ' + fmtData(soma(hoje(), MAX_DIAS)) + '.';
    if (!faixa(d.getDay())) return 'Fechado ' + (d.getDay() === 0 ? 'aos domingos' : 'às ' + DIAS[d.getDay()] + 's') + '. Escolha outra data.';
    if (!slotsDoDia(d, duracao()).some(function (s) { return s.livre; })) return 'Não há mais horários nesse dia. Escolha outra data.';
    return '';
  }
  function disponivel(d) { return !motivoIndisponivel(d); }
  function proximosDiasLivres(n) { var out = []; for (var i = 0; i <= MAX_DIAS && out.length < n; i++) { var d = soma(hoje(), i); if (disponivel(d)) out.push(d); } return out; }
  function periodoDe(min) { return min < 720 ? 'Manhã' : min < 1080 ? 'Tarde' : 'Noite'; }

  var form = $('[data-agenda]'), horariosEl = $('[data-horarios]'), nomeEl = $('[data-nome]'), telEl = $('[data-celular]');
  function foneOk(v) { return U ? U.foneValido(v) : String(v).replace(/\D/g, '').length >= 10; }
  var selServico, datas;

  function erro(campo, mostrar) {
    var el = $('[data-erro="' + campo + '"]', form); if (el) el.hidden = !mostrar;
    if (campo === 'nome') { nomeEl.parentNode.classList.toggle('tem-erro', mostrar); mostrar ? nomeEl.setAttribute('aria-invalid', 'true') : nomeEl.removeAttribute('aria-invalid'); }
    if (campo === 'celular' && telEl) {
      telEl.parentNode.classList.toggle('tem-erro', mostrar); mostrar ? telEl.setAttribute('aria-invalid', 'true') : telEl.removeAttribute('aria-invalid');
      if (mostrar && el) $('[data-erro-texto]', el).textContent = telEl.value.trim() ? 'Confira o número: são 11 dígitos, com DDD e o 9 na frente.' : 'Informe seu celular com DDD.';
    }
    if (campo === 'servico') $('#servico-gatilho').classList.toggle('tem-erro', mostrar);
  }

  function renderHorarios() {
    if (!S.data) { horariosEl.innerHTML = '<div class="vazio">' + ic('i-relogio') + '<p>Escolha uma data para ver os horários.</p></div>'; S.hora = ''; return; }
    var slots = slotsDoDia(S.data, duracao()), livres = slots.filter(function (s) { return s.livre; });
    if (!livres.length) { horariosEl.innerHTML = '<div class="vazio">' + ic('i-relogio') + '<p>Sem horários nesse dia. Escolha outra data.</p></div>'; S.hora = ''; return; }
    if (S.hora && !livres.some(function (s) { return s.hora === S.hora; })) S.hora = '';
    var grupos = {}, ordem = [];
    slots.forEach(function (s) { var p = periodoDe(s.min); if (!grupos[p]) { grupos[p] = []; ordem.push(p); } grupos[p].push(s); });
    horariosEl.innerHTML = ordem.map(function (p) {
      var n = grupos[p].filter(function (s) { return s.livre; }).length;
      return '<div class="horarios__grupo" role="radiogroup" aria-label="' + p + '"><p class="horarios__rotulo">' + p + ' <span>' + n + (n === 1 ? ' horário' : ' horários') + '</span></p><div class="horarios__grade">' +
        grupos[p].map(function (s) {
          return '<label class="slot"><input type="radio" name="horario" value="' + s.hora + '"' + (s.livre ? '' : ' disabled') + (s.hora === S.hora ? ' checked' : '') + ' aria-label="' + s.hora + (s.livre ? '' : ', indisponível') + '"><span>' + s.hora + '</span></label>';
        }).join('') + '</div></div>';
    }).join('');
  }
  horariosEl.addEventListener('change', function (e) { if (e.target.name !== 'horario') return; S.hora = e.target.value; erro('horario', false); renderPagamento(); renderResumo(true); });

  var profsLigado = false;
  function renderProfissionais() {
    var caixa = $('[data-profissionais]'), s = servico(S.servico);
    var lista = EQUIPE.map(function (m) { return { id: m.id, nome: m.nome, foto: m.foto }; }).concat([{ id: '', nome: 'Sem preferência' }]);
    caixa.innerHTML = lista.map(function (m) {
      var faz = !s || !m.id || !B || B.fazServico(s, m.id), preco = '';
      if (s) preco = !faz ? 'Não faz' : m.id ? (numOk(precoDe(s, m.id)) ? moeda(precoDe(s, m.id)) : 'Sob consulta') : precoCurto(s);
      return '<label class="prof' + (faz ? '' : ' prof--off') + '"><input type="radio" name="prof" value="' + esc(m.id) + '"' + (m.id === S.prof ? ' checked' : '') + (faz ? '' : ' disabled') +
        ' aria-label="' + esc(m.nome + (preco ? ', ' + preco : '')) + '">' +
        '<span class="prof__caixa"><span class="prof__foto">' + (m.foto ? '<img src="' + esc(m.foto) + '" alt="" width="46" height="46" loading="lazy">' : logo()) + '</span><span class="prof__nome">' + esc(m.nome) + '</span>' +
        (preco ? '<span class="prof__preco">' + esc(preco) + '</span>' : '') + '</span>' +
        '<span class="prof__ok" aria-hidden="true">' + ic('i-check') + '</span></label>';
    }).join('');
    if (!profsLigado) { profsLigado = true; caixa.addEventListener('change', function (e) { if (e.target.name === 'prof') { S.prof = e.target.value; aoTrocarProf(); } }); }
  }
  function aoTrocarProf() { if (datas) datas.revalidar(); renderHorarios(); renderPagamento(); renderResumo(); }
  function escolherProf(id) { S.prof = id; var r = $('input[name="prof"][value="' + id + '"]', form); if (r) r.checked = true; aoTrocarProf(); }
  function escolherServico(id, marcar) {
    S.servico = id; if (marcar && selServico) selServico.definir(id); erro('servico', false);
    var s1 = servico(id);
    if (S.prof && s1 && B && !B.fazServico(s1, S.prof)) { var quem = membro(S.prof); S.prof = ''; toast((quem ? quem.nome : 'O profissional') + ' não faz esse serviço', { sub: 'Deixamos em "Sem preferência". Você pode escolher outro profissional.' }); }
    renderProfissionais();
    if (s1 && s1.categoria) trocarAba(s1.categoria);
    $$('.servico').forEach(function (b) { b.classList.toggle('escolhido', b.getAttribute('data-servico') === id); });
    if (datas) datas.revalidar();
    renderHorarios(); renderPagamento(); renderResumo();
  }

  var horaAnterior = '';
  function renderResumo(animarHora) {
    var s = servico(S.servico), m = S.prof ? membro(S.prof) : null;
    var dados = {
      servico: s ? s.nome : '',
      profissional: m ? m.nome : (profEfetivo() && membro(profEfetivo()) ? membro(profEfetivo()).nome + ' (sem preferência)' : 'Sem preferência'),
      data: S.data ? DIAS_CURTOS[S.data.getDay()] + ', ' + fmtData(S.data) : '',
      valor: s ? (S.pag === 'assinatura' ? 'Incluso no pacote' : numOk(precoAtual()) && (S.prof || profEfetivo()) ? moeda(precoAtual()) + (S.pag === 'pix' ? ' · Pix agora' : S.pag === 'cartao' ? ' · cartão agora' : '') : precoAtualTexto()) : '',
      nome: S.nome
    };
    Object.keys(dados).forEach(function (k) { var el = $('[data-resumo="' + k + '"]'); el.textContent = dados[k] || '—'; el.classList.toggle('vazio-dd', !dados[k]); });
    var hora = $('[data-resumo-hora]');
    hora.textContent = S.hora || '00:00'; hora.classList.toggle('cheia', !!S.hora);
    if (animarHora && S.hora !== horaAnterior) { hora.classList.remove('trocou'); void hora.offsetWidth; hora.classList.add('trocou'); }
    horaAnterior = S.hora;
    var oks = { servico: !!S.servico, profissional: true, data: !!S.data, horario: !!S.hora, nome: !!S.nome && (!telEl || foneOk(S.tel)), pagamento: !!S.servico }, feitos = 0;
    Object.keys(oks).forEach(function (k) { var p = $('[data-passo="' + k + '"]', form); if (p) p.classList.toggle('ok', oks[k]); if (oks[k]) feitos++; });
    if (oks.servico) erro('servico', false);
    if (oks.horario) erro('horario', false);
    if (S.nome) erro('nome', false);
    if (telEl && foneOk(S.tel)) erro('celular', false);
    var passos = $('[data-resumo-passos]'); passos.textContent = feitos + '/6'; passos.setAttribute('aria-label', feitos + ' de 6 passos');
    $('[data-resumo-barra]').style.width = feitos / 6 * 100 + '%';
  }

  function mensagem() {
    var s = servico(S.servico), m = S.prof ? membro(S.prof) : null;
    var linhas = [
      'Olá, ' + (C.nome || 'tudo bem') + '! Quero agendar um horário:', '',
      '*Serviço:* ' + s.nome,
      '*Profissional:* ' + (m ? m.nome : 'Sem preferência'),
      '*Data:* ' + DIAS[S.data.getDay()] + ', ' + fmtData(S.data),
      '*Horário:* ' + S.hora,
      '*Nome:* ' + S.nome
    ];
    if (numOk(precoAtual())) linhas.push('*Valor:* ' + precoAtualTexto());
    linhas.push('', 'Enviado pelo site.');
    return linhas.join('\n');
  }

  function opcoesServico() {
    var cats = categoriasUsadas(), ordem = [];
    cats.forEach(function (c) { SERVICOS.forEach(function (s) { if (s.categoria === c[0]) ordem.push([s, cats.length > 1 ? c[1] : '']); }); });
    SERVICOS.forEach(function (s) { if (!ordem.some(function (o) { return o[0] === s; })) ordem.push([s, cats.length > 1 ? 'Outros' : '']); });
    return ordem.map(function (o) {
      return { valor: o[0].id, texto: o[0].nome, sub: precoCurto(o[0]), grupo: o[1], icone: ic(ICONES[o[0].icone] || 'i-tesoura') };
    });
  }
  function iniciarAgenda() {
    if (!form) return;
    selServico = criarSelect($('[data-select="servico"]'), opcoesServico(), 'Escolha o serviço', function (v) { escolherServico(v, false); });
    renderProfissionais();
    datas = criarDatePicker($('[data-datepicker]'), function (d) { S.data = d; renderHorarios(); renderPagamento(); renderResumo(); });
    nomeEl.addEventListener('input', function () { S.nome = nomeEl.value.trim(); renderResumo(); });
    renderHorarios(); renderResumo();

    if (telEl) {
      telEl.addEventListener('input', function () {
        var v = U ? U.mascaraFone(telEl.value) : telEl.value;
        if (v !== telEl.value) telEl.value = v;
        S.tel = telEl.value; atualizarModoPin(); renderResumo();
      });
      telEl.addEventListener('blur', function () { if (telEl.value.trim() && !foneOk(telEl.value)) erro('celular', true); });
    }
    if (B) B.ouvir(function (origem) {
      if (origem === 'sessao-cliente') { esquecerCliente(); atualizarConta(); toast('Sua sessão terminou', { sub: 'Entre de novo com celular e PIN.' }); return; }
      if (origem !== 'externo') return;
      if (SRV) atualizarCatalogo();
      if (datas) datas.revalidar(); renderHorarios(); atualizarConta(); renderResumo();
    });
    iniciarConta();

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var cl = clienteLogado();
      if (cl) { S.nome = cl.nome; S.tel = U.fone(cl.telefone); }
      else { S.nome = nomeEl.value.trim(); if (telEl) S.tel = telEl.value; }
      var falta = [];
      if (!S.servico) { erro('servico', true); falta.push(['servico', $('#servico-gatilho')]); }
      if (!S.data) { if (!$('[data-data-input]').value.trim()) datas.erro('Informe a data.'); else if ($('[data-erro="data"]').hidden) datas.erro('Data inválida. Use DD/MM/AAAA.'); falta.push(['data', $('[data-data-input]')]); }
      if (!S.hora) { erro('horario', true); falta.push(['horario', $('input[name="horario"]:not(:disabled)', horariosEl) || $('[data-data-input]')]); }
      if (!S.nome) { erro('nome', true); falta.push(['nome', nomeEl]); }
      if (telEl && !foneOk(S.tel)) { erro('celular', true); falta.push(['nome', telEl]); }
      if (Pag && Pag.precisaEmail(S.pag, 'horario') && !emailOk(S.email)) { erro('email', true); falta.push(['pagamento', $('[data-pag-email]') || $('[data-enviar]')]); }
      if (!cl && pinForm) {
        var pv = pinForm.valor();
        if (pv.length > 0 && pv.length < 4) { erroPin('Complete os 4 números do PIN ou deixe em branco.'); falta.push(['nome', $('[data-pin] input')]); }
      }
      if (falta.length) {
        toast('Faltam alguns dados', { tipo: 'erro', sub: 'Confira os campos marcados.' });
        rolarAte($('[data-passo="' + falta[0][0] + '"]', form), 'center');
        setTimeout(function () { falta[0][1].focus({ preventScroll: true }); }, reduz ? 0 : 450);
        return;
      }
      if (B) { reservar(); return; }
      var msg = mensagem(), b = $('[data-enviar]');
      if (temWhats()) {
        var a = doc.createElement('a'); a.href = linkWhats(msg); a.target = '_blank'; a.rel = 'noopener';
        doc.body.appendChild(a); a.click(); doc.body.removeChild(a);
        b.setAttribute('aria-busy', 'true'); setTimeout(function () { b.removeAttribute('aria-busy'); }, 1500);
        toast('Mensagem pronta no WhatsApp', { sub: 'É só enviar. A barbearia confirma o horário por lá.', tempo: 6000 });
      } else {
        copiarTexto(msg).then(function () {
          toast('WhatsApp ainda não configurado', { sub: 'Copiamos o pedido de agendamento. Cole e envie para a barbearia.', tempo: 6500 });
        }, function () {
          toast('Não foi possível enviar', { tipo: 'erro', sub: 'Tente novamente em instantes.' });
        });
      }
    });
  }

  /* Confere o PIN, cobra quando for Pix ou cartão e só então grava o horário. */
  function reservar() {
    var cl = clienteLogado(), pv = (!cl && pinForm) ? pinForm.valor() : '';
    var b = $('[data-enviar]');
    b.setAttribute('aria-busy', 'true');
    if (SRV) { reservarNoServidor(cl, pv, b); return; }
    var resumo = pv.length === 4 ? B.hashPin(S.tel, pv) : Promise.resolve(null);
    resumo.then(function (hash) {
      var semPin = false;
      if (!cl && modoPin === 'verificar') {
        var dono = B.clientePorFone(S.tel);
        if (!hash) semPin = true;
        else if (!dono || !dono.pin || dono.pin.hash !== hash) { b.removeAttribute('aria-busy'); erroPin('PIN incorreto. Confira, ou apague os números para agendar sem ele.'); toast('PIN incorreto', { tipo: 'erro', sub: 'Confira o PIN ou apague para agendar sem ele.' }); return; }
      }
      var base = { cl: cl ? cl.id : null, hash: hash, semPin: semPin, assinatura: S.pag === 'assinatura', prof: profEfetivo() };
      var forma = S.pag === 'pix' || S.pag === 'cartao' ? S.pag : null;
      if (!forma) { concluirReserva(base, null); return; }
      b.removeAttribute('aria-busy');
      var s0 = servico(S.servico), m0 = membro(base.prof);
      var dadosPag = { servicoId: S.servico, profissionalId: base.prof || null, data: U.iso(S.data), hora: S.hora, nome: S.nome, telefone: U.soDigitos(S.tel), email: S.email || '', forma: forma };
      abrirCheckout({
        forma: forma, valor: precoDe(s0, base.prof), titulo: 'Pagamento do horário',
        descricao: s0.nome + (m0 ? ' com ' + m0.nome : '') + ' · ' + DIAS_CURTOS[S.data.getDay()] + ' ' + fmtData(S.data) + ' às ' + S.hora,
        iniciar: function () { return Pag.pagarHorario(dadosPag); },
        antesDeSair: function (sessao) { Pag.guardarPendente({ tipo: 'horario', pagamentoId: sessao.id, reserva: estadoReserva(), base: base }); },
        aoAprovar: function (sessao) { fecharDialogo(); b.setAttribute('aria-busy', 'true'); concluirReserva(base, { forma: forma, id: sessao.simulado ? null : sessao.id }); },
        alternativa: { texto: 'Prefiro pagar na barbearia', fn: function () { fecharDialogo(); S.pag = 'local'; renderPagamento(); b.setAttribute('aria-busy', 'true'); concluirReserva(base, null); } }
      });
    });
  }
  /* Com o banco: o PIN de quem já tem conta é conferido antes de qualquer cobrança; o horário é conferido de novo no servidor. */
  function reservarNoServidor(cl, pv, b) {
    var base = { cl: cl ? cl.id : null, pin: pv.length === 4 ? pv : null, assinatura: S.pag === 'assinatura', prof: profEfetivo() };
    var conferir = !cl && modoPin === 'verificar' && base.pin ? B.servidor.site.conferirPin(S.tel, base.pin) : Promise.resolve(null);
    conferir.then(function (token) {
      base.token = token;
      var forma = S.pag === 'pix' || S.pag === 'cartao' ? S.pag : null;
      if (!forma) { concluirNoServidor(base, null); return; }
      b.removeAttribute('aria-busy');
      var s0 = servico(S.servico), m0 = membro(base.prof);
      var dadosPag = { servicoId: S.servico, profissionalId: base.prof || null, data: U.iso(S.data), hora: S.hora, nome: S.nome, telefone: U.soDigitos(S.tel), email: S.email || '', forma: forma };
      abrirCheckout({
        forma: forma, valor: precoDe(s0, base.prof), titulo: 'Pagamento do horário',
        descricao: s0.nome + (m0 ? ' com ' + m0.nome : '') + ' · ' + DIAS_CURTOS[S.data.getDay()] + ' ' + fmtData(S.data) + ' às ' + S.hora,
        iniciar: function () { return Pag.pagarHorario(dadosPag); },
        antesDeSair: function (sessao) { Pag.guardarPendente({ tipo: 'horario', pagamentoId: sessao.id, reserva: estadoReserva(), base: { cl: base.cl, prof: base.prof, assinatura: false } }); },
        aoAprovar: function (sessao) { fecharDialogo(); b.setAttribute('aria-busy', 'true'); concluirNoServidor(base, { forma: forma, id: sessao.simulado ? null : sessao.id }); },
        alternativa: { texto: 'Prefiro pagar na barbearia', fn: function () { fecharDialogo(); S.pag = 'local'; renderPagamento(); b.setAttribute('aria-busy', 'true'); concluirNoServidor(base, null); } }
      });
    }, function (err) {
      b.removeAttribute('aria-busy');
      erroPin(err.codigo === 'pin_incorreto' ? 'PIN incorreto. Confira, ou apague os números para agendar sem ele.' : err.message);
      toast(err.codigo === 'pin_incorreto' ? 'PIN incorreto' : 'Não foi possível conferir o PIN', { tipo: 'erro', sub: err.codigo === 'pin_incorreto' ? 'Confira o PIN ou apague para agendar sem ele.' : err.message });
    });
  }
  function concluirNoServidor(base, pago) {
    var b = $('[data-enviar]'), cl = base.cl ? B.cliente(base.cl) : null;
    B.servidor.site.agendar({
      servico: S.servico, prof: pago ? base.prof : (S.prof || ''), data: U.iso(S.data), hora: S.hora, nome: S.nome, telefone: U.soDigitos(S.tel),
      pin: !cl && !base.token && modoPin === 'criar' ? base.pin : null, token: base.token || null, marketing: S.marketing === true,
      usarPacote: base.assinatura, pagamentoId: pago && pago.id ? pago.id : null
    }).then(function (r) {
      if (base.token && !cl) B.servidor.site.fecharSessao(base.token);
      var ctx = { logado: !!cl, conta: !cl && !!(r.criouPin || r.verificado), criouPin: !!r.criouPin, pinRecusado: !!r.pinRecusado, tel: S.tel };
      setTimeout(function () { b.removeAttribute('aria-busy'); abrirComprovante(r.agendamento, ctx); limparAgenda(); }, reduz ? 0 : 420);
    }, function (err) {
      b.removeAttribute('aria-busy');
      if (err.codigo === 'pin_incorreto' || err.codigo === 'pin') { erroPin(err.message); toast('PIN incorreto', { tipo: 'erro', sub: err.message }); return; }
      var ocup = err.codigo === 'ocupado';
      toast(ocup ? 'Esse horário acabou de ser reservado' : 'Não foi possível agendar', { tipo: 'erro', sub: ocup ? (pago && pago.id ? 'Fale com a barbearia: o valor pago será devolvido. ' : '') + 'Escolha outro horário, os disponíveis já foram atualizados.' : err.message });
      if (ocup) { S.hora = ''; renderHorarios(); renderResumo(); rolarAte($('[data-passo="horario"]', form), 'center'); }
    });
  }
  function estadoReserva() { return { servico: S.servico, prof: S.prof, data: S.data ? U.iso(S.data) : '', hora: S.hora, nome: S.nome, tel: S.tel, email: S.email || '', marketing: S.marketing === true }; }
  /* Grava o horário (pago pelo site, pelo pacote ou para pagar na barbearia) e abre o comprovante. */
  function concluirReserva(base, pago) {
    var b = $('[data-enviar]'), cl = base.cl ? B.cliente(base.cl) : null, ag;
    try {
      ag = B.agendar({ servico: S.servico, prof: base.prof || S.prof, data: U.iso(S.data), hora: S.hora, nome: S.nome, telefone: S.tel, origem: 'site', semPin: base.semPin, marketing: S.marketing === true, pagoSite: pago ? pago.forma : null, pagamentoId: pago ? pago.id : null, usarAssinatura: base.assinatura });
    } catch (err) {
      b.removeAttribute('aria-busy');
      toast(err.codigo === 'ocupado' ? 'Esse horário acabou de ser reservado' : 'Não foi possível agendar', { tipo: 'erro', sub: err.codigo === 'ocupado' ? (pago ? 'Fale com a barbearia: o valor pago será devolvido. ' : '') + 'Escolha outro horário, os disponíveis já foram atualizados.' : err.message });
      S.hora = ''; renderHorarios(); renderResumo(); rolarAte($('[data-passo="horario"]', form), 'center');
      return;
    }
    /* Agendar não conecta o cliente: a conta é acessada depois, com celular e PIN. */
    var criouPin = false;
    if (!cl && base.hash) {
      var c = B.cliente(ag.cliente);
      if (c && !c.pin) { B.definirPin(c.id, base.hash); criouPin = true; }
    }
    var ctx = { logado: !!cl, conta: !cl && !!base.hash, criouPin: criouPin, tel: S.tel };
    setTimeout(function () {
      b.removeAttribute('aria-busy');
      abrirComprovante(ag, ctx);
      limparAgenda();
    }, reduz ? 0 : 420);
  }

  /* Volta o formulário ao estado inicial depois de um agendamento. */
  function limparAgenda() {
    S.servico = ''; S.prof = ''; S.hora = ''; S.pag = 'local';
    if (selServico) selServico.definir(null);
    $$('.servico').forEach(function (b) { b.classList.remove('escolhido'); });
    var sp = $('input[name="prof"][value=""]', form); if (sp) sp.checked = true;
    if (datas) datas.definir(null);
    if (!clienteLogado()) {
      if (nomeEl) nomeEl.value = ''; if (telEl) telEl.value = '';
      S.nome = ''; S.tel = '';
    }
    if (pinForm) pinForm.limpar();
    S.marketing = false; var mk = $('[data-marketing]'); if (mk) mk.setAttribute('aria-checked', 'false');
    ['servico', 'horario', 'nome', 'celular'].forEach(function (c) { erro(c, false); });
    erroPin(''); atualizarModoPin();
    renderHorarios(); atualizarConta(); renderPagamento();
  }

  /* ==========================================================================
     Conta do cliente: celular + PIN, lembrar neste celular, meus horários
     ========================================================================== */
  var CHAVE_CLI = 'bv-cliente', memCli = null;
  var contaEl = $('[data-conta]'), dadosCampos = $('[data-dados-campos]'), logadoEl = $('[data-logado]');
  var pinBloco = $('[data-bloco-pin]'), pinRot = $('[data-pin-rotulo]'), pinAjuda = $('[data-pin-ajuda]');
  var pinForm = null, modoPin = 'criar', tentativas = 0, bloqueadoAte = 0;

  function lerChave(armaz) { try { return window[armaz].getItem(CHAVE_CLI); } catch (e) { return null; } }
  function guardarCliente(id, lembrar, token) {
    var v = SRV ? JSON.stringify({ id: id, token: token }) : id;
    memCli = v;
    try { localStorage.removeItem(CHAVE_CLI); sessionStorage.removeItem(CHAVE_CLI); (lembrar ? localStorage : sessionStorage).setItem(CHAVE_CLI, v); } catch (e) { /* sem armazenamento: fica só nesta visita */ }
  }
  function lerCliente() {
    var v = lerChave('localStorage') || lerChave('sessionStorage') || memCli;
    if (!v) return null;
    if (v.charAt(0) === '{') { try { return JSON.parse(v); } catch (e) { return null; } }
    return { id: v };
  }
  function esquecerCliente() { memCli = null; try { localStorage.removeItem(CHAVE_CLI); sessionStorage.removeItem(CHAVE_CLI); } catch (e) { /* nada a limpar */ } }
  function clienteLogado() {
    if (!B) return null;
    var ses = lerCliente(), c = ses && ses.id ? B.cliente(ses.id) : null;
    if (SRV && !B.servidor.site.token()) return null;
    return c && c.pin ? c : null;
  }
  function sair() {
    esquecerCliente();
    if (SRV) B.servidor.site.sair();
    atualizarConta(); fecharDialogo();
    toast('Você saiu', { sub: 'Para entrar de novo, use seu celular e PIN.' });
  }
  function primeiroNome(n) { return String(n || '').trim().split(/\s+/)[0]; }
  function iniciaisDe(n) { var p = String(n || '?').trim().split(/\s+/); return ((p[0] || '?').charAt(0) + (p.length > 1 ? p[p.length - 1].charAt(0) : '')).toUpperCase(); }
  function ultimoServico(c) {
    var l = B.agendamentosDoCliente(c.id), conc = l.filter(function (a) { return a.status === 'concluido'; });
    return conc[conc.length - 1] || l.filter(function (a) { return a.status !== 'cancelado'; }).slice(-1)[0] || null;
  }
  /* Política de cancelamento: o prazo vem de Painel > Ajustes > Horários (ou do config.js);
     o texto é o do config.js, com {prazo} trocado pelo prazo atual. */
  var CANCEL = C.cancelamento || {};
  function horasAntecedencia() { return B && B.horasCancelamento ? B.horasCancelamento() : +CANCEL.antecedenciaHoras || 0; }
  function textoAntecedencia() { var h = horasAntecedencia(); return h === 1 ? '1 hora' : h + ' horas'; }
  function podeCancelar(a) { return !B || B.podeCancelarCliente(a); }
  function pintarPolitica() {
    var t = String(CANCEL.texto || '').replace(/\{prazo\}/g, textoAntecedencia());
    $$('[data-politica-cancel]').forEach(function (el) { el.hidden = !t; if (t) el.innerHTML = ic('i-relogio') + '<span>' + esc(t) + '</span>'; });
  }

  /* Avaliações (config.js > avaliacoes): sem nome do cliente, só mês e ano. */
  function renderAvaliacoes() {
    var sec = $('[data-avaliacoes]'), av = C.avaliacoes; if (!sec) return;
    if (!av || !av.destaques || !av.destaques.length) { sec.hidden = true; return; }
    sec.hidden = false;
    var estrelas = function (n) { var h = ''; for (var i = 0; i < 5; i++) h += ic('i-estrela', i < Math.round(n) ? 'cheia' : ''); return '<span class="estrelas" aria-hidden="true">' + h + '</span>'; };
    var nota = (+av.nota || 0).toFixed(1).replace('.', ',');
    $('[data-av-nota]', sec).innerHTML = '<b>' + nota + '</b>' + estrelas(av.nota) + '<span>' + esc((av.total || av.destaques.length) + ' avaliações' + (av.fonte ? ' no ' + av.fonte : '')) + '</span>' + (av.consultadoEm ? '<small>Consultado em ' + esc(av.consultadoEm) + '</small>' : '');
    $('[data-av-lista]', sec).innerHTML = av.destaques.map(function (d, i) {
      var p = String(d.data || '').split('-'), quando = p.length >= 2 ? MESES[+p[1] - 1].slice(0, 3) + '/' + p[0] : '';
      return '<figure class="avaliacao revelar" style="--i:' + (i + 1) + '">' + estrelas(+d.nota || 5) + '<span class="so-leitor">Nota ' + (+d.nota || 5) + ' de 5.</span>' +
        '<blockquote><p>' + esc(d.texto) + '</p></blockquote><figcaption>Cliente' + (quando ? ' · ' + quando : '') + (av.fonte ? ' · via ' + esc(av.fonte) : '') + '</figcaption></figure>';
    }).join('');
  }

  /* Comodidades e formas de pagamento (config.js). */
  var COMODIDADES = { wifi: ['i-wifi', 'Wi-Fi'], estacionamento: ['i-carro', 'Estacionamento grátis'], criancas: ['i-familia', 'Adultos e crianças'], acessibilidade: ['i-acessivel', 'Acessível'], tv: ['i-tv', 'TV'] };
  function renderComodidades() {
    var el = $('[data-comodidades]'), pg = $('[data-formas-pag]'), box = $('[data-na-barbearia]');
    var lista = (C.comodidades || []).filter(function (k) { return COMODIDADES[k]; }), formas = C.formasPagamento || [];
    if (box) box.hidden = !lista.length && !formas.length;
    if (el) el.innerHTML = lista.map(function (k) { return '<li>' + ic(COMODIDADES[k][0]) + '<span>' + esc(COMODIDADES[k][1]) + '</span></li>'; }).join('');
    if (pg) pg.innerHTML = formas.map(function (f) { return '<li><b>' + esc(f.tipo) + '</b>' + (f.detalhe ? '<span>' + esc(f.detalhe) + '</span>' : '') + '</li>'; }).join('');
  }

  function proximosDoCliente(c) {
    var h = U.iso(hoje()), m = agoraMin();
    return B.agendamentosDoCliente(c.id).filter(function (a) { return a.status === 'agendado' && (a.data > h || (a.data === h && U.paraMin(a.inicio) > m)); });
  }

  function criarPin(el, aoCompletar) {
    var ins = $$('input', el);
    function valor() { return ins.map(function (x) { return x.value; }).join(''); }
    ins.forEach(function (inp, i) {
      inp.addEventListener('input', function () {
        var d = inp.value.replace(/\D/g, '');
        if (d.length > 1) { d.split('').slice(0, 4 - i).forEach(function (x, k) { ins[i + k].value = x; }); ins[Math.min(3, i + d.length)].focus(); }
        else { inp.value = d; if (d && i < 3) ins[i + 1].focus(); }
        el.classList.remove('tem-erro');
        if (valor().length === 4 && aoCompletar) aoCompletar(valor());
      });
      inp.addEventListener('keydown', function (e) {
        if (e.key === 'Backspace' && !inp.value && i > 0) { e.preventDefault(); ins[i - 1].value = ''; ins[i - 1].focus(); }
        else if (e.key === 'ArrowLeft' && i > 0) { e.preventDefault(); ins[i - 1].focus(); }
        else if (e.key === 'ArrowRight' && i < 3) { e.preventDefault(); ins[i + 1].focus(); }
      });
      inp.addEventListener('focus', function () { inp.select(); });
    });
    return {
      valor: valor,
      limpar: function () { ins.forEach(function (x) { x.value = ''; }); el.classList.remove('tem-erro'); },
      focar: function () { (ins.filter(function (x) { return !x.value; })[0] || ins[3]).focus(); },
      erro: function (on) { el.classList.toggle('tem-erro', !!on); if (on) { el.classList.remove('tremeu'); void el.offsetWidth; el.classList.add('tremeu'); } }
    };
  }
  function pinHTML(rotuloId) {
    return '<div class="pin" role="group" aria-labelledby="' + rotuloId + '">' + [1, 2, 3, 4].map(function (n) { return '<input type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" aria-label="Dígito ' + n + ' do PIN">'; }).join('') + '</div>';
  }
  function caixaHTML(attr, texto) { return '<button type="button" class="caixa-site" role="checkbox" aria-checked="true" ' + attr + '><span class="caixa-site__q" aria-hidden="true">' + ic('i-check') + '</span><span>' + esc(texto) + '</span></button>'; }
  function erroPin(msg) {
    var el = $('[data-erro="pin"]', form); if (!el) return;
    $('[data-erro-texto]', el).textContent = msg; el.hidden = !msg;
    if (pinForm) pinForm.erro(!!msg);
  }
  var foneConsultado = '';
  function atualizarModoPin() {
    if (!pinBloco || !B) return;
    if (SRV) {
      var d = U.soDigitos(S.tel);
      if (!foneOk(S.tel)) { foneConsultado = ''; aplicarModoPin(null); return; }
      if (d === foneConsultado) return;
      foneConsultado = d;
      B.servidor.site.celular(d).then(function (r) { if (U.soDigitos(S.tel) === d) aplicarModoPin(r.temPin ? { pin: true } : null); }, function () { aplicarModoPin(null); });
      return;
    }
    aplicarModoPin(foneOk(S.tel) ? B.clientePorFone(S.tel) : null);
  }
  function aplicarModoPin(c) {
    modoPin = c && c.pin ? 'verificar' : 'criar';
    pinRot.innerHTML = modoPin === 'verificar' ? 'Digite seu PIN <small>(opcional)</small>' : 'Crie um PIN de 4 números <small>(opcional)</small>';
    pinAjuda.textContent = modoPin === 'verificar' ? 'Esse celular já tem cadastro. Digite o PIN para confirmar que é você, ou continue sem ele.' : c ? 'Bem-vindo de volta! Crie um PIN para ver e repetir seus horários.' : 'Com ele você entra em Minha conta para ver, repetir e cancelar seus horários.';
    pinBloco.classList.toggle('obrigatorio', modoPin === 'verificar');
    erroPin('');
  }

  function atualizarConta() {
    if (!contaEl || !B) return;
    var c = clienteLogado();
    $$('[data-conta-topo]').forEach(function (bt) { bt.classList.toggle('logado', !!c); bt.setAttribute('aria-label', c ? 'Minha conta: ' + c.nome : 'Minha conta'); if (bt.hasAttribute('data-dica')) bt.setAttribute('data-dica', c ? 'Meus horários' : 'Minha conta'); });
    $$('[data-conta-topo-av]').forEach(function (av) { av.textContent = c ? iniciaisDe(c.nome) : ''; });
    $$('[data-conta-gaveta-txt]').forEach(function (t) { t.textContent = c ? 'Meus horários (' + primeiroNome(c.nome) + ')' : 'Minha conta'; });
    contaEl.hidden = false; contaEl.classList.toggle('conta--logado', !!c);
    if (!c) {
      contaEl.innerHTML = '<span class="conta__ic" aria-hidden="true">' + ic('i-pessoa') + '</span><p class="conta__txt"><b>Já agendou com a gente?</b> Entre com seu celular e PIN para repetir o último serviço e ver seus horários.</p><div class="conta__acoes"><button type="button" class="btn btn--linha btn--p" data-conta-entrar>Entrar</button></div>';
    } else {
      var u = ultimoServico(c), prox = proximosDoCliente(c), su = u && servico(u.servico), mu = u && membro(u.prof);
      var assC = B.assinaturaDoCliente(c.id), plC = assC ? B.plano(assC.plano) : null;
      contaEl.innerHTML = '<span class="conta__av" aria-hidden="true">' + esc(iniciaisDe(c.nome)) + '</span><p class="conta__txt"><b>Olá, ' + esc(primeiroNome(c.nome)) + '!</b> ' + (prox.length ? 'Você tem ' + prox.length + (prox.length === 1 ? ' horário marcado.' : ' horários marcados.') : 'Nenhum horário marcado por enquanto.') +
        (plC ? ' <span class="conta__ass' + (assC.status === 'atrasada' ? ' conta__ass--pend' : '') + '">' + ic('i-clube') + esc(plC.nome) + (assC.status === 'atrasada' ? ' · pagamento pendente' : plC.limite != null ? ' · ' + B.usoAssinatura(assC.id) + ' de ' + plC.limite + ' no mês' : '') + '</span>' : '') + '</p>' +
        '<div class="conta__acoes">' + (su ? '<button type="button" class="btn btn--principal btn--p" data-conta-repetir>' + ic(ICONES[su.icone] || 'i-tesoura') + '<span>Repetir: ' + esc(su.nome) + (mu ? ' com ' + esc(mu.nome) : '') + '</span></button>' : '') +
        '<button type="button" class="btn btn--linha btn--p" data-conta-horarios>Meus horários</button><button type="button" class="link-btn" data-conta-sair>Sair</button></div>';
    }
    var cb = $('[data-consent-bloco]');
    if (cb) cb.hidden = !!(c && B.aceitaMarketing(c));
    if (dadosCampos && logadoEl) {
      dadosCampos.hidden = !!c; logadoEl.hidden = !c;
      if (c) {
        logadoEl.innerHTML = '<span class="conta__av" aria-hidden="true">' + esc(iniciaisDe(c.nome)) + '</span><span class="logado__txt">Agendando como <b>' + esc(c.nome) + '</b><small>' + esc(U.fone(c.telefone)) + '</small></span><button type="button" class="link-btn" data-conta-sair>Não é você? Sair</button>';
        S.nome = c.nome; S.tel = U.fone(c.telefone); erro('nome', false); erro('celular', false); erroPin('');
      } else { S.nome = nomeEl.value.trim(); S.tel = telEl ? telEl.value : ''; }
    }
    renderResumo(); renderPlanos(); renderPagamento();
  }
  function repetir() {
    var c = clienteLogado(), u = c && ultimoServico(c); if (!u) return;
    if (servico(u.servico)) escolherServico(u.servico, true);
    if (membro(u.prof)) escolherProf(u.prof);
    rolarAte($('[data-passo="data"]', form), 'center');
    toast('Serviço e profissional escolhidos', { sub: 'Agora é só escolher a data e o horário.' });
  }

  /* Janela (entrar e meus horários) */
  var dlg = $('[data-dialogo]'), dlgAntes = null;
  function abrirDialogo(titulo, html, montar) {
    if (!dlg) return;
    if (typeof pararAcompanhamento === 'function') pararAcompanhamento();
    $('[data-dialogo-titulo]', dlg).textContent = titulo;
    /* Corpo novo a cada janela: ouvintes de janelas anteriores não ficam acumulados. */
    var velho = $('[data-dialogo-corpo]', dlg), corpo = velho.cloneNode(false); velho.parentNode.replaceChild(corpo, velho); corpo.innerHTML = html;
    if (dlg.hidden) { dlgAntes = doc.activeElement; dlg.hidden = false; dlg.classList.remove('saindo'); root.style.overflow = 'hidden'; }
    if (montar) montar(corpo);
    setTimeout(function () { var f = $('[data-foco-inicial]', corpo) || $('.dialogo__caixa', dlg); f.focus({ preventScroll: true }); }, 40);
  }
  function fecharDialogo() {
    if (!dlg || dlg.hidden) return;
    pararAcompanhamento();
    dlg.classList.add('saindo'); root.style.overflow = '';
    setTimeout(function () { dlg.hidden = true; dlg.classList.remove('saindo'); $('[data-dialogo-corpo]', dlg).innerHTML = ''; }, reduz ? 0 : 220);
    if (dlgAntes && dlgAntes.focus && doc.body.contains(dlgAntes)) dlgAntes.focus({ preventScroll: true });
  }

  function abrirEntrar(telInicial) {
    var etapa = 'tel', dono = null, pin1 = null, pin2 = null;
    abrirDialogo('Entrar', '<form class="dialogo__form" novalidate data-entrar>' +
      '<p class="dialogo__lead">Use o celular dos seus agendamentos e o PIN de 4 números.</p>' +
      '<div class="campo-bloco"><label class="campo-rotulo" for="entrar-tel">Celular com DDD</label><div class="campo campo--icone">' + ic('i-celular') + '<input id="entrar-tel" type="tel" inputmode="numeric" maxlength="15" placeholder="(00) 00000-0000" autocomplete="tel-national" value="' + esc(telInicial || '') + '" data-foco-inicial></div></div>' +
      '<div class="campo-bloco" data-etapa-pin hidden><span class="campo-rotulo" id="entrar-rot-pin" data-rot-pin1>Seu PIN</span>' + pinHTML('entrar-rot-pin') + '</div>' +
      '<div class="campo-bloco" data-etapa-pin2 hidden><span class="campo-rotulo" id="entrar-rot-pin2">Repita o PIN</span>' + pinHTML('entrar-rot-pin2') + '</div>' +
      '<button type="button" class="link-btn dialogo__esqueci" data-entrar-esqueci hidden>Esqueci meu PIN</button>' +
      '<div class="dialogo__msg" data-entrar-msg hidden></div>' +
      caixaHTML('data-entrar-lembrar', 'Lembrar neste celular') +
      '<button type="submit" class="btn btn--principal btn--bloco" data-entrar-ok>Continuar</button>' +
      '<p class="dialogo__nota">Esqueceu o PIN? Peça para a barbearia redefinir e crie um novo no próximo acesso.</p></form>', function (corpo) {
      var f = $('[data-entrar]', corpo), tel = $('#entrar-tel', corpo), msg = $('[data-entrar-msg]', corpo), ok = $('[data-entrar-ok]', corpo);
      var grupos = $$('.pin', corpo); pin1 = criarPin(grupos[0], function () { if (etapa === 'pin') f.requestSubmit ? f.requestSubmit() : null; else if (pin2) pin2.focar(); }); pin2 = criarPin(grupos[1]);
      function aviso(html, erroMsg) { msg.hidden = !html; msg.className = 'dialogo__msg' + (erroMsg ? ' erro-msg' : ''); msg.innerHTML = html || ''; }
      function irPara(e2) {
        etapa = e2;
        $('[data-etapa-pin]', corpo).hidden = e2 === 'tel';
        $('[data-etapa-pin2]', corpo).hidden = e2 !== 'criar';
        $('[data-rot-pin1]', corpo).textContent = e2 === 'criar' ? 'Crie um PIN de 4 números' : 'Seu PIN';
        ok.textContent = e2 === 'tel' ? 'Continuar' : e2 === 'criar' ? 'Criar PIN e entrar' : 'Entrar';
        $('[data-entrar-esqueci]', corpo).hidden = e2 !== 'pin';
        if (e2 !== 'tel') setTimeout(function () { pin1.focar(); }, 30);
      }
      tel.addEventListener('input', function () { tel.value = U.mascaraFone(tel.value); if (etapa !== 'tel') { irPara('tel'); pin1.limpar(); pin2.limpar(); } aviso(''); });
      $('[data-entrar-lembrar]', corpo).addEventListener('click', function (e) { var bt = e.currentTarget; bt.setAttribute('aria-checked', bt.getAttribute('aria-checked') !== 'true'); });
      corpo.addEventListener('click', function (e) {
        if (e.target.closest('[data-entrar-agendar]')) { fecharDialogo(); rolarAte($('#agenda')); return; }
        if (e.target.closest('[data-entrar-esqueci]')) {
          var pedido = 'Olá! Esqueci meu PIN do site da ' + (C.nome || 'barbearia') + '. Meu celular é ' + tel.value + '. Pode redefinir para eu criar um novo?';
          if (temWhats()) {
            var lk = doc.createElement('a'); lk.href = linkWhats(pedido); lk.target = '_blank'; lk.rel = 'noopener'; doc.body.appendChild(lk); lk.click(); doc.body.removeChild(lk);
            aviso('Abrimos o WhatsApp da barbearia com o pedido pronto. Depois que redefinirem, é só entrar de novo e criar um PIN novo. Enquanto isso, dá para agendar normalmente, sem o PIN.', false);
          } else {
            copiarTexto(pedido).then(function () { aviso('Copiamos o pedido para redefinir o PIN. Envie para a barbearia. Enquanto isso, dá para agendar normalmente, sem o PIN.', false); }, function () { aviso('Peça para a barbearia redefinir seu PIN. Enquanto isso, dá para agendar normalmente, sem o PIN.', false); });
          }
        }
      });
      function entrar(c, token) {
        guardarCliente(c.id, $('[data-entrar-lembrar]', corpo).getAttribute('aria-checked') === 'true', token);
        tentativas = 0; fecharDialogo(); atualizarConta();
        toast('Olá, ' + primeiroNome(c.nome) + '!', { sub: 'Seus dados já estão no agendamento.' });
      }
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        if (!foneOk(tel.value)) { aviso('Informe o celular com DDD: são 11 números, com o 9 na frente.', true); tel.focus(); return; }
        if (SRV) { entrarNoServidor(); return; }
        if (etapa === 'tel') {
          dono = B.clientePorFone(tel.value);
          if (!dono) { aviso('Não encontramos agendamentos com esse celular. Faça o primeiro agendamento e crie seu PIN no último passo. <button type="button" class="link-btn" data-entrar-agendar>Agendar agora</button>', false); return; }
          aviso(dono.pin ? '' : 'Bem-vindo de volta! Crie um PIN para entrar das próximas vezes.', false);
          irPara(dono.pin ? 'pin' : 'criar'); return;
        }
        var p1 = pin1.valor();
        if (p1.length !== 4) { pin1.erro(true); aviso('Digite os 4 números do PIN.', true); return; }
        if (etapa === 'criar') {
          if (pin2.valor() !== p1) { pin2.erro(true); aviso('Os dois PINs não são iguais. Digite de novo.', true); pin2.limpar(); pin2.focar(); return; }
          B.hashPin(tel.value, p1).then(function (h) { B.definirPin(dono.id, h); entrar(B.cliente(dono.id)); });
          return;
        }
        if (Date.now() < bloqueadoAte) { aviso('Muitas tentativas. Espere um minuto e tente de novo.', true); return; }
        B.hashPin(tel.value, p1).then(function (h) {
          var atual = B.cliente(dono.id);
          if (atual && atual.pin && atual.pin.hash === h) { entrar(atual); return; }
          tentativas++; pin1.erro(true); pin1.limpar(); pin1.focar();
          if (tentativas >= 5) { bloqueadoAte = Date.now() + 60000; tentativas = 0; aviso('PIN incorreto várias vezes. Espere um minuto e tente de novo.', true); }
          else aviso('PIN incorreto. Confira e tente de novo.', true);
        });
      });
      /* Com o banco: pergunta se o celular tem PIN e confere o PIN no servidor. */
      function entrarNoServidor() {
        if (ok.hasAttribute('aria-busy')) return;
        function ocupado(sim) { if (sim) ok.setAttribute('aria-busy', 'true'); else ok.removeAttribute('aria-busy'); }
        if (etapa === 'tel') {
          ocupado(true);
          B.servidor.site.celular(tel.value).then(function (r) {
            ocupado(false);
            if (!r.temPin) { aviso('Não encontramos uma conta com PIN para esse celular. No próximo agendamento, crie seu PIN no último passo. <button type="button" class="link-btn" data-entrar-agendar>Agendar agora</button>', false); return; }
            aviso(''); irPara('pin');
          }, function (err) { ocupado(false); aviso(esc(err.message), true); });
          return;
        }
        var p1 = pin1.valor();
        if (p1.length !== 4) { pin1.erro(true); aviso('Digite os 4 números do PIN.', true); return; }
        var lembrar = $('[data-entrar-lembrar]', corpo).getAttribute('aria-checked') === 'true';
        ocupado(true);
        B.servidor.site.entrar(tel.value, p1, lembrar).then(function (r) { ocupado(false); entrar(r.cliente, r.token); }, function (err) {
          ocupado(false); pin1.erro(true); pin1.limpar(); pin1.focar(); aviso(esc(err.message), true);
        });
      }
      if (telInicial && foneOk(telInicial)) setTimeout(function () { f.requestSubmit ? f.requestSubmit() : null; }, 60);
    });
  }

  function abrirMeusHorarios() {
    var c = clienteLogado(); if (!c) { abrirEntrar(); return; }
    var prox = proximosDoCliente(c), hist = B.agendamentosDoCliente(c.id).filter(function (a) { return a.status === 'concluido'; }).slice(-3).reverse();
    function item(a, comAcao) {
      var d = U.deIso(a.data), s2 = servico(a.servico), m2 = membro(a.prof);
      return '<li class="meus__item" data-ag="' + a.id + '"><span class="meus__data"><b>' + DIAS_CURTOS[d.getDay()] + ' ' + fmtCurta(d) + '</b><small>' + a.inicio + '</small></span><span class="meus__info"><b>' + esc(s2 ? s2.nome : '—') + '</b><small>com ' + esc(m2 ? m2.nome : '—') + ' · ' + esc(codigo(a)) + '</small></span>' +
        (comAcao ? '<span class="meus__acao">' + (podeCancelar(a) ? '<button type="button" class="link-btn" data-cancelar="' + a.id + '">Cancelar</button>' :
          (temWhats() ? '<a class="link-btn" href="' + esc(linkWhats('Olá! Preciso falar sobre meu horário de ' + fmtCurta(d) + ' às ' + a.inicio + '. Código ' + codigo(a) + '.')) + '" target="_blank" rel="noopener">Falar com a barbearia</a>' : '<small>Faltando menos de ' + textoAntecedencia() + ', fale com a barbearia</small>')) + '</span>' : '') + '</li>';
    }
    abrirDialogo('Meus horários', '<div class="meus">' + blocoAssinatura(c) +
      (prox.length ? '<p class="campo-rotulo">Próximos</p><ul class="meus__lista">' + prox.map(function (a) { return item(a, true); }).join('') + '</ul>' : '<div class="vazio">' + ic('i-calendario') + '<p>Nenhum horário marcado por enquanto.</p></div>') +
      (hist.length ? '<p class="campo-rotulo">Últimos atendimentos</p><ul class="meus__lista meus__lista--hist">' + hist.map(function (a) { return item(a, false); }).join('') + '</ul>' : '') +
      '<button type="button" class="btn btn--principal btn--bloco" data-meus-agendar data-foco-inicial>' + ic('i-calendario') + 'Agendar novo horário</button>' +
      '<button type="button" class="btn btn--linha btn--bloco" data-meus-dados>' + ic('i-cadeado') + 'Meus dados e privacidade</button>' +
      '<p class="meus__sair">Conectado como <b>' + esc(c.nome) + '</b> · <button type="button" class="link-btn" data-conta-sair>Sair da conta</button></p></div>', function (corpo) {
      corpo.addEventListener('click', function (e) {
        if (e.target.closest('[data-meus-agendar]')) { fecharDialogo(); rolarAte($('#agenda')); return; }
        if (e.target.closest('[data-meus-dados]')) { abrirMeusDados(); return; }
        var bc = e.target.closest('[data-cancelar]');
        if (bc) {
          var caixaA = bc.parentNode;
          caixaA.innerHTML = '<span class="meus__confirma">Cancelar este horário?</span><button type="button" class="btn btn--principal btn--p" data-cancelar-sim="' + bc.getAttribute('data-cancelar') + '">Sim, cancelar</button><button type="button" class="link-btn" data-cancelar-nao>Voltar</button>';
          $('[data-cancelar-sim]', caixaA).focus();
          return;
        }
        if (e.target.closest('[data-cancelar-nao]')) { abrirMeusHorarios(); return; }
        if (acoesAssinatura(e, c)) return;
        var bs = e.target.closest('[data-cancelar-sim]');
        if (bs && SRV) {
          if (bs.hasAttribute('aria-busy')) return;
          bs.setAttribute('aria-busy', 'true');
          B.servidor.site.cancelar(bs.getAttribute('data-cancelar-sim')).then(function (a3) {
            toast('Horário cancelado', { sub: DIAS[U.deIso(a3.data).getDay()] + ', ' + fmtData(U.deIso(a3.data)) + ' às ' + a3.inicio + '. A barbearia já foi avisada no painel.' });
            abrirMeusHorarios(); renderHorarios(); atualizarConta();
          }, function (err) { toast('Não foi possível cancelar', { tipo: 'erro', sub: err.message }); abrirMeusHorarios(); });
          return;
        }
        if (bs) {
          try { var a2 = B.cancelarPeloCliente(bs.getAttribute('data-cancelar-sim'), c.id); toast('Horário cancelado', { sub: DIAS[U.deIso(a2.data).getDay()] + ', ' + fmtData(U.deIso(a2.data)) + ' às ' + a2.inicio + '. A barbearia já foi avisada no painel.' }); }
          catch (err) { toast('Não foi possível cancelar', { tipo: 'erro', sub: err.message }); }
          abrirMeusHorarios(); renderHorarios(); atualizarConta();
        }
      });
    });
  }

  function iniciarConta() {
    if (!B) return;
    if (pinBloco) pinForm = criarPin($('[data-pin]', pinBloco));
    var mkBtn = $('[data-marketing]');
    if (mkBtn) mkBtn.addEventListener('click', function () { S.marketing = mkBtn.getAttribute('aria-checked') !== 'true'; mkBtn.setAttribute('aria-checked', S.marketing); });
    doc.addEventListener('click', function (e) {
      if (e.target.closest('[data-conta-entrar]')) abrirEntrar(telEl && foneOk(telEl.value) ? telEl.value : '');
      else if (e.target.closest('[data-conta-repetir]')) repetir();
      else if (e.target.closest('[data-conta-horarios]')) abrirMeusHorarios();
      else if (e.target.closest('[data-conta-topo]')) { if (clienteLogado()) abrirMeusHorarios(); else abrirEntrar(''); }
      else if (e.target.closest('[data-assinar]')) abrirAssinar(e.target.closest('[data-assinar]').getAttribute('data-assinar'));
      else if (e.target.closest('[data-conta-sair]')) sair();
    });
    if (dlg) {
      dlg.addEventListener('click', function (e) { if (e.target.closest('[data-dialogo-fechar]')) fecharDialogo(); });
      dlg.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { e.preventDefault(); fecharDialogo(); return; }
        if (e.key === 'Tab') {
          var foc = $$('button, [href], input', $('.dialogo__caixa', dlg)).filter(function (x) { return x.offsetParent !== null; }), i = foc.indexOf(doc.activeElement);
          if (e.shiftKey && i <= 0) { e.preventDefault(); foc[foc.length - 1].focus(); }
          else if (!e.shiftKey && i === foc.length - 1) { e.preventDefault(); foc[0].focus(); }
        }
      });
    }
    atualizarModoPin();
    atualizarConta();
  }

  var comp = $('[data-comprovante]'), compAntes = null;
  function codigo(ag) { return '#' + ag.id.slice(-4).toUpperCase(); }
  var telComprovante = '';
  function abrirComprovante(ag, ctx) {
    ctx = ctx || {};
    if (!comp) { toast('Agendamento confirmado', { sub: 'Te esperamos!' }); return; }
    var s = servico(ag.servico) || {}, m = membro(ag.prof) || {}, d = U.deIso(ag.data), primeiro = S.nome.split(/\s+/)[0];
    var quando = mesmoDia(d, hoje()) ? 'hoje' : mesmoDia(d, soma(hoje(), 1)) ? 'amanhã' : DIAS[d.getDay()].replace('-feira', '');
    $('[data-comprovante-titulo]', comp).textContent = 'Até ' + quando + ', ' + primeiro + '!';
    $('[data-comprovante-hora]', comp).textContent = ag.inicio;
    $('[data-comprovante-dia]', comp).textContent = cap(extenso(d));
    var cod = '<b>' + esc(codigo(ag)) + '</b>';
    $('.comprovante__nota', comp).innerHTML = ctx.logado ? 'Para ver ou cancelar, use <b>Meus horários</b>, logo acima da agenda. Código ' + cod + '.' :
      ctx.conta ? (ctx.criouPin ? 'PIN criado! ' : '') + 'Para ver, repetir ou cancelar seus horários, entre na sua conta com o celular e o PIN. Código ' + cod + '.' :
      ctx.pinRecusado ? 'Seu celular já tem cadastro na barbearia, então o PIN não foi criado agora. Para criar, peça à barbearia para liberar e agende de novo. Código ' + cod + '.' :
      'Precisa remarcar? Fale com a barbearia e informe o código ' + cod + '. Da próxima vez, crie um PIN para acompanhar seus horários pelo site.';
    telComprovante = ctx.conta ? ctx.tel : '';
    $('[data-comprovante-entrar]', comp).hidden = !ctx.conta;
    var pagTxt = ag.assinatura ? 'Incluso no pacote' : ag.pagoSite ? (ag.pagoSite.forma === 'pix' ? 'Pago via Pix' : 'Pago no cartão') : 'Na barbearia';
    var linhas = [['Serviço', s.nome], ['Profissional', m.nome], ['Duração', ag.duracao + ' min'], ['Valor', ag.assinatura ? '—' : numOk(ag.preco) ? moeda(ag.preco) : 'Sob consulta'], ['Pagamento', pagTxt], ['Código', codigo(ag)]];
    $('[data-comprovante-dados]', comp).innerHTML = linhas.map(function (l) { return '<div><dt>' + esc(l[0]) + '</dt><dd>' + esc(l[1]) + '</dd></div>'; }).join('');
    var w = $('[data-comprovante-whats]', comp);
    if (temWhats()) {
      w.hidden = false;
      w.href = linkWhats('Olá! Acabei de agendar pelo site: ' + s.nome + ' com ' + m.nome + ', ' + DIAS[d.getDay()] + ' ' + fmtData(d) + ' às ' + ag.inicio + '. Código ' + codigo(ag) + '.');
    } else w.hidden = true;
    compAntes = doc.activeElement;
    comp.hidden = false; comp.classList.remove('saindo'); root.style.overflow = 'hidden';
    var caixa = $('.comprovante__caixa', comp), picote = $('.comprovante__picote', comp);
    caixa.style.setProperty('--corte', (picote.offsetTop + picote.offsetHeight / 2) + 'px');
    setTimeout(function () { $('[data-comprovante-ok]', comp).focus(); }, 30);
  }
  function fecharComprovante() {
    if (!comp || comp.hidden) return;
    comp.classList.add('saindo'); root.style.overflow = '';
    setTimeout(function () { comp.hidden = true; comp.classList.remove('saindo'); }, reduz ? 0 : 220);
    if (compAntes && compAntes.focus) compAntes.focus({ preventScroll: true });
  }
  if (comp) {
    comp.addEventListener('click', function (e) {
      if (e.target.closest('[data-comprovante-fechar]')) fecharComprovante();
      else if (e.target.closest('[data-comprovante-entrar]')) { var t = telComprovante; fecharComprovante(); setTimeout(function () { abrirEntrar(t); }, reduz ? 0 : 240); }
    });
    comp.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); fecharComprovante(); return; }
      if (e.key === 'Tab') {
        var foc = $$('a:not([hidden]), button', $('.comprovante__caixa', comp)), i = foc.indexOf(doc.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); foc[foc.length - 1].focus(); }
        else if (!e.shiftKey && i === foc.length - 1) { e.preventDefault(); foc[0].focus(); }
      }
    });
  }

  /* ==========================================================================
     Topo, tema, gaveta, barra do celular
     ========================================================================== */
  function iniciarTopo() {
    var topo = $('[data-topo]'), barra = $('[data-progresso]'), movel = $('[data-barra-movel]'), hero = $('#inicio');
    var agendaVisivel = false;
    var aoRolar = porFrame(function () {
      var y = scrollY, alt = root.scrollHeight - innerHeight;
      topo.classList.toggle('rolou', y > 24);
      barra.style.transform = 'scaleX(' + (alt > 0 ? Math.min(1, y / alt) : 0) + ')';
      if (movel) movel.classList.toggle('visivel', y > hero.offsetHeight * .7 && !agendaVisivel);
    });
    window.addEventListener('scroll', aoRolar, { passive: true });
    window.addEventListener('resize', aoRolar);
    aoRolar();

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { agendaVisivel = es[0].isIntersecting; aoRolar(); }, { rootMargin: '-25% 0px -25% 0px' }).observe($('#agenda'));
      var nav = $('[data-nav]'), traco = $('[data-nav-traco]'), links = $$('a', nav);
      function marcar(id) {
        var atual = null;
        links.forEach(function (a) { var on = a.getAttribute('href') === '#' + id; if (on) atual = a; on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); });
        if (atual) { traco.style.width = (atual.offsetWidth - 30) + 'px'; traco.style.transform = 'translateX(' + (atual.offsetLeft + 15) + 'px)'; traco.style.opacity = 1; } else traco.style.opacity = 0;
      }
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) marcar(e.target.id); }); }, { rootMargin: '-45% 0px -50% 0px' });
      links.forEach(function (a) { var s = $(a.getAttribute('href')); if (s) io.observe(s); });
      [hero, $('#portal')].forEach(function (s) { if (s) new IntersectionObserver(function (es) { if (es[0].isIntersecting) marcar(null); }, { rootMargin: '-45% 0px -50% 0px' }).observe(s); });
    }

    // Tema
    /* Pode haver mais de uma chave de tema (topo no computador, menu no celular); todas ficam iguais. */
    var chaves = $$('[data-tema]'), meta = $('meta[name="theme-color"]');
    function aplicarTema(t) {
      root.setAttribute('data-theme', t);
      chaves.forEach(function (chave) {
        chave.setAttribute('aria-checked', t === 'escuro');
        if (!chave.hasAttribute('aria-labelledby')) chave.setAttribute('aria-label', t === 'escuro' ? 'Tema escuro ativado' : 'Tema claro ativado');
      });
      if (meta) meta.setAttribute('content', t === 'escuro' ? '#0e0e0e' : '#f2f2f2');
    }
    aplicarTema(root.getAttribute('data-theme'));
    chaves.forEach(function (chave) { chave.addEventListener('click', function (e) {
      var novo = root.getAttribute('data-theme') === 'escuro' ? 'claro' : 'escuro';
      try { localStorage.setItem('bv-tema', novo); } catch (er) {}
      if (!doc.startViewTransition || reduz) { aplicarTema(novo); return; }
      var r = chave.getBoundingClientRect(), x = e.clientX || r.left + r.width / 2, y = e.clientY || r.top + r.height / 2;
      var raio = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      doc.startViewTransition(function () { aplicarTema(novo); }).ready.then(function () {
        root.animate({ clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + raio + 'px at ' + x + 'px ' + y + 'px)'] }, { duration: 600, easing: 'cubic-bezier(.2,.8,.2,1)', pseudoElement: '::view-transition-new(root)' });
      });
    }); });

    // Gaveta
    var btn = $('[data-menu-btn]'), gaveta = $('[data-gaveta]');
    function abrirGaveta() { gaveta.hidden = false; gaveta.classList.remove('saindo'); btn.setAttribute('aria-expanded', 'true'); btn.setAttribute('aria-label', 'Fechar menu'); root.style.overflow = 'hidden'; var a = $('nav a', gaveta); if (a) a.focus({ preventScroll: true }); }
    function fecharGaveta(focar) {
      if (gaveta.hidden) return;
      btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-label', 'Abrir menu'); root.style.overflow = ''; gaveta.classList.add('saindo');
      setTimeout(function () { gaveta.hidden = true; gaveta.classList.remove('saindo'); }, reduz ? 0 : 220);
      if (focar) btn.focus();
    }
    btn.addEventListener('click', function () { gaveta.hidden ? abrirGaveta() : fecharGaveta(true); });
    gaveta.addEventListener('click', function (e) { if (e.target.closest('[data-gaveta-fechar]') || e.target.closest('a')) fecharGaveta(false); });
    doc.addEventListener('keydown', function (e) {
      if (gaveta.hidden) return;
      if (e.key === 'Escape') { fecharGaveta(true); return; }
      if (e.key === 'Tab') {
        var foc = [btn].concat($$('a, button', $('.gaveta__painel', gaveta))), i = foc.indexOf(doc.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); foc[foc.length - 1].focus(); }
        else if (!e.shiftKey && i === foc.length - 1) { e.preventDefault(); foc[0].focus(); }
      }
    });
    window.addEventListener('resize', function () { if (innerWidth > 980) fecharGaveta(false); });
  }

  /* ==========================================================================
     Movimento geral
     ========================================================================== */
  function iniciarMovimento() {
    var hero = $('#inicio');
    var pronto = function () { hero.classList.add('pronto'); };
    if (doc.fonts && doc.fonts.ready) Promise.race([doc.fonts.ready, new Promise(function (r) { setTimeout(r, 900); })]).then(pronto); else pronto();

    function assentar(el) { var i = Math.min(+getComputedStyle(el).getPropertyValue('--i') || 0, 14); setTimeout(function () { el.classList.remove('revelar'); }, 820 + i * 55); }
    if ('IntersectionObserver' in window && !reduz) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (!e.isIntersecting) return; e.target.classList.add('visto'); io.unobserve(e.target); assentar(e.target); });
      }, { rootMargin: '0px 0px -8% 0px', threshold: .06 });
      $$('.revelar, .mapa').forEach(function (el) {
        if (el.closest('.hero')) { setTimeout(function () { el.classList.add('visto'); assentar(el); }, 150); return; }
        io.observe(el);
      });
    } else $$('.revelar, .mapa').forEach(function (el) { el.classList.add('visto'); el.classList.remove('revelar'); });

    if (mouseFino.matches && !reduz) $$('[data-magnetico]').forEach(function (b) {
      b.addEventListener('pointermove', porFrame(function (e) {
        var r = b.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) * .16, y = (e.clientY - r.top - r.height / 2) * .28;
        b.style.translate = Math.max(-8, Math.min(8, x)).toFixed(1) + 'px ' + Math.max(-6, Math.min(6, y)).toFixed(1) + 'px';
      }));
      b.addEventListener('pointerleave', function () { b.style.translate = ''; });
    });

    if (!reduz) $$('[data-faixa]').forEach(function (f) { f.innerHTML += f.innerHTML; });
  }

  /* ==========================================================================
     SEO local e pendências
     ========================================================================== */
  function dadosEstruturados() {
    var e = C.endereco || {}, nomesDia = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], horas = [];
    (C.horarios || []).forEach(function (h, i) { if (h) horas.push({ '@type': 'OpeningHoursSpecification', dayOfWeek: nomesDia[i], opens: h[0], closes: h[1] }); });
    var ld = {
      '@context': 'https://schema.org', '@type': 'BarberShop', name: C.nome, url: C.dominio ? C.dominio + '/' : location.origin + location.pathname,
      image: C.dominio ? C.dominio + '/assets/img/og.png' : new URL('assets/img/og.png', location.href).href,
      telephone: temWhats() ? '+' + numeroWhats() : undefined,
      address: { '@type': 'PostalAddress', streetAddress: e.rua, addressLocality: [e.bairro, e.cidadeUf].filter(Boolean).join(', ') || undefined, postalCode: e.cep || undefined, addressCountry: 'BR' },
      openingHoursSpecification: horas,
      employee: EQUIPE.map(function (m) { return { '@type': 'Person', name: m.nome }; }),
      sameAs: C.instagram ? ['https://instagram.com/' + String(C.instagram).replace(/^@/, '')] : undefined
    };
    var s = doc.createElement('script'); s.type = 'application/ld+json'; s.textContent = JSON.stringify(ld); doc.head.appendChild(s);
  }
  function avisarPendencias() {
    var falta = [];
    if (!temWhats()) falta.push('whatsapp');
    if (!get(C, 'endereco.cidadeUf')) falta.push('endereco.cidadeUf');
    if ((C.servicos || []).every(function (s) { return !temPreco(s); })) falta.push('preços (opcional)');
    if (falta.length && window.console) console.warn('[site] Complete em assets/js/config.js: ' + falta.join(', '));
  }

  /* ==========================================================================
     Pagamento pelo site e pacotes mensais.
     Na demonstração tudo é simulado: nenhum valor é cobrado e nenhum dado de
     cartão é pedido. Na versão final, o pagamento acontece na página segura da
     empresa de pagamento e o servidor recebe a confirmação.
     ========================================================================== */
  var DEMO = !!(B && B.dados().demo), pagArea = $('[data-pag-area]'), checkoutTimer = 0, Pag = window.BVPag;
  var PAG_SIMULADO = !(Pag && Pag.real);
  function emailOk(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || '').trim()); }
  var EMPRESA_PAG = (C.pagamentos && C.pagamentos.empresa) || '';
  function paginaSegura() { return 'página segura ' + (EMPRESA_PAG ? 'do ' + EMPRESA_PAG : 'da empresa de pagamento'); }
  S.pag = 'local';
  var FORMAS = [
    { id: 'local', icone: 'i-loja', titulo: 'Na barbearia', sub: 'Pix, cartão ou dinheiro no dia' },
    { id: 'pix', icone: 'i-qr', titulo: 'Pix agora', sub: 'Aprovado na hora' },
    { id: 'cartao', icone: 'i-cartao', titulo: 'Cartão agora', sub: 'Crédito, em página segura' }
  ];
  // Com o banco ligado e sem o Mercado Pago configurado, não há cobrança simulada: paga-se na barbearia.
  if (SRV && PAG_SIMULADO) FORMAS = FORMAS.filter(function (f) { return f.id === 'local'; });
  function opcoesHTML(nome, lista, atual, rotulo) {
    return '<div class="opcoes" role="radiogroup" aria-label="' + esc(rotulo) + '" data-opcoes="' + nome + '">' + lista.map(function (o) {
      var on = o.id === atual;
      return '<button type="button" class="opcao" role="radio" aria-checked="' + on + '" tabindex="' + (on ? 0 : -1) + '" data-opcao="' + o.id + '"' + (o.off ? ' aria-disabled="true" data-motivo="' + esc(o.off) + '"' : '') + '>' +
        '<span class="opcao__ic">' + ic(o.icone) + '</span><span class="opcao__txt"><b>' + esc(o.titulo) + '</b><small>' + esc(o.off || o.sub) + '</small></span><span class="opcao__marca" aria-hidden="true">' + ic('i-check') + '</span></button>';
    }).join('') + '</div>';
  }
  function marcarOpcao(g, id) { $$('[data-opcao]', g).forEach(function (o) { var on = o.getAttribute('data-opcao') === id; o.setAttribute('aria-checked', on); o.tabIndex = on ? 0 : -1; }); }
  function ligarOpcoes(raiz, aoMudar) {
    raiz.addEventListener('click', function (e) {
      var b = e.target.closest('[data-opcao]'); if (!b || !raiz.contains(b)) return;
      if (b.getAttribute('aria-disabled') === 'true') { toast(b.getAttribute('data-motivo') || 'Opção indisponível', { tipo: 'erro' }); return; }
      var g = b.closest('[data-opcoes]'); marcarOpcao(g, b.getAttribute('data-opcao')); aoMudar(b.getAttribute('data-opcao'), g.getAttribute('data-opcoes'));
    });
    raiz.addEventListener('keydown', function (e) {
      var b = e.target.closest('[data-opcao]'), k = e.key; if (!b || ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].indexOf(k) < 0) return;
      e.preventDefault();
      var g = b.closest('[data-opcoes]'), l = $$('[data-opcao]:not([aria-disabled="true"])', g), i = l.indexOf(b);
      var n = l[(i + (k === 'ArrowRight' || k === 'ArrowDown' ? 1 : -1) + l.length) % l.length]; if (!n) return;
      marcarOpcao(g, n.getAttribute('data-opcao')); n.focus(); aoMudar(n.getAttribute('data-opcao'), g.getAttribute('data-opcoes'));
    });
  }

  function coberturaAtual() {
    var c = clienteLogado(); if (!c || !S.servico || !B) return null;
    return B.cobertura(c.id, S.servico, U.iso(S.data || hoje()));
  }
  function ajudaPag() {
    return S.pag === 'pix' ? 'Ao confirmar, aparece o QR Code do Pix. O horário fica reservado assim que o pagamento é aprovado.' :
      S.pag === 'cartao' ? 'Ao confirmar, você vai para a página segura de pagamento. O horário fica reservado assim que o cartão é aprovado.' :
      'Você paga no dia, do jeito que preferir.';
  }
  function renderPagamento() {
    if (!pagArea || !B) return;
    var s = servico(S.servico), cob = coberturaAtual(), mes = MESES[(S.data || hoje()).getMonth()], html = '';
    if (cob && cob.cobre) {
      S.pag = 'assinatura';
      html = '<div class="pag-incluso">' + ic('i-clube') + '<div><b>Incluso no seu pacote</b><small>' + esc(cob.plano.nome) + (cob.limite == null ? '' : ' · ' + (cob.usados + 1) + 'º de ' + cob.limite + ' atendimentos em ' + mes) + '</small></div><span class="pag-incluso__ok">' + ic('i-check') + '</span></div>';
    } else {
      if (S.pag === 'assinatura') S.pag = 'local';
      var semPreco = s && !numOk(precoAtual());
      if (semPreco) S.pag = 'local';
      if (cob && cob.inclui && !cob.emDia) html += '<p class="pag-aviso">' + ic('i-clube') + '<span>Seu pacote está com pagamento pendente. Regularize em <b>Minha conta</b> para usar o pacote, ou pague este horário à parte.</span></p>';
      else if (cob && cob.inclui) html += '<p class="pag-aviso">' + ic('i-clube') + '<span>Você já usou os ' + cob.limite + ' atendimentos do ' + esc(cob.plano.nome) + ' em ' + mes + '. Este horário é cobrado à parte.</span></p>';
      html += opcoesHTML('pag', FORMAS.map(function (f) { return f.id !== 'local' && semPreco ? { id: f.id, icone: f.icone, titulo: f.titulo, off: 'Disponível quando o serviço tiver preço' } : f; }), S.pag, 'Forma de pagamento');
      html += '<p class="passo__ajuda" data-pag-ajuda>' + ajudaPag() + '</p>';
      if (Pag && Pag.precisaEmail(S.pag, 'horario')) html += '<div class="campo-bloco pag-email"><label class="campo-rotulo" for="pag-email">E-mail para o comprovante do Pix</label><div class="campo campo--icone">' + ic('i-email') + '<input id="pag-email" type="email" inputmode="email" autocomplete="email" maxlength="120" placeholder="seu@email.com" value="' + esc(S.email || '') + '" data-pag-email></div><p class="passo__ajuda">Usado só para o ' + esc(EMPRESA_PAG || 'pagamento') + ' gerar o Pix e enviar o comprovante.</p><p class="erro" data-erro="email" hidden><span class="ponto ponto--critico" aria-hidden="true"></span>Informe um e-mail válido.</p></div>';
    }
    if (DEMO && PAG_SIMULADO) html += '<p class="pag-demo">' + ic('i-cadeado') + '<span>Simulação: nesta demonstração nenhum valor é cobrado.</span></p>';
    pagArea.innerHTML = html;
    renderResumo();
  }
  if (pagArea) {
    ligarOpcoes(pagArea, function (v) {
      S.pag = v;
      if (Pag && Pag.real) { renderPagamento(); var op = $('[data-opcao="' + v + '"]', pagArea); if (op) op.focus(); return; }
      var a = $('[data-pag-ajuda]', pagArea); if (a) a.textContent = ajudaPag(); renderResumo();
    });
    pagArea.addEventListener('input', function (e) { if (e.target.matches('[data-pag-email]')) { S.email = e.target.value.trim(); erro('email', false); } });
  }

  /* QR Code só ilustrativo: não é um código Pix válido e não faz cobrança. */
  function qrSimulado(semente) {
    var x = (semente >>> 0) || 7, d = '', n = 25;
    function rnd() { x = (Math.imul(x, 1103515245) + 12345) >>> 0; return (x >>> 8) / 16777216; }
    function canto(i, j) { return (i < 8 && j < 8) || (i > n - 9 && j < 8) || (i < 8 && j > n - 9); }
    for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) if (!canto(i, j) && rnd() < .48) d += 'M' + j + ' ' + i + 'h1v1h-1z';
    function olho(cx, cy) { return '<path fill-rule="evenodd" d="M' + cx + ' ' + cy + 'h7v7h-7z M' + (cx + 1) + ' ' + (cy + 1) + 'v5h5v-5z"/><rect x="' + (cx + 2) + '" y="' + (cy + 2) + '" width="3" height="3"/>'; }
    return '<svg viewBox="-2 -2 29 29" role="img" aria-label="QR Code de simulação, não faz cobrança"><rect x="-2" y="-2" width="29" height="29" rx="2" fill="#fff"/><g fill="#111"><path d="' + d + '"/>' + olho(0, 0) + olho(18, 0) + olho(0, 18) + '</g></svg>';
  }
  var pararCheckout = null;
  function pararAcompanhamento() { clearInterval(checkoutTimer); if (pararCheckout) { pararCheckout(); pararCheckout = null; } }
  /* o: { forma, valor, titulo, descricao, recorrente?, iniciar() -> sessão, aoAprovar(sessão), antesDeSair?(sessão), alternativa? } */
  function abrirCheckout(o) {
    pararAcompanhamento();
    abrirDialogo(o.titulo || 'Pagamento', '<div class="checkout checkout--carregando" role="status"><span class="checkout__giro" aria-hidden="true"></span><p class="checkout__ajuda">' + (o.forma === 'pix' ? 'Gerando o Pix…' : 'Preparando o pagamento…') + '</p></div>');
    var inicio = o.iniciar ? o.iniciar() : Pag.pagarHorario({ forma: o.forma });
    inicio.then(function (sessao) { mostrarCheckout(o, sessao); }, function (err) {
      abrirDialogo(o.titulo || 'Pagamento', '<div class="checkout"><div class="dialogo__msg erro-msg" role="alert">' + esc(err.message || 'Não foi possível iniciar o pagamento.') + '</div><div class="checkout__acoes">' +
        (err.codigo === 'ocupado' ? '' : '<button type="button" class="btn btn--principal btn--bloco" data-checkout-de-novo data-foco-inicial>Tentar de novo</button>') +
        (o.alternativa ? '<button type="button" class="link-btn" data-checkout-alt>' + esc(o.alternativa.texto) + '</button>' : '') + '</div></div>', function (corpo) {
        corpo.addEventListener('click', function (e) {
          if (e.target.closest('[data-checkout-de-novo]')) abrirCheckout(o);
          else if (e.target.closest('[data-checkout-alt]')) o.alternativa.fn();
        });
      });
    });
  }
  function mostrarCheckout(o, sessao) {
    var pix = sessao.forma === 'pix', sim = !!sessao.simulado, p = sessao.pix || {};
    var qr = !pix ? '' : sim ? qrSimulado(Date.now() % 99991) : p.qrBase64 ? '<img src="data:image/png;base64,' + esc(p.qrBase64) + '" alt="QR Code do Pix" width="200" height="200">' : '';
    var html = '<div class="checkout">' +
      '<p class="checkout__selo">' + ic('i-cadeado') + (sim ? 'Simulação de pagamento · nada é cobrado' : 'Pagamento seguro' + (EMPRESA_PAG ? ' · ' + esc(EMPRESA_PAG) : '')) + '</p>' +
      '<div class="checkout__valor"><span>' + (o.recorrente ? 'Por mês' : 'Total') + '</span><b>' + moeda(o.valor) + '</b><small>' + esc(o.descricao) + '</small></div>' +
      (pix ?
        (qr ? '<div class="checkout__qr">' + qr + '</div>' : '') +
        '<p class="checkout__ajuda">No app do banco, escolha Pix e leia o QR Code, ou copie o código.' + (o.recorrente ? ' Nas próximas mensalidades, o Pix fica disponível em Minha conta.' : '') + '</p>' +
        '<div class="checkout__copia"><code>' + esc(p.copiaECola || '') + '</code><button type="button" class="btn btn--linha btn--p" data-checkout-copiar' + (sim ? '' : ' data-foco-inicial') + '>' + ic('i-copiar') + 'Copiar</button></div>' +
        '<p class="checkout__tempo">' + ic('i-relogio') + 'O código expira em <b data-checkout-tempo>15:00</b></p>' +
        (sim ? '' : '<p class="checkout__status" role="status"><span class="checkout__ponto" aria-hidden="true"></span>Aguardando o pagamento. Esta tela atualiza sozinha.</p>')
      :
        '<div class="checkout__seguro">' + ic('i-cadeado') + '<div><b>' + cap(paginaSegura()) + '</b><p>' +
        (sim ? 'Na versão final, o cliente digita o cartão nessa página.' : 'Você termina o pagamento nessa página e volta para o site.') +
        ' O site da barbearia não vê nem guarda os dados do cartão.' + (o.recorrente ? ' A cobrança se repete sozinha todo mês.' : '') + '</p></div></div>') +
      '<div class="dialogo__msg erro-msg" data-checkout-msg role="alert" hidden></div>' +
      '<div class="checkout__acoes" data-checkout-acoes>' +
        (sim ? '<button type="button" class="btn btn--principal btn--bloco" data-checkout-ok data-foco-inicial>' + ic('i-check') + '<span>' + (pix ? 'Simular Pix recebido' : 'Simular cartão aprovado') + '</span></button>' +
          (!pix ? '<button type="button" class="btn btn--linha btn--bloco" data-checkout-recusa>Simular cartão recusado</button>' : '')
        : !pix ? '<button type="button" class="btn btn--principal btn--bloco" data-checkout-ir data-foco-inicial>' + ic('i-cadeado') + '<span>Continuar ' + (EMPRESA_PAG ? 'no ' + esc(EMPRESA_PAG) : 'para o pagamento') + '</span></button>' : '') +
        (o.alternativa ? '<button type="button" class="link-btn" data-checkout-alt>' + esc(o.alternativa.texto) + '</button>' : '') +
      '</div></div>';
    abrirDialogo(o.titulo || 'Pagamento', html, function (corpo) {
      var tempo = $('[data-checkout-tempo]', corpo), msg = $('[data-checkout-msg]', corpo);
      var fim = p.expiraEm ? new Date(p.expiraEm).getTime() : Date.now() + 15 * 60000;
      function tique() {
        if (!doc.body.contains(tempo)) { clearInterval(checkoutTimer); return; }
        var s = Math.max(0, Math.round((fim - Date.now()) / 1000)); tempo.textContent = pad(Math.floor(s / 60)) + ':' + pad(s % 60);
      }
      if (tempo) { tique(); checkoutTimer = setInterval(tique, 1000); }
      function falhou(st) {
        msg.hidden = false;
        msg.textContent = st === 'expirado' ? 'O Pix expirou sem pagamento. Gere outro para continuar.' : st === 'recusado' ? (pix ? 'O pagamento não foi aprovado. Tente de novo.' : 'Cartão recusado pelo banco. Tente outro cartão ou pague com Pix.') : 'O pagamento foi cancelado.';
        var acoes = $('[data-checkout-acoes]', corpo), st0 = $('.checkout__status', corpo);
        if (st0) st0.hidden = true;
        if (!$('[data-checkout-de-novo]', corpo)) acoes.insertAdjacentHTML('afterbegin', '<button type="button" class="btn btn--principal btn--bloco" data-checkout-de-novo>' + (pix ? 'Gerar outro Pix' : 'Tentar de novo') + '</button>');
      }
      pararCheckout = Pag.acompanhar(sessao.id, function (st) {
        if (st === 'aprovado') { pararAcompanhamento(); o.aoAprovar(sessao); }
        else falhou(st);
      });
      corpo.addEventListener('click', function (e) {
        if (e.target.closest('[data-checkout-copiar]')) {
          copiarTexto(p.copiaECola || '').then(function () { toast('Código copiado', { sub: sim ? 'Simulação: este código não faz cobrança.' : 'Cole no app do banco, na opção Pix copia e cola.' }); }, function () { toast('Não foi possível copiar', { tipo: 'erro' }); });
          return;
        }
        if (e.target.closest('[data-checkout-alt]')) { pararAcompanhamento(); o.alternativa.fn(); return; }
        if (e.target.closest('[data-checkout-de-novo]')) { abrirCheckout(o); return; }
        if (e.target.closest('[data-checkout-recusa]')) { msg.hidden = false; msg.textContent = 'Cartão recusado pelo banco. Tente outro cartão ou pague com Pix.'; return; }
        var ir = e.target.closest('[data-checkout-ir]');
        if (ir && sessao.checkoutUrl) { var destino = Pag.urlSegura(sessao.checkoutUrl); if (!destino) { msg.hidden = false; msg.textContent = 'Link de pagamento inválido. Por segurança, não vamos abrir.'; return; } ir.setAttribute('aria-busy', 'true'); if (o.antesDeSair) o.antesDeSair(sessao); location.assign(destino); return; }
        var ok = e.target.closest('[data-checkout-ok]');
        if (ok && !ok.hasAttribute('aria-busy')) {
          ok.setAttribute('aria-busy', 'true'); msg.hidden = true; $('span', ok).textContent = 'Confirmando pagamento…';
          setTimeout(function () { Pag.simular(sessao.id, 'aprovado'); }, reduz ? 0 : 900);
        }
      });
    });
  }

  /* Volta do Checkout Pro do Mercado Pago: confere o pagamento e conclui o que ficou pendente. */
  function tratarRetornoPagamento() {
    var r = Pag.lerRetorno(); if (!r) return;
    var p = r.pendente;
    if (r.tipo === 'horario' && p && p.tipo === 'horario' && p.pagamentoId === r.ref) {
      var e = p.reserva;
      S.servico = e.servico; S.prof = e.prof; S.data = e.data ? U.deIso(e.data) : null; S.hora = e.hora; S.nome = e.nome; S.tel = e.tel; S.email = e.email; S.marketing = e.marketing === true;
      abrirDialogo('Confirmando o pagamento', '<div class="checkout checkout--carregando" role="status"><span class="checkout__giro" aria-hidden="true"></span><p class="checkout__ajuda">Conferindo com ' + (EMPRESA_PAG ? 'o ' + esc(EMPRESA_PAG) : 'a empresa de pagamento') + '…</p></div>');
      pararCheckout = Pag.acompanhar(r.ref, function (st) {
        pararCheckout = null;
        if (st === 'aprovado') { fecharDialogo(); concluirReserva(p.base, { forma: 'cartao', id: r.ref }); return; }
        abrirDialogo('Pagamento não concluído', '<div class="checkout"><div class="dialogo__msg erro-msg" role="alert">' + (st === 'recusado' ? 'O cartão não foi aprovado.' : 'O pagamento não foi concluído.') + ' O horário não foi reservado.</div><div class="checkout__acoes"><button type="button" class="btn btn--principal btn--bloco" data-dialogo-fechar data-foco-inicial>Escolher de novo</button></div></div>');
        rolarAte($('#agenda'));
      });
      return;
    }
    if (r.tipo === 'assinatura' && p && p.tipo === 'assinatura') {
      var c = p.cliId ? B.cliente(p.cliId) : null;
      if (!c && p.novo) c = B.cadastrarCliente(p.novo.nome, p.novo.tel);
      if (!c) return;
      if (p.hash && !c.pin) B.definirPin(c.id, p.hash);
      var s = B.assinar({ clienteId: c.id, plano: p.planoId, forma: 'cartao', origem: 'site', servidorId: p.assinaturaId });
      guardarCliente(c.id, false);
      sucessoAssinatura(s);
      toast('Pedido do pacote enviado', { sub: (EMPRESA_PAG || 'A empresa de pagamento') + ' confirma em instantes. Acompanhe em Minha conta.' });
    }
  }

  /* Pacotes mensais no site */
  var clubeSec = $('[data-clube]'), planosEl = $('[data-planos]'), clubePrimeira = true, planosChave = '';
  function renderPlanos() {
    if (!clubeSec || !B) return;
    var ps = B.planos(true), cc = clienteLogado(), aa = cc ? B.assinaturaDoCliente(cc.id) : null;
    var chave = JSON.stringify([ps, aa && aa.plano, aa && aa.status]);
    if (chave === planosChave) return;
    planosChave = chave;
    clubeSec.hidden = !ps.length; $$('[data-link-clube]').forEach(function (a) { a.hidden = !ps.length; });
    if (!ps.length) return;
    var c = clienteLogado(), minha = c ? B.assinaturaDoCliente(c.id) : null;
    var maior = ps.slice().sort(function (a, b) { return b.servicos.length - a.servicos.length || (b.preco || 0) - (a.preco || 0); })[0];
    if (ps.length >= 3 && maior) { ps = ps.filter(function (p) { return p !== maior; }); ps.splice(1, 0, maior); }
    planosEl.innerHTML = ps.map(function (p, i) {
      var meu = minha && minha.plano === p.id, destaque = ps.length > 1 && p === maior;
      var nomes = p.servicos.map(function (id) { var s = servico(id); return s ? s.nome : null; }).filter(Boolean);
      return '<li class="plano' + (destaque ? ' plano--destaque' : '') + (meu ? ' plano--meu' : '') + (clubePrimeira ? ' revelar' : '') + '" style="--i:' + i + '">' +
        (meu ? '<span class="plano__selo">' + ic('i-check') + 'Seu pacote</span>' : destaque ? '<span class="plano__selo">Mais completo</span>' : '') +
        '<p class="plano__nome"><span class="plano__ic">' + ic('i-clube') + '</span>' + esc(p.nome) + '</p>' +
        '<p class="plano__preco"><b>' + (p.preco != null ? moeda(p.preco) : 'Sob consulta') + '</b>' + (p.preco != null ? '<span>/mês</span>' : '') + '</p>' +
        (p.descricao ? '<p class="plano__desc">' + esc(p.descricao) + '</p>' : '') +
        '<ul class="plano__inclui">' + nomes.map(function (n) { return '<li>' + ic('i-check') + esc(n) + '</li>'; }).join('') +
        '<li>' + ic('i-check') + (p.limite == null ? 'Sem limite de atendimentos' : 'Até ' + p.limite + ' atendimentos por mês') + '</li>' +
        '<li>' + ic('i-check') + 'Agende pelo site: o horário já sai pago</li></ul>' +
        '<button type="button" class="btn ' + (destaque && !meu ? 'btn--principal' : 'btn--linha') + ' btn--bloco" data-assinar="' + p.id + '"' + (p.preco == null ? ' disabled' : '') + '>' + (meu ? 'Ver meu pacote' : minha ? 'Trocar para este pacote' : 'Contratar') + '</button></li>';
    }).join('');
    clubePrimeira = false;
    var nota = $('[data-clube-nota]');
    if (nota) nota.innerHTML = ic('i-cadeado') + '<span>' + (DEMO && PAG_SIMULADO ? 'Pacotes editáveis no painel. Nesta demonstração nenhum pagamento é cobrado.' : SRV && PAG_SIMULADO ? 'Contrate na barbearia ou pelo WhatsApp. O pacote fica ligado ao seu celular e aparece em Minha conta.' : 'Pagamento mensal no cartão de crédito ou no Pix, sempre na ' + paginaSegura() + '.') + '</span>';
  }

  /* Sem pagamento online ligado: o pacote é contratado na barbearia e a equipe registra no painel. */
  function abrirPacoteNaBarbearia(p) {
    var msg = 'Olá! Quero contratar o ' + p.nome + ' (' + moeda(p.preco) + '/mês).';
    abrirDialogo('Contratar ' + p.nome, '<div class="meus-dados"><div class="ass-resumo"><span class="ass-resumo__ic">' + ic('i-clube') + '</span><div><b>' + esc(p.nome) + '</b>' + (p.descricao ? '<small>' + esc(p.descricao) + '</small>' : '') + '</div><p class="ass-resumo__preco"><b>' + moeda(p.preco) + '</b><span>/mês</span></p></div>' +
      '<p class="dialogo__lead">O pacote é contratado direto com a barbearia. Depois, ele fica ligado ao seu celular e aparece em <b>Minha conta</b>: é só agendar pelo site que o horário entra no pacote.</p>' +
      (temWhats() ? '<a class="btn btn--principal btn--bloco" href="' + esc(linkWhats(msg)) + '" target="_blank" rel="noopener" data-foco-inicial>' + ic('i-msg') + 'Chamar no WhatsApp</a>' : '<button type="button" class="btn btn--principal btn--bloco" data-dialogo-fechar data-foco-inicial>Entendi</button>') +
      '</div>');
  }
  function abrirAssinar(pid) {
    var p = B.plano(pid); if (!p || p.preco == null) return;
    var cl = clienteLogado(), atual = cl ? B.assinaturaDoCliente(cl.id) : null, forma = 'cartao', dono = null;
    if (atual && atual.plano === pid) { abrirMeusHorarios(); return; }
    if (SRV && PAG_SIMULADO) { abrirPacoteNaBarbearia(p); return; }
    var html = '<form class="dialogo__form" novalidate data-assinar-form>' +
      '<div class="ass-resumo"><span class="ass-resumo__ic">' + ic('i-clube') + '</span><div><b>' + esc(p.nome) + '</b>' + (p.descricao ? '<small>' + esc(p.descricao) + '</small>' : '') + '</div><p class="ass-resumo__preco"><b>' + moeda(p.preco) + '</b><span>/mês</span></p></div>' +
      (cl ? '<div class="logado"><span class="conta__av" aria-hidden="true">' + esc(iniciaisDe(cl.nome)) + '</span><span class="logado__txt">Contratando como <b>' + esc(cl.nome) + '</b>' + (atual ? '<small>Substitui o ' + esc((B.plano(atual.plano) || {}).nome || 'pacote atual') + '</small>' : '<small>' + esc(U.fone(cl.telefone)) + '</small>') + '</span></div>' :
        '<div class="campo-bloco"><label class="campo-rotulo" for="ass-tel">Celular com DDD</label><div class="campo campo--icone">' + ic('i-celular') + '<input id="ass-tel" type="tel" inputmode="numeric" maxlength="15" placeholder="(00) 00000-0000" autocomplete="tel-national" data-foco-inicial></div></div>' +
        '<div class="campo-bloco" data-ass-nome hidden><label class="campo-rotulo" for="ass-nome">Nome</label><div class="campo campo--icone">' + ic('i-pessoa') + '<input id="ass-nome" type="text" maxlength="60" autocomplete="name" placeholder="Como podemos te chamar?"></div></div>' +
        '<div class="campo-bloco" data-ass-pin hidden><span class="campo-rotulo" id="ass-rot-pin" data-ass-rot-pin>Seu PIN</span>' + pinHTML('ass-rot-pin') + '<p class="passo__ajuda" data-ass-pin-ajuda></p></div>') +
      '<div class="campo-bloco"><span class="campo-rotulo">Como você quer pagar</span>' + opcoesHTML('ass-forma', [
        { id: 'cartao', icone: 'i-cartao', titulo: 'Cartão de crédito', sub: 'Cobrança automática todo mês' },
        { id: 'pix', icone: 'i-qr', titulo: 'Pix', sub: 'Um Pix por mês, em Minha conta' }], forma, 'Forma de pagamento do pacote') + '</div>' +
      (Pag && Pag.precisaEmail(forma, 'assinatura') ? '<div class="campo-bloco"><label class="campo-rotulo" for="ass-email">E-mail</label><div class="campo campo--icone">' + ic('i-email') + '<input id="ass-email" type="email" inputmode="email" autocomplete="email" maxlength="120" placeholder="seu@email.com"></div><p class="passo__ajuda">' + (EMPRESA_PAG ? 'O ' + esc(EMPRESA_PAG) : 'A empresa de pagamento') + ' liga o pacote a este e-mail e envia os comprovantes.</p></div>' : '') +
      '<div class="dialogo__msg" data-ass-msg hidden></div>' +
      '<button type="submit" class="btn btn--principal btn--bloco" data-ass-ok' + (cl ? ' data-foco-inicial' : '') + '>Ir para o pagamento · ' + moeda(p.preco) + '/mês</button>' +
      '<p class="dialogo__nota">' + (DEMO && PAG_SIMULADO ? 'Simulação: nesta demonstração nenhum valor é cobrado.' : 'Você acompanha e cancela o pacote em Minha conta.') + ' <a class="link-btn" href="privacidade.html" target="_blank" rel="noopener">Como usamos seus dados</a></p></form>';
    abrirDialogo('Contratar ' + p.nome, html, function (corpo) {
      var f = $('[data-assinar-form]', corpo), msg = $('[data-ass-msg]', corpo), tel = $('#ass-tel', corpo), nomeIn = $('#ass-nome', corpo), pin = null;
      if (!cl) pin = criarPin($('.pin', corpo), function () { f.requestSubmit ? f.requestSubmit() : null; });
      function aviso(t, erroMsg) { msg.hidden = !t; msg.className = 'dialogo__msg' + (erroMsg ? ' erro-msg' : ''); msg.textContent = t || ''; }
      ligarOpcoes(corpo, function (v) { forma = v; });
      if (tel) tel.addEventListener('input', function () {
        tel.value = U.mascaraFone(tel.value); aviso('');
        var ok = foneOk(tel.value); dono = ok ? B.clientePorFone(tel.value) : null;
        $('[data-ass-pin]', corpo).hidden = !ok; $('[data-ass-nome]', corpo).hidden = !ok || !!dono;
        $('[data-ass-rot-pin]', corpo).textContent = dono && dono.pin ? 'Digite seu PIN' : 'Crie um PIN de 4 números';
        $('[data-ass-pin-ajuda]', corpo).textContent = dono && dono.pin ? 'Para confirmar que é você.' : 'Com ele você entra em Minha conta para ver o pacote e agendar.';
        if (ok) setTimeout(function () { if (dono) pin.focar(); else nomeIn.focus(); }, 30);
      });
      function irPagamento(cliExistente, novo, hash) {
        var dadosAss = { planoId: p.id, nome: cliExistente ? cliExistente.nome : novo.nome, telefone: U.soDigitos(cliExistente ? cliExistente.telefone : novo.tel), email: emailIn ? emailIn.value.trim() : '', forma: forma };
        abrirCheckout({
          forma: forma, valor: p.preco, recorrente: true, titulo: 'Contratar ' + p.nome, descricao: p.nome + ' · cobrança mensal',
          iniciar: function () { return Pag.assinar(dadosAss); },
          antesDeSair: function (sessao) { Pag.guardarPendente({ tipo: 'assinatura', planoId: p.id, cliId: cliExistente ? cliExistente.id : null, novo: novo, hash: hash, assinaturaId: sessao.assinaturaId }); },
          alternativa: { texto: 'Voltar e trocar a forma de pagamento', fn: function () { abrirAssinar(pid); } },
          aoAprovar: function (sessao) {
            var c = cliExistente || B.cadastrarCliente(novo.nome, novo.tel);
            if (hash && !c.pin) B.definirPin(c.id, hash);
            var s = B.assinar({ clienteId: c.id, plano: p.id, forma: forma, origem: 'site', servidorId: sessao && sessao.assinaturaId });
            guardarCliente(c.id, false);
            sucessoAssinatura(s);
          }
        });
      }
      var emailIn = $('#ass-email', corpo);
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        if (emailIn && !emailOk(emailIn.value)) { aviso('Informe um e-mail válido.', true); emailIn.focus(); return; }
        if (cl) { irPagamento(cl, null, null); return; }
        if (!foneOk(tel.value)) { aviso('Informe o celular com DDD: são 11 números, com o 9 na frente.', true); tel.focus(); return; }
        dono = B.clientePorFone(tel.value);
        var nome = nomeIn.value.trim();
        if (!dono && !nome) { aviso('Informe seu nome.', true); nomeIn.focus(); return; }
        var pv = pin.valor();
        if (pv.length !== 4) { pin.erro(true); aviso('Digite os 4 números do PIN.', true); pin.focar(); return; }
        if (Date.now() < bloqueadoAte) { aviso('Muitas tentativas. Espere um minuto e tente de novo.', true); return; }
        B.hashPin(tel.value, pv).then(function (h) {
          if (dono && dono.pin) {
            if (dono.pin.hash !== h) {
              tentativas++; pin.erro(true); pin.limpar(); pin.focar();
              if (tentativas >= 5) { bloqueadoAte = Date.now() + 60000; tentativas = 0; aviso('PIN incorreto várias vezes. Espere um minuto e tente de novo.', true); }
              else aviso('PIN incorreto. Confira e tente de novo.', true);
              return;
            }
            tentativas = 0; irPagamento(dono, null, null);
          } else irPagamento(dono, dono ? null : { nome: nome, tel: tel.value }, h);
        });
      });
    });
  }
  function sucessoAssinatura(s) {
    var p = B.plano(s.plano);
    abrirDialogo('Pacote contratado', '<div class="ass-ok">' +
      '<span class="ass-ok__selo" aria-hidden="true"><svg class="ic" viewBox="0 0 24 24"><path pathLength="1" d="M5 12.5 10 17l9-10"/></svg></span>' +
      '<p class="sobretitulo">Pacote ativo</p><p class="ass-ok__nome">' + esc(p.nome) + '</p>' +
      '<dl class="ass-ok__dados"><div><dt>Valor</dt><dd>' + moeda(p.preco) + '/mês</dd></div><div><dt>Pagamento</dt><dd>' + (s.forma === 'pix' ? 'Pix mensal' : 'Cartão, automático') + '</dd></div>' +
      '<div><dt>Próxima cobrança</dt><dd>' + U.dataBR(s.proxima) + '</dd></div><div><dt>Inclui</dt><dd>' + (p.limite == null ? 'Uso livre' : 'Até ' + p.limite + ' por mês') + '</dd></div></dl>' +
      '<button type="button" class="btn btn--principal btn--bloco" data-ass-agendar data-foco-inicial>' + ic('i-calendario') + 'Agendar meu horário</button>' +
      '<p class="dialogo__nota">Os horários do pacote já saem pagos. Acompanhe tudo em Minha conta.</p></div>', function (corpo) {
      corpo.addEventListener('click', function (e) { if (e.target.closest('[data-ass-agendar]')) { fecharDialogo(); rolarAte($('#agenda')); } });
    });
    atualizarConta(); renderPagamento();
    toast('Pacote contratado', { sub: p.nome + '. A barbearia já foi avisada no painel.' });
  }
  function blocoAssinatura(c) {
    var s = B.assinaturaDoCliente(c.id); if (!s) return '';
    var p = B.plano(s.plano) || { nome: 'Pacote', preco: 0, limite: null }, uso = B.usoAssinatura(s.id), pend = s.status === 'atrasada';
    return '<div class="minha-ass' + (pend ? ' minha-ass--pend' : '') + '">' +
      '<div class="minha-ass__topo"><span class="minha-ass__ic">' + ic('i-clube') + '</span><div><b>' + esc(p.nome) + '</b><small>' + moeda(p.preco) + '/mês · ' + (s.forma === 'pix' ? 'Pix' : s.forma === 'dinheiro' ? 'pago na barbearia' : 'cartão') + '</small></div><span class="selo-ass' + (pend ? ' selo-ass--pend' : '') + '">' + B.STATUS_ASS[s.status] + '</span></div>' +
      (p.limite != null ? '<div class="minha-ass__uso"><p><span>Uso em ' + MESES[hoje().getMonth()] + '</span><b>' + uso + ' de ' + p.limite + '</b></p><div class="minha-ass__barra"><span style="width:' + Math.min(100, uso / p.limite * 100) + '%"></span></div></div>' : '') +
      (pend ? '<p class="minha-ass__aviso">A última cobrança não foi paga. Enquanto isso, os horários são cobrados à parte.</p><button type="button" class="btn btn--principal btn--bloco btn--p" data-ass-pagar>' + ic('i-qr') + 'Pagar agora com Pix</button>'
        : '<p class="minha-ass__prox">Próxima cobrança: <b>' + U.dataBR(s.proxima) + '</b></p>') +
      '<div class="minha-ass__acao" data-ass-acao><button type="button" class="link-btn" data-ass-cancelar>Cancelar pacote</button></div></div>';
  }
  function acoesAssinatura(e, c) {
    var s = B.assinaturaDoCliente(c.id); if (!s) return false;
    if (e.target.closest('[data-ass-cancelar]')) {
      var caixaA = $('[data-ass-acao]');
      caixaA.innerHTML = '<span class="meus__confirma">Cancelar o pacote?</span><button type="button" class="btn btn--principal btn--p" data-ass-cancelar-sim>Sim, cancelar</button><button type="button" class="link-btn" data-ass-cancelar-nao>Voltar</button>';
      $('[data-ass-cancelar-sim]', caixaA).focus();
      return true;
    }
    if (e.target.closest('[data-ass-cancelar-nao]')) { abrirMeusHorarios(); return true; }
    if (e.target.closest('[data-ass-cancelar-sim]')) {
      var bs = e.target.closest('[data-ass-cancelar-sim]'); bs.setAttribute('aria-busy', 'true');
      Pag.cancelarAssinatura({ assinaturaId: s.servidorId, telefone: c.telefone }).then(function () {
        B.cancelarAssinatura(s.id, 'cliente');
        toast('Pacote cancelado', { sub: 'Não haverá novas cobranças. A barbearia já foi avisada no painel.' });
        abrirMeusHorarios(); atualizarConta(); renderPagamento();
      }, function (err) { bs.removeAttribute('aria-busy'); toast('Não foi possível cancelar agora', { tipo: 'erro', sub: err.message }); });
      return true;
    }
    if (e.target.closest('[data-ass-pagar]')) {
      var p = B.plano(s.plano) || {};
      abrirCheckout({ forma: 'pix', valor: p.preco, titulo: 'Pagar pacote', descricao: (p.nome || 'Pacote') + ' · cobrança pendente',
        iniciar: function () { return Pag.pagarMensalidade({ assinaturaId: s.servidorId, telefone: c.telefone }); },
        alternativa: { texto: 'Voltar', fn: abrirMeusHorarios },
        aoAprovar: function () { B.quitarAssinatura(s.id); toast('Pagamento recebido', { sub: 'Seu pacote está em dia de novo.' }); abrirMeusHorarios(); atualizarConta(); renderPagamento(); } });
      return true;
    }
    return false;
  }

  /* ==========================================================================
     Meus dados (LGPD): ver, copiar, baixar, corrigir, mensagens e excluir a conta
     ========================================================================== */
  function dadosDoTitular(c) { return JSON.stringify(B.exportarCliente(c.id), null, 2); }
  function encerrarSessao() {
    esquecerCliente();
    atualizarConta(); renderPagamento();
  }
  function abrirMeusDados() {
    var c = clienteLogado(); if (!c) { abrirEntrar(''); return; }
    var ex = B.exportarCliente(c.id), mk = B.aceitaMarketing(c), ass = B.assinaturaDoCliente(c.id), plA = ass ? B.plano(ass.plano) : null;
    var html = '<div class="meus-dados">' +
      '<p class="dialogo__lead">Você controla seus dados aqui. Mais detalhes na <a class="link-btn" href="privacidade.html" target="_blank" rel="noopener">Política de privacidade</a>.</p>' +
      '<dl class="meus-dados__lista">' +
        '<div><dt>Nome</dt><dd data-md-nome>' + esc(c.nome) + ' <button type="button" class="link-btn" data-md-editar>Corrigir</button></dd></div>' +
        '<div><dt>Celular</dt><dd>' + esc(U.fone(c.telefone)) + '</dd></div>' +
        '<div><dt>Cliente desde</dt><dd>' + (c.criadoEm ? U.dataBR(c.criadoEm.slice(0, 10)) : '—') + '</dd></div>' +
        '<div><dt>Atendimentos</dt><dd>' + ex.agendamentos.length + (ex.agendamentos.length === 1 ? ' registro' : ' registros') + '</dd></div>' +
        (plA ? '<div><dt>Pacote</dt><dd>' + esc(plA.nome) + '</dd></div>' : '') +
      '</dl>' +
      '<form class="meus-dados__editar" data-md-form hidden novalidate><div class="campo campo--icone">' + ic('i-pessoa') + '<input type="text" maxlength="60" autocomplete="name" aria-label="Nome" value="' + esc(c.nome) + '" data-md-nome-in></div><button type="submit" class="btn btn--principal btn--p">Salvar</button><button type="button" class="link-btn" data-md-cancelar>Cancelar</button></form>' +
      '<div class="meus-dados__linha"><span id="md-mk"><b>Novidades pelo WhatsApp</b><small>' + (mk ? 'Autorizado em ' + U.dataBR(c.marketing.em.slice(0, 10)) + '. Desligue quando quiser.' : 'Convites para voltar e novidades. Opcional.') + '</small></span>' +
        '<button type="button" class="chave-site" role="switch" aria-checked="' + mk + '" aria-labelledby="md-mk" data-md-mk><span class="chave-site__bola" aria-hidden="true"></span></button></div>' +
      '<div class="meus-dados__acoes"><button type="button" class="btn btn--linha" data-md-copiar>' + ic('i-copiar') + 'Copiar meus dados</button><button type="button" class="btn btn--linha" data-md-baixar>' + ic('i-seta-diag') + 'Baixar (.json)</button></div>' +
      '<div class="meus-dados__perigo" data-md-perigo><p><b>Excluir minha conta</b><small>Apaga nome, celular, PIN, anotações e autorizações. Cancela horários futuros e o pacote.</small></p><button type="button" class="btn btn--linha btn--p" data-md-excluir>Excluir</button></div>' +
      '</div>';
    abrirDialogo('Meus dados', html, function (corpo) {
      var form = $('[data-md-form]', corpo), nomeIn = $('[data-md-nome-in]', corpo);
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (SRV) {
          B.servidor.site.atualizar({ nome: nomeIn.value }).then(function () { toast('Nome corrigido', { sub: 'Já aparece assim nos seus horários e na barbearia.' }); atualizarConta(); abrirMeusDados(); },
            function (err) { nomeIn.parentNode.classList.add('tem-erro'); toast('Não foi possível salvar', { tipo: 'erro', sub: err.message }); });
          return;
        }
        try { B.corrigirCliente(c.id, { nome: nomeIn.value }, 'site'); toast('Nome corrigido', { sub: 'Já aparece assim nos seus horários e na barbearia.' }); atualizarConta(); abrirMeusDados(); }
        catch (err) { nomeIn.parentNode.classList.add('tem-erro'); toast('Não foi possível salvar', { tipo: 'erro', sub: err.message }); }
      });
      corpo.addEventListener('click', function (e) {
        if (e.target.closest('[data-md-editar]')) { form.hidden = false; nomeIn.focus(); nomeIn.select(); return; }
        if (e.target.closest('[data-md-cancelar]')) { form.hidden = true; return; }
        var sw = e.target.closest('[data-md-mk]');
        if (sw) {
          var on = sw.getAttribute('aria-checked') !== 'true';
          if (SRV) {
            sw.setAttribute('aria-checked', on);
            B.servidor.site.atualizar({ marketing: on }).then(function () {
              toast(on ? 'Autorização registrada' : 'Pronto, sem novidades', { sub: on ? 'Você pode desligar quando quiser.' : 'Você continua recebendo só o que for sobre os seus horários.' }); atualizarConta();
            }, function (err) { sw.setAttribute('aria-checked', !on); toast('Não foi possível salvar', { tipo: 'erro', sub: err.message }); });
            return;
          }
          B.definirMarketing(c.id, on, 'site'); sw.setAttribute('aria-checked', on);
          toast(on ? 'Autorização registrada' : 'Pronto, sem novidades', { sub: on ? 'Você pode desligar quando quiser.' : 'Você continua recebendo só o que for sobre os seus horários.' });
          atualizarConta(); return;
        }
        if (e.target.closest('[data-md-copiar]')) {
          if (SRV) B.servidor.site.pedido('acesso').catch(function () { /* registro do pedido: tenta de novo no próximo */ }); else B.registrarPedido('acesso', c.id, 'site');
          copiarTexto(dadosDoTitular(c)).then(function () { toast('Seus dados foram copiados', { sub: 'Cole onde quiser guardar. Formato JSON, legível e estruturado.' }); }, function () { toast('Não foi possível copiar', { tipo: 'erro', sub: 'Tente “Baixar (.json)”.' }); });
          return;
        }
        if (e.target.closest('[data-md-baixar]')) {
          if (SRV) B.servidor.site.pedido('portabilidade').catch(function () { /* registro do pedido: tenta de novo no próximo */ }); else B.registrarPedido('portabilidade', c.id, 'site');
          try {
            var url = URL.createObjectURL(new Blob([dadosDoTitular(c)], { type: 'application/json' })), a = doc.createElement('a');
            a.href = url; a.download = 'meus-dados-barbearia.json'; doc.body.appendChild(a); a.click(); doc.body.removeChild(a);
            setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
            toast('Arquivo gerado', { sub: 'Se o download não começar, use “Copiar meus dados”.' });
          } catch (err) { toast('Não foi possível baixar', { tipo: 'erro', sub: 'Use “Copiar meus dados”.' }); }
          return;
        }
        if (e.target.closest('[data-md-excluir]')) {
          $('[data-md-perigo]', corpo).innerHTML = '<p><b>Excluir a conta de vez?</b><small>Não dá para desfazer. Os atendimentos e pagamentos já feitos ficam registrados sem o seu nome, só pelo prazo exigido por lei.</small></p>' +
            '<div class="meus-dados__confirma"><button type="button" class="btn btn--principal btn--p" data-md-excluir-sim>Sim, excluir</button><button type="button" class="link-btn" data-md-excluir-nao>Voltar</button></div>';
          $('[data-md-excluir-sim]', corpo).focus(); return;
        }
        if (e.target.closest('[data-md-excluir-nao]')) { abrirMeusDados(); return; }
        var sim = e.target.closest('[data-md-excluir-sim]');
        if (sim && !sim.hasAttribute('aria-busy')) {
          sim.setAttribute('aria-busy', 'true');
          var a0 = B.assinaturaDoCliente(c.id);
          Pag.cancelarAssinatura({ assinaturaId: a0 && a0.servidorId, telefone: c.telefone }).then(function () {
            return SRV ? B.servidor.site.excluir() : B.anonimizarCliente(c.id, 'site');
          }).then(function () {
            encerrarSessao();
            abrirDialogo('Conta excluída', '<div class="meus-dados"><p class="dialogo__lead">Pronto. Apagamos seu nome, celular, PIN, anotações e autorizações, e cancelamos horários futuros e o pacote.</p><p class="dialogo__nota">Se quiser voltar, é só agendar de novo.</p><button type="button" class="btn btn--principal btn--bloco" data-dialogo-fechar data-foco-inicial>Fechar</button></div>');
          }, function (err) { sim.removeAttribute('aria-busy'); toast('Não foi possível excluir agora', { tipo: 'erro', sub: err.message }); });
        }
      });
    });
  }

  /* ---------- Banco ligado: catálogo vindo do banco e conta guardada ---------- */
  var chaveCatalogo = '';
  function atualizarCatalogo() {
    var aj = B.dados().ajustes, novos = B.servicos(true), eq = B.equipe(true);
    var chave = JSON.stringify([novos, eq.map(function (m) { return [m.id, m.nome, m.rotulo, m.ativo]; }), aj, B.planos(true)]);
    if (chave === chaveCatalogo) return;
    chaveCatalogo = chave;
    C.horarios = aj.horarios; C.intervaloAgenda = aj.intervalo; C.diasAgendaveis = aj.diasAgendaveis; C.antecedenciaMinima = aj.antecedencia;
    INTERVALO = C.intervaloAgenda || 30; MAX_DIAS = C.diasAgendaveis || 45;
    SERVICOS.length = 0; Array.prototype.push.apply(SERVICOS, novos);
    var porId = {}; EQUIPE.forEach(function (m) { porId[m.id] = m; });
    EQUIPE.length = 0;
    eq.forEach(function (m) {
      var cfg = (C.equipe || []).filter(function (x) { return x.id === m.id; })[0] || {}, antes = porId[m.id] || {};
      EQUIPE.push({ id: m.id, nome: m.nome, rotulo: m.rotulo || cfg.rotulo, foto: m.foto || cfg.foto || antes.foto, retrato: cfg.retrato || antes.retrato || '', instagram: cfg.instagram || antes.instagram });
    });
    if (S.servico && !servico(S.servico)) S.servico = '';
    if (S.prof && !membro(S.prof)) S.prof = '';
    renderServicos(); pintarNotaServicos(); pintarPolitica(); preencherHorarios(); atualizarStatus();
    if (selServico) selServico.opcoes(opcoesServico());
    if ($('[data-profissionais]')) renderProfissionais();
    planosChave = ''; renderPlanos(); renderPagamento();
  }
  function iniciarComServidor() {
    chaveCatalogo = '';
    B.servidor.site.iniciar().then(null, function (err) { toast('Agenda fora do ar', { tipo: 'erro', sub: err.codigo === 'rede' ? 'Sem conexão com o servidor. Confira a internet e recarregue a página.' : 'Tente de novo em instantes.' }); });
    var ses = lerCliente();
    if (ses && ses.token) {
      B.servidor.site.retomar(ses.token).then(function () { atualizarConta(); }, function (err) { if (err.codigo === 'sessao') { esquecerCliente(); atualizarConta(); } });
    } else if (ses) esquecerCliente();
  }

  /* ---------- Início ---------- */
  preencherConfig();
  atualizarStatus(); setInterval(atualizarStatus, 60000);
  preencherHorarios();
  iniciarPalavras();
  iniciarServicos();
  renderAvaliacoes();
  renderComodidades();
  pintarPolitica();
  renderPlanos();
  iniciarEquipe();
  iniciarTrabalhos();
  iniciarEspaco();
  iniciarAgenda();
  if (Pag) tratarRetornoPagamento();
  if (SRV) iniciarComServidor();
  iniciarTopo();
  iniciarMovimento();
  iniciarPortal();
  iniciarParticulas();
  dadosEstruturados();
  avisarPendencias();
})();
