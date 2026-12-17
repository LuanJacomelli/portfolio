/* ==========================================================================
   Camada de pagamento do site.
   - modo "simulacao" (padrão): nada sai do navegador; serve para a demonstração.
   - modo "mercadopago": fala com as funções do servidor (pasta servidor/), que
     criam o Pix, o pagamento com cartão (Checkout Pro) e as assinaturas no
     Mercado Pago. Nenhuma credencial fica no site.
   Configure em assets/js/config.js > pagamentos.
   ========================================================================== */
(function () {
  'use strict';
  var C = window.SITE || {}, cfg = C.pagamentos || {};
  var servidor = String(cfg.servidor || '').replace(/\/$/, '');
  var real = cfg.modo === 'mercadopago' && !!servidor;
  var CHAVE_PENDENTE = 'bv-pag-pendente';
  var simulados = {};

  function erro(mensagem, codigo) { var e = new Error(mensagem); e.codigo = codigo || 'erro'; return e; }
  function chamar(rota, corpo) {
    var init = corpo ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) } : { method: 'GET' };
    return fetch(servidor + '/' + rota, init).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) throw erro(d.mensagem || 'Não foi possível falar com o pagamento agora. Tente de novo.', d.erro);
        return d;
      });
    }, function () { throw erro('Sem conexão com o pagamento. Confira a internet e tente de novo.', 'rede'); });
  }

  /* Sessão de pagamento simulada, com o mesmo formato da real. */
  function sessaoSimulada(forma, extra) {
    var id = 'sim-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), s = { id: id, simulado: true, forma: forma, pix: null, checkoutUrl: null };
    simulados[id] = 'pendente';
    if (forma === 'pix') s.pix = { copiaECola: 'SIMULACAO-PIX-' + id.slice(4).toUpperCase(), qrBase64: '', expiraEm: new Date(Date.now() + 15 * 60000).toISOString() };
    Object.keys(extra || {}).forEach(function (k) { s[k] = extra[k]; });
    return Promise.resolve(s);
  }
  /* Defesa extra: mesmo vindo do nosso servidor, o site só segue para páginas
     https do Mercado Pago e só mostra como QR uma imagem PNG em base64. */
  var DOMINIOS_PAGAMENTO = ['mercadopago.com.br', 'mercadopago.com', 'mpago.la'];
  function urlPagamentoSegura(u) {
    if (typeof u !== 'string' || u.length > 2048) return null;
    try {
      var x = new URL(u);
      if (x.protocol !== 'https:' || x.username || x.password) return null;
      var h = x.hostname.toLowerCase();
      return DOMINIOS_PAGAMENTO.some(function (d) { return h === d || h.slice(-(d.length + 1)) === '.' + d; }) ? x.href : null;
    } catch (e) { return null; }
  }
  function pixSeguro(p) {
    if (!p || typeof p !== 'object') return null;
    var qr = typeof p.qrBase64 === 'string' && p.qrBase64.length < 200000 && /^[A-Za-z0-9+/]+={0,2}$/.test(p.qrBase64) ? p.qrBase64 : '';
    var cc = typeof p.copiaECola === 'string' && p.copiaECola.length <= 1000 ? p.copiaECola : '';
    return { qrBase64: qr, copiaECola: cc, expiraEm: typeof p.expiraEm === 'string' ? p.expiraEm : null };
  }
  function sessaoReal(r, extra) {
    var url = r.checkoutUrl ? urlPagamentoSegura(r.checkoutUrl) : null;
    if (r.checkoutUrl && !url) throw erro('O link de pagamento recebido não é do Mercado Pago. Por segurança, não vamos abrir. Avise a barbearia.', 'link_invalido');
    var s = { id: r.pagamentoId || r.assinaturaId, simulado: false, forma: r.forma, pix: pixSeguro(r.pix), checkoutUrl: url, assinaturaId: r.assinaturaId || null, reservaId: r.reservaId || null };
    Object.keys(extra || {}).forEach(function (k) { s[k] = extra[k]; });
    return s;
  }

  var api = {
    real: real,
    urlSegura: urlPagamentoSegura,
    empresa: cfg.empresa || '',

    /** O Pix pelo servidor e a assinatura pedem e-mail do pagador (exigência do Mercado Pago). */
    precisaEmail: function (forma, tipo) { return real && (tipo === 'assinatura' || forma === 'pix'); },

    /** d: { servicoId, profissionalId, data: "AAAA-MM-DD", hora, nome, telefone, email, forma } */
    pagarHorario: function (d) {
      if (!real) return sessaoSimulada(d.forma);
      return chamar('pagamento-criar', d).then(function (r) { return sessaoReal(r); });
    },
    /** d: { planoId, nome, telefone, email, forma } */
    assinar: function (d) {
      if (!real) return sessaoSimulada(d.forma, { assinaturaId: null });
      return chamar('assinatura-criar', d).then(function (r) { return sessaoReal(r); });
    },
    /** d: { assinaturaId, telefone } */
    pagarMensalidade: function (d) {
      if (!real || !d.assinaturaId) return sessaoSimulada('pix');
      return chamar('mensalidade-pix', d).then(function (r) { return sessaoReal(r); });
    },
    cancelarAssinatura: function (d) {
      if (!real || !d.assinaturaId) return Promise.resolve({ status: 'cancelada' });
      return chamar('assinatura-cancelar', d);
    },

    status: function (id) {
      if (simulados[id]) return Promise.resolve(simulados[id]);
      return chamar('pagamento-status?id=' + encodeURIComponent(id)).then(function (r) { return r.status; });
    },
    /** Só na simulação: muda o status para a tela seguir como se o banco tivesse respondido. */
    simular: function (id, status) { if (simulados[id]) simulados[id] = status; },
    /** Consulta o status até sair de "pendente" e avisa. Devolve uma função para parar. */
    acompanhar: function (id, aoMudar, intervalo) {
      var parado = false, t = 0, passo = intervalo || (simulados[id] ? 250 : 4000);
      function rodar() {
        api.status(id).then(function (st) {
          if (parado) return;
          if (st === 'pendente') { t = setTimeout(rodar, passo); return; }
          parado = true; aoMudar(st);
        }, function () { if (!parado) t = setTimeout(rodar, passo * 2); });
      }
      rodar();
      return function () { parado = true; clearTimeout(t); };
    },

    /** Guarda o necessário para concluir depois que o cliente volta do Checkout Pro. */
    guardarPendente: function (dados) { try { sessionStorage.setItem(CHAVE_PENDENTE, JSON.stringify(dados)); } catch (e) { /* sem armazenamento */ } },
    /** Lê o retorno do Mercado Pago (?pagamento=retorno&ref=... ou ?assinatura=retorno&ref=...) e limpa o endereço. */
    lerRetorno: function () {
      var q = new URLSearchParams(location.search), tipo = q.get('pagamento') ? 'horario' : q.get('assinatura') ? 'assinatura' : null;
      if (!tipo) return null;
      var pendente = null;
      try { pendente = JSON.parse(sessionStorage.getItem(CHAVE_PENDENTE) || 'null'); sessionStorage.removeItem(CHAVE_PENDENTE); } catch (e) { pendente = null; }
      try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* segue */ }
      return { tipo: tipo, ref: q.get('ref') || '', pendente: pendente };
    }
  };
  window.BVPag = api;
})();
