/* ==========================================================================
   Barbearia Vitor Sousa — painel administrativo
   Hoje, Agenda (dia, semana e mês), Clientes, Relatórios, Folgas e bloqueios
   e Ajustes. Usa os dados de assets/js/dados.js e os componentes de
   assets/js/painel-ui.js.
   ========================================================================== */
(function () {
  'use strict';

  var P = window.PNUI, B = window.BV, U = B.util, C = window.SITE || {};
  var doc = document, root = doc.documentElement;
  var $ = P.$, $$ = P.$$, esc = P.esc, ic = P.ic, cap = P.cap;
  var ICONES = { tesoura: 'i-tesoura', navalha: 'i-navalha', combo: 'i-combo', sobrancelha: 'i-sobrancelha', pigmento: 'i-pigmento', gota: 'i-gota', maquina: 'i-maquina', onda: 'i-onda', pinca: 'i-pinca', brilho: 'i-brilho' };
  var ICONE_PAG = { pix: 'i-qr', cartao: 'i-cartao', dinheiro: 'i-dinheiro', assinatura: 'i-clube' };
  var PX = 2; // pixels por minuto na grade da agenda

  /* ==========================================================================
     Utilidades
     ========================================================================== */
  function D() { return B.dados(); }
  function logo(cls) { return '<svg class="logo' + (cls ? ' ' + cls : '') + '" viewBox="0 0 1860 2850" aria-hidden="true"><use href="#i-logo"/></svg>'; }
  function icServ(s) { return ICONES[(s || {}).icone] || 'i-tesoura'; }
  function num(v) { return (+v || 0).toLocaleString('pt-BR'); }
  function pct(v) { return Math.round((v || 0) * 100) + '%'; }
  function moeda(v) { return U.moeda(Math.round((v || 0) * 100) / 100); }
  function moedaCurta(v) { return v >= 1000 ? 'R$ ' + (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil' : 'R$ ' + Math.round(v); }
  /* Atendimento pela assinatura não soma o preço do serviço: a receita entra pela mensalidade. */
  function soma(lista) { var t = 0; lista.forEach(function (a) { t += B.valorServicos(a); }); return Math.round(t * 100) / 100; }
  /* Divide o que foi pago pelos serviços: a parte paga pelo site e o restante, na forma escolhida ao fechar a comanda. */
  function partesPagamento(a) {
    var v = B.valorServicos(a), site = a.pagoSite ? Math.min(+a.pagoSite.valor || 0, v) : 0, l = [];
    if (site) l.push({ forma: a.pagoSite.forma, valor: site });
    if (v - site > 0.004) l.push({ forma: a.pagamento || '', valor: Math.round((v - site) * 100) / 100 });
    return l;
  }
  function somaVendas(lista) { var t = 0; lista.forEach(function (v) { t += +v.total || 0; }); return t; }
  function unidades(lista) { var t = 0; lista.forEach(function (v) { v.itens.forEach(function (x) { t += x.qtd; }); }); return t; }
  function vendasEm(de, ate, prof) { return D().vendas.filter(function (v) { return v.data >= de && v.data <= ate && (!prof || v.prof === prof); }); }
  function descreverItens(v) { return v.itens.map(function (x) { return (x.qtd > 1 ? x.qtd + '× ' : '') + x.nome; }).join(', '); }
  function fimMin(a) { return U.paraMin(a.inicio) + a.duracao; }
  function fimHora(a) { return U.paraHora(fimMin(a)); }
  function porHora(a, b) { return a.data === b.data ? (a.inicio < b.inicio ? -1 : a.inicio > b.inicio ? 1 : 0) : (a.data < b.data ? -1 : 1); }
  function iniciais(nome) { var p = String(nome || '?').trim().split(/\s+/); return ((p[0] || '?').charAt(0) + (p.length > 1 ? p[p.length - 1].charAt(0) : '')).toUpperCase(); }
  function primeiroNome(nome) { return String(nome || '').trim().split(/\s+/)[0]; }
  function avCli(c, cls) { return '<span class="pn-av' + (cls ? ' ' + cls : '') + '" aria-hidden="true">' + esc(iniciais(c ? c.nome : '?')) + '</span>'; }
  function avMembro(m, cls) { return '<span class="pn-av pn-av--foto' + (cls ? ' ' + cls : '') + '" aria-hidden="true">' + (m && m.foto ? '<img src="' + esc(m.foto) + '" alt="" width="40" height="40" loading="lazy">' : logo()) + '</span>'; }
  function nomeMembro(id) { var m = B.membro(id); return m ? m.nome : '—'; }
  function nomeCli(id) { var c = B.cliente(id); return c ? c.nome : 'Cliente removido'; }
  function nomeServ(id) { var s = B.servico(id); return s ? s.nome : '—'; }
  function moda(lista) { var c = {}, melhor = null, n = 0; lista.forEach(function (v) { c[v] = (c[v] || 0) + 1; if (c[v] > n) { n = c[v]; melhor = v; } }); return melhor; }
  function quando(iso) {
    var d = U.difDias(U.hojeIso(), iso);
    if (d === 0) return 'hoje'; if (d === 1) return 'amanhã'; if (d === -1) return 'ontem';
    if (d < 0) return 'há ' + (-d) + ' dias';
    if (d < 7) return P.DIAS[U.diaSemana(iso)].replace('-feira', '');
    return 'em ' + d + ' dias';
  }
  function curtaHora(a) { return P.curta(a.data) + ' às ' + a.inicio; }
  function vazio(icone, titulo, texto, acao) {
    return '<div class="pn-vazio">' + '<span class="pn-vazio__ic">' + ic(icone) + '</span><p class="pn-vazio__titulo">' + esc(titulo) + '</p>' + (texto ? '<p class="pn-vazio__texto">' + esc(texto) + '</p>' : '') + (acao || '') + '</div>';
  }
  function tag(st) { return '<span class="pn-tag pn-tag--' + st + '"><span class="pn-st" aria-hidden="true"></span>' + B.STATUS[st] + '</span>'; }
  function linkWhats(tel, msg) { var d = U.soDigitos(tel); return d.length >= 10 ? 'https://wa.me/55' + d + (msg ? '?text=' + encodeURIComponent(msg) : '') : null; }
  function msgLembrete(a) {
    var c = B.cliente(a.cliente) || {}, d = U.deIso(a.data), dia = U.difDias(U.hojeIso(), a.data) === 0 ? 'hoje' : U.difDias(U.hojeIso(), a.data) === 1 ? 'amanhã' : P.DIAS[d.getDay()] + ' (' + U.dataBR(a.data) + ')';
    return 'Olá, ' + primeiroNome(c.nome) + '! Passando para lembrar do seu horário na ' + (C.nome || 'barbearia') + ': ' + nomeServ(a.servico) + ' com ' + nomeMembro(a.prof) + ', ' + dia + ' às ' + a.inicio + '. Até lá!';
  }
  function msgVolta(c) { return 'Olá, ' + primeiroNome(c.nome) + '! Faz um tempinho que você não aparece na ' + (C.nome || 'barbearia') + '. Que tal agendar o próximo corte? É só responder por aqui.'; }

  /* ==========================================================================
     Estado
     ========================================================================== */
  /* Sessão da equipe: "manter conectado" guarda por 30 dias neste aparelho; sem isso, só até fechar o navegador. */
  var CHAVE_EQUIPE = 'bv-equipe', DIAS_CONECTADO = 30, memEquipe = null, tentativasPin = {}, bloqueioPin = {};
  /* Com o banco ligado (Fase 1), guarda também o token da sessão: o PIN é conferido no servidor. */
  function lerSessaoCompleta() {
    var bruto = null;
    try { bruto = localStorage.getItem(CHAVE_EQUIPE) || sessionStorage.getItem(CHAVE_EQUIPE); } catch (e) { /* sem armazenamento */ }
    if (!bruto) return memEquipe;
    try { var s = JSON.parse(bruto); return s.ate && Date.now() > s.ate ? null : s; } catch (e) { return null; }
  }
  function lerSessaoEquipe() { var s = lerSessaoCompleta(); return s ? s.id : null; }
  function gravarSessaoEquipe(id, manter, token) {
    var s = id ? { id: id, token: token || undefined, ate: manter ? Date.now() + DIAS_CONECTADO * 864e5 : null } : null;
    memEquipe = s;
    try {
      localStorage.removeItem(CHAVE_EQUIPE); sessionStorage.removeItem(CHAVE_EQUIPE);
      if (s) (manter ? localStorage : sessionStorage).setItem(CHAVE_EQUIPE, JSON.stringify(s));
    } catch (e) { /* fica só nesta visita */ }
  }
  var SRV = !!(B.servidor && B.servidor.ativo);
  var perfilId = SRV ? null : lerSessaoEquipe();
  /* Só vale quem tem PIN criado: se o PIN for redefinido, a pessoa volta para a entrada. */
  function perfil() { var m = perfilId ? B.membro(perfilId) : null; return m && m.pinEquipe && (m.perfil !== 'recepcao' || m.ativo) ? m : null; }
  function eDono() { var p = perfil(); return !!(p && p.dono); }
  /* Administrador: acesso a tudo (ajustes, relatórios, contador). Todos da equipe começam assim. */
  function eAdmin() { var p = perfil(); return !!(p && p.admin !== false); }
  /* Cada um abre na própria agenda; o administrador pode trocar para a barbearia toda. */
  /* Recepção: agenda de todos, clientes, lembretes, vendas e estoque. Não vê valores de faturamento,
     relatórios, assinaturas, folgas nem Ajustes, e não exporta nem exclui dados de clientes. */
  function eRecepcao() { var p = perfil(); return !!(p && p.perfil === 'recepcao'); }
  /* Permissões editáveis em Ajustes > Equipe (administrador pode tudo). */
  function pode(chave) { var p = perfil(); return !!p && (eAdmin() || !!B.permissoes(p)[chave]); }
  var ROTA_PERM = { relatorios: 'relatorios', assinaturas: 'assinaturas', folgas: 'folgas', estoque: 'estoque' };
  function podeRota(r) { if (r === 'ajustes') return eAdmin(); return !ROTA_PERM[r] || pode(ROTA_PERM[r]); }
  function veValores() { return pode('valores'); }
  function podeEstoque() { return pode('estoqueEntrada'); }
  function veTodos() { return eAdmin() || pode('agendaToda'); }
  function semPermissao() { P.toast('Sem permissão para isso', { tipo: 'erro', sub: 'Peça a um administrador para liberar em Ajustes > Equipe.' }); }
  function rotuloPerfil(m) { return m.perfil === 'recepcao' ? 'Recepção' : m.dono ? 'Dono · administrador' : m.admin !== false ? 'Administrador' : 'Barbeiro'; }
  function escopo() { if (!perfilId || eRecepcao()) return null; if (!veTodos()) return perfilId; return E.visao === 'minha' ? perfilId : null; }
  function noEscopo(a) { var e = escopo(); return !e || a.prof === e; }

  var E = {
    rota: 'hoje', visao: 'minha',
    agenda: { vista: 'dia', data: U.hojeIso(), profs: null, cancelados: false },
    clientes: { busca: '', filtro: 'todos', ordem: 'visitas', limite: 30 },
    rel: { periodo: '30d', prof: '', tabela: false },
    folgas: { mes: U.hojeIso().slice(0, 8) + '01', de: null, ate: null, quem: null, diaInteiro: true, inicio: '09:00', fim: '12:00', motivo: 'folga', obs: '', cancelar: false },
    ajustes: { aba: 'servicos' }
  };
  var pausarRender = false;

  var ROTAS = {
    hoje: { titulo: 'Hoje', icone: 'i-casa' },
    agenda: { titulo: 'Agenda', icone: 'i-calendario' },
    clientes: { titulo: 'Clientes', icone: 'i-clientes' },
    relatorios: { titulo: 'Relatórios', icone: 'i-grafico' },
    estoque: { titulo: 'Estoque', icone: 'i-sacola' },
    assinaturas: { titulo: 'Pacotes', icone: 'i-clube' },
    folgas: { titulo: 'Folgas e bloqueios', icone: 'i-folga' },
    ajustes: { titulo: 'Ajustes', icone: 'i-ajustes' }
  };

  /* ==========================================================================
     Cálculos
     ========================================================================== */
  function ocupacao(dia, prof) {
    var f = B.faixa(dia); if (!f || B.bloqueioCasa(dia)) return { ocupado: 0, total: 0 };
    var profs = prof ? [prof] : B.equipe(true).map(function (m) { return m.id; }), total = 0, ocup = 0;
    profs.forEach(function (p) {
      var mins = f[1] - f[0];
      B.bloqueiosDoDia(dia, p).forEach(function (b) {
        mins -= b.inicio ? Math.max(0, Math.min(f[1], U.paraMin(b.fim)) - Math.max(f[0], U.paraMin(b.inicio))) : (f[1] - f[0]);
      });
      total += Math.max(0, mins);
    });
    B.porData(dia).forEach(function (a) { if (a.status !== 'cancelado' && profs.indexOf(a.prof) > -1) ocup += a.duracao; });
    return { ocupado: ocup, total: total };
  }
  function novosSite() { return D().agendamentos.filter(function (a) { return noEscopo(a) && !a.visto && (a.status !== 'cancelado' || a.canceladoPor === 'cliente'); }).sort(function (a, b) { return (a.canceladoEm || a.criadoEm) < (b.canceladoEm || b.criadoEm) ? 1 : -1; }); }
  function seloNovo(a) { return a.status === 'cancelado' ? '<em class="pn-novo pn-novo--canc">Cancelou</em>' : '<em class="pn-novo">Novo</em>' + (a.semPin ? '<em class="pn-novo pn-novo--sempin" data-dica="O celular já tinha PIN e o cliente agendou sem ele">Sem PIN</em>' : '') + (a.assinatura ? '<em class="pn-novo pn-novo--pago">Pacote</em>' : a.pagoSite ? '<em class="pn-novo pn-novo--pago" data-dica="Pago pelo site com ' + (a.pagoSite.forma === 'pix' ? 'Pix' : 'cartão') + '">Pago</em>' : ''); }
  function proximoDiaAberto(apos) { var d = apos; for (var i = 0; i < 14; i++) { d = U.somaDias(d, 1); if (B.faixa(d) && !B.bloqueioCasa(d)) return d; } return null; }
  function horaCurta(iso) { var d = new Date(iso); return U.pad(d.getDate()) + '/' + U.pad(d.getMonth() + 1) + ' às ' + U.pad(d.getHours()) + ':' + U.pad(d.getMinutes()); }
  function semBaixa() {
    var h = U.hojeIso(), agora = U.agoraMin(), lim = U.somaDias(h, -30);
    return D().agendamentos.filter(function (a) { return noEscopo(a) && a.status === 'agendado' && a.data >= lim && (a.data < h || (a.data === h && fimMin(a) <= agora)); }).sort(porHora);
  }
  function horarioTexto(dia) {
    var f = B.faixa(dia), bc = B.bloqueioCasa(dia);
    if (bc) return 'Fechado hoje · ' + (bc.motivo === 'feriado' ? 'feriado' + (bc.obs ? ' (' + bc.obs + ')' : '') : (B.MOTIVOS[bc.motivo] || '').toLowerCase());
    if (!f) return 'Fechado hoje';
    var m = U.agoraMin();
    if (m < f[0]) return 'Abre às ' + U.paraHora(f[0]);
    if (m < f[1]) return 'Aberto até ' + U.paraHora(f[1]);
    return 'Encerrado às ' + U.paraHora(f[1]);
  }

  /* Primeiro agendamento de cada cliente (para saber quem é novo) */
  function primeirasVisitas() {
    var m = {};
    D().agendamentos.forEach(function (a) { if (a.status === 'cancelado') return; if (!m[a.cliente] || a.data < m[a.cliente]) m[a.cliente] = a.data; });
    return m;
  }

  function periodo(chave) {
    var h = U.hojeIso(), de, ate = h, ant, rot;
    function mesDe(iso, delta) { var d = U.deIso(iso.slice(0, 8) + '01'); d.setMonth(d.getMonth() + delta); return U.iso(d); }
    function ultimoDia(iso) { var d = U.deIso(iso); d.setMonth(d.getMonth() + 1); d.setDate(0); return U.iso(d); }
    if (chave === '7d' || chave === '30d' || chave === '90d') {
      var n = parseInt(chave, 10); de = U.somaDias(h, -(n - 1));
      ant = { de: U.somaDias(de, -n), ate: U.somaDias(de, -1) };
      rot = 'Últimos ' + n + ' dias'; return { de: de, ate: ate, ant: ant, rot: rot, comp: n + ' dias anteriores' };
    }
    if (chave === 'mes') {
      de = h.slice(0, 8) + '01';
      var pm = mesDe(h, -1), dia = Math.min(+h.slice(8), +ultimoDia(pm).slice(8));
      return { de: de, ate: h, ant: { de: pm, ate: pm.slice(0, 8) + U.pad(dia) }, rot: cap(P.MESES[U.deIso(h).getMonth()]) + ' até hoje', comp: 'mesmo período do mês passado' };
    }
    // Quinzena: 1 a 15 e 16 ao fim do mês (como a barbearia fecha as comissões).
    function quinzena(iso) { var d = +iso.slice(8); return d <= 15 ? { de: iso.slice(0, 8) + '01', ate: iso.slice(0, 8) + '15', n: 1 } : { de: iso.slice(0, 8) + '16', ate: ultimoDia(iso), n: 2 }; }
    function rotQ(q) { return q.n + 'ª quinzena de ' + P.MESES[U.deIso(q.de).getMonth()]; }
    if (chave === 'quinzena' || chave === 'quinzenapassada') {
      var q = quinzena(h), qa = quinzena(U.somaDias(q.de, -1));
      if (chave === 'quinzena') return { de: q.de, ate: h < q.ate ? h : q.ate, ant: { de: qa.de, ate: qa.ate }, rot: cap(rotQ(q)) + (h < q.ate ? ' até hoje' : ''), comp: 'quinzena anterior' };
      var qaa = quinzena(U.somaDias(qa.de, -1));
      return { de: qa.de, ate: qa.ate, ant: { de: qaa.de, ate: qaa.ate }, rot: cap(rotQ(qa)), comp: 'quinzena anterior' };
    }
    if (chave === 'periodo' && E.rel.de && E.rel.ate) {
      var dias = U.difDias(E.rel.de, E.rel.ate) + 1;
      return { de: E.rel.de, ate: E.rel.ate, ant: { de: U.somaDias(E.rel.de, -dias), ate: U.somaDias(E.rel.de, -1) }, rot: U.dataBR(E.rel.de).slice(0, 5) + ' a ' + U.dataBR(E.rel.ate).slice(0, 5), comp: dias + (dias === 1 ? ' dia anterior' : ' dias anteriores') };
    }
    var m1 = mesDe(h, -1), m0 = mesDe(h, -2);
    return { de: m1, ate: ultimoDia(m1), ant: { de: m0, ate: ultimoDia(m0) }, rot: cap(P.MESES[U.deIso(m1).getMonth()]), comp: 'mês anterior' };
  }
  var OPCOES_PERIODO = [
    { valor: '7d', texto: 'Últimos 7 dias' }, { valor: '30d', texto: 'Últimos 30 dias' }, { valor: '90d', texto: 'Últimos 90 dias' },
    { valor: 'quinzena', texto: 'Esta quinzena' }, { valor: 'quinzenapassada', texto: 'Quinzena passada' },
    { valor: 'mes', texto: 'Este mês' }, { valor: 'mespassado', texto: 'Mês passado' }, { valor: 'periodo', texto: 'Escolher datas…' }
  ];
  function metricas(de, ate, prof, primeiras) {
    var lista = D().agendamentos.filter(function (a) { return a.data >= de && a.data <= ate && (!prof || a.prof === prof); });
    var conc = lista.filter(function (a) { return a.status === 'concluido'; });
    var fat = soma(conc), n = conc.length, faltas = lista.filter(function (a) { return a.status === 'faltou'; }).length;
    var cli = {}, novos = 0; conc.forEach(function (a) { cli[a.cliente] = 1; });
    Object.keys(cli).forEach(function (id) { if (primeiras[id] >= de && primeiras[id] <= ate) novos++; });
    var site = lista.filter(function (a) { return a.origem === 'site'; }).length;
    var vendas = vendasEm(de, ate, prof), fatProd = somaVendas(vendas);
    var cobs = prof ? [] : B.cobrancasEm(de, ate), fatAss = 0; cobs.forEach(function (x) { fatAss += x.cb.valor || 0; });
    var nPag = conc.filter(function (a) { return B.valorServicos(a) > 0; }).length;
    return {
      lista: lista, conc: conc, fatServ: fat, fatProd: fatProd, fatAss: fatAss, cobs: cobs, vendas: vendas, unid: unidades(vendas), fat: fat + fatProd + fatAss, n: n, ticket: nPag ? fat / nPag : 0, faltas: faltas, taxaFaltas: (n + faltas) ? faltas / (n + faltas) : 0,
      canc: lista.filter(function (a) { return a.status === 'cancelado'; }).length, clientes: Object.keys(cli).length, novos: novos,
      site: site, total: lista.length, pctSite: lista.length ? site / lista.length : 0
    };
  }

  function statsClientes() {
    var porCli = {}, porVenda = {}, h = U.hojeIso(), e = escopo();
    D().agendamentos.forEach(function (a) { if (e && a.prof !== e) return; (porCli[a.cliente] = porCli[a.cliente] || []).push(a); });
    D().vendas.forEach(function (v) { if (!v.cliente || (e && v.prof !== e)) return; (porVenda[v.cliente] = porVenda[v.cliente] || []).push(v); });
    return D().clientes.filter(function (c) { return !c.anonimizado && (!e || porCli[c.id]); }).map(function (c) { return statCliente(c, (porCli[c.id] || []).slice().sort(porHora), h, porVenda[c.id] || []); });
  }
  function statCliente(c, ags, h, compras) {
    h = h || U.hojeIso();
    if (!ags) { ags = D().agendamentos.filter(function (a) { return a.cliente === c.id && noEscopo(a); }).sort(porHora); }
    if (!compras) { var e = escopo(); compras = D().vendas.filter(function (v) { return v.cliente === c.id && (!e || v.prof === e); }); }
    compras = compras.slice().sort(function (a, b) { return a.criadoEm < b.criadoEm ? 1 : -1; });
    var conc = ags.filter(function (a) { return a.status === 'concluido'; }), visitas = conc.length;
    var ultima = visitas ? conc[visitas - 1].data : null;
    var proxima = ags.filter(function (a) { return a.status === 'agendado' && a.data >= h; })[0] || null;
    var ciclo = visitas >= 2 ? Math.max(1, Math.round(U.difDias(conc[0].data, ultima) / (visitas - 1))) : null;
    var diasSem = ultima ? U.difDias(ultima, h) : null;
    return {
      c: c, ags: ags, visitas: visitas, gastoServ: soma(conc), gastoProd: somaVendas(compras), compras: compras, gasto: soma(conc) + somaVendas(compras), faltas: ags.filter(function (a) { return a.status === 'faltou'; }).length,
      ultima: ultima, proxima: proxima, primeira: ags.length ? ags[0].data : c.criadoEm, ciclo: ciclo, diasSem: diasSem,
      profFav: moda(conc.map(function (a) { return a.prof; })), servFav: moda(conc.map(function (a) { return a.servico; })),
      agendados: ags.filter(function (a) { return a.status !== 'cancelado'; }).length,
      sumido: visitas >= 2 && !proxima && diasSem > Math.max(35, (ciclo || 30) * 1.6)
    };
  }

  /* ==========================================================================
     Estrutura: navegação, cabeçalho, render
     ========================================================================== */
  var conteudo = $('[data-conteudo]');

  function subtitulo() {
    var h = U.hojeIso();
    if (E.rota === 'hoje') return cap(P.extenso(h)) + ' · ' + horarioTexto(h);
    if (E.rota === 'agenda') return E.agenda.vista === 'mes' ? cap(P.MESES[U.deIso(E.agenda.data).getMonth()]) + ' de ' + E.agenda.data.slice(0, 4) : cap(P.extenso(E.agenda.data));
    if (E.rota === 'clientes') return (escopo() ? 'Quem já cortou com você' : 'Quem já passou pela cadeira') + ' · histórico e retorno';
    if (E.rota === 'relatorios') { var p = periodo(E.rel.periodo); return p.rot + ' · ' + U.dataBR(p.de) + ' a ' + U.dataBR(p.ate); }
    if (E.rota === 'folgas') return 'Feriados, folgas, férias e horários sem atendimento';
    if (E.rota === 'estoque') return 'Quantidade de cada produto, entradas de mercadoria e contagem';
    if (E.rota === 'assinaturas') return 'Pacotes mensais · clientes e cobranças';
    return 'Serviços, preços, equipe e horário de funcionamento';
  }

  function render(trocouRota) {
    if (!perfil()) return;
    if (!podeRota(E.rota)) { E.rota = 'hoje'; try { history.replaceState(null, '', '#hoje'); } catch (e) { /* segue */ } }
    var r = ROTAS[E.rota];
    $('[data-titulo]').textContent = r.titulo;
    $('[data-subtitulo]').textContent = subtitulo();
    doc.title = r.titulo + ' · Painel · ' + (C.nome || 'Barbearia');
    $$('[data-rota]').forEach(function (a) { var on = a.getAttribute('data-rota') === E.rota; on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
    var focoAntes = doc.activeElement && conteudo.contains(doc.activeElement) ? doc.activeElement.getAttribute('data-foco') : null;
    var v = VIEWS[E.rota]();
    conteudo.innerHTML = v.html;
    if (v.montar) v.montar(conteudo);
    P.ligarSegs(conteudo);
    if (trocouRota) { conteudo.classList.remove('entra'); void conteudo.offsetWidth; conteudo.classList.add('entra'); }
    if (focoAntes) { var f = $('[data-foco="' + focoAntes + '"]', conteudo); if (f) f.focus({ preventScroll: true }); }
    atualizarSelos();
  }

  function atualizarSelos() {
    var n = novosSite().length;
    $$('[data-selo-novos]').forEach(function (s) { s.textContent = n > 9 ? '9+' : n; s.hidden = !n; });
    var sino = $('[data-sino]'); if (sino) sino.setAttribute('aria-label', n ? n + (n === 1 ? ' agendamento novo pelo site' : ' agendamentos novos pelo site') : 'Sem agendamentos novos');
    $$('[data-so-dono]').forEach(function (el) { el.hidden = !eAdmin(); });
    $$('.pn-nav [data-rota], .pn-abas [data-rota]').forEach(function (a) { a.hidden = !podeRota(a.getAttribute('data-rota')); });
    var abaEst = $('.pn-abas [data-rota="estoque"]'); if (abaEst) abaEst.hidden = podeRota('relatorios') || !podeRota('estoque');
    var sem = B.PERMISSOES.filter(function (x) { return !pode(x.id); }).map(function (x) { return x.id; });
    if (perfil()) root.setAttribute('data-sem', sem.join(' ')); else root.removeAttribute('data-sem');
    var ne = podeEstoque() ? produtosEmAlerta().length : 0;
    $$('[data-selo-estoque]').forEach(function (s) { s.textContent = ne > 9 ? '9+' : ne; s.hidden = !ne; s.setAttribute('aria-label', ne + (ne === 1 ? ' produto acabando' : ' produtos acabando')); });
    var na = B.assinaturas().filter(function (s) { return !s.visto; }).length;
    $$('[data-selo-ass]').forEach(function (s) { s.textContent = na > 9 ? '9+' : na; s.hidden = !na; });
    var dm = $('[data-demo]'); if (dm) dm.hidden = !D().demo;
  }

  function irPara(rota) { if (location.hash !== '#' + rota) location.hash = rota; else { E.rota = rota; render(true); } }
  function lerRota() { var r = location.hash.replace('#', ''); return ROTAS[r] ? r : 'hoje'; }
  window.addEventListener('hashchange', function () {
    E.rota = lerRota(); P.fecharPop(false); render(true);
    var principal = $('.pn-principal'); if (principal) window.scrollTo({ top: 0, behavior: 'auto' });
  });

  /* Barra que deixa claro de quem é a agenda na tela e troca para a barbearia toda */
  function barraVisao() {
    var p = perfil(); if (!p) return '';
    var html = '<div class="pn-visao">' + avMembro(p, 'pn-av--p') + '<p class="pn-visao__txt">' + (escopo() ? 'Agenda e clientes de <b>' + esc(p.nome) + '</b>' : 'Vendo a <b>barbearia toda</b> · você é ' + esc(p.nome) + (eRecepcao() ? ' (recepção)' : '')) + '</p>';
    if (veTodos() && !eRecepcao()) html += P.seg('visao', [{ valor: 'minha', texto: 'Minha agenda' }, { valor: 'todos', texto: 'Barbearia toda' }], E.visao, 'pn-seg--visao');
    return html + '</div>';
  }
  function trocarVisao(v) { E.visao = v; E.agenda.profs = null; E.rel.prof = ''; E.folgas.quem = null; render(); }
  P.aoSeg('visao', function (v) { trocarVisao(v); });

  /* ==========================================================================
     VIEW: Hoje
     ========================================================================== */
  var VIEWS = {};
  VIEWS.hoje = function () {
    var h = U.hojeIso(), agora = U.agoraMin(), p = perfil(), e = escopo();
    var ags = B.porData(h).filter(noEscopo).slice().sort(porHora);
    var validos = ags.filter(function (a) { return a.status !== 'cancelado'; });
    var conc = validos.filter(function (a) { return a.status === 'concluido'; });
    var fat = soma(conc), prev = soma(validos.filter(function (a) { return a.status !== 'faltou'; }));
    var vendasHoje = D().vendas.filter(function (v) { return v.data === h && (!e || v.prof === e); }).sort(function (a, b) { return a.criadoEm < b.criadoEm ? 1 : -1; }), fatProd = somaVendas(vendasHoje);
    var aSeguir = validos.filter(function (a) { return a.status === 'agendado' && fimMin(a) > agora; });
    var oc = ocupacao(h, e), pOc = oc.total ? oc.ocupado / oc.total : 0;
    var hora = new Date().getHours(), ola = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
    var p30 = periodo('30d'), prim = primeirasVisitas(), m30 = metricas(p30.de, p30.ate, e, prim), m30a = metricas(p30.ant.de, p30.ant.ate, e, prim);

    var html = '<section class="pn-hoje">' + barraVisao() +
      '<div class="pn-ola"><div><h2 class="pn-ola__titulo">' + ola + ', ' + esc(p.nome) + '.</h2><p class="pn-ola__texto">' +
      (validos.length ? 'Hoje são <b>' + validos.length + '</b> ' + (validos.length === 1 ? 'atendimento' : 'atendimentos') + (e ? ' na sua cadeira' : '') + ': ' + conc.length + ' ' + (conc.length === 1 ? 'concluído' : 'concluídos') + ' e ' + aSeguir.length + ' a seguir.' : 'Nenhum atendimento marcado para hoje.') + '</p></div>' +
      '<button type="button" class="btn btn--linha btn--p" data-acao="ag-dia" data-d="' + h + '">' + ic('i-calendario') + 'Ver agenda do dia</button></div>' +

      '<div class="pn-kpis">' +
      kpi('Atendimentos hoje', num(validos.length), conc.length + ' concluídos · ' + aSeguir.length + ' a seguir', validos.length ? conc.length / validos.length : 0) +
      (veValores() ? kpi('Faturamento do dia', moeda(fat + fatProd), 'Previsto ' + moeda(prev + fatProd) + (fatProd ? ' · ' + moeda(fatProd) + ' em produtos' : ''), (prev + fatProd) ? (fat + fatProd) / (prev + fatProd) : 0) :
        kpi('Novos pelo site', num(novosSite().length), 'Agendamentos e cancelamentos ainda não vistos')) +
      kpi('Ocupação da agenda', pct(pOc), (oc.total ? Math.round(oc.ocupado / 6) / 10 + ' h de ' + Math.round(oc.total / 6) / 10 + ' h com cliente' : 'Sem atendimento hoje'), pOc) +
      (veValores() ? kpi('Ticket médio · 30 dias', moeda(m30.ticket), null, null, variacao(m30.ticket, m30a.ticket, false, '30 dias antes')) :
        kpi('Estoque baixo', num(produtosEmAlerta().length), produtosEmAlerta().length ? produtosEmAlerta().slice(0, 2).map(function (x) { return x.nome; }).join(', ') : 'Tudo em dia')) +
      '</div>' +

      '<div class="pn-hoje__grade"><article class="pn-cartao pn-linha"><header class="pn-cartao__cab"><div><h3 class="pn-cartao__titulo">Linha do dia</h3><p class="pn-cartao__sub">' + esc(cap(P.curta(h))) + '</p></div>' +
      '<div class="pn-cartao__acoes"><button type="button" class="btn btn--linha btn--p" data-acao="vender">' + ic('i-sacola') + 'Vender produto</button><button type="button" class="btn btn--principal btn--p" data-acao="novo" data-d="' + h + '">' + ic('i-mais') + 'Encaixar</button></div></header>' +
      linhaDoDia(ags, h, agora) + '</article>' +
      '<div class="pn-hoje__lado">' + cartaoProximo(aSeguir, agora) + cartaoLembretes() + cartaoNovos() + cartaoClube() + cartaoProdutosHoje(vendasHoje) + (podeEstoque() ? cartaoEstoque() : '') + cartaoSemBaixa() + (e ? '' : cartaoEquipe(h)) + cartaoFolgas() + '</div></div></section>';
    return { html: html };
  };

  function kpi(rotulo, valor, sub, medidor, extra) {
    return '<div class="pn-kpi"><p class="pn-kpi__rotulo">' + esc(rotulo) + '</p><p class="pn-kpi__valor">' + valor + '</p>' +
      (medidor != null ? '<div class="pn-medidor" role="presentation"><span style="width:' + Math.round(Math.max(0, Math.min(1, medidor)) * 100) + '%"></span></div>' : '') +
      (sub ? '<p class="pn-kpi__sub">' + esc(sub) + '</p>' : '') + (extra || '') + '</div>';
  }
  function variacao(atual, anterior, menorMelhor, comp) {
    if (!anterior) return '<p class="pn-kpi__sub">Sem base de comparação</p>';
    var d = (atual - anterior) / anterior, sobe = d >= 0, abs = Math.abs(d);
    if (abs < .005) return '<p class="pn-var pn-var--neutra"><b>' + ic('i-seta') + '0%</b><span>vs. ' + esc(comp) + '</span></p>';
    var bom = menorMelhor ? !sobe : sobe;
    return '<p class="pn-var ' + (bom ? 'pn-var--bom' : 'pn-var--ruim') + '" aria-label="' + esc((sobe ? 'Alta de ' : 'Queda de ') + Math.round(abs * 100) + '% em relação a ' + comp + (bom ? ', melhora' : ', piora')) + '"><b aria-hidden="true">' + ic(sobe ? 'i-sobe' : 'i-desce') + (sobe ? '+' : '−') + Math.round(abs * 100) + '%</b><span aria-hidden="true">vs. ' + esc(comp) + '</span></p>';
  }

  function linhaDoDia(ags, h, agora) {
    if (!ags.length) {
      var mot = B.motivoDia(h, '', escopo() || '', { painel: true });
      return vazio('i-calendario', 'Sem atendimentos hoje', mot && mot.indexOf('livres') < 0 ? mot.replace(' Escolha outra data.', '').replace(' Escolha outra data ou outro profissional.', '') : 'A agenda de hoje está livre. Encaixe um cliente ou compartilhe o link do site.', '<button type="button" class="btn btn--linha btn--p" data-acao="novo" data-d="' + h + '">' + ic('i-mais') + 'Novo agendamento</button>');
    }
    var html = '<ol class="pn-dia-lista">', marcouAgora = false;
    var passados = ags.filter(function (a) { return a.status !== 'agendado' && fimMin(a) <= agora; }), ocultar = passados.length > 4 && !E.hojeTudo ? passados.slice(0, passados.length - 2).map(function (a) { return a.id; }) : [];
    if (passados.length > 4) html += '<li class="pn-dia-lista__mais"><button type="button" class="btn btn--linha btn--p" data-acao="hoje-tudo" aria-expanded="' + !!E.hojeTudo + '" data-foco="hoje-tudo">' + (E.hojeTudo ? 'Recolher atendimentos anteriores' : 'Ver ' + ocultar.length + ' atendimentos anteriores') + ic('i-chevron') + '</button></li>';
    ags.forEach(function (a) {
      if (ocultar.indexOf(a.id) > -1) return;
      if (!marcouAgora && U.paraMin(a.inicio) > agora) { html += '<li class="pn-agora" aria-label="Agora"><span>' + U.paraHora(agora) + '</span><i></i><b>Agora</b></li>'; marcouAgora = true; }
      html += itemAg(a, agora);
    });
    if (!marcouAgora) html += '<li class="pn-agora"><span>' + U.paraHora(agora) + '</span><i></i><b>Agora</b></li>';
    return html + '</ol>';
  }
  function itemAg(a, agora, mostrarData) {
    var c = B.cliente(a.cliente), s = B.servico(a.servico), emCurso = a.status === 'agendado' && a.data === U.hojeIso() && U.paraMin(a.inicio) <= agora && fimMin(a) > agora;
    return '<li class="pn-ag pn-ag--' + a.status + (emCurso ? ' pn-ag--agora' : '') + (!a.visto ? ' pn-ag--novo' : '') + '">' +
      '<span class="pn-ag__hora">' + (mostrarData ? '<small>' + esc(P.curta(a.data)) + '</small>' : '') + a.inicio + '<small>' + a.duracao + ' min</small></span>' +
      '<span class="pn-ag__marca" aria-hidden="true"></span>' +
      '<button type="button" class="pn-ag__abrir" data-acao="ver" data-id="' + a.id + '" data-foco="ag-' + a.id + '">' +
      '<b>' + esc(c ? c.nome : '—') + (!a.visto ? '<em class="pn-novo">Novo</em>' : '') + '</b><small>' + ic(icServ(s), 'pn-ag__ic') + esc(s ? s.nome : '—') + (escopo() ? '' : ' · ' + esc(nomeMembro(a.prof))) + (a.origem === 'site' ? ' · pelo site' : '') + (a.semPin ? ' · sem PIN' : '') + (a.assinatura ? ' · pacote' : a.pagoSite ? ' · pago pelo site' : '') + (function () { var vs = B.vendasDoAgendamento(a.id); return vs.length ? ' · + ' + moeda(somaVendas(vs)) + ' em produtos' : ''; })() + '</small></button>' +
      '<span class="pn-ag__valor">' + valorAg(a) + '</span>' +
      '<span class="pn-ag__status">' + (emCurso ? '<span class="pn-tag pn-tag--curso"><span class="pn-st" aria-hidden="true"></span>Na cadeira</span>' : tag(a.status)) + '</span>' +
      '<span class="pn-ag__acoes">' + (a.status === 'agendado' ? '<button type="button" class="icone-btn" data-acao="concluir" data-id="' + a.id + '" aria-label="Concluir atendimento de ' + esc(c ? c.nome : '') + '" data-dica="Concluir">' + ic('i-check') + '</button>' : '') +
      '<button type="button" class="icone-btn" data-acao="menu-ag" data-id="' + a.id + '" aria-haspopup="menu" aria-expanded="false" aria-label="Mais ações" data-dica="Mais ações">' + ic('i-pontos') + '</button></span></li>';
  }

  function cartaoProximo(aSeguir, agora) {
    var a = aSeguir[0];
    if (!a) {
      var futuro = D().agendamentos.filter(function (x) { return noEscopo(x) && x.status === 'agendado' && x.data > U.hojeIso(); }).sort(porHora)[0];
      return '<article class="pn-cartao pn-proximo pn-proximo--vazio"><p class="sobretitulo">Próximo cliente</p><p class="pn-proximo__nome">Dia encerrado por aqui</p><p class="pn-cartao__sub">' +
        (futuro ? 'O próximo é ' + esc(primeiroNome(nomeCli(futuro.cliente))) + ', ' + esc(quando(futuro.data)) + ' às ' + futuro.inicio + '.' : 'Nenhum horário marcado nos próximos dias.') + '</p></article>';
    }
    var c = B.cliente(a.cliente) || {}, ini = U.paraMin(a.inicio), falta = ini - agora;
    var tempo = falta <= 0 ? 'Na cadeira agora · até ' + fimHora(a) : falta < 60 ? 'Em ' + falta + ' min' : 'Em ' + Math.floor(falta / 60) + ' h' + (falta % 60 ? ' ' + (falta % 60) + ' min' : '');
    var w = linkWhats(c.telefone, msgLembrete(a));
    return '<article class="pn-cartao pn-proximo"><div class="pn-proximo__topo"><p class="sobretitulo">Próximo cliente</p><span class="pn-proximo__tempo">' + esc(tempo) + '</span></div>' +
      '<div class="pn-proximo__corpo">' + avCli(c, 'pn-av--g') + '<div><p class="pn-proximo__nome">' + esc(c.nome) + '</p><p class="pn-cartao__sub">' + esc(nomeServ(a.servico)) + ' · ' + a.inicio + '–' + fimHora(a) + (escopo() ? '' : ' · ' + esc(nomeMembro(a.prof))) + '</p></div></div>' +
      '<div class="pn-proximo__acoes">' + (w ? '<a class="btn btn--linha btn--p" href="' + esc(w) + '" target="_blank" rel="noopener" data-lembrete="' + a.id + '">' + ic('i-msg') + 'Lembrar no WhatsApp</a>' : '') +
      '<button type="button" class="btn btn--principal btn--p" data-acao="concluir" data-id="' + a.id + '">' + ic('i-check') + 'Fechar comanda</button></div></article>';
  }
  function cartaoLembretes() {
    var h = U.hojeIso(), dia = proximoDiaAberto(h); if (!dia) return '';
    var l = B.porData(dia).filter(function (a) { return noEscopo(a) && a.status === 'agendado'; }).slice().sort(porHora);
    var env = l.filter(function (a) { return a.lembreteEm; }).length, falta = l.length - env;
    var q = U.difDias(h, dia) === 1 ? 'amanhã' : P.DIAS[U.diaSemana(dia)].replace('-feira', '');
    var lim = E.lembretesTodos ? l.length : 6;
    return '<article class="pn-cartao pn-lembretes"><header class="pn-cartao__cab"><div><h3 class="pn-cartao__titulo">Lembretes de ' + esc(q) + '</h3><p class="pn-cartao__sub">' +
      (l.length ? (falta ? falta + (falta === 1 ? ' a enviar' : ' a enviar') + ' · ' : 'Todos enviados · ') + esc(cap(P.curta(dia))) : 'Ninguém marcado para ' + esc(P.curta(dia))) + '</p></div>' +
      (l.length ? '<span class="pn-lembretes__cont"><b>' + env + '</b>/' + l.length + '</span>' : '') + '</header>' +
      (l.length ? '<div class="pn-medidor pn-medidor--fino"><span style="width:' + Math.round(env / l.length * 100) + '%"></span></div><ul class="pn-lembretes__lista">' + l.slice(0, lim).map(function (a) {
        var c = B.cliente(a.cliente) || {}, w = linkWhats(c.telefone, msgLembrete(a));
        return '<li class="pn-lembrete' + (a.lembreteEm ? ' enviado' : '') + '"><span class="pn-lembrete__hora">' + a.inicio + '</span><button type="button" class="pn-lembrete__info" data-acao="ver" data-id="' + a.id + '"><b>' + esc(c.nome || '—') + '</b><small>' + esc(nomeServ(a.servico)) + (escopo() ? '' : ' · ' + esc(nomeMembro(a.prof))) + '</small></button>' +
          (a.lembreteEm ? '<span class="pn-lembrete__ok" data-dica="' + esc('Enviado em ' + horaCurta(a.lembreteEm)) + '">' + ic('i-check') + 'Enviado</span><button type="button" class="icone-btn" data-acao="lembrete-desfazer" data-id="' + a.id + '" aria-label="Marcar como não enviado" data-dica="Marcar como não enviado">' + ic('i-desfazer') + '</button>' :
            (w ? '<a class="btn btn--principal btn--p" href="' + esc(w) + '" target="_blank" rel="noopener" data-lembrete="' + a.id + '">' + ic('i-msg') + 'Enviar</a>' : '<span class="pn-nota">Sem celular</span>')) + '</li>';
      }).join('') + '</ul>' + (l.length > 6 ? '<button type="button" class="link-btn pn-lembretes__mais" data-acao="lembretes-todos">' + (E.lembretesTodos ? 'Mostrar menos' : 'Ver todos os ' + l.length) + '</button>' : '') +
        '<p class="pn-nota">Cada toque abre o WhatsApp da barbearia com a mensagem pronta. É só enviar.</p>' :
        '<p class="pn-cartao__vazio">' + ic('i-msg') + 'Quando houver clientes marcados, a lista para lembrar aparece aqui na véspera.</p>') + '</article>';
  }
  function cartaoNovos() {
    var n = novosSite();
    return '<article class="pn-cartao"><header class="pn-cartao__cab"><div><h3 class="pn-cartao__titulo">Novos pelo site</h3><p class="pn-cartao__sub">Clientes que agendaram sozinhos</p></div>' +
      (n.length ? '<button type="button" class="link-btn" data-acao="vistos">Marcar como vistos</button>' : '') + '</header>' +
      (n.length ? '<ul class="pn-mini-lista">' + n.slice(0, 5).map(function (a) {
        return '<li><button type="button" class="pn-mini" data-acao="ver" data-id="' + a.id + '">' + avCli(B.cliente(a.cliente)) + '<span><b>' + esc(nomeCli(a.cliente)) + '</b><small>' + esc(nomeServ(a.servico)) + ' · ' + esc(curtaHora(a)) + '</small></span>' + seloNovo(a) + '</button></li>';
      }).join('') + '</ul>' : '<p class="pn-cartao__vazio">' + ic('i-globo') + 'Nenhum agendamento novo. Quando alguém agendar pelo site, aparece aqui na hora.</p>') + '</article>';
  }
  function cartaoProdutosHoje(l) {
    var tot = somaVendas(l), un = unidades(l);
    return '<article class="pn-cartao"><header class="pn-cartao__cab"><div><h3 class="pn-cartao__titulo">Produtos vendidos hoje</h3><p class="pn-cartao__sub">' + (l.length ? un + (un === 1 ? ' unidade · ' : ' unidades · ') + moeda(tot) : 'Shampoo, pomada, óleo e o que mais tiver no balcão') + '</p></div>' +
      '<button type="button" class="btn btn--linha btn--p" data-acao="vender">' + ic('i-sacola') + 'Vender</button></header>' +
      (l.length ? '<ul class="pn-vendas">' + l.slice(0, 5).map(function (v) { return itemVenda(v); }).join('') + '</ul>' + (l.length > 5 ? '<p class="pn-nota">E mais ' + (l.length - 5) + (l.length - 5 === 1 ? ' venda' : ' vendas') + ' hoje.</p>' : '') :
        '<p class="pn-cartao__vazio">' + ic('i-sacola') + 'Nenhum produto vendido hoje. Lance aqui ou direto no atendimento do cliente.</p>') + '</article>';
  }
  function itemVenda(v, comData) {
    var quem = [v.cliente ? nomeCli(v.cliente) : 'Venda avulsa', v.prof ? 'por ' + nomeMembro(v.prof) : '', v.pagamento ? B.PAGAMENTOS[v.pagamento] : ''].filter(Boolean).join(' · ');
    return '<li class="pn-venda"><span class="pn-venda__ic" aria-hidden="true">' + ic('i-sacola') + '</span><span class="pn-venda__info"><b>' + esc(descreverItens(v)) + '</b><small>' + (comData ? esc(P.curta(v.data)) + ' · ' : '') + esc(quem) + '</small></span>' +
      '<span class="pn-venda__total">' + moeda(v.total) + '</span><button type="button" class="icone-btn" data-acao="venda-remover" data-id="' + v.id + '" aria-label="Remover venda de ' + esc(descreverItens(v)) + '" data-dica="Remover venda">' + ic('i-lixo') + '</button></li>';
  }
  function cartaoSemBaixa() {
    var l = semBaixa(); if (!l.length) return '';
    return '<article class="pn-cartao pn-cartao--alerta"><header class="pn-cartao__cab"><div><h3 class="pn-cartao__titulo"><span class="ponto ponto--critico" aria-hidden="true"></span>' + l.length + (l.length === 1 ? ' atendimento sem baixa' : ' atendimentos sem baixa') + '</h3>' +
      '<p class="pn-cartao__sub">Já passaram e não foram marcados como concluídos ou falta.</p></div></header><ul class="pn-mini-lista">' +
      l.slice(0, 4).map(function (a) {
        return '<li class="pn-baixa"><button type="button" class="pn-mini" data-acao="ver" data-id="' + a.id + '"><span><b>' + esc(nomeCli(a.cliente)) + '</b><small>' + esc(curtaHora(a)) + ' · ' + esc(nomeServ(a.servico)) + '</small></span></button>' +
          '<span class="pn-baixa__acoes"><button type="button" class="btn btn--linha btn--p" data-acao="faltou" data-id="' + a.id + '">Faltou</button><button type="button" class="btn btn--principal btn--p" data-acao="concluir" data-id="' + a.id + '">Fechar comanda</button></span></li>';
      }).join('') + '</ul></article>';
  }
  function cartaoEquipe(h) {
    var eq = B.equipe(true);
    return '<article class="pn-cartao"><header class="pn-cartao__cab"><div><h3 class="pn-cartao__titulo">Equipe hoje</h3><p class="pn-cartao__sub">' + (veValores() ? 'Ocupação e faturamento por cadeira' : 'Ocupação por cadeira') + '</p></div></header><ul class="pn-equipe-hoje">' +
      eq.map(function (m) {
        var oc = ocupacao(h, m.id), ags = B.porData(h).filter(function (a) { return a.prof === m.id && a.status !== 'cancelado'; }), bp = B.bloqueioProf(h, m.id);
        var fatM = soma(ags.filter(function (a) { return a.status === 'concluido'; })), p = oc.total ? oc.ocupado / oc.total : 0;
        return '<li>' + avMembro(m) + '<div class="pn-equipe-hoje__info"><p><b>' + esc(m.nome) + '</b><span>' + (bp ? esc(B.MOTIVOS[bp.motivo]) : ags.length + (ags.length === 1 ? ' cliente' : ' clientes')) + '</span></p>' +
          '<div class="pn-medidor pn-medidor--fino"><span style="width:' + Math.round(p * 100) + '%"></span></div></div><span class="pn-equipe-hoje__valor">' + (bp ? '—' : pct(p)) + (veValores() ? '<small>' + moeda(fatM) + '</small>' : '') + '</span></li>';
      }).join('') + '</ul></article>';
  }
  function cartaoFolgas() {
    var h = U.hojeIso(), e = escopo();
    var l = D().bloqueios.filter(function (b) { return b.ate >= h && (!e || !b.prof || b.prof === e); }).sort(function (a, b) { return a.de < b.de ? -1 : 1; }).slice(0, 4);
    return '<article class="pn-cartao"><header class="pn-cartao__cab"><div><h3 class="pn-cartao__titulo">Próximas folgas e feriados</h3></div><a class="link-btn" href="#folgas">Gerenciar</a></header>' +
      (l.length ? '<ul class="pn-folgas-mini">' + l.map(function (b) {
        return '<li><span class="pn-folgas-mini__data"><b>' + U.dataBR(b.de).slice(0, 5) + '</b><small>' + P.DIAS_CURTOS[U.diaSemana(b.de)] + '</small></span><span><b>' + esc(b.prof ? nomeMembro(b.prof) : 'Barbearia toda') + '</b><small>' + esc(B.MOTIVOS[b.motivo]) + (b.inicio ? ' · ' + b.inicio + '–' + b.fim : '') + (b.de !== b.ate ? ' · até ' + U.dataBR(b.ate).slice(0, 5) : '') + (b.obs ? ' · ' + esc(b.obs) : '') + '</small></span></li>';
      }).join('') + '</ul>' : '<p class="pn-cartao__vazio">' + ic('i-folga') + 'Nenhuma folga ou feriado marcado.</p>') + '</article>';
  }

  /* ==========================================================================
     VIEW: Agenda (dia, semana, mês)
     ========================================================================== */
  function profsVisiveis() {
    var todos = B.equipe(true).map(function (m) { return m.id; });
    var sel = E.agenda.profs;
    if (!sel) sel = escopo() ? [escopo()] : todos;
    var v = todos.filter(function (id) { return sel.indexOf(id) > -1; });
    return v.length ? v : todos;
  }
  VIEWS.agenda = function () {
    var A = E.agenda, vis = profsVisiveis(), cel = P.celular.matches;
    var barra = '<div class="pn-barra pn-barra--agenda">' +
      '<div class="pn-navdata"><button type="button" class="icone-btn icone-btn--linha" data-acao="ag-ant" aria-label="Anterior" data-dica="Anterior">' + ic('i-esq') + '</button>' +
      '<button type="button" class="btn btn--linha btn--p" data-acao="ag-hoje">Hoje</button>' +
      '<button type="button" class="icone-btn icone-btn--linha" data-acao="ag-prox" aria-label="Próximo" data-dica="Próximo">' + ic('i-dir') + '</button>' +
      '<div data-ag-data></div></div>' +
      P.seg('ag-vista', [{ valor: 'dia', texto: 'Dia' }, { valor: 'semana', texto: 'Semana' }, { valor: 'mes', texto: 'Mês' }], A.vista) +
      '<div class="pn-filtros" role="group" aria-label="Profissionais visíveis">' + B.equipe(true).map(function (m) {
        var on = vis.indexOf(m.id) > -1;
        return '<button type="button" class="pn-filtro" aria-pressed="' + on + '" data-acao="ag-prof" data-prof="' + m.id + '" data-foco="filtro-' + m.id + '">' + avMembro(m, 'pn-av--p') + '<span>' + esc(m.nome) + '</span></button>';
      }).join('') + '</div></div>';
    var corpo = A.vista === 'dia' ? vistaDia(A.data, vis) : A.vista === 'semana' ? (cel ? vistaSemanaLista(A.data, vis) : vistaSemana(A.data, vis)) : vistaMes(A.data, vis);
    var legenda = '<div class="pn-legenda" aria-label="Legenda">' + ['agendado', 'concluido', 'faltou'].map(function (s) { return '<span class="pn-legenda__item pn-legenda__item--' + s + '"><i aria-hidden="true"></i>' + B.STATUS[s] + '</span>'; }).join('') +
      '<span class="pn-legenda__item pn-legenda__item--bloq"><i aria-hidden="true"></i>Bloqueado</span>' +
      (A.vista !== 'mes' ? '<button type="button" class="pn-caixa pn-caixa--p" role="checkbox" aria-checked="' + A.cancelados + '" data-acao="ag-cancelados" data-foco="ag-canc"><span class="pn-caixa__quadro" aria-hidden="true">' + ic('i-check') + '</span><span>Mostrar cancelados</span></button>' : '') + '</div>';
    return {
      html: '<section class="pn-agenda">' + barraVisao() + barra + corpo + legenda + '</section>',
      montar: function (el) {
        P.data($('[data-ag-data]', el), {
          valor: A.data, compacto: true, rotulo: 'Ir para a data',
          formato: function (iso) { return A.vista === 'mes' ? cap(P.MESES[U.deIso(iso).getMonth()]) + ' ' + iso.slice(0, 4) : A.vista === 'semana' ? 'Semana de ' + U.dataBR(U.somaDias(iso, -U.diaSemana(iso))).slice(0, 5) : P.curta(iso); },
          atalhos: function () { var h = U.hojeIso(); return [{ r: 'Hoje', d: h }, { r: 'Amanhã', d: U.somaDias(h, 1) }, { r: 'Daqui a 7 dias', d: U.somaDias(h, 7) }]; },
          aoMudar: function (d) { A.data = d; render(); }
        });
        var agora = $('.pn-grade__agora', el);
        if (agora && E.agenda.rolar !== false) {
          var sc = $('.pn-grade__rolagem', el);
          if (sc) sc.scrollTop = Math.max(0, parseFloat(agora.style.top) - 120);
        }
      }
    };
  };
  P.aoSeg('ag-vista', function (v) { E.agenda.vista = v; render(); });

  function blocoAg(a, top, alt, estilo) {
    var c = B.cliente(a.cliente), s = B.servico(a.servico), semana = E.agenda.vista === 'semana';
    var cls = 'pn-bloco pn-bloco--' + a.status + (alt < 46 ? ' pn-bloco--curto' : '') + (alt < 30 ? ' pn-bloco--mini' : '') + (!a.visto ? ' pn-bloco--novo' : '');
    return '<button type="button" class="' + cls + '" style="top:' + top + 'px;height:' + Math.max(18, alt - 3) + 'px;' + (estilo || '') + '" data-acao="ver" data-id="' + a.id + '" data-foco="bl-' + a.id + '"' +
      ' aria-label="' + esc(a.inicio + ' a ' + fimHora(a) + ', ' + (c ? c.nome : '') + ', ' + (s ? s.nome : '') + ', ' + nomeMembro(a.prof) + ', ' + B.STATUS[a.status]) + '"' +
      (semana ? ' data-dica="' + esc(a.inicio + ' · ' + (c ? c.nome : '') + ' · ' + (s ? s.nome : '') + ' · ' + nomeMembro(a.prof)) + '"' : '') + '>' +
      '<span class="pn-bloco__hora">' + a.inicio + '<span class="pn-bloco__fim">–' + fimHora(a) + '</span></span><b class="pn-bloco__nome">' + esc(c ? c.nome : '—') + '</b><span class="pn-bloco__serv">' + esc(s ? s.nome : '') + '</span>' +
      (a.origem === 'site' ? '<span class="pn-bloco__site" aria-hidden="true">' + ic('i-globo') + '</span>' : '') +
      (pagoAntes(a) ? '<span class="pn-bloco__pag" aria-hidden="true">' + ic(ICONE_PAG[pagoAntes(a)]) + '</span>' : '') + '</button>';
  }
  function faixaBloqueio(b, f) {
    var ini = b.inicio ? U.paraMin(b.inicio) : f[0], fim = b.inicio ? U.paraMin(b.fim) : f[1];
    return { ini: Math.max(ini, f[0]), fim: Math.min(fim, f[1]) };
  }
  function linhasHoras(ini, fim) {
    var html = '';
    for (var m = ini; m <= fim; m += 60) html += '<span class="pn-grade__hora" style="top:' + (m - ini) * PX + 'px">' + U.paraHora(m) + '</span>';
    return html;
  }
  function vistaDia(dia, vis) {
    var f = B.faixa(dia), bc = B.bloqueioCasa(dia), A = E.agenda;
    if (!f) {
      var prox = dia; for (var i = 1; i < 14; i++) { var d = U.somaDias(dia, i); if (B.faixa(d)) { prox = d; break; } }
      return '<div class="pn-cartao">' + vazio('i-folga', 'Fechado ' + ['aos domingos', 'às segundas', 'às terças', 'às quartas', 'às quintas', 'às sextas', 'aos sábados'][U.diaSemana(dia)], 'Esse dia não tem atendimento no horário de funcionamento.', '<button type="button" class="btn btn--linha btn--p" data-acao="ag-dia" data-d="' + prox + '">Ir para ' + esc(P.curta(prox)) + '</button>') + '</div>';
    }
    var ini = Math.floor(f[0] / 60) * 60, fim = Math.ceil(f[1] / 60) * 60, passo = D().ajustes.intervalo, alt = (fim - ini) * PX;
    var todos = B.porData(dia), h = U.hojeIso();
    var cab = '<div class="pn-grade__cab" style="--cols:' + vis.length + '"><span class="pn-grade__canto"></span>' + vis.map(function (p) {
      var m = B.membro(p), ags = todos.filter(function (a) { return a.prof === p && a.status !== 'cancelado'; }), bp = B.bloqueioProf(dia, p), oc = ocupacao(dia, p);
      return '<div class="pn-grade__prof">' + avMembro(m) + '<span><b>' + esc(m.nome) + '</b><small>' + (bc ? 'Fechado' : bp ? esc(B.MOTIVOS[bp.motivo]) : ags.length + (ags.length === 1 ? ' cliente' : ' clientes') + ' · ' + pct(oc.total ? oc.ocupado / oc.total : 0)) + '</small></span></div>';
    }).join('') + '</div>';
    var colunas = vis.map(function (p) {
      var html = '<div class="pn-grade__col" data-prof="' + p + '">';
      if (f[0] > ini) html += '<div class="pn-fora" style="top:0;height:' + (f[0] - ini) * PX + 'px"></div>';
      if (f[1] < fim) html += '<div class="pn-fora" style="top:' + (f[1] - ini) * PX + 'px;height:' + (fim - f[1]) * PX + 'px"></div>';
      B.bloqueiosDoDia(dia, p).forEach(function (b) {
        var r = faixaBloqueio(b, f); if (r.fim <= r.ini) return;
        html += '<div class="pn-bloqueio" style="top:' + (r.ini - ini) * PX + 'px;height:' + (r.fim - r.ini) * PX + 'px"><span>' + ic('i-folga') + esc(B.MOTIVOS[b.motivo]) + (b.obs ? ' · ' + esc(b.obs) : '') + (b.inicio ? ' · ' + b.inicio + '–' + b.fim : '') + '</span></div>';
      });
      if (!bc) for (var m = f[0]; m < f[1]; m += passo) {
        html += '<button type="button" class="pn-celula" style="top:' + (m - ini) * PX + 'px;height:' + passo * PX + 'px" data-acao="novo-em" data-prof="' + p + '" data-d="' + dia + '" data-hora="' + U.paraHora(m) + '" aria-label="Novo agendamento às ' + U.paraHora(m) + ' com ' + esc(nomeMembro(p)) + '"><span>' + ic('i-mais') + U.paraHora(m) + '</span></button>';
      }
      todos.filter(function (a) { return a.prof === p && (A.cancelados || a.status !== 'cancelado'); }).sort(porHora).forEach(function (a) {
        html += blocoAg(a, (U.paraMin(a.inicio) - ini) * PX, a.duracao * PX);
      });
      return html + '</div>';
    }).join('');
    var agora = '';
    if (dia === h) { var am = U.agoraMin(); if (am >= ini && am <= fim) agora = '<div class="pn-grade__agora" style="top:' + (am - ini) * PX + 'px"><span>' + U.paraHora(am) + '</span></div>'; }
    return '<div class="pn-grade pn-cartao' + (bc ? ' pn-grade--fechada' : '') + '">' + (bc ? '<p class="pn-grade__aviso">' + ic('i-folga') + esc(bc.motivo === 'feriado' ? 'Feriado' + (bc.obs ? ': ' + bc.obs : '') : B.MOTIVOS[bc.motivo]) + '. A barbearia não atende nesse dia.</p>' : '') +
      '<div class="pn-grade__rolagem">' + cab + '<div class="pn-grade__corpo" style="--cols:' + vis.length + ';height:' + alt + 'px;--passo:' + passo * PX + 'px"><div class="pn-grade__horas">' + linhasHoras(ini, fim) + '</div>' + colunas + agora + '</div></div></div>';
  }

  function vistaSemana(dia, vis) {
    var dom = U.somaDias(dia, -U.diaSemana(dia)), dias = [], i;
    for (i = 0; i < 7; i++) dias.push(U.somaDias(dom, i));
    var faixas = dias.map(function (d) { return B.faixa(d); }).filter(Boolean);
    if (!faixas.length) return '<div class="pn-cartao">' + vazio('i-folga', 'Semana sem atendimento', '') + '</div>';
    var ini = Math.floor(Math.min.apply(null, faixas.map(function (f) { return f[0]; })) / 60) * 60;
    var fim = Math.ceil(Math.max.apply(null, faixas.map(function (f) { return f[1]; })) / 60) * 60, alt = (fim - ini) * PX, h = U.hojeIso(), passo = D().ajustes.intervalo, A = E.agenda;
    var n = vis.length, cols = dias.map(function (d) { return B.faixa(d) ? '1fr' : '.42fr'; }).join(' ');
    var cab = '<div class="pn-grade__cab pn-grade__cab--semana" style="--colunas:' + cols + '"><span class="pn-grade__canto"></span>' + dias.map(function (d) {
      var ags = B.porData(d).filter(function (a) { return vis.indexOf(a.prof) > -1 && a.status !== 'cancelado'; }), f = B.faixa(d), bc = B.bloqueioCasa(d);
      return '<button type="button" class="pn-grade__dia' + (d === h ? ' hoje' : '') + (d === dia ? ' sel' : '') + '" data-acao="ag-dia" data-d="' + d + '"><small>' + P.DIAS_CURTOS[U.diaSemana(d)] + '</small><b>' + U.deIso(d).getDate() + '</b>' +
        '<span>' + (!f ? 'Fechado' : bc ? 'Feriado' : ags.length + (ags.length === 1 ? ' cliente' : ' clientes')) + '</span></button>';
    }).join('') + '</div>';
    var colunas = dias.map(function (d) {
      var f = B.faixa(d), bc = B.bloqueioCasa(d), html = '<div class="pn-grade__col' + (f ? '' : ' pn-grade__col--fechada') + '">';
      if (!f) return html + '<div class="pn-fora" style="top:0;height:100%"></div></div>';
      if (f[0] > ini) html += '<div class="pn-fora" style="top:0;height:' + (f[0] - ini) * PX + 'px"></div>';
      if (f[1] < fim) html += '<div class="pn-fora" style="top:' + (f[1] - ini) * PX + 'px;height:' + (fim - f[1]) * PX + 'px"></div>';
      vis.forEach(function (p, li) {
        var esq = 'left:calc(' + (li / n * 100) + '% + 2px);width:calc(' + (100 / n) + '% - 4px);';
        B.bloqueiosDoDia(d, p).forEach(function (b) {
          var r = faixaBloqueio(b, f); if (r.fim <= r.ini) return;
          if (!b.prof && li > 0) return;
          var largura = !b.prof ? 'left:2px;width:calc(100% - 4px);' : esq;
          html += '<div class="pn-bloqueio" style="top:' + (r.ini - ini) * PX + 'px;height:' + (r.fim - r.ini) * PX + 'px;' + largura + '"><span>' + esc(B.MOTIVOS[b.motivo]) + (b.prof && n > 1 ? ' · ' + esc(nomeMembro(b.prof)) : '') + '</span></div>';
        });
        if (!bc) for (var m = f[0]; m < f[1]; m += passo) {
          html += '<button type="button" class="pn-celula" style="top:' + (m - ini) * PX + 'px;height:' + passo * PX + 'px;' + esq + '" data-acao="novo-em" data-prof="' + p + '" data-d="' + d + '" data-hora="' + U.paraHora(m) + '" aria-label="Novo agendamento ' + esc(P.curta(d)) + ' às ' + U.paraHora(m) + ' com ' + esc(nomeMembro(p)) + '"><span>' + ic('i-mais') + '</span></button>';
        }
        B.porData(d).filter(function (a) { return a.prof === p && (A.cancelados || a.status !== 'cancelado'); }).forEach(function (a) {
          html += blocoAg(a, (U.paraMin(a.inicio) - ini) * PX, a.duracao * PX, esq);
        });
      });
      if (d === h) { var am = U.agoraMin(); if (am >= ini && am <= fim) html += '<div class="pn-grade__agora" style="top:' + (am - ini) * PX + 'px"></div>'; }
      return html + '</div>';
    }).join('');
    return '<div class="pn-grade pn-grade--semana pn-cartao"><div class="pn-grade__rolagem">' + cab + '<div class="pn-grade__corpo pn-grade__corpo--semana" style="--colunas:' + cols + ';height:' + alt + 'px;--passo:' + passo * PX + 'px"><div class="pn-grade__horas">' + linhasHoras(ini, fim) + '</div>' + colunas + '</div></div></div>';
  }

  function vistaSemanaLista(dia, vis) {
    var dom = U.somaDias(dia, -U.diaSemana(dia)), html = '<div class="pn-semana-lista">', agora = U.agoraMin();
    for (var i = 0; i < 7; i++) {
      var d = U.somaDias(dom, i), f = B.faixa(d), bc = B.bloqueioCasa(d);
      var ags = B.porData(d).filter(function (a) { return vis.indexOf(a.prof) > -1 && (E.agenda.cancelados || a.status !== 'cancelado'); }).slice().sort(porHora);
      html += '<section class="pn-cartao pn-semana-lista__dia' + (d === U.hojeIso() ? ' hoje' : '') + '"><header class="pn-cartao__cab"><button type="button" class="pn-semana-lista__titulo" data-acao="ag-dia" data-d="' + d + '"><b>' + esc(cap(P.curta(d))) + '</b><small>' + (!f ? 'Fechado' : bc ? 'Feriado' : ags.length + (ags.length === 1 ? ' atendimento' : ' atendimentos')) + '</small></button>' +
        (f && !bc ? '<button type="button" class="icone-btn" data-acao="novo" data-d="' + d + '" aria-label="Novo agendamento em ' + esc(P.curta(d)) + '">' + ic('i-mais') + '</button>' : '') + '</header>' +
        (ags.length ? '<ol class="pn-dia-lista pn-dia-lista--compacta">' + ags.map(function (a) { return itemAg(a, agora); }).join('') + '</ol>' : '') + '</section>';
    }
    return html + '</div>';
  }

  function vistaMes(dia, vis) {
    var m1 = dia.slice(0, 8) + '01', d0 = U.deIso(m1), inicio = U.somaDias(m1, -d0.getDay()), h = U.hojeIso(), mes = d0.getMonth();
    var semanas = Math.ceil((d0.getDay() + new Date(d0.getFullYear(), mes + 1, 0).getDate()) / 7);
    var html = '<div class="pn-mes pn-cartao"><div class="pn-mes__semana" aria-hidden="true">' + P.DIAS_CURTOS.map(function (d) { return '<span>' + d + '</span>'; }).join('') + '</div><div class="pn-mes__grade" style="--semanas:' + semanas + '">';
    for (var i = 0; i < semanas * 7; i++) {
      var d = U.somaDias(inicio, i), dd = U.deIso(d), f = B.faixa(d), bc = B.bloqueioCasa(d), fora = dd.getMonth() !== mes;
      var ags = B.porData(d).filter(function (a) { return vis.indexOf(a.prof) > -1 && a.status !== 'cancelado'; });
      var fat = soma(ags.filter(function (a) { return a.status !== 'faltou'; })), oc = { o: 0, t: 0 };
      vis.forEach(function (p) { var x = ocupacao(d, p); oc.o += x.ocupado; oc.t += x.total; });
      var folgas = D().bloqueios.filter(function (b) { return b.prof && vis.indexOf(b.prof) > -1 && b.de <= d && b.ate >= d; });
      var rotulo = cap(P.extenso(d)) + ': ' + (!f ? 'fechado' : bc ? 'feriado' : ags.length + ' atendimentos');
      html += '<button type="button" class="pn-mes__dia' + (fora ? ' fora' : '') + (d === h ? ' hoje' : '') + (!f || bc ? ' fechado' : '') + '" data-acao="ag-dia" data-d="' + d + '" aria-label="' + esc(rotulo) + '">' +
        '<span class="pn-mes__num">' + dd.getDate() + '</span>' +
        (!f ? '<span class="pn-mes__info">Fechado</span>' : bc ? '<span class="pn-mes__info">' + esc(bc.motivo === 'feriado' ? (bc.obs || 'Feriado') : B.MOTIVOS[bc.motivo]) + '</span>' :
          '<span class="pn-mes__qtd"><b>' + ags.length + '</b> ' + (ags.length === 1 ? 'cliente' : 'clientes') + '</span>' + (eAdmin() && fat ? '<span class="pn-mes__fat">' + moedaCurta(fat) + '</span>' : '') +
          '<span class="pn-medidor pn-medidor--fino"><span style="width:' + Math.round((oc.t ? oc.o / oc.t : 0) * 100) + '%"></span></span>') +
        (folgas.length && f && !bc ? '<span class="pn-mes__folga">' + esc(folgas.map(function (b) { return nomeMembro(b.prof) + ': ' + B.MOTIVOS[b.motivo].toLowerCase(); }).join(' · ')) + '</span>' : '') + '</button>';
    }
    return html + '</div></div>';
  }

  /* ==========================================================================
     VIEW: Clientes
     ========================================================================== */
  var cacheCli = null;
  VIEWS.clientes = function () {
    var K = E.clientes, todos = statsClientes(); cacheCli = todos;
    var h = U.hojeIso(), novos = todos.filter(function (s) { return s.primeira >= U.somaDias(h, -30); }).length, sumidos = todos.filter(function (s) { return s.sumido; }).length;
    var freq = todos.filter(function (s) { return s.visitas >= 3 && s.ciclo && s.ciclo <= 21; }).length;
    var html = '<section class="pn-clientes">' + barraVisao() + '<div class="pn-resumo-faixa">' +
      faixaNum(num(todos.length), 'clientes') + faixaNum(num(freq), 'frequentes', 'Vêm a cada 3 semanas ou menos') + faixaNum(num(novos), 'novos em 30 dias') + faixaNum(num(sumidos), 'para chamar de volta', 'Passaram do tempo de costume e não têm horário marcado. O convite pelo WhatsApp só vai para quem autorizou novidades.') + '</div>' +
      '<div class="pn-barra"><div class="campo campo--icone pn-busca"><svg class="ic" aria-hidden="true"><use href="#i-busca"/></svg><input type="search" placeholder="Buscar por nome ou celular" aria-label="Buscar clientes" value="' + esc(K.busca) + '" data-cli-busca data-foco="cli-busca" autocomplete="off" spellcheck="false"></div>' +
      P.seg('cli-filtro', [{ valor: 'todos', texto: 'Todos' }, { valor: 'frequentes', texto: 'Frequentes' }, { valor: 'sumidos', texto: 'Sumidos', n: sumidos || null }, { valor: 'novos', texto: 'Novos' }], K.filtro) +
      '<div class="pn-ordem"><span class="campo-rotulo" id="rot-ordem">Ordenar</span><div data-cli-ordem></div></div></div>' +
      '<div data-lista-clientes></div></section>';
    return {
      html: html,
      montar: function (el) {
        P.select($('[data-cli-ordem]', el), {
          compacto: true, rotuloId: 'rot-ordem', valor: K.ordem,
          opcoes: [{ valor: 'visitas', texto: 'Mais visitas' }].concat(veValores() ? [{ valor: 'gasto', texto: 'Mais gasto' }] : []).concat([{ valor: 'recente', texto: 'Visita mais recente' }, { valor: 'sumido', texto: 'Há mais tempo sem vir' }, { valor: 'nome', texto: 'Nome (A–Z)' }]),
          aoMudar: function (v) { K.ordem = v; renderListaClientes(); }
        });
        var busca = $('[data-cli-busca]', el), t = 0;
        busca.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { K.busca = busca.value; K.limite = 30; renderListaClientes(); }, 120); });
        renderListaClientes();
      }
    };
  };
  P.aoSeg('cli-filtro', function (v) { E.clientes.filtro = v; E.clientes.limite = 30; renderListaClientes(); });
  function faixaNum(v, r, dica) { return '<div class="pn-resumo-faixa__item"' + (dica ? ' data-dica="' + esc(dica) + '" tabindex="0"' : '') + '><b>' + v + '</b><span>' + esc(r) + '</span></div>'; }

  function renderListaClientes() {
    var alvo = $('[data-lista-clientes]'); if (!alvo || !cacheCli) return;
    var K = E.clientes, h = U.hojeIso(), q = P.norm(K.busca.trim()), dig = U.soDigitos(K.busca);
    var l = cacheCli.filter(function (s) {
      if (K.filtro === 'frequentes' && !(s.visitas >= 3 && s.ciclo && s.ciclo <= 21)) return false;
      if (K.filtro === 'sumidos' && !s.sumido) return false;
      if (K.filtro === 'novos' && !(s.primeira >= U.somaDias(h, -30))) return false;
      if (q && P.norm(s.c.nome).indexOf(q) < 0 && !(dig.length >= 3 && s.c.telefone.indexOf(dig) > -1)) return false;
      return true;
    });
    var ord = {
      visitas: function (a, b) { return b.visitas - a.visitas || b.gasto - a.gasto; },
      gasto: function (a, b) { return b.gasto - a.gasto; },
      recente: function (a, b) { return (b.ultima || '') < (a.ultima || '') ? -1 : 1; },
      sumido: function (a, b) { return (b.diasSem == null ? -1 : b.diasSem) - (a.diasSem == null ? -1 : a.diasSem); },
      nome: function (a, b) { return a.c.nome.localeCompare(b.c.nome, 'pt-BR'); }
    }[K.ordem];
    l.sort(ord);
    if (!l.length) { alvo.innerHTML = '<div class="pn-cartao">' + vazio('i-busca', q ? 'Nenhum cliente encontrado' : 'Nenhum cliente nesse filtro', q ? 'Confira o nome ou tente pelos últimos dígitos do celular.' : '', q ? '<button type="button" class="btn btn--linha btn--p" data-acao="novo-cli-busca">' + ic('i-mais') + 'Agendar novo cliente</button>' : '') + '</div>'; return; }
    var vis = l.slice(0, K.limite);
    if (!veValores() && K.ordem === 'gasto') K.ordem = 'visitas';
    alvo.innerHTML = '<div class="pn-tabela pn-cartao' + (veValores() ? '' : ' pn-tabela--sem-gasto') + '" role="table" aria-label="Clientes"><div class="pn-tabela__cab" role="row"><span role="columnheader">Cliente</span><span role="columnheader">Visitas</span>' + (veValores() ? '<span role="columnheader">Total gasto</span>' : '') + '<span role="columnheader">Última visita</span><span role="columnheader">Próximo horário</span><span role="columnheader">Preferido</span><span role="columnheader" class="so-leitor">Ações</span></div>' +
      vis.map(function (s) {
        var convite = s.sumido && B.aceitaMarketing(s.c), w = linkWhats(s.c.telefone, convite ? msgVolta(s.c) : '');
        return '<div class="pn-tabela__linha' + (s.sumido ? ' sumido' : '') + '" role="row">' +
          '<span role="cell" class="pn-tabela__cli"><button type="button" class="pn-cli" data-acao="cliente" data-id="' + s.c.id + '">' + avCli(s.c) + '<span><b>' + esc(s.c.nome) + '</b><small>' + esc(U.fone(s.c.telefone)) + '</small></span></button></span>' +
          '<span role="cell" class="pn-num" data-r="Visitas">' + s.visitas + '</span>' +
          (veValores() ? '<span role="cell" class="pn-num" data-r="Gasto">' + moeda(s.gasto) + '</span>' : '') +
          '<span role="cell" data-r="Última">' + (s.ultima ? '<b>' + U.dataBR(s.ultima).slice(0, 5) + '</b><small>' + esc(quando(s.ultima)) + '</small>' : '<small>—</small>') + (s.sumido ? '<em class="pn-selo-sumido">Sumido</em>' : '') + '</span>' +
          '<span role="cell" data-r="Próximo">' + (s.proxima ? '<b>' + U.dataBR(s.proxima.data).slice(0, 5) + ' · ' + s.proxima.inicio + '</b><small>' + esc(quando(s.proxima.data)) + '</small>' : '<small>Sem horário</small>') + '</span>' +
          '<span role="cell" data-r="Preferido">' + (s.profFav ? avMembro(B.membro(s.profFav), 'pn-av--p') + '<small>' + esc(nomeServ(s.servFav)) + '</small>' : '<small>—</small>') + '</span>' +
          '<span role="cell" class="pn-tabela__acoes">' + (w ? '<a class="icone-btn" href="' + esc(w) + '" target="_blank" rel="noopener" aria-label="WhatsApp de ' + esc(s.c.nome) + '" data-dica="' + (convite ? 'Chamar de volta' : s.sumido ? 'WhatsApp (sem autorização para convites)' : 'WhatsApp') + '">' + ic('i-msg') + '</a>' : '') +
          '<button type="button" class="icone-btn" data-acao="novo-cli" data-id="' + s.c.id + '" aria-label="Agendar para ' + esc(s.c.nome) + '" data-dica="Agendar">' + ic('i-calendario') + '</button></span></div>';
      }).join('') + '</div>' +
      (l.length > vis.length ? '<div class="pn-mais"><button type="button" class="btn btn--linha" data-acao="cli-mais">Mostrar mais ' + Math.min(30, l.length - vis.length) + ' <small>de ' + (l.length - vis.length) + ' restantes</small></button></div>' : '<p class="pn-rodape-lista">' + l.length + (l.length === 1 ? ' cliente' : ' clientes') + '</p>');
  }

  /* ==========================================================================
     VIEW: Relatórios
     ========================================================================== */
  VIEWS.relatorios = function () {
    var R = E.rel, per = periodo(R.periodo), e = escopo(), prof = e || R.prof || '', prim = primeirasVisitas();
    var m = metricas(per.de, per.ate, prof, prim), ma = metricas(per.ant.de, per.ant.ate, prof, prim);
    var livre = R.periodo === 'periodo';
    var barra = '<div class="pn-barra pn-barra--rel"><div class="pn-ordem"><span class="campo-rotulo" id="rot-rel-per">Período</span><div data-rel-per></div></div>' +
      (livre ? '<div class="pn-rel-datas"><div class="pn-ordem"><span class="campo-rotulo">De</span><div data-rel-de></div></div><div class="pn-ordem"><span class="campo-rotulo">Até</span><div data-rel-ate></div></div></div>' : '') +
      (e ? '' : '<div class="pn-ordem"><span class="campo-rotulo" id="rot-rel-prof">Profissional</span><div data-rel-prof></div></div>') +
      (eAdmin() ? '<button type="button" class="btn btn--principal btn--p pn-contador-btn" data-acao="contador">' + ic('i-doc') + 'Fechamento para o contador</button>' : '') + '</div>';
    var compTxt = '<p class="pn-comp">Variações comparadas com ' + esc(per.comp) + ' (' + U.dataBR(per.ant.de) + ' a ' + U.dataBR(per.ant.ate) + ').</p>';
    per.comp = 'período anterior';
    var kpis = '<div class="pn-kpis pn-kpis--6">' +
      kpi('Faturamento', moeda(m.fat), 'Serviços ' + moeda(m.fatServ) + ' · produtos ' + moeda(m.fatProd) + (m.fatAss ? ' · pacotes ' + moeda(m.fatAss) : ''), null, variacao(m.fat, ma.fat, false, per.comp)) +
      kpi('Atendimentos concluídos', num(m.n), null, null, variacao(m.n, ma.n, false, per.comp)) +
      kpi('Ticket médio', moeda(m.ticket), null, null, variacao(m.ticket, ma.ticket, false, per.comp)) +
      kpi('Clientes atendidos', num(m.clientes), m.novos + (m.novos === 1 ? ' novo no período' : ' novos no período')) +
      kpi('Taxa de faltas', pct(m.taxaFaltas), null, null, variacao(m.taxaFaltas, ma.taxaFaltas, true, per.comp)) +
      kpi('Agendados pelo site', pct(m.pctSite), m.site + ' de ' + m.total + ' agendamentos') + '</div>' + compTxt;
    if (!m.total && !m.vendas.length) return { html: '<section class="pn-rel">' + barraVisao() + barra + '<div class="pn-cartao">' + vazio('i-grafico', 'Sem dados nesse período', 'Assim que houver atendimentos concluídos, os relatórios aparecem aqui.') + '</div></section>', montar: montarRel };
    var html = '<section class="pn-rel">' + barraVisao() + barra + kpis +
      '<div class="pn-rel__grade">' +
      '<article class="pn-cartao pn-rel__largo">' + comissoesEquipe(per) + '</article>' +
      '<article class="pn-cartao pn-rel__largo">' + graficoFaturamento(m, per) + '</article>' +
      (e ? '' : '<article class="pn-cartao">' + rankingEquipe(per) + '</article>') +
      '<article class="pn-cartao">' + rankingServicos(m) + '</article>' +
      '<article class="pn-cartao">' + produtosVendidos(m) + '</article>' +
      '<article class="pn-cartao">' + topClientes(m) + '</article>' +
      '<article class="pn-cartao">' + pagamentos(m) + '</article>' +
      '<article class="pn-cartao pn-rel__largo">' + mapaCalor(m) + '</article>' +
      '<article class="pn-cartao">' + origem(m) + '</article>' +
      '<article class="pn-cartao">' + faltosos(m) + '</article>' +
      '</div></section>';
    return { html: html, montar: montarRel };
  };
  function montarRel(el) {
    var ap = $('[data-rel-per]', el);
    if (ap) P.select(ap, { compacto: true, rotuloId: 'rot-rel-per', valor: E.rel.periodo, opcoes: OPCOES_PERIODO, aoMudar: function (v) {
      if (v === 'periodo' && !E.rel.de) { var q = periodo('quinzena'); E.rel.de = q.de; E.rel.ate = q.ate; }
      E.rel.periodo = v; render();
    } });
    var h = U.hojeIso();
    function atalhosDatas() { var q = periodo('quinzena'), qp = periodo('quinzenapassada'); return [{ r: 'Início da quinzena', d: q.de }, { r: 'Início da quinzena passada', d: qp.de }, { r: 'Hoje', d: h }]; }
    var de = $('[data-rel-de]', el), ate = $('[data-rel-ate]', el);
    if (de) P.data(de, { valor: E.rel.de, rotulo: 'Data inicial', atalhos: atalhosDatas, motivo: function (d) { return d > (E.rel.ate || '9999') ? 'A data inicial precisa ser antes da final.' : ''; }, aoMudar: function (d) { E.rel.de = d; render(); } });
    if (ate) P.data(ate, { valor: E.rel.ate, rotulo: 'Data final', atalhos: function () { var qp = periodo('quinzenapassada'); return [{ r: 'Hoje', d: h }, { r: 'Fim da quinzena passada', d: qp.ate }]; }, motivo: function (d) { return d < (E.rel.de || '0000') ? 'A data final precisa ser depois da inicial.' : U.difDias(E.rel.de, d) > 366 ? 'Escolha até 1 ano de período.' : ''; }, aoMudar: function (d) { E.rel.ate = d; render(); } });
    var alvo = $('[data-rel-prof]', el);
    if (alvo) P.select(alvo, {
      compacto: true, rotuloId: 'rot-rel-prof', valor: E.rel.prof,
      opcoes: [{ valor: '', texto: 'Equipe toda' }].concat(B.equipe().map(function (m) { return { valor: m.id, texto: m.nome }; })),
      aoMudar: function (v) { E.rel.prof = v; render(); }
    });
    ligarGrafico(el);
  }


  function cabRel(titulo, sub, extra) { return '<header class="pn-cartao__cab"><div><h3 class="pn-cartao__titulo">' + esc(titulo) + '</h3>' + (sub ? '<p class="pn-cartao__sub">' + esc(sub) + '</p>' : '') + '</div>' + (extra || '') + '</header>'; }
  function escalaBonita(max) {
    if (max <= 0) return { max: 1, passo: 1 };
    var bruto = max / 4, mag = Math.pow(10, Math.floor(Math.log10(bruto))), r = bruto / mag;
    var passo = (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * mag;
    return { max: Math.ceil(max / passo) * passo, passo: passo };
  }
  function graficoFaturamento(m, per) {
    var dias = U.difDias(per.de, per.ate) + 1, semanal = dias > 31, baldes = [], idx = {};
    if (semanal) {
      for (var w = U.somaDias(per.de, -U.diaSemana(per.de)); w <= per.ate; w = U.somaDias(w, 7)) { idx[w] = baldes.length; baldes.push({ chave: w, rot: U.dataBR(w < per.de ? per.de : w).slice(0, 5), fat: 0, serv: 0, prod: 0, n: 0, fim: U.somaDias(w, 6) }); }
    } else {
      for (var d = per.de; d <= per.ate; d = U.somaDias(d, 1)) { idx[d] = baldes.length; baldes.push({ chave: d, rot: U.dataBR(d).slice(0, 5), dow: U.diaSemana(d), fat: 0, serv: 0, prod: 0, n: 0 }); }
    }
    m.conc.forEach(function (a) { var k = semanal ? U.somaDias(a.data, -U.diaSemana(a.data)) : a.data, b = baldes[idx[k]]; if (b) { var v = B.valorServicos(a); b.fat += v; b.serv += v; b.n++; } });
    m.vendas.forEach(function (v) { var k = semanal ? U.somaDias(v.data, -U.diaSemana(v.data)) : v.data, b = baldes[idx[k]]; if (b) { b.fat += v.total; b.prod += v.total; } });
    var maxV = Math.max.apply(null, baldes.map(function (b) { return b.fat; })), esc2 = escalaBonita(maxV), imax = -1;
    baldes.forEach(function (b, i) { if (b.fat === maxV && imax < 0) imax = i; });
    var ticks = ''; for (var t = 0; t <= esc2.max + .001; t += esc2.passo) ticks += '<span class="pn-graf__tick" style="bottom:' + (t / esc2.max * 100) + '%"><em>' + (t >= 1000 ? (t / 1000).toLocaleString('pt-BR') + ' mil' : num(t)) + '</em></span>';
    var cada = Math.max(1, Math.ceil(baldes.length / (P.celular.matches ? 6 : 12)));
    var colunas = baldes.map(function (b, i) {
      var hpct = b.fat / esc2.max * 100, rot = semanal ? 'Semana de ' + U.dataBR(b.chave < per.de ? per.de : b.chave) : cap(P.curta(b.chave));
      return '<div class="pn-graf__slot"><button type="button" class="pn-graf__col' + (b.fat ? '' : ' zero') + '" style="--h:' + hpct.toFixed(2) + '%" data-dica-graf="' + esc(rot) + '|' + esc(moeda(b.fat)) + '|' + b.n + '|' + esc(moeda(b.serv)) + '|' + esc(moeda(b.prod)) + '" aria-label="' + esc(rot + ': ' + moeda(b.fat) + ' (serviços ' + moeda(b.serv) + ', produtos ' + moeda(b.prod) + '), ' + b.n + ' atendimentos') + '">' +
        (i === imax && b.fat ? '<span class="pn-graf__rot-max">' + esc(moedaCurta(b.fat)) + '</span>' : '') + '</button>' +
        '<span class="pn-graf__x' + (i % cada ? ' oculto' : '') + '">' + esc(semanal ? b.rot : b.rot) + '</span></div>';
    }).join('');
    var tabela = '<div class="pn-graf__tabela" ' + (E.rel.tabela ? '' : 'hidden') + '><div class="pn-tabela pn-tabela--graf" role="table"><div class="pn-tabela__cab" role="row"><span role="columnheader">' + (semanal ? 'Semana' : 'Dia') + '</span><span role="columnheader">Serviços</span><span role="columnheader">Produtos</span><span role="columnheader">Total</span><span role="columnheader">Atend.</span></div>' +
      baldes.map(function (b) { return '<div class="pn-tabela__linha" role="row"><span role="cell">' + esc(semanal ? 'Sem. ' + U.dataBR(b.chave < per.de ? per.de : b.chave).slice(0, 5) : P.curta(b.chave)) + '</span><span role="cell" class="pn-num">' + moeda(b.serv) + '</span><span role="cell" class="pn-num">' + moeda(b.prod) + '</span><span role="cell" class="pn-num"><b>' + moeda(b.fat) + '</b></span><span role="cell" class="pn-num">' + b.n + '</span></div>'; }).join('') + '</div></div>';
    return cabRel('Faturamento ' + (semanal ? 'por semana' : 'por dia'), 'Serviços concluídos e produtos vendidos · ' + moeda(m.fatServ + m.fatProd) + ' no período',
      '<button type="button" class="pn-caixa pn-caixa--p" role="checkbox" aria-checked="' + E.rel.tabela + '" data-acao="rel-tabela" data-foco="rel-tabela"><span class="pn-caixa__quadro" aria-hidden="true">' + ic('i-check') + '</span><span>Ver em tabela</span></button>') +
      '<div class="pn-graf" ' + (E.rel.tabela ? 'hidden' : '') + '><div class="pn-graf__area"><div class="pn-graf__ticks" aria-hidden="true">' + ticks + '</div><div class="pn-graf__cols" style="--n:' + baldes.length + '">' + colunas + '</div></div><div class="pn-graf__dica" hidden></div></div>' + tabela;
  }
  function ligarGrafico(el) {
    var g = $('.pn-graf', el); if (!g) return;
    var dica = $('.pn-graf__dica', g);
    function mostrar(b) {
      var p = b.getAttribute('data-dica-graf').split('|');
      dica.innerHTML = '<b>' + esc(p[1]) + '</b><span>' + esc(p[0]) + '</span><span>Serviços ' + esc(p[3]) + ' · produtos ' + esc(p[4]) + '</span><span>' + esc(p[2]) + (p[2] === '1' ? ' atendimento' : ' atendimentos') + '</span>';
      dica.hidden = false;
      var r = b.getBoundingClientRect(), gr = g.getBoundingClientRect(), dr = dica.getBoundingClientRect();
      var x = r.left - gr.left + r.width / 2 - dr.width / 2;
      dica.style.left = Math.max(0, Math.min(x, gr.width - dr.width)) + 'px';
      dica.style.top = Math.max(0, r.top - gr.top - dr.height - 10) + 'px';
      $$('.pn-graf__col', g).forEach(function (c) { c.classList.toggle('ativa', c === b); });
    }
    function esconder() { dica.hidden = true; $$('.pn-graf__col.ativa', g).forEach(function (c) { c.classList.remove('ativa'); }); }
    g.addEventListener('pointerover', function (e) { var b = e.target.closest('.pn-graf__slot'); if (b) mostrar($('.pn-graf__col', b)); });
    g.addEventListener('pointerleave', esconder);
    g.addEventListener('focusin', function (e) { var b = e.target.closest('.pn-graf__col'); if (b) mostrar(b); });
    g.addEventListener('focusout', esconder);
  }

  /* Quanto cada profissional fez no período e quanto recebe de comissão (sobre os serviços cobrados). */
  function dadosComissoes(per) {
    // Administrador vê a equipe toda (ou o profissional filtrado); barbeiro vê só os próprios ganhos.
    var e = eAdmin() ? (E.rel.prof || null) : escopo(), lista = (e ? [B.membro(e)] : B.equipe()).filter(Boolean);
    var linhas = lista.map(function (m) {
      var conc = D().agendamentos.filter(function (a) { return a.status === 'concluido' && a.prof === m.id && a.data >= per.de && a.data <= per.ate; });
      var serv = soma(conc), prod = somaVendas(vendasEm(per.de, per.ate, m.id)), pc = m.dono ? null : (m.comissao || 0);
      return { m: m, n: conc.length, nAss: conc.filter(function (a) { return a.assinatura; }).length, serv: serv, prod: prod, pc: pc, receber: pc == null ? null : Math.round(serv * pc) / 100 };
    }).filter(function (x) { return x.n || x.prod || x.m.ativo; });
    var tot = { n: 0, nAss: 0, serv: 0, prod: 0, receber: 0 };
    linhas.forEach(function (x) { tot.n += x.n; tot.nAss += x.nAss; tot.serv += x.serv; tot.prod += x.prod; tot.receber += x.receber || 0; });
    return { linhas: linhas, tot: tot, de: per.de, ate: per.ate };
  }
  function comissoesEquipe(per) {
    var c = dadosComissoes(per), um = c.linhas.length === 1;
    return cabRel(um && !eAdmin() ? 'Seus ganhos no período' : 'Comissões da equipe', U.dataBR(per.de) + ' a ' + U.dataBR(per.ate) + ' · comissão sobre os serviços cobrados',
      '<div class="pn-cartao__acoes"><button type="button" class="btn btn--linha btn--p" data-acao="com-copiar">' + ic('i-copiar') + 'Copiar</button><button type="button" class="btn btn--linha btn--p" data-acao="com-baixar">' + ic('i-doc') + 'Planilha</button></div>') +
      '<div class="pn-tabela pn-tabela--com" role="table" aria-label="Comissões por profissional"><div class="pn-tabela__cab" role="row"><span role="columnheader">Profissional</span><span role="columnheader">Atendimentos</span><span role="columnheader">Serviços</span><span role="columnheader">Comissão</span><span role="columnheader">A receber</span><span role="columnheader">Produtos</span></div>' +
      c.linhas.map(function (x) {
        return '<div class="pn-tabela__linha" role="row"><span role="cell" class="pn-com__quem">' + avMembro(x.m, 'pn-av--p') + '<b>' + esc(x.m.nome) + '</b></span>' +
          '<span role="cell" class="pn-num" data-r="Atendimentos">' + x.n + (x.nAss ? '<small>' + x.nAss + ' pelo pacote</small>' : '') + '</span>' +
          '<span role="cell" class="pn-num" data-r="Serviços">' + moeda(x.serv) + '</span>' +
          '<span role="cell" class="pn-num" data-r="Comissão">' + (x.pc == null ? '<small>Dono</small>' : x.pc + '%') + '</span>' +
          '<span role="cell" class="pn-num pn-com__receber" data-r="A receber">' + (x.receber == null ? '<small>—</small>' : '<b>' + moeda(x.receber) + '</b>') + '</span>' +
          '<span role="cell" class="pn-num" data-r="Produtos">' + moeda(x.prod) + '</span></div>';
      }).join('') +
      (um ? '' : '<div class="pn-tabela__linha pn-tabela__total" role="row"><span role="cell"><b>Total</b></span><span role="cell" class="pn-num" data-r="Atendimentos">' + c.tot.n + '</span><span role="cell" class="pn-num" data-r="Serviços">' + moeda(c.tot.serv) + '</span><span role="cell"></span><span role="cell" class="pn-num pn-com__receber" data-r="A receber"><b>' + moeda(c.tot.receber) + '</b></span><span role="cell" class="pn-num" data-r="Produtos">' + moeda(c.tot.prod) + '</span></div>') +
      '</div><p class="pn-nota">Atendimentos pelo pacote entram com valor zero' + (c.tot.nAss ? ' (' + c.tot.nAss + ' no período)' : '') + '. Produtos não entram na comissão. A porcentagem de cada um fica em Ajustes > Equipe.</p>';
  }
  function textoComissoes(c) {
    var t = ['Comissões · ' + (C.nome || 'Barbearia'), 'Período: ' + U.dataBR(c.de) + ' a ' + U.dataBR(c.ate), ''];
    c.linhas.forEach(function (x) {
      t.push(x.m.nome + (x.pc == null ? ' (dono)' : '') + ': ' + x.n + (x.n === 1 ? ' atendimento' : ' atendimentos') + ' · serviços ' + moeda(x.serv) + (x.pc == null ? '' : ' · ' + x.pc + '% = ' + moeda(x.receber)) + (x.prod ? ' · produtos ' + moeda(x.prod) : ''));
    });
    if (c.linhas.length > 1) t.push('', 'Total de comissões: ' + moeda(c.tot.receber));
    t.push('', 'Comissão sobre os serviços cobrados; atendimentos pelo pacote entram com valor zero.');
    return t.join('\n');
  }
  function planilhaComissoes(c) {
    var l = [['Profissional', 'Atendimentos', 'Pelo pacote', 'Serviços (R$)', 'Comissão (%)', 'A receber (R$)', 'Produtos vendidos (R$)']];
    c.linhas.forEach(function (x) { l.push([x.m.nome, x.n, x.nAss, n2(x.serv), x.pc == null ? 'Dono' : x.pc, x.receber == null ? '' : n2(x.receber), n2(x.prod)]); });
    l.push(['Total', c.tot.n, c.tot.nAss, n2(c.tot.serv), '', n2(c.tot.receber), n2(c.tot.prod)]);
    return '\uFEFF' + l.map(function (r) { return r.map(celula).join(';'); }).join('\r\n');
  }
  function rankingEquipe(per) {
    var prim = primeirasVisitas();
    var linhas = B.equipe().map(function (m) { var x = metricas(per.de, per.ate, m.id, prim); return { m: m, x: x }; }).sort(function (a, b) { return b.x.n - a.x.n || b.x.fat - a.x.fat; });
    var max = Math.max.apply(null, linhas.map(function (l) { return l.x.n; })) || 1;
    return cabRel('Quem mais cortou', 'Atendimentos concluídos por profissional') + '<ol class="pn-ranking">' + linhas.map(function (l, i) {
      var com = l.m.comissao ? l.x.fatServ * l.m.comissao / 100 : null;
      return '<li class="pn-ranking__item"><span class="pn-ranking__pos">' + (i + 1) + '</span>' + avMembro(l.m) +
        '<div class="pn-ranking__info"><p><b>' + esc(l.m.nome) + '</b>' + (i === 0 && l.x.n ? '<span class="pn-selo-1">' + ic('i-trofeu') + 'Mais atendimentos</span>' : '') + '</p>' +
        '<div class="pn-barra-h"><span style="width:' + (l.x.n / max * 100) + '%"></span></div>' +
        '<p class="pn-ranking__det"><span>Serviços ' + moeda(l.x.fatServ) + '</span>' + (l.x.fatProd ? '<span>Produtos ' + moeda(l.x.fatProd) + '</span>' : '') + '<span>Ticket ' + moeda(l.x.ticket) + '</span>' + (com != null ? '<span data-dica="' + l.m.comissao + '% sobre os serviços">Comissão ' + moeda(com) + '</span>' : l.m.dono ? '<span>Dono</span>' : '') + '</p></div>' +
        '<span class="pn-ranking__n"><b>' + l.x.n + '</b><small>cortes</small></span></li>';
    }).join('') + '</ol>';
  }
  function rankingServicos(m) {
    var porS = {}; m.conc.forEach(function (a) {
      var x = porS[a.servico] = porS[a.servico] || { n: 0, fat: 0 }; x.n++; x.fat += a.assinatura ? 0 : a.preco || 0;
      B.extrasDe(a).forEach(function (e) { var y = porS[e.servico] = porS[e.servico] || { n: 0, fat: 0 }; y.n++; y.fat += +e.preco || 0; });
    });
    var l = Object.keys(porS).map(function (id) { return { s: B.servico(id), n: porS[id].n, fat: porS[id].fat }; }).filter(function (x) { return x.s; }).sort(function (a, b) { return b.n - a.n; });
    var max = l.length ? l[0].n : 1;
    return cabRel('Serviços mais vendidos', m.n + ' atendimentos concluídos') + '<ul class="pn-barras">' + l.map(function (x) {
      return '<li><p class="pn-barras__rot">' + ic(icServ(x.s)) + '<b>' + esc(x.s.nome) + '</b><span>' + x.n + ' · ' + pct(x.n / m.n) + '</span></p><div class="pn-barra-h"><span style="width:' + (x.n / max * 100) + '%"></span></div><p class="pn-barras__sub">' + moeda(x.fat) + '</p></li>';
    }).join('') + '</ul>';
  }
  function produtosVendidos(m) {
    var porP = {};
    m.vendas.forEach(function (v) { v.itens.forEach(function (x) { var r = porP[x.produto] = porP[x.produto] || { nome: x.nome, qtd: 0, fat: 0 }; r.qtd += x.qtd; r.fat += x.preco * x.qtd; }); });
    var l = Object.keys(porP).map(function (k) { return porP[k]; }).sort(function (a, b) { return b.qtd - a.qtd || b.fat - a.fat; });
    var max = l.length ? l[0].qtd : 1, pctFat = m.fat ? m.fatProd / m.fat : 0;
    return cabRel('Produtos vendidos', m.vendas.length ? m.unid + (m.unid === 1 ? ' unidade · ' : ' unidades · ') + moeda(m.fatProd) + ' · ' + pct(pctFat) + ' do faturamento' : 'Nenhuma venda no período',
      '<button type="button" class="btn btn--linha btn--p" data-acao="vender">' + ic('i-sacola') + 'Lançar venda</button>') +
      (l.length ? '<ul class="pn-barras">' + l.map(function (x) {
        return '<li><p class="pn-barras__rot">' + ic('i-sacola') + '<b>' + esc(x.nome) + '</b><span>' + x.qtd + ' un.</span></p><div class="pn-barra-h"><span style="width:' + (x.qtd / max * 100) + '%"></span></div><p class="pn-barras__sub">' + moeda(x.fat) + '</p></li>';
      }).join('') + '</ul>' : '<p class="pn-cartao__vazio">' + ic('i-sacola') + 'Quando vocês lançarem vendas de shampoo, pomada e outros produtos, elas aparecem aqui.</p>');
  }
  function topClientes(m) {
    var porC = {};
    m.lista.forEach(function (a) { if (a.status === 'cancelado') return; var x = porC[a.cliente] = porC[a.cliente] || { n: 0, fat: 0, profs: [] }; x.n++; if (a.status === 'concluido') x.fat += B.valorServicos(a); x.profs.push(a.prof); });
    var l = Object.keys(porC).map(function (id) { return { c: B.cliente(id), n: porC[id].n, fat: porC[id].fat, prof: moda(porC[id].profs) }; }).filter(function (x) { return x.c; }).sort(function (a, b) { return b.n - a.n || b.fat - a.fat; }).slice(0, 8);
    return cabRel('Quem mais agendou', 'Clientes com mais horários no período') + '<ol class="pn-top">' + l.map(function (x, i) {
      return '<li><span class="pn-top__pos">' + (i + 1) + '</span><button type="button" class="pn-cli" data-acao="cliente" data-id="' + x.c.id + '">' + avCli(x.c) + '<span><b>' + esc(x.c.nome) + '</b><small>Com ' + esc(nomeMembro(x.prof)) + ' · ' + moeda(x.fat) + '</small></span></button><span class="pn-top__n"><b>' + x.n + '</b><small>' + (x.n === 1 ? 'horário' : 'horários') + '</small></span></li>';
    }).join('') + '</ol>';
  }
  function pagamentos(m) {
    var porP = { pix: 0, cartao: 0, dinheiro: 0 }, nP = { pix: 0, cartao: 0, dinheiro: 0 };
    m.conc.forEach(function (a) { var conta = false; partesPagamento(a).forEach(function (pp) { if (porP[pp.forma] != null) { porP[pp.forma] += pp.valor; if (!conta) { nP[pp.forma]++; conta = true; } } }); });
    m.vendas.forEach(function (v) { if (v.pagamento && porP[v.pagamento] != null) { porP[v.pagamento] += v.total; nP[v.pagamento]++; } });
    (m.cobs || []).forEach(function (x) { if (porP[x.cb.forma] != null) { porP[x.cb.forma] += x.cb.valor || 0; nP[x.cb.forma]++; } });
    var tot = porP.pix + porP.cartao + porP.dinheiro || 1, l = Object.keys(porP).sort(function (a, b) { return porP[b] - porP[a]; }), max = porP[l[0]] || 1;
    return cabRel('Formas de pagamento', 'Serviços, produtos e pacotes do período') + '<ul class="pn-barras">' + l.map(function (k) {
      return '<li><p class="pn-barras__rot">' + ic(ICONE_PAG[k]) + '<b>' + B.PAGAMENTOS[k] + '</b><span>' + pct(porP[k] / tot) + '</span></p><div class="pn-barra-h"><span style="width:' + (porP[k] / max * 100) + '%"></span></div><p class="pn-barras__sub">' + moeda(porP[k]) + ' · ' + nP[k] + (nP[k] === 1 ? ' pagamento' : ' pagamentos') + '</p></li>';
    }).join('') + '</ul>';
  }
  function mapaCalor(m) {
    var hs = D().ajustes.horarios, minH = 24, maxH = 0, dias = [];
    hs.forEach(function (h, i) { if (h) { minH = Math.min(minH, Math.floor(U.paraMin(h[0]) / 60)); maxH = Math.max(maxH, Math.ceil(U.paraMin(h[1]) / 60)); dias.push(i); } });
    var mapa = {}, max = 0;
    m.lista.forEach(function (a) { if (a.status === 'cancelado') return; var dw = U.diaSemana(a.data), hr = Math.floor(U.paraMin(a.inicio) / 60); if (dias.indexOf(dw) < 0) dias.push(dw); var k = dw + '-' + hr; mapa[k] = (mapa[k] || 0) + 1; max = Math.max(max, mapa[k]); });
    var ordem = [1, 2, 3, 4, 5, 6, 0].filter(function (d) { return dias.indexOf(d) > -1; }), horas = [];
    for (var h = minH; h < maxH; h++) horas.push(h);
    var pico = null; Object.keys(mapa).forEach(function (k) { if (!pico || mapa[k] > mapa[pico]) pico = k; });
    var txtPico = pico ? cap(P.DIAS[+pico.split('-')[0]]).replace('-feira', '') + ', das ' + pico.split('-')[1] + 'h às ' + (+pico.split('-')[1] + 1) + 'h' : '';
    var html = '<div class="pn-calor" style="--horas:' + horas.length + '"><span></span>' + horas.map(function (h) { return '<span class="pn-calor__h">' + h + 'h</span>'; }).join('');
    ordem.forEach(function (d) {
      html += '<span class="pn-calor__d">' + P.DIAS_CURTOS[d] + '</span>';
      horas.forEach(function (h) {
        var v = mapa[d + '-' + h] || 0, nivel = v ? Math.max(1, Math.ceil(v / max * 4)) : 0;
        html += '<span class="pn-calor__c pn-calor__c--' + nivel + '" tabindex="0" data-dica="' + esc(cap(P.DIAS[d]) + ', ' + h + 'h: ' + v + (v === 1 ? ' atendimento' : ' atendimentos')) + '" aria-label="' + esc(P.DIAS[d] + ' às ' + h + ' horas: ' + v + ' atendimentos') + '"></span>';
      });
    });
    html += '</div><div class="pn-calor__legenda" aria-hidden="true"><span>Menos</span>' + [0, 1, 2, 3, 4].map(function (n) { return '<i class="pn-calor__c pn-calor__c--' + n + '"></i>'; }).join('') + '<span>Mais</span></div>';
    return cabRel('Horários de pico', pico ? 'Mais movimento: ' + txtPico : 'Agendamentos por dia e hora') + '<div class="pn-calor__rolagem">' + html + '</div>';
  }
  function origem(m) {
    var site = m.site, painel = m.total - m.site, ps = m.total ? site / m.total : 0;
    return cabRel('Como os clientes agendam', m.total + ' agendamentos no período') +
      '<div class="pn-segmentos" role="img" aria-label="' + esc('Pelo site ' + pct(ps) + ', pelo painel ' + pct(1 - ps)) + '">' +
      (site ? '<span class="pn-segmentos__a" style="flex:' + site + '">' + (ps >= .14 ? pct(ps) : '') + '</span>' : '') +
      (painel ? '<span class="pn-segmentos__b" style="flex:' + painel + '">' + (1 - ps >= .14 ? pct(1 - ps) : '') + '</span>' : '') + '</div>' +
      '<ul class="pn-legenda-seg"><li><i class="pn-segmentos__a" aria-hidden="true"></i><b>Pelo site</b><span>' + site + ' · o próprio cliente escolheu o horário</span></li><li><i class="pn-segmentos__b" aria-hidden="true"></i><b>Pelo painel</b><span>' + painel + ' · lançados pela equipe</span></li></ul>';
  }
  function faltosos(m) {
    var porC = {}; m.lista.forEach(function (a) { if (a.status === 'faltou') porC[a.cliente] = (porC[a.cliente] || 0) + 1; });
    var l = Object.keys(porC).map(function (id) { return { c: B.cliente(id), n: porC[id] }; }).filter(function (x) { return x.c; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 5);
    return cabRel('Faltas e cancelamentos', m.faltas + (m.faltas === 1 ? ' falta' : ' faltas') + ' e ' + m.canc + (m.canc === 1 ? ' cancelamento' : ' cancelamentos')) +
      (l.length ? '<ol class="pn-top pn-top--compacto">' + l.map(function (x) {
        var w = linkWhats(x.c.telefone, '');
        return '<li><button type="button" class="pn-cli" data-acao="cliente" data-id="' + x.c.id + '">' + avCli(x.c) + '<span><b>' + esc(x.c.nome) + '</b><small>' + esc(U.fone(x.c.telefone)) + '</small></span></button><span class="pn-top__n"><b>' + x.n + '</b><small>' + (x.n === 1 ? 'falta' : 'faltas') + '</small></span>' + (w ? '<a class="icone-btn" href="' + esc(w) + '" target="_blank" rel="noopener" aria-label="WhatsApp de ' + esc(x.c.nome) + '">' + ic('i-msg') + '</a>' : '') + '</li>';
      }).join('') + '</ol>' : '<p class="pn-cartao__vazio">' + ic('i-check') + 'Ninguém faltou nesse período.</p>');
  }

  /* ==========================================================================
     VIEW: Folgas e bloqueios
     ========================================================================== */
  /* ==========================================================================
     Estoque
     ========================================================================== */
  var SIT_EST = { ok: ['Em dia', ''], baixo: ['Acabando', 'alerta'], esgotado: ['Esgotado', 'critico'], 'sem-controle': ['Sem contagem', 'neutro'] };
  var TIPO_MOV = { entrada: 'Entrada', venda: 'Venda', estorno: 'Venda desfeita', ajuste: 'Contagem' };
  function produtosEmAlerta() { return B.produtos(true).filter(function (pr) { var st = B.situacaoEstoque(pr); return st === 'baixo' || st === 'esgotado'; }); }
  function vendidos30(id) {
    var h = U.hojeIso(), de = U.somaDias(h, -29), n = 0;
    D().vendas.forEach(function (v) { if (v.data >= de && v.data <= h) v.itens.forEach(function (x) { if (x.produto === id) n += x.qtd; }); });
    return n;
  }
  function seloEstoque(pr) { var st = B.situacaoEstoque(pr), x = SIT_EST[st]; return '<em class="pn-est-selo' + (x[1] ? ' pn-est-selo--' + x[1] : '') + '">' + x[0] + '</em>'; }
  function cartaoEstoque() {
    var l = produtosEmAlerta(); if (!l.length) return '';
    return '<article class="pn-cartao pn-cartao--alerta"><header class="pn-cartao__cab"><div><h3 class="pn-cartao__titulo">Estoque acabando</h3><p class="pn-cartao__sub">' + l.length + (l.length === 1 ? ' produto precisa' : ' produtos precisam') + ' de reposição</p></div><a class="link-btn" href="#estoque">Ver estoque</a></header>' +
      '<ul class="pn-est-mini">' + l.slice(0, 4).map(function (pr) { return '<li><span>' + ic('i-caixa') + '<b>' + esc(pr.nome) + '</b></span><span><b class="pn-num">' + pr.estoque + '</b> ' + seloEstoque(pr) + '</span></li>'; }).join('') + '</ul></article>';
  }
  VIEWS.estoque = function () {
    var prods = B.produtos(), ativos = prods.filter(function (x) { return x.ativo; }), unid = 0, valor = 0, baixo = 0, esg = 0, semCont = 0;
    ativos.forEach(function (pr) { var st = B.situacaoEstoque(pr); if (st === 'sem-controle') { semCont++; return; } unid += pr.estoque; valor += pr.estoque * (pr.preco || 0); if (st === 'baixo') baixo++; if (st === 'esgotado') esg++; });
    if (!prods.length) return { html: '<section class="pn-estoque"><div class="pn-cartao">' + vazio('i-caixa', 'Nenhum produto cadastrado', eAdmin() ? 'Cadastre shampoo, pomada e outros produtos em Ajustes > Produtos. Depois, informe aqui quantos tem de cada.' : 'Peça a um administrador para cadastrar os produtos em Ajustes.') + '</div></section>' };
    var kpis = '<div class="pn-kpis">' + kpi('Unidades em estoque', num(unid), ativos.length + (ativos.length === 1 ? ' produto à venda' : ' produtos à venda')) +
      (veValores() ? kpi('Valor em estoque', moeda(valor), 'Pelo preço de venda') : kpi('Sem contagem', num(semCont), semCont ? 'Falta informar a quantidade' : 'Todos contados')) +
      kpi('Acabando', num(baixo), 'No mínimo ou abaixo') + kpi('Esgotados', num(esg), esg ? 'Não aparecem para vender' : 'Nenhum') + '</div>';
    var lista = '<article class="pn-cartao pn-est">' + cabRel('Produtos', 'A venda dá baixa sozinha; desfazer a venda devolve ao estoque') +
      '<div class="pn-est__lista">' + prods.map(function (pr) {
        var ctrl = B.controlaEstoque(pr), st = B.situacaoEstoque(pr);
        return '<div class="pn-est__item pn-est__item--' + st + (pr.ativo ? '' : ' inativo') + '" data-est="' + pr.id + '">' +
          '<span class="pn-est__ic">' + ic('i-caixa') + '</span>' +
          '<div class="pn-est__nome"><b>' + esc(pr.nome) + '</b><small>' + moeda(pr.preco) + (pr.ativo ? '' : ' · fora da venda') + ' · ' + vendidos30(pr.id) + ' vendidos em 30 dias</small></div>' +
          '<div class="pn-est__qtd"><b class="pn-num">' + (ctrl ? pr.estoque : '—') + '</b><span>' + seloEstoque(pr) + '</span></div>' +
          '<label class="pn-est__min"><span class="campo-rotulo">Mínimo</span>' + (pode('estoqueContar') ? '<input class="campo campo--p" type="text" inputmode="numeric" maxlength="4" value="' + (pr.minimo != null ? pr.minimo : '') + '" placeholder="—" data-est-min="' + pr.id + '" aria-label="Estoque mínimo de ' + esc(pr.nome) + '">' : '<span class="pn-fixo">' + (pr.minimo != null ? pr.minimo : '—') + '</span>') + '</label>' +
          '<div class="pn-est__acoes">' +
          (podeEstoque() ? '<button type="button" class="btn btn--linha btn--p" data-acao="est-entrada" data-id="' + pr.id + '" data-foco="ee-' + pr.id + '">' + ic('i-entrada') + 'Entrada</button>' : '') +
          (pode('estoqueContar') ? '<button type="button" class="btn btn--linha btn--p" data-acao="est-contar" data-id="' + pr.id + '" data-foco="ec-' + pr.id + '">' + ic('i-editar') + (ctrl ? 'Contar' : 'Informar quantidade') + '</button>' : '') +
          '<button type="button" class="icone-btn" data-acao="est-hist" data-id="' + pr.id + '" aria-label="Histórico de ' + esc(pr.nome) + '" data-dica="Histórico">' + ic('i-relogio') + '</button>' +
          '</div></div>';
      }).join('') + '</div></article>';
    var movs = B.movimentosEstoque().slice(0, 12);
    var ultimas = '<article class="pn-cartao">' + cabRel('Últimas movimentações', movs.length ? 'Entradas, vendas e contagens' : 'Nada registrado ainda') +
      (movs.length ? '<ul class="pn-est-mov">' + movs.map(itemMov).join('') + '</ul>' : '<p class="pn-cartao__vazio">' + ic('i-caixa') + 'As entradas e vendas aparecem aqui.</p>') + '</article>';
    return {
      html: '<section class="pn-estoque">' + kpis + '<div class="pn-estoque__grade">' + lista + ultimas + '</div></section>',
      montar: function (el) {
        el.addEventListener('change', function (e) {
          var inp = e.target.closest('[data-est-min]'); if (!inp) return;
          var pr = B.produto(inp.getAttribute('data-est-min')), t = inp.value.trim();
          if (t && !/^\d{1,4}$/.test(t)) { inp.classList.add('tem-erro'); P.toast('Mínimo inválido', { tipo: 'erro', sub: 'Use só números, ex.: 3.' }); return; }
          inp.classList.remove('tem-erro'); B.definirMinimo(pr.id, t === '' ? null : +t);
          P.toast(t === '' ? 'Sem aviso de estoque mínimo' : 'Mínimo atualizado', { sub: pr.nome + (t === '' ? '' : ': avisa quando chegar a ' + t + ' unidades') });
        });
      }
    };
  };
  function itemMov(m) {
    var pr = B.produto(m.produto), quem = m.por ? B.membro(m.por) : null;
    return '<li class="pn-est-mov__item pn-est-mov__item--' + m.tipo + '"><span class="pn-est-mov__qtd pn-num">' + (m.qtd > 0 ? '+' : '') + m.qtd + '</span>' +
      '<span class="pn-est-mov__info"><b>' + esc(pr ? pr.nome : 'Produto removido') + ' · ' + esc(TIPO_MOV[m.tipo] || m.tipo) + '</b><small>' + esc(horaCurta(m.em)) + (quem ? ' · ' + esc(quem.nome) : '') + (m.obs && m.tipo !== 'venda' && m.tipo !== 'estorno' ? ' · ' + esc(m.obs) : '') + '</small></span>' +
      '<span class="pn-est-mov__saldo"><small>Ficou</small><b class="pn-num">' + m.saldo + '</b></span></li>';
  }
  function popEstoque(ancora, id, modo) {
    var pr = B.produto(id); if (!pr) return;
    var entrada = modo === 'entrada', ctrl = B.controlaEstoque(pr);
    var html = '<div class="pn-form pn-form--pop pn-est-pop"><p class="pn-confirma__titulo">' + (entrada ? 'Entrada · ' : 'Contagem · ') + esc(pr.nome) + '</p>' +
      '<p class="pn-confirma__texto">' + (entrada ? 'Quantas unidades chegaram?' + (ctrl ? ' Hoje há ' + pr.estoque + '.' : '') : 'Quantas unidades há na barbearia agora? O estoque passa a ser esse número.') + '</p>' +
      '<div class="pn-passo pn-passo--g" role="group" aria-label="Quantidade"><button type="button" class="icone-btn" data-pq="-1" aria-label="Menos">−</button><input class="campo pn-passo__campo" type="text" inputmode="numeric" maxlength="5" value="' + (entrada ? 1 : (ctrl ? pr.estoque : 0)) + '" data-pq-v data-foco-inicial aria-label="Quantidade"><button type="button" class="icone-btn" data-pq="1" aria-label="Mais">+</button></div>' +
      '<label class="campo-bloco"><span class="campo-rotulo">Observação <small>(opcional)</small></span><input class="campo" type="text" maxlength="60" placeholder="' + (entrada ? 'Ex.: fornecedor, nota fiscal' : 'Ex.: inventário do mês') + '" data-pq-obs></label>' +
      '<p class="erro" data-pq-erro hidden><span class="ponto ponto--critico" aria-hidden="true"></span><span data-txt></span></p>' +
      '<div class="pn-confirma__acoes"><button type="button" class="btn btn--linha btn--p" data-nao>Cancelar</button><button type="button" class="btn btn--principal btn--p" data-sim>' + (entrada ? 'Registrar entrada' : 'Salvar contagem') + '</button></div></div>';
    P.pop(ancora, html, function (el, fechar) {
      var v = $('[data-pq-v]', el), er = $('[data-pq-erro]', el);
      function ler() { var t = v.value.trim(); return /^\d{1,5}$/.test(t) ? +t : NaN; }
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-pq]');
        if (b) { var n = ler(); v.value = Math.max(entrada ? 1 : 0, Math.min(99999, (isNaN(n) ? 0 : n) + (+b.getAttribute('data-pq')))); er.hidden = true; return; }
        if (e.target.closest('[data-nao]')) { fechar(true); return; }
        if (!e.target.closest('[data-sim]')) return;
        var n2 = ler();
        if (isNaN(n2) || (entrada && n2 < 1)) { er.hidden = false; $('[data-txt]', er).textContent = entrada ? 'Informe quantas unidades chegaram (1 ou mais).' : 'Informe a quantidade contada (0 ou mais).'; v.focus(); return; }
        try {
          var obs = $('[data-pq-obs]', el).value.trim();
          if (entrada) B.entradaEstoque(id, n2, perfilId, obs); else B.ajustarEstoque(id, n2, perfilId, obs);
        } catch (err) { er.hidden = false; $('[data-txt]', er).textContent = err.message; return; }
        fechar(true);
        P.toast(entrada ? 'Entrada registrada' : 'Contagem salva', { sub: pr.nome + ': agora há ' + B.produto(id).estoque + (B.produto(id).estoque === 1 ? ' unidade' : ' unidades') + '.' });
      });
      v.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('[data-sim]', el).click(); } });
    }, { rotulo: entrada ? 'Entrada de mercadoria' : 'Contagem de estoque' });
  }
  function abrirHistEstoque(id) {
    var pr = B.produto(id); if (!pr) return;
    P.abrirGaveta({
      titulo: pr.nome, sobre: 'Histórico do estoque',
      render: function (corpo) {
        var l = B.movimentosEstoque(id);
        corpo.innerHTML = '<div class="pn-form"><div class="pn-est-hist__topo"><div><span class="campo-rotulo">Em estoque</span><b class="pn-num">' + (B.controlaEstoque(pr) ? pr.estoque : '—') + '</b></div>' + seloEstoque(pr) + '</div>' +
          (l.length ? '<ul class="pn-est-mov">' + l.slice(0, 80).map(itemMov).join('') + '</ul>' : vazio('i-relogio', 'Sem movimentações', 'Informe a quantidade para começar a controlar o estoque deste produto.')) + '</div>';
      }
    });
  }

  VIEWS.folgas = function () {
    var F = E.folgas, e = escopo(); if (!eAdmin()) F.quem = perfilId; else if (F.quem == null) F.quem = e || '';
    var h = U.hojeIso();
    var lista = D().bloqueios.filter(function (b) { return b.ate >= h && (!e || !b.prof || b.prof === e); }).sort(function (a, b) { return a.de < b.de ? -1 : 1; });
    var html = '<section class="pn-folgas">' + barraVisao() + '<div class="pn-folgas__grade">' +
      '<article class="pn-cartao pn-folgas__cal">' + calendarioFolgas() + '</article>' +
      '<div class="pn-folgas__lado"><article class="pn-cartao pn-folgas__form">' + formFolga() + '</article>' +
      '<article class="pn-cartao">' + cabRel('Próximos bloqueios', lista.length ? lista.length + (lista.length === 1 ? ' período marcado' : ' períodos marcados') : '') +
      (lista.length ? '<ul class="pn-bloq-lista">' + lista.map(function (b) {
        var pode = !e || b.prof === e;
        return '<li><span class="pn-folgas-mini__data"><b>' + U.dataBR(b.de).slice(0, 5) + '</b><small>' + P.DIAS_CURTOS[U.diaSemana(b.de)] + '</small></span><span class="pn-bloq-lista__info"><b>' + esc(b.prof ? nomeMembro(b.prof) : 'Barbearia toda') + ' · ' + esc(B.MOTIVOS[b.motivo]) + '</b><small>' +
          (b.de !== b.ate ? 'Até ' + U.dataBR(b.ate) + ' · ' : '') + (b.inicio ? b.inicio + '–' + b.fim : 'Dia inteiro') + (b.obs ? ' · ' + esc(b.obs) : '') + '</small></span>' +
          (pode ? '<button type="button" class="icone-btn" data-acao="folga-remover" data-id="' + b.id + '" aria-label="Remover bloqueio" data-dica="Remover">' + ic('i-lixo') + '</button>' : '') + '</li>';
      }).join('') + '</ul>' : '<p class="pn-cartao__vazio">' + ic('i-folga') + 'Nada marcado. Selecione os dias no calendário para bloquear.</p>') + '</article>' +
      '<article class="pn-cartao pn-func"><header class="pn-cartao__cab"><div><h3 class="pn-cartao__titulo">Funcionamento semanal</h3><p class="pn-cartao__sub">' + esc(resumoHorarios()) + '</p></div>' + (eAdmin() ? '<a class="link-btn" href="#ajustes" data-acao="ir-horarios">Editar</a>' : '') + '</header></article>' +
      '</div></div></section>';
    return {
      html: html,
      montar: function (el) {
        var obs = $('[data-folga-obs]', el); if (obs) obs.addEventListener('input', function () { F.obs = obs.value; });
        ['inicio', 'fim'].forEach(function (k) {
          var alvo = $('[data-folga-' + k + ']', el); if (!alvo) return;
          P.select(alvo, { compacto: true, rotulo: k === 'inicio' ? 'Das' : 'Até', valor: F[k], opcoes: opcoesHoras(), aoMudar: function (v) { F[k] = v; render(); } });
        });
        var cal = $('.pn-fcal__grade', el);
        if (cal) cal.addEventListener('pointerover', function (ev) {
          if (!F.de || F.ate) return;
          var b = ev.target.closest('[data-fdia]'); if (!b) return;
          var alvoD = b.getAttribute('data-fdia');
          $$('[data-fdia]', cal).forEach(function (x) { var d = x.getAttribute('data-fdia'); x.classList.toggle('previa', alvoD >= F.de && d > F.de && d <= alvoD); });
        });
      }
    };
  };
  function resumoHorarios() {
    var hs = D().ajustes.horarios, grupos = [], ordem = [2, 3, 4, 5, 6, 0, 1];
    ordem.forEach(function (d) { var h = hs[d], k = h ? h.join('–') : 'x', u = grupos[grupos.length - 1]; if (u && u.k === k) u.d.push(d); else grupos.push({ k: k, d: [d], h: h }); });
    return grupos.map(function (g) { var n = g.d.map(function (d) { return P.DIAS_CURTOS[d]; }); return (n.length > 2 ? n[0] + '–' + n[n.length - 1] : n.join(' e ')) + ' ' + (g.h ? g.h[0] + '–' + g.h[1] : 'fechado'); }).join(' · ');
  }
  function opcoesHoras() { var o = []; for (var m = 6 * 60; m <= 23 * 60; m += 30) o.push({ valor: U.paraHora(m), texto: U.paraHora(m) }); return o; }
  function calendarioFolgas() {
    var F = E.folgas, m1 = F.mes, d0 = U.deIso(m1), mes = d0.getMonth(), inicio = U.somaDias(m1, -d0.getDay()), h = U.hojeIso(), e = escopo();
    var semanas = Math.ceil((d0.getDay() + new Date(d0.getFullYear(), mes + 1, 0).getDate()) / 7);
    var html = '<header class="pn-cartao__cab pn-fcal__cab"><div><h3 class="pn-cartao__titulo">' + cap(P.MESES[mes]) + ' <span>' + d0.getFullYear() + '</span></h3><p class="pn-cartao__sub">Toque no primeiro e no último dia do período</p></div>' +
      '<div class="pn-navdata"><button type="button" class="icone-btn icone-btn--linha" data-acao="fmes" data-delta="-1" aria-label="Mês anterior">' + ic('i-esq') + '</button><button type="button" class="icone-btn icone-btn--linha" data-acao="fmes" data-delta="1" aria-label="Próximo mês">' + ic('i-dir') + '</button></div></header>' +
      '<div class="pn-fcal__semana" aria-hidden="true">' + P.DIAS_CURTOS.map(function (d) { return '<span>' + d + '</span>'; }).join('') + '</div><div class="pn-fcal__grade" role="grid" aria-label="Escolher período">';
    for (var i = 0; i < semanas * 7; i++) {
      var d = U.somaDias(inicio, i), dd = U.deIso(d), f = B.faixa(d), fora = dd.getMonth() !== mes, passado = d < h;
      var bl = D().bloqueios.filter(function (b) { return b.de <= d && b.ate >= d && (!e || !b.prof || b.prof === e); });
      var noRange = F.de && ((F.ate && d >= F.de && d <= F.ate) || (!F.ate && d === F.de));
      var cls = 'pn-fcal__dia' + (fora ? ' fora' : '') + (d === h ? ' hoje' : '') + (!f ? ' fechado' : '') + (noRange ? ' sel' : '') + (d === F.de ? ' ini' : '') + (d === (F.ate || F.de) ? ' fim' : '') + (passado ? ' passado' : '');
      var agsN = f ? B.porData(d).filter(function (a) { return a.status === 'agendado' && noEscopo(a); }).length : 0;
      html += '<button type="button" class="' + cls + '" data-acao="fdia" data-fdia="' + d + '"' + (passado ? ' aria-disabled="true"' : '') + ' aria-pressed="' + !!noRange + '" aria-label="' + esc(cap(P.extenso(d)) + (!f ? ', fechado' : '') + (bl.length ? ', ' + bl.length + ' bloqueio' : '')) + '">' +
        '<span class="pn-fcal__num">' + dd.getDate() + '</span>' +
        (!f ? '<span class="pn-fcal__tag">Fechado</span>' : '') +
        bl.slice(0, 2).map(function (b) { return '<span class="pn-fcal__bloq' + (!b.prof ? ' casa' : '') + '">' + esc(!b.prof ? (b.obs && b.motivo === 'feriado' ? 'Feriado' : B.MOTIVOS[b.motivo]) : nomeMembro(b.prof)) + '</span>'; }).join('') +
        (agsN && !fora ? '<span class="pn-fcal__ags">' + agsN + '</span>' : '') + '</button>';
    }
    return html + '</div>';
  }
  function conflitosFolga() {
    var F = E.folgas; if (!F.de) return [];
    var ate = F.ate || F.de;
    return D().agendamentos.filter(function (a) {
      if (a.status !== 'agendado' || a.data < F.de || a.data > ate) return false;
      if (F.quem && a.prof !== F.quem) return false;
      if (!F.diaInteiro) { var i = U.paraMin(F.inicio), f = U.paraMin(F.fim); if (!(U.paraMin(a.inicio) < f && fimMin(a) > i)) return false; }
      return true;
    }).sort(porHora);
  }
  function formFolga() {
    var F = E.folgas, e = escopo(), ate = F.ate || F.de, n = F.de ? U.difDias(F.de, ate) + 1 : 0, conf = conflitosFolga();
    var quem = !eAdmin() ? '<p class="pn-fixo">' + avMembro(B.membro(e), 'pn-av--p') + esc(nomeMembro(e)) + '</p>' :
      P.seg('folga-quem', [{ valor: '', texto: 'Barbearia toda' }].concat(B.equipe(true).map(function (m) { return { valor: m.id, texto: m.nome }; })), F.quem, 'pn-seg--quebra');
    var motivos = Object.keys(B.MOTIVOS).filter(function (k) { return eAdmin() || k !== 'feriado'; });
    return cabRel('Novo bloqueio', 'Dias ou horários em que não haverá atendimento') +
      '<div class="pn-form">' +
      '<div class="pn-campo"><p class="campo-rotulo">Período</p>' + (F.de ? '<p class="pn-periodo"><b>' + esc(P.curta(F.de)) + (F.ate && F.ate !== F.de ? ' → ' + esc(P.curta(F.ate)) : '') + '</b><span>' + n + (n === 1 ? ' dia' : ' dias') + '</span><button type="button" class="link-btn" data-acao="flimpar">Limpar</button></p>' : '<p class="pn-periodo pn-periodo--vazio">' + ic('i-calendario') + 'Escolha no calendário</p>') + '</div>' +
      '<div class="pn-campo"><p class="campo-rotulo">Quem não atende</p>' + quem + '</div>' +
      '<div class="pn-campo pn-campo--linha"><span class="campo-rotulo" id="rot-dia-inteiro">Dia inteiro</span>' + P.chave('data-acao="fdia-inteiro" aria-labelledby="rot-dia-inteiro" data-foco="fdi"', F.diaInteiro) + '</div>' +
      (F.diaInteiro ? '' : '<div class="pn-campo pn-horas"><div><span class="campo-rotulo">Das</span><div data-folga-inicio></div></div><div><span class="campo-rotulo">Até</span><div data-folga-fim></div></div></div>' + (U.paraMin(F.fim) <= U.paraMin(F.inicio) ? '<p class="erro"><span class="ponto ponto--critico" aria-hidden="true"></span>O horário final precisa ser depois do inicial.</p>' : '')) +
      '<div class="pn-campo"><p class="campo-rotulo" id="rot-motivo">Motivo</p><div class="pn-chips" role="radiogroup" aria-labelledby="rot-motivo">' + motivos.map(function (k) {
        return '<button type="button" class="pn-chip" role="radio" aria-checked="' + (F.motivo === k) + '" data-acao="fmotivo" data-motivo="' + k + '" data-foco="fm-' + k + '">' + esc(B.MOTIVOS[k]) + '</button>';
      }).join('') + '</div></div>' +
      '<div class="pn-campo"><label class="campo-rotulo" for="folga-obs">Observação <small>(opcional)</small></label><input id="folga-obs" class="campo" type="text" maxlength="60" placeholder="Ex.: Natal, curso de colorimetria" value="' + esc(F.obs) + '" data-folga-obs></div>' +
      (conf.length ? '<div class="pn-aviso"><p class="pn-aviso__titulo"><span class="ponto ponto--critico" aria-hidden="true"></span>' + conf.length + (conf.length === 1 ? ' cliente já agendado nesse período' : ' clientes já agendados nesse período') + '</p><ul class="pn-aviso__lista">' +
        conf.slice(0, 6).map(function (a) { var c = B.cliente(a.cliente) || {}, w = linkWhats(c.telefone, 'Olá, ' + primeiroNome(c.nome) + '! Precisamos remarcar seu horário de ' + P.curta(a.data) + ' às ' + a.inicio + '. Qual outro dia fica bom para você?'); return '<li><span><b>' + esc(c.nome) + '</b><small>' + esc(curtaHora(a)) + ' · ' + esc(nomeMembro(a.prof)) + '</small></span>' + (w ? '<a class="icone-btn" href="' + esc(w) + '" target="_blank" rel="noopener" aria-label="Avisar ' + esc(c.nome) + ' no WhatsApp" data-dica="Avisar no WhatsApp">' + ic('i-msg') + '</a>' : '') + '</li>'; }).join('') +
        (conf.length > 6 ? '<li><small>e mais ' + (conf.length - 6) + '</small></li>' : '') + '</ul>' + P.caixa('data-acao="fcancelar" data-foco="fcanc"', F.cancelar, 'Cancelar esses agendamentos ao bloquear') + '</div>' : '') +
      '<button type="button" class="btn btn--principal btn--bloco" data-acao="folga-salvar"' + (F.de && (F.diaInteiro || U.paraMin(F.fim) > U.paraMin(F.inicio)) ? '' : ' disabled') + '>' + ic('i-folga') + 'Bloquear ' + (n > 1 ? n + ' dias' : 'período') + '</button></div>';
  }
  P.aoSeg('folga-quem', function (v) { E.folgas.quem = v; render(); });

  /* ==========================================================================
     VIEW: Ajustes
     ========================================================================== */
  VIEWS.ajustes = function () {
    var aba = E.ajustes.aba, html = '<section class="pn-ajustes"><div class="pn-barra">' + P.seg('aj-aba', [{ valor: 'servicos', texto: 'Serviços', icone: 'i-tesoura' }, { valor: 'produtos', texto: 'Produtos', icone: 'i-sacola' }, { valor: 'equipe', texto: 'Equipe', icone: 'i-clientes' }, { valor: 'horarios', texto: 'Horários', icone: 'i-relogio' }, { valor: 'dados', texto: 'Dados', icone: 'i-ajustes' }], aba) + '</div>';
    if (aba === 'servicos') html += ajServicos();
    else if (aba === 'produtos') html += ajProdutos();
    else if (aba === 'equipe') html += ajEquipe();
    else if (aba === 'horarios') html += ajHorarios();
    else html += ajDados();
    return { html: html + '</section>', montar: montarAjustes };
  };
  P.aoSeg('aj-aba', function (v) { E.ajustes.aba = v; render(); });
  /* Resumo do que muda por profissional: "Vitor R$ 70", "Só Vitor" ou "Mesmo valor para todos". */
  function resumoPorProf(s) {
    var g = B.precosDoServico(s), eq = B.equipe(true);
    if (g.length === 1) return g[0].profs.length < eq.length ? 'Só ' + g[0].profs.map(nomeMembro).join(' e ') : 'Mesmo valor para todos';
    return g.slice(1).map(function (x) { return x.profs.map(nomeMembro).join(' e ') + ' ' + (x.preco != null ? moeda(x.preco) : 'sob consulta') + (x.duracao !== g[0].duracao ? ' · ' + x.duracao + ' min' : ''); }).join(' · ');
  }
  /* Texto curto do preço de um serviço (lista de serviços do novo agendamento). */
  function precoCurtoServ(s) {
    var g = B.precosDoServico(s), nums = g.filter(function (x) { return x.preco != null; });
    if (!nums.length) return 'Sob consulta';
    var vals = nums.map(function (x) { return x.preco; }), min = Math.min.apply(null, vals);
    return (nums.length < g.length || min !== Math.max.apply(null, vals) ? 'a partir de ' : '') + moeda(min);
  }
  function blocoPorProf(s) {
    var aberto = !!(E.ajustes.pp || {})[s.id];
    return '<div class="pn-aj-pp' + (aberto ? ' aberto' : '') + '">' +
      '<button type="button" class="pn-aj-pp__abrir" data-acao="aj-pp-abrir" data-id="' + s.id + '" aria-expanded="' + aberto + '" data-foco="pp-' + s.id + '">' + ic('i-clientes') + '<span>Por profissional</span><small data-pp-resumo>' + esc(resumoPorProf(s)) + '</small>' + ic('i-chevron', 'pn-aj-pp__seta') + '</button>' +
      (aberto ? '<div class="pn-aj-pp__lista">' + B.equipe(true).map(function (m) {
        var faz = B.fazServico(s, m.id), o = (s.porProf || {})[m.id] || {};
        return '<div class="pn-aj-pp__item' + (faz ? '' : ' off') + '" data-prof="' + m.id + '">' +
          '<span class="pn-aj-pp__quem">' + avMembro(m, 'pn-av--p') + '<b>' + esc(m.nome) + '</b></span>' +
          '<span class="pn-aj-pp__faz"><span class="campo-rotulo" id="rot-pf-' + s.id + '-' + m.id + '">Faz</span>' + P.chave('data-acao="aj-pp-faz" data-id="' + s.id + '" data-prof="' + m.id + '" aria-labelledby="rot-pf-' + s.id + '-' + m.id + '" data-foco="pf-' + s.id + '-' + m.id + '"', faz) + '</span>' +
          '<label class="pn-aj-campo"><span class="campo-rotulo">Preço</span><span class="campo campo--icone pn-moeda"><b aria-hidden="true">R$</b><input type="text" inputmode="decimal" value="' + (o.preco != null ? String(o.preco).replace('.', ',') : '') + '" placeholder="' + (s.preco != null ? 'Igual: ' + String(s.preco).replace('.', ',') : 'Sob consulta') + '" data-aj-pp="preco" data-prof="' + m.id + '"' + (faz ? '' : ' disabled') + ' aria-label="Preço com ' + esc(m.nome) + '"></span></label>' +
          '<div class="pn-aj-campo"><span class="campo-rotulo" id="rot-pd-' + s.id + '-' + m.id + '">Duração</span><div data-aj-pp-dur="' + s.id + '" data-prof="' + m.id + '" data-rot="rot-pd-' + s.id + '-' + m.id + '"' + (faz ? '' : ' data-off') + '></div></div>' +
          '</div>';
      }).join('') + '<p class="pn-nota">Preço ou duração em branco seguem o valor do serviço. Quem não faz o serviço não aparece para ele no site.</p></div>' : '') +
      '</div>';
  }
  function ajServicos() {
    return '<article class="pn-cartao">' + cabRel('Serviços e preços', 'O site e a agenda usam estes valores e durações. Em "Por profissional", defina valores diferentes ou quem faz cada serviço') +
      '<div class="pn-aj-lista">' + D().servicos.map(function (s) {
        return '<div class="pn-aj-serv" data-serv="' + s.id + '"><div class="pn-aj-linha pn-aj-linha--serv' + (s.ativo ? '' : ' inativo') + '">' +
          '<span class="pn-aj-ic">' + ic(icServ(s)) + '</span>' +
          '<label class="pn-aj-campo pn-aj-campo--nome"><span class="campo-rotulo">Nome</span><input class="campo" type="text" maxlength="40" value="' + esc(s.nome) + '" data-aj="nome" data-foco="sn-' + s.id + '"></label>' +
          '<label class="pn-aj-campo pn-aj-campo--preco"><span class="campo-rotulo">Preço</span><span class="campo campo--icone pn-moeda"><b aria-hidden="true">R$</b><input type="text" inputmode="decimal" value="' + (s.preco != null ? String(s.preco).replace('.', ',') : '') + '" placeholder="Sob consulta" data-aj="preco" data-foco="sp-' + s.id + '"></span></label>' +
          '<div class="pn-aj-campo pn-aj-campo--dur"><span class="campo-rotulo" id="rot-dur-' + s.id + '">Duração</span><div data-aj-dur="' + s.id + '" data-rot="rot-dur-' + s.id + '"></div></div>' +
          '<div class="pn-aj-campo pn-aj-campo--ativo"><span class="campo-rotulo" id="rot-at-' + s.id + '">No site</span>' + P.chave('data-acao="aj-serv-ativo" data-id="' + s.id + '" aria-labelledby="rot-at-' + s.id + '" data-foco="sa-' + s.id + '"', s.ativo) + '</div></div>' +
          blocoPorProf(s) + '</div>';
      }).join('') + '</div></article>';
  }
  P.aoSeg('colab-perfil', function (v) { E.ajustes.colabPerfil = v; var d = $('[data-colab-desc]'); if (d) d.textContent = DESC_PERFIL[v]; });
  function ajProdutos() {
    var l = D().produtos;
    return '<article class="pn-cartao">' + cabRel('Produtos à venda', 'Nome e preço fixo para lançar nas vendas do balcão ou do atendimento' + (D().demo ? ' · preços de exemplo, troque pelos reais' : '')) +
      '<div class="pn-prod-novo"><label class="pn-aj-campo pn-aj-campo--nome"><span class="campo-rotulo">Nome do produto</span><input class="campo" type="text" maxlength="40" placeholder="Ex.: Shampoo antiqueda" data-prod-novo-nome data-foco="prod-novo-nome"></label>' +
      '<label class="pn-aj-campo pn-aj-campo--preco"><span class="campo-rotulo">Preço</span><span class="campo campo--icone pn-moeda"><b aria-hidden="true">R$</b><input type="text" inputmode="decimal" placeholder="0,00" data-prod-novo-preco></span></label>' +
      '<button type="button" class="btn btn--principal" data-acao="prod-add">' + ic('i-mais') + 'Adicionar</button></div>' +
      '<p class="erro" data-prod-erro hidden><span class="ponto ponto--critico" aria-hidden="true"></span><span></span></p>' +
      (l.length ? '<div class="pn-aj-lista">' + l.map(function (p) {
        return '<div class="pn-aj-linha pn-aj-linha--prod' + (p.ativo ? '' : ' inativo') + '" data-produto="' + p.id + '"><span class="pn-aj-ic">' + ic('i-sacola') + '</span>' +
          '<label class="pn-aj-campo pn-aj-campo--nome"><span class="campo-rotulo">Nome</span><input class="campo" type="text" maxlength="40" value="' + esc(p.nome) + '" data-aj="nome" data-foco="prn-' + p.id + '"></label>' +
          '<label class="pn-aj-campo pn-aj-campo--preco"><span class="campo-rotulo">Preço</span><span class="campo campo--icone pn-moeda"><b aria-hidden="true">R$</b><input type="text" inputmode="decimal" value="' + String(p.preco).replace('.', ',') + '" data-aj="preco" data-foco="prp-' + p.id + '"></span></label>' +
          '<div class="pn-aj-campo pn-aj-campo--ativo"><span class="campo-rotulo" id="rot-pa-' + p.id + '">À venda</span>' + P.chave('data-acao="prod-ativo" data-id="' + p.id + '" aria-labelledby="rot-pa-' + p.id + '" data-foco="pra-' + p.id + '"', p.ativo) + '</div>' +
          '<button type="button" class="icone-btn pn-aj-remover" data-acao="prod-remover" data-id="' + p.id + '" aria-label="Remover ' + esc(p.nome) + '" data-dica="Remover produto">' + ic('i-lixo') + '</button></div>';
      }).join('') + '</div>' : vazio('i-sacola', 'Nenhum produto cadastrado', 'Adicione o primeiro acima, com nome e preço. Ele passa a aparecer na hora de vender.')) + '</article>';
  }
  function precoDigitado(t) { t = String(t || '').trim().replace(/\./g, '').replace(',', '.'); if (!t) return NaN; var n = Number(t); return isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : NaN; }
  var DESC_PERFIL = {
    recepcao: 'Recepção: começa vendo a agenda de todos, os clientes, os lembretes, as vendas e o estoque, e fechando comandas, sem faturamento, relatórios nem pacotes. Depois de adicionar, dá para ligar ou desligar cada item.',
    barbeiro: 'Barbeiro: atende clientes, aparece no site e na agenda, entra nos relatórios e na comissão. Começa vendo só a própria agenda; dá para ajustar o que vê e faz, ou ligar o acesso total.'
  };
  function linhaMembro(m) {
        if (m.perfil === 'recepcao') return '<div class="pn-aj-linha pn-aj-linha--eq' + (m.ativo ? '' : ' inativo') + '" data-membro="' + m.id + '">' + avMembro(m, 'pn-av--g') +
          '<label class="pn-aj-campo pn-aj-campo--nome"><span class="campo-rotulo">Nome</span><input class="campo" type="text" maxlength="30" value="' + esc(m.nome) + '" data-aj="nome" data-foco="mn-' + m.id + '"></label>' +
          '<label class="pn-aj-campo"><span class="campo-rotulo">Função</span><input class="campo" type="text" maxlength="30" value="' + esc(m.rotulo) + '" data-aj="rotulo" data-foco="mr-' + m.id + '"></label>' +
          '<div class="pn-aj-campo pn-aj-campo--com"><span class="campo-rotulo">Comissão</span><p class="pn-fixo">—</p></div>' +
          '<div class="pn-aj-campo pn-aj-campo--ativo"><span class="campo-rotulo">Perfil</span><p class="pn-fixo pn-selo-perfil">Recepção</p></div>' +
          '<div class="pn-aj-campo pn-aj-campo--ativo"><span class="campo-rotulo" id="rot-ma-' + m.id + '">Acesso</span>' + P.chave('data-acao="aj-membro-ativo" data-id="' + m.id + '" aria-labelledby="rot-ma-' + m.id + '" data-foco="ma-' + m.id + '"', m.ativo) + '</div>' +
          linhaPinEquipe(m) + '</div>';
        return '<div class="pn-aj-linha pn-aj-linha--eq' + (m.ativo ? '' : ' inativo') + '" data-membro="' + m.id + '">' + avMembro(m, 'pn-av--g') +
          '<label class="pn-aj-campo pn-aj-campo--nome"><span class="campo-rotulo">Nome</span><input class="campo" type="text" maxlength="30" value="' + esc(m.nome) + '" data-aj="nome" data-foco="mn-' + m.id + '"></label>' +
          '<label class="pn-aj-campo"><span class="campo-rotulo">Função</span><input class="campo" type="text" maxlength="30" value="' + esc(m.rotulo) + '" data-aj="rotulo" data-foco="mr-' + m.id + '"></label>' +
          '<div class="pn-aj-campo pn-aj-campo--com"><span class="campo-rotulo">Comissão</span>' + (m.dono ? '<p class="pn-fixo">Dono</p>' :
            '<div class="pn-passo" role="group" aria-label="Comissão de ' + esc(m.nome) + '"><button type="button" class="icone-btn" data-acao="aj-com" data-id="' + m.id + '" data-delta="-5" aria-label="Diminuir">−</button><span class="pn-passo__v" aria-live="polite">' + (m.comissao || 0) + '%</span><button type="button" class="icone-btn" data-acao="aj-com" data-id="' + m.id + '" data-delta="5" aria-label="Aumentar">+</button></div>') + '</div>' +
          '<div class="pn-aj-campo pn-aj-campo--ativo"><span class="campo-rotulo" id="rot-adm-' + m.id + '">Acesso total</span>' + P.chave('data-acao="aj-membro-admin" data-id="' + m.id + '" aria-labelledby="rot-adm-' + m.id + '" data-foco="adm-' + m.id + '"', m.admin !== false) + '</div>' +
          '<div class="pn-aj-campo pn-aj-campo--ativo"><span class="campo-rotulo" id="rot-ma-' + m.id + '">Atendendo</span>' + (m.dono ? '<p class="pn-fixo">Sempre</p>' : P.chave('data-acao="aj-membro-ativo" data-id="' + m.id + '" aria-labelledby="rot-ma-' + m.id + '" data-foco="ma-' + m.id + '"', m.ativo)) + '</div>' +
          linhaPinEquipe(m) + '</div>';
  }
  /* Situação do PIN de cada pessoa. Com o banco ligado, quem não tem PIN entra com um código gerado aqui. */
  function linhaPinEquipe(m) {
    var eu = m.id === perfilId, txt, botao = '';
    if (m.pinEquipe && m.pinEquipe.criadoEm) txt = 'criado em ' + U.dataBR(String(m.pinEquipe.criadoEm).slice(0, 10));
    else if (SRV && m.convite && m.convite.expiraEm) txt = 'código de primeiro acesso gerado, vale até ' + U.dataBR(String(m.convite.expiraEm).slice(0, 10));
    else txt = SRV ? 'sem acesso ainda: gere o código de primeiro acesso' : 'ainda não criado, cria no primeiro acesso';
    if (eu && m.pinEquipe) botao = 'Trocar meu PIN';
    else if (!eu && SRV) botao = m.pinEquipe ? 'Gerar código novo' : 'Gerar código';
    else if (!eu && m.pinEquipe) botao = 'Redefinir';
    return '<p class="pn-aj-sub">' + ic('i-cadeado') + '<span>PIN do painel: ' + esc(txt) + '</span>' + (botao ? '<button type="button" class="link-btn" data-acao="pin-equipe-redefinir" data-id="' + m.id + '">' + botao + '</button>' : '') + '</p>';
  }
  /* O que um colaborador sem acesso total pode ver e fazer (editável pelo administrador). */
  function resumoPermissoes(m) {
    if (m.perfil !== 'recepcao' && m.admin !== false) return 'Acesso total: vê e faz tudo';
    var mud = Object.keys(m.permissoes || {}).length;
    return mud ? 'Personalizado · ' + mud + (mud === 1 ? ' mudança' : ' mudanças') + ' no padrão' : 'Padrão ' + (m.perfil === 'recepcao' ? 'da recepção' : 'do barbeiro');
  }
  function blocoPermissoes(m) {
    if (m.perfil !== 'recepcao' && m.admin !== false) return '';
    var aberto = !!(E.ajustes.perm || {})[m.id], pr = B.permissoes(m);
    function grupo(g, titulo) {
      return '<div class="pn-perm__grupo"><p class="campo-rotulo">' + titulo + '</p><ul>' + B.PERMISSOES.filter(function (x) { return x.grupo === g && !(m.perfil === 'recepcao' && x.id === 'agendaToda'); }).map(function (x) {
        var mudou = (m.permissoes || {})[x.id] != null;
        return '<li class="pn-perm__item' + (mudou ? ' mudou' : '') + '"><span><b id="rot-pm-' + m.id + '-' + x.id + '">' + esc(x.rot) + '</b>' + (x.sub ? '<small>' + esc(x.sub) + '</small>' : '') + '</span>' +
          P.chave('data-acao="perm-alt" data-id="' + m.id + '" data-perm="' + x.id + '" aria-labelledby="rot-pm-' + m.id + '-' + x.id + '" data-foco="pm-' + m.id + '-' + x.id + '"', pr[x.id]) + '</li>';
      }).join('') + '</ul></div>';
    }
    return '<div class="pn-aj-pp pn-perm' + (aberto ? ' aberto' : '') + '">' +
      '<button type="button" class="pn-aj-pp__abrir" data-acao="perm-abrir" data-id="' + m.id + '" aria-expanded="' + aberto + '" data-foco="pa-' + m.id + '">' + ic('i-cadeado') + '<span>O que pode ver e fazer</span><small>' + esc(resumoPermissoes(m)) + '</small>' + ic('i-chevron', 'pn-aj-pp__seta') + '</button>' +
      (aberto ? '<div class="pn-aj-pp__lista pn-perm__lista">' + grupo('ver', 'Pode ver') + grupo('fazer', 'Pode fazer') +
        '<div class="pn-perm__pe"><p class="pn-nota">Ajustes, fechamento do contador e exportar ou excluir dados de clientes ficam só com administradores.</p>' +
        (Object.keys(m.permissoes || {}).length ? '<button type="button" class="link-btn" data-acao="perm-padrao" data-id="' + m.id + '">Voltar ao padrão</button>' : '') + '</div></div>' : '') +
      '</div>';
  }
  function ajEquipe() {
    var perfilNovo = E.ajustes.colabPerfil || 'recepcao';
    return '<article class="pn-cartao">' + cabRel('Equipe', 'Quem atende aparece no site e entra nos relatórios; a recepção só acessa o painel') +
      '<div class="pn-aj-lista">' + D().equipe.map(function (m) {
        return '<div class="pn-aj-membro" data-membro="' + m.id + '">' + linhaMembro(m).replace(' data-membro="' + m.id + '"', '') + blocoPermissoes(m) + '</div>';
      }).join('') + '</div>' +
      '<div class="pn-colab-novo"><div class="pn-colab-novo__cab"><span class="pn-aj-ic">' + ic('i-mais') + '</span><div><p class="pn-cartao__titulo">Adicionar colaborador</p><p class="pn-cartao__sub">A pessoa cria o próprio PIN de 6 números no primeiro acesso ao painel.</p></div></div>' +
      '<div class="pn-colab-novo__campos"><label class="pn-aj-campo pn-aj-campo--nome"><span class="campo-rotulo">Nome</span><input class="campo" type="text" maxlength="30" placeholder="Ex.: Ana" data-colab-nome data-foco="colab-nome" autocomplete="off"></label>' +
      '<div class="pn-aj-campo"><span class="campo-rotulo">Perfil</span>' + P.seg('colab-perfil', [{ valor: 'recepcao', texto: 'Recepção' }, { valor: 'barbeiro', texto: 'Barbeiro' }], perfilNovo) + '</div>' +
      '<button type="button" class="btn btn--principal" data-acao="colab-add">' + ic('i-mais') + 'Adicionar</button></div>' +
      '<p class="pn-nota" data-colab-desc>' + esc(DESC_PERFIL[perfilNovo]) + '</p></div></article>';
  }
  function ajHorarios() {
    var aj = D().ajustes;
    return '<div class="pn-aj-duas"><article class="pn-cartao">' + cabRel('Horário de funcionamento', 'Define os horários que aparecem no site e na agenda') +
      '<div class="pn-aj-lista">' + [2, 3, 4, 5, 6, 0, 1].map(function (d) {
        var h = aj.horarios[d];
        return '<div class="pn-aj-linha pn-aj-linha--hora' + (h ? '' : ' inativo') + '"><span class="pn-aj-dia" id="rot-hd-' + d + '">' + cap(P.DIAS[d]) + '</span>' + P.chave('data-acao="aj-dia" data-dia="' + d + '" aria-labelledby="rot-hd-' + d + '" data-foco="hd-' + d + '"', !!h) +
          (h ? '<div class="pn-horas"><div data-aj-hora="' + d + '-0" aria-label="Abre"></div><span aria-hidden="true">até</span><div data-aj-hora="' + d + '-1"></div></div>' : '<span class="pn-aj-fechado">Fechado</span>') + '</div>';
      }).join('') + '</div></article>' +
      '<article class="pn-cartao">' + cabRel('Regras da agenda', 'Como o site oferece os horários') + '<div class="pn-form">' +
      '<div class="pn-campo"><span class="campo-rotulo" id="rot-int">Intervalo entre horários</span><div data-aj-regra="intervalo"></div></div>' +
      '<div class="pn-campo"><span class="campo-rotulo" id="rot-ant">Antecedência mínima para agendar</span><div data-aj-regra="antecedencia"></div></div>' +
      '<div class="pn-campo"><span class="campo-rotulo" id="rot-jan">Agenda aberta para os próximos</span><div data-aj-regra="diasAgendaveis"></div></div>' +
      '<div class="pn-campo"><span class="campo-rotulo" id="rot-canc">Cliente cancela pelo site até</span><div data-aj-regra="cancelamentoHoras"></div>' +
      '<small class="pn-nota">Depois disso, o cancelamento é só com a barbearia, pelo painel.</small></div></div></article></div>';
  }
  function ajDados() {
    var d = D(), n = d.agendamentos.length;
    if (SRV) {
      return '<div class="pn-aj-duas"><article class="pn-cartao">' + cabRel('Banco de dados', 'Site, painel e celulares da equipe usam a mesma base') +
        '<dl class="pn-dl"><div><dt>Clientes</dt><dd>' + num(d.clientes.length) + '</dd></div><div><dt>Agendamentos</dt><dd>' + num(n) + '</dd></div><div><dt>Bloqueios</dt><dd>' + num(d.bloqueios.length) + '</dd></div></dl>' +
        '<p class="pn-nota">Atendimentos e vendas: este aparelho carrega os últimos 24 meses e o que vem pela frente. O histórico mais antigo continua guardado no banco pelo prazo fiscal.</p></article>' +
        '<article class="pn-cartao">' + cabRel('Onde os dados ficam', '') + '<p class="pn-texto-corrido">Os dados ficam no banco da barbearia, na nuvem, e não são gravados no navegador. Cada pessoa entra com o próprio PIN, conferido no servidor. As mudanças feitas aqui chegam aos outros aparelhos em poucos segundos.</p>' +
        '<p class="pn-texto-corrido">Sem internet, o que você fizer fica guardado neste aparelho e é enviado assim que a conexão voltar. Não feche a aba enquanto aparecer “Sem conexão”.</p></article></div>' + ajPrivacidade();
    }
    return '<div class="pn-aj-duas"><article class="pn-cartao">' + cabRel(d.demo ? 'Modo demonstração' : 'Dados do sistema', d.demo ? 'Clientes, agendamentos e valores fictícios para apresentar o sistema' : 'Base em uso') +
      '<dl class="pn-dl"><div><dt>Clientes</dt><dd>' + num(d.clientes.length) + '</dd></div><div><dt>Agendamentos</dt><dd>' + num(n) + '</dd></div><div><dt>Bloqueios</dt><dd>' + num(d.bloqueios.length) + '</dd></div></dl>' +
      '<div class="pn-aj-botoes"><button type="button" class="btn btn--linha" data-acao="demo-restaurar">' + ic('i-desfazer') + 'Restaurar demonstração</button><button type="button" class="btn btn--linha" data-acao="demo-zerar">' + ic('i-lixo') + 'Começar do zero</button></div>' +
      '<p class="pn-nota">“Começar do zero” apaga clientes, agendamentos e bloqueios e mantém serviços, equipe e horários.</p></article>' +
      '<article class="pn-cartao">' + cabRel('Onde os dados ficam', '') + '<p class="pn-texto-corrido">Nesta versão de apresentação, tudo fica salvo neste navegador: dá para testar à vontade, inclusive agendando pelo site em outra aba e vendo chegar aqui na hora.</p>' +
      '<p class="pn-texto-corrido">Para usar no dia a dia, o próximo passo é ligar o sistema a um banco de dados na nuvem, com acesso individual para cada barbeiro. As telas continuam as mesmas.</p></article></div>' + ajPrivacidade();
  }
  var ROT_LGPD = { consentimento: 'Autorização de novidades', revogacao: 'Autorização retirada', correcao: 'Dados corrigidos', acesso: 'Cópia dos dados', portabilidade: 'Dados baixados', eliminacao: 'Dados excluídos' };
  var ORIG_LGPD = { site: 'pelo cliente no site', painel: 'pela equipe', retencao: 'por inatividade', privacidade: 'a pedido' };
  var LG = { meses: 24 };
  function ajPrivacidade() {
    var d = D(), inativos = B.clientesInativos(LG.meses), reg = (d.lgpd || []).slice(-8).reverse();
    var autorizados = d.clientes.filter(function (c) { return B.aceitaMarketing(c); }).length, removidos = d.clientes.filter(function (c) { return c.anonimizado; }).length;
    return '<div class="pn-aj-duas pn-lgpd">' +
      '<article class="pn-cartao">' + cabRel('Privacidade (LGPD)', 'O que o sistema já faz pelos dados dos clientes') +
      '<ul class="pn-ficha__fatos">' +
        '<li>' + ic('i-check') + '<span>Coleta só nome e celular para agendar; o e-mail aparece só no pagamento pelo site.</span></li>' +
        '<li>' + ic('i-check') + '<span>Novidades pelo WhatsApp só para quem autorizou: <b>' + num(autorizados) + '</b> ' + (autorizados === 1 ? 'cliente' : 'clientes') + '.</span></li>' +
        '<li>' + ic('i-check') + '<span>O cliente vê, copia, corrige e exclui os próprios dados em Minha conta.</span></li>' +
        '<li>' + ic('i-check') + '<span>Fechamento do contador sai sem o nome dos clientes por padrão.</span></li>' +
        '<li>' + ic('i-alerta') + '<span>Nas anotações, nada de saúde, religião, política ou outros dados sensíveis.</span></li>' +
      '</ul><div class="pn-aj-botoes"><a class="btn btn--linha" href="privacidade.html" target="_blank" rel="noopener">' + ic('i-doc') + 'Política de privacidade</a></div></article>' +
      '<article class="pn-cartao">' + cabRel('Clientes inativos', 'Excluir os dados de quem não volta há muito tempo') +
      '<div class="pn-form"><div class="pn-campo"><span class="campo-rotulo" id="rot-lg-meses">Sem atendimento há mais de</span><div data-lg-meses></div></div>' +
      '<p class="pn-texto-corrido">' + (inativos.length ? '<b>' + num(inativos.length) + '</b> ' + (inativos.length === 1 ? 'cliente está' : 'clientes estão') + ' nesse período, sem horário marcado e sem pacote ativo.' : 'Nenhum cliente nesse período.') + '</p>' +
      (eAdmin() && inativos.length ? '<div class="pn-aj-botoes"><button type="button" class="btn btn--linha" data-acao="lgpd-inativos">' + ic('i-lixo') + 'Excluir dados de ' + num(inativos.length) + (inativos.length === 1 ? ' cliente' : ' clientes') + '</button></div>' : '') +
      '<p class="pn-nota">Apaga nome, celular, PIN e anotações. Atendimentos e pagamentos ficam nos relatórios sem identificar a pessoa. O prazo é decisão da barbearia e deve constar na política de privacidade.' + (removidos ? ' Já excluídos: ' + num(removidos) + '.' : '') + '</p></div></article>' +
      '<article class="pn-cartao pn-lgpd__registro">' + cabRel('Registro de pedidos e ações', 'Para prestar contas, sem guardar quem é a pessoa') +
      (reg.length ? '<ol class="pn-cobs">' + reg.map(function (r) {
        return '<li class="pn-cob"><span class="pn-cob__data"><b>' + U.dataBR(r.em.slice(0, 10)).slice(0, 5) + '</b><small>' + r.em.slice(11, 16) + '</small></span><span class="pn-cob__info"><b>' + esc(ROT_LGPD[r.tipo] || r.tipo) + '</b><small>' + esc(ORIG_LGPD[r.origem] || r.origem) + ' · cliente #' + esc(String(r.cliente || '').slice(-4).toUpperCase()) + '</small></span></li>';
      }).join('') + '</ol>' : '<p class="pn-cartao__vazio">' + ic('i-doc') + 'Nenhum pedido ainda. Autorizações, correções, cópias e exclusões aparecem aqui.</p>') + '</article></div>';
  }
  function montarAjustes(el) {
    el = $('.pn-ajustes', el);
    var lgMeses = $('[data-lg-meses]', el);
    if (lgMeses) P.select(lgMeses, { rotuloId: 'rot-lg-meses', valor: String(LG.meses), opcoes: [{ valor: '12', texto: '12 meses' }, { valor: '24', texto: '24 meses' }, { valor: '36', texto: '36 meses' }], aoMudar: function (v) { LG.meses = +v; render(); } });
    var aba = E.ajustes.aba, durs = [10, 15, 20, 30, 40, 45, 50, 60, 75, 90, 120].map(function (m) { return { valor: m, texto: m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : '') }; });
    if (aba === 'servicos') {
      $$('[data-aj-dur]', el).forEach(function (alvo) {
        var id = alvo.getAttribute('data-aj-dur'), s = B.servico(id);
        P.select(alvo, { compacto: true, rotuloId: alvo.getAttribute('data-rot'), valor: s.duracao, opcoes: durs, aoMudar: function (v) { silencioso(function () { B.servico(id).duracao = v; }); P.toast('Duração atualizada', { sub: s.nome + ': ' + v + ' min' }); } });
      });
      $$('[data-aj-pp-dur]', el).forEach(function (alvo) {
        var id = alvo.getAttribute('data-aj-pp-dur'), prof = alvo.getAttribute('data-prof'), s = B.servico(id), o = (s.porProf || {})[prof] || {};
        var ops = [{ valor: '', texto: 'Igual (' + s.duracao + ' min)' }].concat(durs);
        P.select(alvo, { compacto: true, rotuloId: alvo.getAttribute('data-rot'), valor: o.duracao || '', opcoes: ops, desativado: alvo.hasAttribute('data-off'), aoMudar: function (v) {
          silencioso(function () { definirPorProf(B.servico(id), prof, 'duracao', v ? +v : null); });
          atualizarResumoPP(alvo, id);
          P.toast('Duração atualizada', { sub: s.nome + ' com ' + nomeMembro(prof) + ': ' + (v ? v : s.duracao) + ' min' });
        } });
      });
      el.addEventListener('change', function (e) {
        var pp = e.target.closest('[data-aj-pp]'), bloco = e.target.closest('[data-serv]');
        if (pp && bloco) {
          var sv = B.servico(bloco.getAttribute('data-serv')), prof = pp.getAttribute('data-prof'), txt = pp.value.trim();
          if (txt === '') { silencioso(function () { definirPorProf(sv, prof, 'preco', null); }); pp.parentNode.classList.remove('tem-erro'); atualizarResumoPP(pp, sv.id); P.toast('Preço igual ao do serviço', { sub: sv.nome + ' com ' + nomeMembro(prof) + ': ' + (sv.preco != null ? moeda(sv.preco) : 'sob consulta') }); return; }
          var np = precoDigitado(txt);
          if (isNaN(np)) { pp.parentNode.classList.add('tem-erro'); P.toast('Preço inválido', { tipo: 'erro', sub: 'Use só números, ex.: 70 ou 70,50.' }); return; }
          pp.parentNode.classList.remove('tem-erro'); pp.value = String(np).replace('.', ',');
          silencioso(function () { definirPorProf(sv, prof, 'preco', np); }); atualizarResumoPP(pp, sv.id);
          P.toast('Preço atualizado', { sub: sv.nome + ' com ' + nomeMembro(prof) + ': ' + moeda(np) + '. Vale para os próximos agendamentos.' });
          return;
        }
        var inp = e.target.closest('[data-aj]'), linha = e.target.closest('[data-serv]'); if (!inp || !linha) return;
        var s = B.servico(linha.getAttribute('data-serv')), k = inp.getAttribute('data-aj');
        if (k === 'nome') { var v = inp.value.trim(); if (!v) { inp.value = s.nome; P.toast('O nome não pode ficar vazio', { tipo: 'erro' }); return; } silencioso(function () { s.nome = v; }); P.toast('Serviço atualizado'); }
        if (k === 'preco') {
          var t = inp.value.trim().replace(/\./g, '').replace(',', '.');
          if (t === '') { silencioso(function () { s.preco = null; }); P.toast('Preço removido', { sub: s.nome + ' aparece como “Sob consulta”.' }); return; }
          var n = Number(t);
          if (!isFinite(n) || n < 0) { inp.parentNode.classList.add('tem-erro'); P.toast('Preço inválido', { tipo: 'erro', sub: 'Use só números, ex.: 45 ou 45,50.' }); return; }
          inp.parentNode.classList.remove('tem-erro'); n = Math.round(n * 100) / 100; inp.value = String(n).replace('.', ',');
          silencioso(function () { s.preco = n; }); P.toast('Preço atualizado', { sub: s.nome + ': ' + moeda(n) + '. Vale para os próximos agendamentos.' });
        }
      });
    }
    if (aba === 'produtos') {
      el.addEventListener('change', function (e) {
        var inp = e.target.closest('[data-aj]'), linha = e.target.closest('[data-produto]'); if (!inp || !linha) return;
        var pr = B.produto(linha.getAttribute('data-produto')), k = inp.getAttribute('data-aj');
        if (k === 'nome') { var v = inp.value.trim(); if (!v) { inp.value = pr.nome; P.toast('O nome não pode ficar vazio', { tipo: 'erro' }); return; } silencioso(function () { pr.nome = v; }); P.toast('Produto atualizado'); }
        if (k === 'preco') {
          var n = precoDigitado(inp.value);
          if (isNaN(n)) { inp.parentNode.classList.add('tem-erro'); P.toast('Preço inválido', { tipo: 'erro', sub: 'Use só números, ex.: 39 ou 39,90.' }); return; }
          inp.parentNode.classList.remove('tem-erro'); inp.value = String(n).replace('.', ',');
          silencioso(function () { pr.preco = n; }); P.toast('Preço atualizado', { sub: pr.nome + ': ' + moeda(n) + '. Vale para as próximas vendas.' });
        }
      });
      el.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.closest('[data-prod-novo-nome], [data-prod-novo-preco]')) { e.preventDefault(); ACOES['prod-add'](); } });
    }
    if (aba === 'equipe') {
      el.addEventListener('change', function (e) {
        var inp = e.target.closest('[data-aj]'), linha = e.target.closest('[data-membro]'); if (!inp || !linha) return;
        var m = B.membro(linha.getAttribute('data-membro')), k = inp.getAttribute('data-aj'), v = inp.value.trim();
        if (k === 'nome' && !v) { inp.value = m.nome; P.toast('O nome não pode ficar vazio', { tipo: 'erro' }); return; }
        silencioso(function () { m[k] = v; }); P.toast('Equipe atualizada');
      });
    }
    if (aba === 'horarios') {
      var aj = D().ajustes;
      $$('[data-aj-hora]', el).forEach(function (alvo) {
        var p = alvo.getAttribute('data-aj-hora').split('-'), d = +p[0], i = +p[1];
        P.select(alvo, {
          compacto: true, rotulo: (i ? 'Fecha ' : 'Abre ') + P.DIAS[d], valor: aj.horarios[d][i], opcoes: opcoesHoras(),
          aoMudar: function (v) {
            var novo = aj.horarios[d].slice(); novo[i] = v;
            if (U.paraMin(novo[1]) <= U.paraMin(novo[0])) { P.toast('Horário inválido', { tipo: 'erro', sub: 'O fechamento precisa ser depois da abertura.' }); render(); return; }
            B.salvar(function () { aj.horarios[d] = novo; }); P.toast('Horário de ' + P.DIAS[d] + ' atualizado', { sub: novo[0] + ' às ' + novo[1] });
          }
        });
      });
      var regras = {
        intervalo: { rot: 'rot-int', op: [15, 20, 30, 60].map(function (m) { return { valor: m, texto: 'A cada ' + m + ' min' }; }) },
        antecedencia: { rot: 'rot-ant', op: [0, 15, 30, 60, 120, 240].map(function (m) { return { valor: m, texto: m === 0 ? 'Sem antecedência' : m < 60 ? m + ' minutos' : m / 60 + (m === 60 ? ' hora' : ' horas') }; }) },
        diasAgendaveis: { rot: 'rot-jan', op: [7, 15, 30, 45, 60, 90].map(function (m) { return { valor: m, texto: m + ' dias' }; }) },
        cancelamentoHoras: { rot: 'rot-canc', valor: B.horasCancelamento(), op: [1, 2, 3, 4, 6, 12, 24, 48].map(function (h) { return { valor: h, texto: (h === 1 ? '1 hora' : h + ' horas') + ' antes' }; }) }
      };
      $$('[data-aj-regra]', el).forEach(function (alvo) {
        var k = alvo.getAttribute('data-aj-regra'), r = regras[k];
        P.select(alvo, { rotuloId: r.rot, valor: r.valor != null ? r.valor : aj[k], opcoes: r.op, aoMudar: function (v) {
          silencioso(function () { aj[k] = v; });
          P.toast('Regra da agenda atualizada', k === 'cancelamentoHoras' ? { sub: 'O site já mostra o novo prazo para cancelar.' } : undefined);
        } });
      });
    }
  }
  function silencioso(fn) { pausarRender = true; B.salvar(fn); }
  /* Preço ou duração de um profissional; null volta ao valor do serviço. */
  function definirPorProf(s, prof, campo, valor) {
    s.porProf = s.porProf || {};
    var o = s.porProf[prof] || {};
    if (valor == null || (campo === 'preco' && valor === s.preco) || (campo === 'duracao' && valor === s.duracao)) delete o[campo]; else o[campo] = valor;
    if (Object.keys(o).length) s.porProf[prof] = o; else delete s.porProf[prof];
  }
  function atualizarResumoPP(el, id) { var b = el.closest('[data-serv]'), sm = b && $('[data-pp-resumo]', b); if (sm) sm.textContent = resumoPorProf(B.servico(id)); }

  /* ==========================================================================
     Gaveta: novo agendamento / remarcar
     ========================================================================== */
  function abrirNovo(pre) {
    if (!pode('agendar')) { semPermissao(); return; }
    pre = pre || {};
    var ed = pre.id ? B.agendamento(pre.id) : null;
    var N = {
      id: ed ? ed.id : null, cliente: ed ? ed.cliente : (pre.cliente || null), novoCli: pre.novoCli || null,
      servico: ed ? ed.servico : (pre.servico || ''), prof: ed ? ed.prof : (pre.prof != null ? pre.prof : (escopo() || '')),
      data: ed ? ed.data : (pre.data || U.hojeIso()), hora: ed ? ed.inicio : (pre.hora || ''), obs: ed ? ed.obs : ''
    };
    var sel = {};
    P.abrirGaveta({
      titulo: ed ? 'Remarcar horário' : 'Novo agendamento', sobre: ed ? nomeCli(ed.cliente) : 'Agenda',
      render: function (corpo, pe) {
        corpo.innerHTML = '<form class="pn-form" novalidate data-na-form>' +
          '<div class="pn-campo"><p class="campo-rotulo" id="na-rot-cli">Cliente</p><div data-na-cliente></div><p class="erro" data-erro-na="cliente" hidden><span class="ponto ponto--critico" aria-hidden="true"></span><span data-txt>Escolha ou cadastre o cliente.</span></p></div>' +
          '<div class="pn-campo"><p class="campo-rotulo" id="na-rot-serv">Serviço</p><div data-na-servico></div><p class="erro" data-erro-na="servico" hidden><span class="ponto ponto--critico" aria-hidden="true"></span>Escolha o serviço.</p></div>' +
          '<fieldset class="pn-campo"><legend class="campo-rotulo">Profissional</legend><div class="profissionais pn-profs" data-na-profs></div></fieldset>' +
          '<div class="pn-campo"><p class="campo-rotulo" id="na-rot-data">Data</p><div data-na-data></div></div>' +
          '<fieldset class="pn-campo"><legend class="campo-rotulo">Horário</legend><div class="horarios" data-na-horarios></div><p class="erro" data-erro-na="hora" hidden><span class="ponto ponto--critico" aria-hidden="true"></span>Escolha um horário.</p></fieldset>' +
          '<div class="pn-campo"><label class="campo-rotulo" for="na-obs">Observação <small>(opcional)</small></label><textarea id="na-obs" class="campo pn-texto" rows="2" maxlength="200" placeholder="Ex.: prefere máquina 2 nas laterais">' + esc(N.obs) + '</textarea></div></form>';
        pe.innerHTML = '<p class="pn-pe__resumo" data-na-resumo></p><div class="pn-pe__acoes"><button type="button" class="btn btn--linha" data-gaveta-fechar>Cancelar</button><button type="button" class="btn btn--principal" data-na-salvar>' + ic('i-check') + (ed ? 'Salvar novo horário' : 'Agendar') + '</button></div>';

        campoCliente($('[data-na-cliente]', corpo), N, !!ed, function () { $('[data-erro-na="cliente"]', corpo).hidden = true; });
        sel.serv = P.select($('[data-na-servico]', corpo), {
          rotuloId: 'na-rot-serv', valor: N.servico || null, vazio: 'Escolha o serviço', iconeVazio: 'i-tesoura',
          opcoes: B.servicos(true).map(function (s) { return { valor: s.id, texto: s.nome, sub: precoCurtoServ(s) + ' · ' + s.duracao + ' min', icone: icServ(s) }; }),
          aoMudar: function (v) {
            N.servico = v; $('[data-erro-na="servico"]', corpo).hidden = true;
            if (N.prof && !B.fazServico(v, N.prof)) { P.toast(nomeMembro(N.prof) + ' não faz esse serviço', { sub: 'Mudamos para "Primeiro livre".' }); N.prof = ''; }
            pintarProfsNA(); renderSlots(); resumo();
          }
        });
        pintarProfsNA();
        function pintarProfsNA() {
        var profs = [{ id: '', nome: 'Primeiro livre' }].concat(B.equipe(true)), sNA = N.servico ? B.servico(N.servico) : null;
        $('[data-na-profs]', corpo).innerHTML = profs.map(function (m) {
          var faz = !sNA || !m.id || B.fazServico(sNA, m.id), pr = sNA && m.id && faz ? B.precoServico(sNA, m.id) : null;
          var sub = !sNA ? '' : !faz ? 'Não faz' : m.id ? (pr != null ? moeda(pr) : 'Sob consulta') : '';
          return '<label class="prof' + (faz ? '' : ' prof--off') + '"><input type="radio" name="na-prof" value="' + esc(m.id) + '"' + (m.id === N.prof ? ' checked' : '') + (faz ? '' : ' disabled') + '>' +
            '<span class="prof__caixa"><span class="prof__foto">' + (m.foto ? '<img src="' + esc(m.foto) + '" alt="" width="46" height="46" loading="lazy">' : logo()) + '</span><span class="prof__nome">' + esc(m.nome) + '</span>' + (sub ? '<span class="prof__preco">' + esc(sub) + '</span>' : '') + '</span><span class="prof__ok" aria-hidden="true">' + ic('i-check') + '</span></label>';
        }).join('');
        }
        $('[data-na-profs]', corpo).addEventListener('change', function (e) { if (e.target.name === 'na-prof') { N.prof = e.target.value; renderSlots(); resumo(); } });
        sel.data = P.data($('[data-na-data]', corpo), {
          valor: N.data, rotulo: 'Data do atendimento', atalhos: function () { var h = U.hojeIso(); return [{ r: 'Hoje', d: h }, { r: 'Amanhã', d: U.somaDias(h, 1) }, { r: 'Daqui a 7 dias', d: U.somaDias(h, 7) }]; },
          motivo: function (d) { var f = B.faixa(d); if (!f) return 'A barbearia não abre nesse dia.'; var bc = B.bloqueioCasa(d); return bc ? 'Dia bloqueado: ' + B.MOTIVOS[bc.motivo].toLowerCase() + (bc.obs ? ' (' + bc.obs + ')' : '') + '.' : ''; },
          aoMudar: function (d) { N.data = d; renderSlots(); resumo(); }
        });
        $('[data-na-horarios]', corpo).addEventListener('change', function (e) { if (e.target.name === 'na-hora') { N.hora = e.target.value; $('[data-erro-na="hora"]', corpo).hidden = true; resumo(); } });
        $('#na-obs', corpo).addEventListener('input', function (e) { N.obs = e.target.value; });
        $('[data-na-salvar]', pe).addEventListener('click', salvar);
        renderSlots(); resumo();

        function renderSlots() {
          var el = $('[data-na-horarios]', corpo);
          if (!N.servico) { el.innerHTML = '<div class="vazio">' + ic('i-relogio') + '<p>Escolha o serviço para ver os horários livres.</p></div>'; return; }
          var mot = B.motivoDia(N.data, N.servico, N.prof, { painel: true });
          var lista = B.slots(N.data, N.servico, N.prof, { painel: true, ignorar: N.id });
          if (!lista.length || (mot && mot.indexOf('livres') < 0)) { el.innerHTML = '<div class="vazio">' + ic('i-folga') + '<p>' + esc(mot || 'Sem horários nesse dia.') + '</p></div>'; N.hora = ''; return; }
          if (N.hora && !lista.some(function (s) { return s.hora === N.hora && s.livre; })) N.hora = '';
          var agora = N.data === U.hojeIso() ? U.agoraMin() : -1, grupos = {}, ordem = [];
          lista.forEach(function (s) { var p = s.min < 720 ? 'Manhã' : s.min < 1080 ? 'Tarde' : 'Noite'; if (!grupos[p]) { grupos[p] = []; ordem.push(p); } grupos[p].push(s); });
          el.innerHTML = ordem.map(function (p) {
            var n = grupos[p].filter(function (s) { return s.livre; }).length;
            return '<div class="horarios__grupo" role="radiogroup" aria-label="' + p + '"><p class="horarios__rotulo">' + p + ' <span>' + n + (n === 1 ? ' livre' : ' livres') + '</span></p><div class="horarios__grade">' +
              grupos[p].map(function (s) {
                return '<label class="slot' + (s.min + 30 <= agora ? ' slot--passou' : '') + '"><input type="radio" name="na-hora" value="' + s.hora + '"' + (s.livre ? '' : ' disabled') + (s.hora === N.hora ? ' checked' : '') + ' aria-label="' + s.hora + (s.livre ? '' : ', ocupado') + '"><span>' + s.hora + '</span></label>';
              }).join('') + '</div></div>';
          }).join('');
        }
        function resumo() {
          var s = B.servico(N.servico), el = $('[data-na-resumo]', pe); if (!el) return;
          var quem = N.prof || (s && N.hora ? B.profPara(N.data, N.servico, N.hora, '') : ''), pr = s ? (quem ? B.precoServico(s, quem) : null) : null, du = s ? B.duracaoServico(s, quem || '') : 0;
          el.innerHTML = s ? '<b>' + esc(s.nome) + '</b>' + (quem ? ' com ' + esc(nomeMembro(quem)) : '') + ' · ' + du + ' min' + (quem ? (pr != null ? ' · ' + moeda(pr) : ' · sob consulta') : ' · ' + esc(precoCurtoServ(s))) + (N.hora ? ' · ' + esc(P.curta(N.data)) + ' às ' + N.hora : '') : 'Preencha cliente, serviço e horário.';
        }
        function salvar() {
          var erros = [];
          var cliOk = N.cliente || (N.novoCli && N.novoCli.nome.trim() && U.foneValido(N.novoCli.tel));
          if (!cliOk) {
            var ec = $('[data-erro-na="cliente"]', corpo); ec.hidden = false;
            $('[data-txt]', ec).textContent = N.novoCli ? (!N.novoCli.nome.trim() ? 'Informe o nome do cliente.' : 'Confira o celular: 11 dígitos, com DDD.') : 'Escolha ou cadastre o cliente.';
            erros.push('cliente');
          }
          if (!N.servico) { $('[data-erro-na="servico"]', corpo).hidden = false; sel.serv.erro(true); erros.push('servico'); }
          if (!N.hora) { $('[data-erro-na="hora"]', corpo).hidden = false; erros.push('hora'); }
          if (erros.length) { P.toast('Faltam alguns dados', { tipo: 'erro', sub: 'Confira os campos marcados.' }); return; }
          if (N.novoCli) { var existe = B.clientePorFone(N.novoCli.tel); if (existe) { N.cliente = existe.id; N.novoCli = null; } }
          var a;
          try {
            if (ed) a = B.remarcar(ed.id, { data: N.data, hora: N.hora, prof: N.prof || ed.prof, servico: N.servico, obs: N.obs, por: perfilId });
            else a = B.agendar({ por: perfilId, servico: N.servico, prof: N.prof, data: N.data, hora: N.hora, clienteId: N.cliente, nome: N.novoCli && N.novoCli.nome, telefone: N.novoCli && N.novoCli.tel, origem: 'painel', painel: true, obs: N.obs });
          } catch (err) { P.toast(err.codigo === 'ocupado' ? 'Horário ocupado' : 'Não foi possível salvar', { tipo: 'erro', sub: err.message }); renderSlots(); return; }
          P.fecharGaveta();
          P.toast(ed ? 'Horário remarcado' : 'Agendamento criado', {
            sub: nomeCli(a.cliente) + ' · ' + P.curta(a.data) + ' às ' + a.inicio + ' com ' + nomeMembro(a.prof),
            acao: { texto: 'Ver na agenda', fn: function () { E.agenda.data = a.data; E.agenda.vista = 'dia'; irPara('agenda'); } }
          });
        }
      }
    });
  }

  /* Campo de cliente: busca com sugestões, ou cadastro rápido (nome + celular) */
  function campoCliente(el, N, fixo, aoMudar) {
    function pintar() {
      if (N.cliente) {
        var c = B.cliente(N.cliente), st = statCliente(c);
        el.innerHTML = '<div class="pn-cli-escolhido">' + avCli(c) + '<span><b>' + esc(c.nome) + '</b><small>' + esc(U.fone(c.telefone)) + ' · ' + st.visitas + (st.visitas === 1 ? ' visita' : ' visitas') + '</small></span>' + (fixo ? '' : '<button type="button" class="link-btn" data-trocar>Trocar</button>') + '</div>';
        var t = $('[data-trocar]', el); if (t) t.addEventListener('click', function () { N.cliente = null; pintar(); var i = $('input', el); if (i) i.focus(); });
        return;
      }
      if (N.novoCli) {
        el.innerHTML = '<div class="pn-cli-novo"><div class="dados-grade"><label class="campo-bloco"><span class="campo-rotulo">Nome</span><span class="campo campo--icone">' + ic('i-pessoa') + '<input type="text" maxlength="60" autocomplete="off" value="' + esc(N.novoCli.nome) + '" data-novo-nome></span></label>' +
          '<label class="campo-bloco"><span class="campo-rotulo">Celular com DDD</span><span class="campo campo--icone">' + ic('i-celular') + '<input type="tel" inputmode="numeric" maxlength="15" placeholder="(00) 00000-0000" value="' + esc(U.mascaraFone(N.novoCli.tel)) + '" data-novo-tel></span></label></div>' +
          '<button type="button" class="link-btn" data-buscar>Buscar cliente já cadastrado</button></div>';
        var nm = $('[data-novo-nome]', el), tl = $('[data-novo-tel]', el);
        nm.addEventListener('input', function () { N.novoCli.nome = nm.value; aoMudar(); });
        tl.addEventListener('input', function () { tl.value = U.mascaraFone(tl.value); N.novoCli.tel = tl.value; aoMudar(); });
        $('[data-buscar]', el).addEventListener('click', function () { N.novoCli = null; pintar(); $('input', el).focus(); });
        setTimeout(function () { (N.novoCli.nome ? tl : nm).focus(); }, 0);
        return;
      }
      var lid = P.uid('cli-lista');
      el.innerHTML = '<div class="pn-combo"><div class="campo campo--icone">' + ic('i-busca') + '<input type="text" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="' + lid + '" aria-labelledby="na-rot-cli" placeholder="Buscar por nome ou celular" autocomplete="off" spellcheck="false" data-foco-inicial></div>' +
        '<div class="flutua select__painel pn-combo__painel" hidden><ul class="select__lista" role="listbox" id="' + lid + '"></ul></div></div>';
      var inp = $('input', el), painel = $('.pn-combo__painel', el), lista = $('ul', painel), ativo = 0, ops = [];
      function buscar() {
        var q = P.norm(inp.value.trim()), dig = U.soDigitos(inp.value);
        var achados = !q ? [] : D().clientes.filter(function (c) { return !c.anonimizado && (P.norm(c.nome).indexOf(q) > -1 || (dig.length >= 3 && String(c.telefone || '').indexOf(dig) > -1)); }).slice(0, 6);
        ops = achados.map(function (c) { return { c: c }; });
        if (q) ops.push({ novo: true });
        ativo = 0;
        if (!ops.length) { fechar(); return; }
        lista.innerHTML = ops.map(function (o, i) {
          return o.novo ? '<li class="select__op pn-combo__novo' + (i === ativo ? ' ativa' : '') + '" role="option" id="' + lid + '-' + i + '" data-i="' + i + '">' + ic('i-mais') + '<span>Cadastrar “' + esc(inp.value.trim()) + '”</span><small>novo cliente</small></li>'
            : '<li class="select__op' + (i === ativo ? ' ativa' : '') + '" role="option" id="' + lid + '-' + i + '" data-i="' + i + '">' + avCli(o.c, 'pn-av--p') + '<span>' + esc(o.c.nome) + '</span><small>' + esc(U.fone(o.c.telefone)) + '</small></li>';
        }).join('');
        painel.hidden = false; inp.setAttribute('aria-expanded', 'true'); inp.setAttribute('aria-activedescendant', lid + '-0');
      }
      function fechar() { painel.hidden = true; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); }
      function mover(i) { ativo = (i + ops.length) % ops.length; $$('.select__op', lista).forEach(function (li, j) { li.classList.toggle('ativa', j === ativo); }); inp.setAttribute('aria-activedescendant', lid + '-' + ativo); }
      function escolher(i) {
        var o = ops[i]; if (!o) return;
        if (o.novo) { var v = inp.value.trim(), d = U.soDigitos(v); N.novoCli = d.length >= 8 && d.length === v.replace(/[\s()+-]/g, '').length ? { nome: '', tel: d } : { nome: v, tel: '' }; }
        else N.cliente = o.c.id;
        aoMudar(); pintar();
      }
      inp.addEventListener('input', buscar);
      inp.addEventListener('keydown', function (e) {
        if (painel.hidden) return;
        if (e.key === 'ArrowDown') { e.preventDefault(); mover(ativo + 1); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); mover(ativo - 1); }
        else if (e.key === 'Enter') { e.preventDefault(); escolher(ativo); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(); }
      });
      inp.addEventListener('blur', function () { setTimeout(fechar, 150); });
      lista.addEventListener('pointerdown', function (e) { e.preventDefault(); });
      lista.addEventListener('click', function (e) { var li = e.target.closest('[data-i]'); if (li) escolher(+li.dataset.i); });
    }
    pintar();
  }

  /* ==========================================================================
     Gaveta: fechamento do mês para o contador
     Só o necessário: sem dados de clientes, a não ser que o dono marque.
     ========================================================================== */
  function mesesOpcoes() {
    var h = U.deIso(U.hojeIso()), out = [];
    for (var i = 0; i < 12; i++) { var d = new Date(h.getFullYear(), h.getMonth() - i, 1); out.push({ valor: U.iso(d).slice(0, 7), texto: cap(P.MESES[d.getMonth()]) + ' de ' + d.getFullYear() + (i === 0 ? ' (até hoje)' : '') }); }
    return out;
  }
  function nomePag(k) { return k ? (B.PAG_ROTULOS[k] || B.PAGAMENTOS[k]) : 'Não informado'; }
  /* Período do fechamento: um mês (AAAA-MM), uma quinzena ou o período escolhido em Relatórios. */
  function periodoFech(chave) {
    if (/^\d{4}-\d{2}$/.test(chave)) { var de0 = chave + '-01', fim = U.deIso(de0); fim.setMonth(fim.getMonth() + 1); fim.setDate(0); return { de: de0, ate: U.iso(fim), nome: chave }; }
    var pr = periodo(chave); return { de: pr.de, ate: pr.ate, nome: pr.de + '-a-' + pr.ate };
  }
  function opcoesFech() {
    var l = mesesOpcoes();
    l.splice(2, 0, { valor: 'quinzena', texto: 'Esta quinzena' }, { valor: 'quinzenapassada', texto: 'Quinzena passada' });
    if (E.rel.periodo === 'periodo' && E.rel.de) l.splice(4, 0, { valor: 'periodo', texto: 'Datas de Relatórios (' + U.dataBR(E.rel.de).slice(0, 5) + ' a ' + U.dataBR(E.rel.ate).slice(0, 5) + ')' });
    return l;
  }
  function fechamento(chave) {
    var pf = periodoFech(chave), mes = pf.nome, de = pf.de, ate = pf.ate, h = U.hojeIso(); if (ate > h) ate = h;
    var conc = D().agendamentos.filter(function (a) { return a.status === 'concluido' && a.data >= de && a.data <= ate; }).sort(porHora);
    var vendas = vendasEm(de, ate, null).slice().sort(function (a, b) { return a.criadoEm < b.criadoEm ? -1 : 1; });
    var pag = {}, porProf = {};
    B.equipe().forEach(function (m) { porProf[m.id] = { m: m, n: 0, serv: 0, prod: 0 }; });
    conc.forEach(function (a) { partesPagamento(a).forEach(function (pp) { pag[pp.forma] = (pag[pp.forma] || 0) + pp.valor; }); var x = porProf[a.prof]; if (x) { x.n++; x.serv += B.valorServicos(a); } });
    vendas.forEach(function (v) { var k = v.pagamento || ''; pag[k] = (pag[k] || 0) + v.total; var x = porProf[v.prof]; if (x) x.prod += v.total; });
    var ass = B.cobrancasEm(de, ate), assTot = 0;
    ass.forEach(function (x) { assTot += x.cb.valor || 0; pag[x.cb.forma] = (pag[x.cb.forma] || 0) + (x.cb.valor || 0); });
    var profs = Object.keys(porProf).map(function (k) { var x = porProf[k]; x.com = x.m.comissao ? x.serv * x.m.comissao / 100 : 0; return x; }).filter(function (x) { return x.n || x.prod || x.m.ativo; });
    return { mes: mes, de: de, ate: ate, conc: conc, vendas: vendas, serv: soma(conc), prod: somaVendas(vendas), unid: unidades(vendas), pag: pag, profs: profs, ass: ass, assTot: assTot };
  }
  function n2(v) { return (Math.round((+v || 0) * 100) / 100).toFixed(2).replace('.', ','); }
  function celula(v) { v = String(v == null ? '' : v); return /[;"\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function planilha(f, comCliente) {
    var cab = ['Data', 'Hora', 'Tipo', 'Descrição', 'Quantidade', 'Valor unitário (R$)', 'Valor total (R$)', 'Forma de pagamento', 'Profissional'].concat(comCliente ? ['Cliente'] : []).concat(['Código']);
    var linhas = [];
    f.conc.forEach(function (a) {
      linhas.push({ k: a.data + ' ' + a.inicio, c: [U.dataBR(a.data), a.inicio, 'Serviço', nomeServ(a.servico) + (a.assinatura ? ' (pelo pacote)' : ''), 1, n2(a.assinatura ? 0 : a.preco), n2(a.assinatura ? 0 : a.preco), nomePag(a.pagamento), nomeMembro(a.prof)].concat(comCliente ? [nomeCli(a.cliente)] : []).concat(['A-' + a.id.slice(-4).toUpperCase()]) });
      B.extrasDe(a).forEach(function (e) {
        linhas.push({ k: a.data + ' ' + a.inicio, c: [U.dataBR(a.data), a.inicio, 'Serviço', e.nome + ' (adicional na comanda)', 1, n2(e.preco), n2(e.preco), nomePag(a.pagamento), nomeMembro(a.prof)].concat(comCliente ? [nomeCli(a.cliente)] : []).concat(['A-' + a.id.slice(-4).toUpperCase()]) });
      });
    });
    f.vendas.forEach(function (v) {
      var d = new Date(v.criadoEm), hora = U.pad(d.getHours()) + ':' + U.pad(d.getMinutes());
      v.itens.forEach(function (x) {
        linhas.push({ k: v.data + ' ' + hora, c: [U.dataBR(v.data), hora, 'Produto', x.nome, x.qtd, n2(x.preco), n2(x.preco * x.qtd), nomePag(v.pagamento), v.prof ? nomeMembro(v.prof) : ''].concat(comCliente ? [v.cliente ? nomeCli(v.cliente) : 'Venda avulsa'] : []).concat(['V-' + v.id.slice(-4).toUpperCase()]) });
      });
    });
    (f.ass || []).forEach(function (x) {
      var pl = B.plano(x.s.plano);
      linhas.push({ k: x.cb.data + ' 00:00', c: [U.dataBR(x.cb.data), '', 'Pacote', 'Mensalidade ' + (pl ? pl.nome : 'do pacote'), 1, n2(x.cb.valor), n2(x.cb.valor), nomePag(x.cb.forma), ''].concat(comCliente ? [nomeCli(x.s.cliente)] : []).concat(['S-' + x.s.id.slice(-4).toUpperCase()]) });
    });
    linhas.sort(function (a, b) { return a.k < b.k ? -1 : a.k > b.k ? 1 : 0; });
    return '\uFEFF' + [cab].concat(linhas.map(function (l) { return l.c; })).map(function (r) { return r.map(celula).join(';'); }).join('\r\n');
  }
  function resumoTexto(f) {
    var mesNome = /^\d{4}-\d{2}$/.test(f.mes) ? P.MESES[U.deIso(f.de).getMonth()] + ' de ' + f.de.slice(0, 4) : U.dataBR(f.de) + ' a ' + U.dataBR(f.ate);
    var t = ['Fechamento de ' + mesNome + ' · ' + (C.nome || 'Barbearia'), 'Período: ' + U.dataBR(f.de) + ' a ' + U.dataBR(f.ate), '',
      'Faturamento total: ' + moeda(f.serv + f.prod + (f.assTot || 0)),
      '• Serviços: ' + moeda(f.serv) + ' (' + f.conc.length + (f.conc.length === 1 ? ' atendimento)' : ' atendimentos)'),
      '• Produtos: ' + moeda(f.prod) + ' (' + f.unid + (f.unid === 1 ? ' unidade)' : ' unidades)')];
    if (f.ass && f.ass.length) t.push('• Pacotes: ' + moeda(f.assTot) + ' (' + f.ass.length + (f.ass.length === 1 ? ' mensalidade)' : ' mensalidades)'));
    t.push('', 'Por forma de pagamento');
    ['pix', 'cartao', 'dinheiro', ''].forEach(function (k) { if (f.pag[k]) t.push('• ' + nomePag(k) + ': ' + moeda(f.pag[k])); });
    t.push('', 'Por profissional');
    f.profs.forEach(function (x) { t.push('• ' + x.m.nome + ': serviços ' + moeda(x.serv) + ' (' + x.n + ')' + (x.prod ? ', produtos ' + moeda(x.prod) : '') + (x.m.comissao ? ', comissão ' + x.m.comissao + '% sobre serviços ' + moeda(x.com) : '')); });
    t.push('', 'Valores lançados no painel da barbearia (atendimentos concluídos, vendas de produtos e mensalidades de pacote). Atendimentos feitos pelo pacote entram com valor zero, porque já foram pagos na mensalidade.');
    return t.join('\n');
  }
  function baixarArquivo(nome, texto) {
    try {
      var url = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' })), a = doc.createElement('a');
      a.href = url; a.download = nome; doc.body.appendChild(a); a.click(); doc.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      return true;
    } catch (e) { return false; }
  }
  var F = { mes: null, comCliente: false };
  function abrirFechamento() {
    if (!F.mes) F.mes = mesesOpcoes()[1].valor;
    P.abrirGaveta({
      titulo: 'Fechamento', sobre: 'Para o contador', larga: true,
      render: function (corpo, pe) {
        var f = fechamento(F.mes), tot = f.serv + f.prod + f.assTot, linhasN = f.conc.length + f.vendas.reduce(function (t, v) { return t + v.itens.length; }, 0) + f.ass.length;
        corpo.innerHTML = '<div class="pn-fech">' +
          '<div class="pn-campo"><span class="campo-rotulo" id="rot-fech-mes">Período</span><div data-fech-mes></div><p class="pn-nota">' + U.dataBR(f.de) + ' a ' + U.dataBR(f.ate) + '</p></div>' +
          '<div class="pn-fech__totais' + (f.ass.length ? ' pn-fech__totais--4' : '') + '"><div><span>Serviços</span><b>' + moeda(f.serv) + '</b><small>' + f.conc.length + (f.conc.length === 1 ? ' atendimento' : ' atendimentos') + '</small></div>' +
          '<div><span>Produtos</span><b>' + moeda(f.prod) + '</b><small>' + f.unid + (f.unid === 1 ? ' unidade' : ' unidades') + '</small></div>' +
          (f.ass.length ? '<div><span>Pacotes</span><b>' + moeda(f.assTot) + '</b><small>' + f.ass.length + (f.ass.length === 1 ? ' mensalidade' : ' mensalidades') + '</small></div>' : '') +
          '<div class="pn-fech__total"><span>Total</span><b>' + moeda(tot) + '</b><small>' + linhasN + (linhasN === 1 ? ' lançamento' : ' lançamentos') + '</small></div></div>' +
          '<section class="pn-fech__bloco"><p class="campo-rotulo">Por forma de pagamento</p><div class="pn-tabela pn-tabela--fech-pag" role="table"><div class="pn-tabela__cab" role="row"><span role="columnheader">Forma</span><span role="columnheader">Valor</span><span role="columnheader">Parte</span></div>' +
          ['pix', 'cartao', 'dinheiro', ''].filter(function (k) { return f.pag[k]; }).map(function (k) { return '<div class="pn-tabela__linha" role="row"><span role="cell">' + (k ? ic(ICONE_PAG[k]) : '') + esc(nomePag(k)) + '</span><span role="cell" class="pn-num"><b>' + moeda(f.pag[k]) + '</b></span><span role="cell" class="pn-num">' + pct(tot ? f.pag[k] / tot : 0) + '</span></div>'; }).join('') +
          (tot ? '' : '<div class="pn-tabela__linha" role="row"><span role="cell">Nenhum valor no período</span><span role="cell"></span><span role="cell"></span></div>') + '</div></section>' +
          '<section class="pn-fech__bloco"><p class="campo-rotulo">Por profissional</p><div class="pn-tabela pn-tabela--fech-prof" role="table"><div class="pn-tabela__cab" role="row"><span role="columnheader">Profissional</span><span role="columnheader">Atend.</span><span role="columnheader">Serviços</span><span role="columnheader">Produtos</span><span role="columnheader">Comissão</span></div>' +
          f.profs.map(function (x) { return '<div class="pn-tabela__linha" role="row"><span role="cell">' + avMembro(x.m, 'pn-av--p') + esc(x.m.nome) + '</span><span role="cell" class="pn-num">' + x.n + '</span><span role="cell" class="pn-num">' + moeda(x.serv) + '</span><span role="cell" class="pn-num">' + moeda(x.prod) + '</span><span role="cell" class="pn-num">' + (x.m.comissao ? '<b>' + moeda(x.com) + '</b><small>' + x.m.comissao + '%</small>' : '<small>' + (x.m.dono ? 'Dono' : '—') + '</small>') + '</span></div>'; }).join('') + '</div></section>' +
          '<section class="pn-fech__bloco pn-fech__priv">' + P.caixa('data-fech-cliente', F.comCliente, 'Incluir o nome dos clientes na planilha') +
          '<p class="pn-nota">O contador normalmente não precisa saber quem é o cliente. Deixe desmarcado para enviar só o necessário: data, serviço ou produto, valor, pagamento e profissional.</p></section>' +
          '<p class="pn-nota">O fechamento mostra o que foi lançado no painel: atendimentos concluídos, vendas de produtos e mensalidades de pacote. Atendimentos pelo pacote entram com valor zero. Faltas e cancelamentos não entram.</p></div>';
        pe.innerHTML = '<div class="pn-pe__acoes pn-pe__acoes--fech"><button type="button" class="btn btn--linha" data-fech-copiar-resumo>' + ic('i-copiar') + 'Copiar resumo</button><button type="button" class="btn btn--linha" data-fech-copiar-planilha>' + ic('i-copiar') + 'Copiar planilha</button><button type="button" class="btn btn--principal" data-fech-baixar' + (linhasN ? '' : ' disabled') + '>' + ic('i-doc') + 'Baixar planilha (CSV)</button></div>';
        P.select($('[data-fech-mes]', corpo), { rotuloId: 'rot-fech-mes', valor: F.mes, opcoes: opcoesFech(), aoMudar: function (v) { F.mes = v; P.atualizarGaveta(); } });
        $('[data-fech-cliente]', corpo).addEventListener('click', function (e) { F.comCliente = !F.comCliente; e.currentTarget.setAttribute('aria-checked', F.comCliente); });
        $('[data-fech-copiar-resumo]', pe).addEventListener('click', function () { P.copiar(resumoTexto(f)).then(function () { P.toast('Resumo copiado', { sub: 'Cole no WhatsApp ou no e-mail do contador.' }); }, function () { P.toast('Não foi possível copiar', { tipo: 'erro' }); }); });
        $('[data-fech-copiar-planilha]', pe).addEventListener('click', function () { P.copiar(planilha(f, F.comCliente).replace(/^\uFEFF/, '').replace(/;/g, '\t')).then(function () { P.toast('Planilha copiada', { sub: 'Cole numa planilha (Excel ou Google Planilhas) ou no e-mail.' }); }, function () { P.toast('Não foi possível copiar', { tipo: 'erro' }); }); });
        $('[data-fech-baixar]', pe).addEventListener('click', function () {
          var ok = baixarArquivo('fechamento-' + f.mes + '.csv', planilha(f, F.comCliente));
          P.toast(ok ? 'Planilha gerada' : 'Não foi possível baixar', { tipo: ok ? '' : 'erro', sub: 'Abre no Excel e no Google Planilhas. Se o download não começar, use “Copiar planilha”.', tempo: 6500 });
        });
      }
    });
  }

  /* ==========================================================================
     Gaveta: vender produto (avulso ou junto do atendimento)
     ========================================================================== */
  function abrirVenda(pre) {
    if (!pode('vender')) { semPermissao(); return; }
    pre = pre || {};
    var ag = pre.agendamento ? B.agendamento(pre.agendamento) : null, h = U.hojeIso();
    var V = { qtd: {}, cliente: ag ? ag.cliente : (pre.cliente || null), novoCli: null, prof: ag ? ag.prof : (escopo() || perfilId), pagamento: (ag && ag.pagamento) || 'pix', data: ag ? (ag.data <= h ? ag.data : h) : h };
    P.aoSeg('venda-prof', function (v) { V.prof = v; });
    P.aoSeg('venda-pag', function (v) { V.pagamento = v; });
    P.abrirGaveta({
      titulo: 'Vender produto', sobre: ag ? nomeCli(ag.cliente) + ' · ' + curtaHora(ag) : 'Balcão',
      render: function (corpo, pe) {
        var prods = B.produtos(true);
        if (!prods.length) {
          corpo.innerHTML = vazio('i-sacola', 'Nenhum produto à venda', eAdmin() ? 'Cadastre shampoo, pomada e outros produtos com preço fixo em Ajustes > Produtos.' : 'Peça a um administrador para cadastrar os produtos em Ajustes.', eAdmin() ? '<a class="btn btn--linha btn--p" href="#ajustes" data-acao="ir-produtos">' + ic('i-mais') + 'Cadastrar produtos</a>' : '');
          return;
        }
        corpo.innerHTML = '<div class="pn-form">' +
          '<fieldset class="pn-campo"><legend class="campo-rotulo">Produtos</legend><ul class="pn-prod-lista" data-v-lista>' + prods.map(function (p, i) {
            return '<li class="pn-prod" data-prod="' + p.id + '"><button type="button" class="pn-prod__info" data-q="1" aria-label="Adicionar 1 ' + esc(p.nome) + '"><span class="pn-prod__ic" aria-hidden="true">' + ic('i-sacola') + '</span><span><b>' + esc(p.nome) + '</b><small>' + moeda(p.preco) + (B.controlaEstoque(p) ? ' · ' + (p.estoque ? p.estoque + ' em estoque' : 'sem estoque') : '') + '</small></span></button>' +
              '<div class="pn-passo pn-passo--p" role="group" aria-label="Quantidade de ' + esc(p.nome) + '"><button type="button" class="icone-btn" data-q="-1" aria-label="Menos ' + esc(p.nome) + '">−</button><span class="pn-passo__v" aria-live="polite" data-v-qtd>0</span><button type="button" class="icone-btn" data-q="1" aria-label="Mais ' + esc(p.nome) + '"' + (i === 0 ? ' data-foco-inicial' : '') + '>+</button></div></li>';
          }).join('') + '</ul><p class="erro" data-v-erro hidden><span class="ponto ponto--critico" aria-hidden="true"></span>Escolha pelo menos um produto.</p></fieldset>' +
          '<div class="pn-campo"><p class="campo-rotulo" id="na-rot-cli">Cliente' + (ag ? '' : ' <small>(opcional, deixe em branco para venda avulsa)</small>') + '</p><div data-v-cliente></div><p class="erro" data-v-erro-cli hidden><span class="ponto ponto--critico" aria-hidden="true"></span><span data-txt></span></p></div>' +
          '<div class="pn-campo"><p class="campo-rotulo">Vendido por</p>' + P.seg('venda-prof', B.pessoas(true).map(function (m) { return { valor: m.id, texto: m.nome }; }), V.prof, 'pn-seg--quebra') + '</div>' +
          '<div class="pn-campo"><p class="campo-rotulo">Pagamento</p>' + P.seg('venda-pag', Object.keys(B.PAGAMENTOS).map(function (k) { return { valor: k, texto: B.PAGAMENTOS[k], icone: ICONE_PAG[k] }; }), V.pagamento) + '</div>' +
          '<div class="pn-campo"><p class="campo-rotulo" id="v-rot-data">Data da venda</p><div data-v-data></div></div></div>';
        pe.innerHTML = '<p class="pn-pe__resumo" data-v-resumo></p><div class="pn-pe__acoes"><button type="button" class="btn btn--linha" ' + (ag ? 'data-acao="ver" data-id="' + ag.id + '"' : 'data-gaveta-fechar') + '>' + (ag ? 'Voltar' : 'Cancelar') + '</button><button type="button" class="btn btn--principal" data-v-salvar>' + ic('i-check') + 'Lançar venda</button></div>';

        if (ag && !ag.cliente) V.cliente = null;
        campoCliente($('[data-v-cliente]', corpo), V, !!ag, function () { $('[data-v-erro-cli]', corpo).hidden = true; });
        P.data($('[data-v-data]', corpo), {
          valor: V.data, rotulo: 'Data da venda', atalhos: function () { return [{ r: 'Hoje', d: h }, { r: 'Ontem', d: U.somaDias(h, -1) }]; },
          motivo: function (d) { return d > h ? 'A venda não pode ter data futura.' : ''; },
          aoMudar: function (d) { V.data = d; }
        });
        $('[data-v-lista]', corpo).addEventListener('click', function (e) {
          var b = e.target.closest('[data-q]'); if (!b) return;
          var li = b.closest('[data-prod]'), id = li.getAttribute('data-prod'), prE = B.produto(id), max = B.controlaEstoque(prE) ? Math.min(99, prE.estoque) : 99;
          var n = Math.max(0, Math.min(max, (V.qtd[id] || 0) + (+b.getAttribute('data-q'))));
          if ((V.qtd[id] || 0) + (+b.getAttribute('data-q')) > max) P.toast(max ? 'Só há ' + max + ' ' + prE.nome + ' no estoque' : prE.nome + ' está sem estoque', { tipo: 'erro', sub: 'Registre a entrada em Estoque quando chegar mais.' });
          V.qtd[id] = n; $('[data-v-qtd]', li).textContent = n; li.classList.toggle('tem', n > 0);
          if (n > 0) { li.classList.remove('pulou'); void li.offsetWidth; li.classList.add('pulou'); $('[data-v-erro]', corpo).hidden = true; }
          resumo();
        });
        $('[data-v-salvar]', pe).addEventListener('click', salvar);
        resumo();

        function totais() { var un = 0, t = 0; Object.keys(V.qtd).forEach(function (k) { var pr = B.produto(k); if (pr && V.qtd[k] > 0) { un += V.qtd[k]; t += pr.preco * V.qtd[k]; } }); return { un: un, t: t }; }
        function resumo() { var x = totais(), el = $('[data-v-resumo]', pe); if (el) el.innerHTML = x.un ? '<b>' + x.un + (x.un === 1 ? ' item' : ' itens') + '</b> · total ' + moeda(x.t) : 'Toque nos produtos para adicionar.'; }
        function salvar() {
          var itens = Object.keys(V.qtd).filter(function (k) { return V.qtd[k] > 0; }).map(function (k) { return { produto: k, qtd: V.qtd[k] }; });
          if (!itens.length) { $('[data-v-erro]', corpo).hidden = false; P.toast('Escolha pelo menos um produto', { tipo: 'erro' }); return; }
          var nc = V.novoCli;
          if (nc && (nc.nome.trim() || U.soDigitos(nc.tel))) {
            if (!nc.nome.trim() || !U.foneValido(nc.tel)) {
              var ec = $('[data-v-erro-cli]', corpo); ec.hidden = false;
              $('[data-txt]', ec).textContent = 'Para cadastrar o cliente, informe nome e celular com DDD. Ou volte para a busca e deixe em branco.';
              return;
            }
            var ja = B.clientePorFone(nc.tel); if (ja) { V.cliente = ja.id; nc = null; }
          } else nc = null;
          var v;
          try {
            v = B.vender({ por: perfilId, itens: itens, cliente: V.cliente, novoCli: nc ? { nome: nc.nome.trim(), telefone: nc.tel } : null, prof: V.prof, agendamento: ag ? ag.id : null, pagamento: V.pagamento, data: V.data });
          } catch (err) { P.toast('Não foi possível lançar', { tipo: 'erro', sub: err.message }); return; }
          if (ag) abrirDetalhes(ag.id); else P.fecharGaveta();
          P.toast('Venda lançada', { sub: descreverItens(v) + ' · ' + moeda(v.total), acao: { texto: 'Desfazer', fn: function () { B.removerVenda(v.id, perfilId); } } });
        }
      }
    });
  }

  /* ==========================================================================
     Gaveta: detalhes do agendamento
     ========================================================================== */
  function abrirDetalhes(id) {
    var a0 = B.agendamento(id); if (!a0) return;
    if (!a0.visto) B.salvar(function () { a0.visto = true; });
    var concluindo = false;
    P.abrirGaveta({
      titulo: 'Agendamento', sobre: '',
      render: function (corpo, pe) {
        var a = B.agendamento(id); if (!a) { P.fecharGaveta(); return; }
        var c = B.cliente(a.cliente) || { nome: '—', telefone: '' }, s = B.servico(a.servico) || {}, st = statCliente(c), m = B.membro(a.prof);
        var w = linkWhats(c.telefone, msgLembrete(a));
        corpo.innerHTML = '<div class="pn-det">' +
          '<div class="pn-det__topo">' + tag(a.status) + '<p class="pn-det__hora">' + a.inicio + '<span>–' + fimHora(a) + '</span></p><p class="pn-det__dia">' + esc(cap(P.extenso(a.data))) + '</p>' +
          '<p class="pn-det__prof">' + avMembro(m, 'pn-av--p') + 'com <b>' + esc(m ? m.nome : '—') + '</b></p></div>' +
          '<div class="pn-det__cli"><button type="button" class="pn-cli" data-acao="cliente" data-id="' + c.id + '">' + avCli(c, 'pn-av--g') + '<span><b>' + esc(c.nome) + '</b><small>' + st.visitas + (st.visitas === 1 ? ' visita' : ' visitas') + (st.ultima && st.ultima !== a.data ? ' · última ' + esc(quando(st.ultima)) : '') + (st.faltas ? ' · ' + st.faltas + (st.faltas === 1 ? ' falta' : ' faltas') : '') + '</small></span>' + ic('i-dir') + '</button>' +
          '<div class="pn-det__fone"><span>' + ic('i-celular') + esc(U.fone(c.telefone)) + '</span><button type="button" class="icone-btn" data-acao="copiar" data-txt="' + esc(U.fone(c.telefone)) + '" aria-label="Copiar celular" data-dica="Copiar">' + ic('i-copiar') + '</button>' +
          (w ? '<a class="icone-btn" href="' + esc(w) + '" target="_blank" rel="noopener" aria-label="Enviar lembrete no WhatsApp" data-dica="Lembrete no WhatsApp"' + (a.status === 'agendado' ? ' data-lembrete="' + a.id + '"' : '') + '>' + ic('i-msg') + '</a>' : '') + '</div></div>' +
          '<dl class="pn-dl pn-dl--det"><div><dt>Serviço</dt><dd class="pn-det__serv">' + ic(icServ(s)) + '<span>' + esc(s.nome || '—') + '</span>' + (a.status === 'agendado' && pode('agendar') ? '<button type="button" class="link-btn pn-det__trocar" data-acao="trocar-serv" data-id="' + a.id + '" aria-label="Trocar o serviço">' + ic('i-editar') + 'Trocar</button>' : '') + '</dd></div><div><dt>Duração</dt><dd>' + a.duracao + ' min</dd></div><div><dt>Valor</dt><dd>' + (a.assinatura ? ic('i-clube') + 'Incluso no pacote' : a.preco != null ? moeda(a.preco) : 'Sob consulta') + '</dd></div>' +
          (a.pagoSite && a.status !== 'concluido' ? '<div><dt>Pagamento</dt><dd>' + ic(ICONE_PAG[a.pagoSite.forma]) + 'Pago pelo site · ' + B.PAGAMENTOS[a.pagoSite.forma] + '</dd></div>' : '') +
          (a.assinatura ? (function () { var sa = B.assinatura(a.assinatura), pl = sa && B.plano(sa.plano); return '<div><dt>Pacote</dt><dd>' + ic('i-clube') + (sa ? '<button type="button" class="link-btn" data-acao="ass-ver" data-id="' + sa.id + '">' + esc(pl ? pl.nome : 'Ver') + '</button>' : '—') + '</dd></div>'; })() : '') +
          (a.pagoSite && a.status === 'cancelado' ? '<div class="pn-dl__largo"><dt>Estorno</dt><dd>' + ic('i-alerta') + 'Foi pago pelo site. Na versão final, o estorno é feito ' + empresaPag('pelo') + '.</dd></div>' : '') +
          (a.status === 'concluido' && a.pagamento ? '<div><dt>Pagamento</dt><dd>' + ic(ICONE_PAG[a.pagamento]) + nomePag(a.pagamento) + (a.pagoSite ? ' · pago pelo site' : '') + '</dd></div>' : '') +
          (a.status === 'agendado' || a.lembreteEm ? '<div><dt>Lembrete</dt><dd>' + ic(a.lembreteEm ? 'i-check' : 'i-msg') + (a.lembreteEm ? 'Enviado em ' + esc(horaCurta(a.lembreteEm)) : 'Ainda não enviado') + '</dd></div>' : '') +
          (a.semPin ? '<div class="pn-dl__largo"><dt>Conta do cliente</dt><dd>' + ic('i-alerta') + 'O celular já tinha PIN e o cliente agendou sem ele. Se estranhar, confirme pelo WhatsApp.</dd></div>' : '') +
          (a.canceladoPor === 'cliente' ? '<div><dt>Cancelamento</dt><dd>' + ic('i-globo') + 'Pelo cliente no site' + (a.canceladoEm ? ', ' + esc(horaCurta(a.canceladoEm)) : '') + '</dd></div>' : '') +
          '<div><dt>Origem</dt><dd>' + (a.origem === 'site' ? ic('i-globo') + 'Agendado pelo site' : ic('i-ajustes') + 'Lançado no painel') + '</dd></div>' +
          '<div><dt>Criado em</dt><dd>' + esc(new Date(a.criadoEm).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })) + '</dd></div>' + registroAg(a) +
          (a.obs ? '<div class="pn-dl__largo"><dt>Observação</dt><dd>' + esc(a.obs) + '</dd></div>' : '') + '</dl>' +
          (function () {
            var vs = B.vendasDoAgendamento(a.id), ex = B.extrasDe(a), aberta = a.status === 'agendado';
            var botoes = (aberta && pode('comanda') ? '<button type="button" class="link-btn" data-acao="extra-add" data-id="' + a.id + '">' + ic('i-mais') + 'Serviço</button>' : '') +
              '<button type="button" class="link-btn" data-acao="vender-ag" data-id="' + a.id + '">' + ic('i-mais') + 'Produto</button>';
            var itensEx = ex.map(function (x) {
              var sx = B.servico(x.servico) || {}, quem = x.por ? B.membro(x.por) : null;
              return '<li class="pn-venda pn-venda--serv"><span class="pn-venda__ic" aria-hidden="true">' + ic(icServ(sx)) + '</span><span class="pn-venda__info"><b>' + esc(x.nome) + '</b><small>Serviço a mais' + (quem ? ' · lançado por ' + esc(quem.nome) : '') + '</small></span>' +
                '<span class="pn-venda__total">' + moeda(x.preco) + '</span>' + (aberta && pode('comanda') ? '<button type="button" class="icone-btn" data-acao="extra-remover" data-id="' + a.id + '" data-extra="' + x.id + '" aria-label="Tirar ' + esc(x.nome) + ' da comanda" data-dica="Tirar da comanda">' + ic('i-lixo') + '</button>' : '') + '</li>';
            }).join('');
            var tem = ex.length || vs.length;
            return '<div class="pn-det__prod"><div class="pn-det__prod-cab"><p class="campo-rotulo">Na comanda</p><span class="pn-det__prod-acoes">' + botoes + '</span></div>' +
              (tem ? '<ul class="pn-vendas">' + itensEx + vs.map(function (v) { return itemVenda(v); }).join('') + '</ul><p class="pn-det__total"><span>Total do atendimento</span><b>' + moeda(B.valorServicos(a) + somaVendas(vs)) + '</b></p>'
                : '<p class="pn-nota">Só o serviço marcado. Se o cliente pedir mais alguma coisa (ex.: sobrancelha), use <b>+ Serviço</b>; shampoo, pomada e outros entram em <b>+ Produto</b>.</p>') + '</div>';
          })() +
          (concluindo && a.status === 'agendado' ? '<div class="pn-pagar"><p class="campo-rotulo">' + (pagoAntes(a) ? 'Falta receber ' + esc(moeda(B.aReceber(a))) + ' · como o cliente pagou?' : 'Como o cliente pagou' + (B.aReceber(a) ? ' os ' + esc(moeda(B.aReceber(a))) : '') + '?') + '</p><div class="pn-pagar__op">' + Object.keys(B.PAGAMENTOS).map(function (k, i) {
            return '<button type="button" class="pn-pag" data-acao="pagar" data-id="' + a.id + '" data-pag="' + k + '"' + (i === 0 ? ' data-foco-inicial' : '') + '>' + ic(ICONE_PAG[k]) + '<span>' + B.PAGAMENTOS[k] + '</span></button>';
          }).join('') + '</div><button type="button" class="link-btn" data-acao="det-voltar">Voltar</button></div>' : '') + '</div>';
        if (a.status === 'agendado' && !concluindo) {
          pe.innerHTML = '<div class="pn-pe__acoes pn-pe__acoes--det"><button type="button" class="btn btn--linha btn--p" data-acao="cancelar" data-id="' + a.id + '">Cancelar</button><button type="button" class="btn btn--linha btn--p" data-acao="faltou" data-id="' + a.id + '">Faltou</button>' +
            '<button type="button" class="btn btn--linha btn--p" data-acao="remarcar" data-id="' + a.id + '">' + ic('i-editar') + 'Remarcar</button>' + (pagoAntes(a) && !B.aReceber(a) ? '<button type="button" class="btn btn--principal" data-acao="pagar" data-id="' + a.id + '" data-pag="' + pagoAntes(a) + '">' + ic('i-check') + 'Fechar comanda · já pago</button>' : '<button type="button" class="btn btn--principal" data-acao="det-concluir">' + ic('i-check') + 'Fechar comanda</button>') + '</div>';
        } else if (a.status !== 'agendado') {
          pe.innerHTML = '<div class="pn-pe__acoes"><button type="button" class="btn btn--linha" data-acao="reabrir" data-id="' + a.id + '">' + ic('i-desfazer') + 'Voltar para agendado</button>' + (a.status === 'concluido' ? '<button type="button" class="btn btn--linha" data-acao="trocar-pag" data-id="' + a.id + '">Trocar pagamento</button>' : '') + '</div>';
        }
        $$('[data-acao="det-concluir"], [data-acao="det-voltar"]', corpo.parentNode).forEach(function (b) {
          b.addEventListener('click', function () { concluindo = b.getAttribute('data-acao') === 'det-concluir'; P.atualizarGaveta(); var f = $('[data-foco-inicial]', corpo); if (f) f.focus(); });
        });
      }
    });
  }

  /* ==========================================================================
     Gaveta: cliente
     ========================================================================== */
  function abrirCliente(id) {
    P.abrirGaveta({
      titulo: 'Cliente', sobre: '', larga: false,
      render: function (corpo, pe) {
        var c = B.cliente(id); if (!c) { P.fecharGaveta(); return; }
        if (c.anonimizado) {
          corpo.innerHTML = '<div class="pn-ficha">' + vazio('i-cadeado', 'Dados removidos', 'Os dados pessoais deste cliente foram excluídos em ' + U.dataBR(c.anonimizado.slice(0, 10)) + ' (LGPD). Atendimentos e pagamentos passados continuam nos relatórios, sem identificar a pessoa.') + '</div>';
          pe.innerHTML = ''; return;
        }
        var s = statCliente(c), h = U.hojeIso(), aceita = B.aceitaMarketing(c), convite = s.sumido && aceita;
        var hist = s.ags.slice().reverse().slice(0, 12);
        var w = linkWhats(c.telefone, convite ? msgVolta(c) : (s.proxima ? msgLembrete(s.proxima) : ''));
        var previsto = s.ciclo && s.ultima ? U.somaDias(s.ultima, s.ciclo) : null;
        corpo.innerHTML = '<div class="pn-ficha">' +
          '<div class="pn-ficha__topo">' + avCli(c, 'pn-av--gg') + '<div><p class="pn-ficha__nome">' + esc(c.nome) + '</p><p class="pn-ficha__fone">' + esc(U.fone(c.telefone)) + '<button type="button" class="icone-btn" data-acao="copiar" data-txt="' + esc(U.fone(c.telefone)) + '" aria-label="Copiar celular" data-dica="Copiar">' + ic('i-copiar') + '</button><button type="button" class="icone-btn" data-acao="cli-editar" data-id="' + c.id + '" aria-label="Editar cliente" data-dica="Editar">' + ic('i-editar') + '</button></p>' +
          '<p class="pn-cartao__sub">Cliente desde ' + U.dataBR(s.primeira || c.criadoEm) + (s.sumido ? ' · <em class="pn-selo-sumido">Sumido</em>' : '') + '</p></div></div>' +
          '<div class="pn-ficha__nums' + (veValores() ? '' : ' pn-ficha__nums--2') + '"><div><b>' + s.visitas + '</b><span>visitas</span></div>' + (veValores() ? '<div><b>' + moeda(s.gasto) + '</b><span>gasto total</span></div><div><b>' + moeda(s.visitas ? s.gastoServ / s.visitas : 0) + '</b><span>ticket médio</span></div>' : '') + '<div><b>' + s.faltas + '</b><span>' + (s.faltas === 1 ? 'falta' : 'faltas') + '</span></div></div>' +
          '<ul class="pn-ficha__fatos">' +
          '<li>' + ic('i-relogio') + '<span>' + (s.ciclo ? 'Costuma voltar a cada <b>' + s.ciclo + ' dias</b>' + (previsto && !s.proxima ? ' · retorno previsto ' + (previsto < h ? 'era ' : '') + U.dataBR(previsto) : '') : 'Ainda sem frequência definida') + '</span></li>' +
          '<li>' + ic('i-calendario') + '<span>' + (s.proxima ? 'Próximo horário: <b>' + esc(curtaHora(s.proxima)) + '</b> com ' + esc(nomeMembro(s.proxima.prof)) : 'Sem horário marcado' + (s.ultima ? ' · última visita ' + esc(quando(s.ultima)) : '')) + '</span></li>' +
          (s.profFav ? '<li>' + ic('i-tesoura') + '<span>Prefere <b>' + esc(nomeServ(s.servFav)) + '</b> com <b>' + esc(nomeMembro(s.profFav)) + '</b></span></li>' : '') +
          '<li>' + ic('i-celular') + '<span>' + (c.pin ? 'Acessa o site com celular e PIN desde ' + U.dataBR(c.pin.criadoEm.slice(0, 10)) + (eAdmin() ? ' · <button type="button" class="link-btn" data-acao="pin-redefinir" data-id="' + c.id + '">Redefinir PIN</button>' : '') : (SRV && c.pinLiberadoAte && String(c.pinLiberadoAte) > new Date().toISOString() ? 'Pode criar o PIN no próximo agendamento pelo site (liberado até ' + U.dataBR(String(c.pinLiberadoAte).slice(0, 10)) + ')' : 'Ainda não criou PIN para acessar pelo site' + (SRV && eAdmin() && !c.anonimizado ? ' · <button type="button" class="link-btn" data-acao="pin-redefinir" data-id="' + c.id + '">Liberar PIN pelo site</button>' : ''))) + '</span></li>' + liAssinatura(c) + liSemPacote(c) +
          (s.compras.length ? '<li>' + ic('i-sacola') + '<span>Comprou <b>' + (veValores() ? moeda(s.gastoProd) : 'produtos') + '</b> em produtos (' + unidades(s.compras) + (unidades(s.compras) === 1 ? ' item' : ' itens') + ')</span></li>' : '') +
          '<li>' + ic('i-msg') + '<span>' + (aceita ? 'Autorizou novidades pelo WhatsApp em <b>' + U.dataBR(c.marketing.em.slice(0, 10)) + '</b> (' + (c.marketing.origem === 'site' ? 'pelo site' : 'na barbearia') + ')' : 'Não autorizou novidades pelo WhatsApp') +
            ' · <button type="button" class="link-btn" data-acao="cli-marketing" data-id="' + c.id + '">' + (aceita ? 'Retirar autorização' : 'Registrar autorização') + '</button></span></li>' + '</ul>' +
          '<div class="pn-campo"><label class="campo-rotulo" for="cli-obs">Anotações</label><textarea id="cli-obs" class="campo pn-texto" rows="3" maxlength="300" placeholder="Preferências de corte, máquina, assuntos…" aria-describedby="cli-obs-aviso">' + esc(c.obs || '') + '</textarea><p class="pn-nota" id="cli-obs-aviso">Não anote saúde, religião, política ou outros dados sensíveis (LGPD, art. 11).</p><p class="pn-nota" data-obs-status>Salva automaticamente.</p></div>' +
          '<div class="pn-hist"><p class="campo-rotulo">Histórico</p>' + (hist.length ? '<ol class="pn-hist__lista">' + hist.map(function (a) {
            return '<li><button type="button" class="pn-hist__item" data-acao="ver" data-id="' + a.id + '"><span class="pn-hist__data"><b>' + U.dataBR(a.data).slice(0, 5) + '</b><small>' + a.data.slice(0, 4) + '</small></span><span><b>' + esc(nomeServ(a.servico)) + '</b><small>' + a.inicio + ' · ' + esc(nomeMembro(a.prof)) + (a.preco != null ? ' · ' + moeda(a.preco) : '') + '</small></span>' + tag(a.status) + '</button></li>';
          }).join('') + '</ol>' + (s.ags.length > 12 ? '<p class="pn-nota">Mostrando os 12 mais recentes de ' + s.ags.length + '.</p>' : '') : '<p class="pn-cartao__vazio">Nenhum atendimento ainda.</p>') + '</div>' +
          (s.compras.length ? '<div class="pn-hist"><p class="campo-rotulo">Compras de produtos</p><ul class="pn-vendas">' + s.compras.slice(0, 6).map(function (v) { return itemVenda(v, true); }).join('') + '</ul></div>' : '') +
          '<div class="pn-priv"><p class="campo-rotulo">Privacidade (LGPD)</p><p class="pn-nota">Para atender pedidos do cliente sobre os próprios dados. Ele também consegue fazer isso sozinho em Minha conta, no site.</p>' +
          '<div class="pn-priv__acoes"><button type="button" class="btn btn--linha btn--p" data-acao="cli-exportar" data-id="' + c.id + '">' + ic('i-copiar') + 'Copiar dados do cliente</button>' +
          (eAdmin() ? '<button type="button" class="btn btn--linha btn--p pn-priv__excluir" data-acao="cli-excluir" data-id="' + c.id + '">' + ic('i-lixo') + 'Excluir dados</button>' : '') + '</div></div></div>';
        pe.innerHTML = '<div class="pn-pe__acoes">' + (w ? '<a class="btn btn--linha" href="' + esc(w) + '" target="_blank" rel="noopener">' + ic('i-msg') + (convite ? 'Chamar de volta' : 'WhatsApp') + '</a>' : '') + '<button type="button" class="btn btn--principal" data-acao="novo-cli" data-id="' + c.id + '">' + ic('i-calendario') + 'Agendar</button></div>';
        var obs = $('#cli-obs', corpo), stObs = $('[data-obs-status]', corpo), t = 0;
        obs.addEventListener('input', function () {
          clearTimeout(t); stObs.textContent = 'Salvando…';
          t = setTimeout(function () { silencioso(function () { B.cliente(id).obs = obs.value.trim(); }); stObs.textContent = 'Salvo agora.'; }, 500);
        });
      }
    });
  }

  /* ==========================================================================
     Ações
     ========================================================================== */
  /* ==========================================================================
     VIEW: Assinaturas (clube) e pagamentos pelo site
     ========================================================================== */
  /* "do Mercado Pago" / "pelo Mercado Pago", ou o genérico quando config.js não define a empresa */
  function empresaPag(prep) { var e = C.pagamentos && C.pagamentos.empresa; return e ? prep + ' ' + e : (prep === 'pelo' ? 'pela' : 'da') + ' empresa de pagamento'; }
  function pagoAntes(a) { return a.assinatura ? 'assinatura' : a.pagoSite ? a.pagoSite.forma : null; }
  function valorAg(a) {
    if (a.assinatura) return '<span class="pn-pago" data-dica="Incluso no pacote">' + ic('i-clube') + 'Pacote</span>';
    if (a.pagoSite) return '<span class="pn-pago" data-dica="Pago pelo site com ' + (a.pagoSite.forma === 'pix' ? 'Pix' : 'cartão') + '">' + ic(ICONE_PAG[a.pagoSite.forma]) + moeda(a.preco) + '</span>';
    var ex = B.somaExtras(a);
    return a.preco != null ? moeda(a.preco + ex) : ex ? moeda(ex) : '—';
  }
  var TAG_ASS = { ativa: 'Em dia', atrasada: 'Pendente', cancelada: 'Cancelada' };
  function tagAss(s) { return '<span class="pn-tag pn-tag--ass-' + s.status + '"' + (s.status === 'atrasada' ? ' data-dica="A última mensalidade não foi paga"' : '') + '><span class="pn-st" aria-hidden="true"></span>' + TAG_ASS[s.status] + '</span>'; }
  function pendDesde(s) { var p = s.cobrancas.filter(function (cb) { return cb.status !== 'paga'; })[0]; return p ? p.data : s.proxima; }
  function msgCobranca(c, p) { return 'Olá, ' + primeiroNome(c.nome) + '! Aqui é da ' + (C.nome || 'barbearia') + '. A mensalidade do ' + p.nome + ' (' + moeda(p.preco) + ') ficou pendente. Posso te mandar o Pix para regularizar?'; }
  function infoAss() {
    var l = B.assinaturas(), h = U.hojeIso(), mes = h.slice(0, 8) + '01', ini30 = U.somaDias(h, -29);
    var vivas = l.filter(function (s) { return s.status !== 'cancelada'; }), pend = l.filter(function (s) { return s.status === 'atrasada'; });
    var mrr = 0; vivas.forEach(function (s) { var p = B.plano(s.plano); mrr += (p && p.preco) || 0; });
    var cobMes = B.cobrancasEm(mes, h), recMes = 0; cobMes.forEach(function (x) { recMes += x.cb.valor || 0; });
    var aberto = 0; pend.forEach(function (s) { s.cobrancas.forEach(function (cb) { if (cb.status !== 'paga') aberto += cb.valor || 0; }); });
    return {
      l: l, vivas: vivas, pend: pend, mrr: mrr, recMes: recMes, nCobMes: cobMes.length, aberto: aberto,
      novas30: l.filter(function (s) { return s.inicio >= ini30; }).length,
      canc30: l.filter(function (s) { return s.status === 'cancelada' && s.canceladaEm >= ini30; }).length
    };
  }
  var EA = { filtro: 'vivas' };
  VIEWS.assinaturas = function () {
    var I = infoAss(), peso = { atrasada: 0, ativa: 1, cancelada: 2 };
    var lista = I.l.filter(function (s) { return EA.filtro === 'todas' || (EA.filtro === 'vivas' ? s.status !== 'cancelada' : s.status === EA.filtro); })
      .sort(function (a, b) { return peso[a.status] - peso[b.status] || (a.visto ? 1 : 0) - (b.visto ? 1 : 0) || nomeCli(a.cliente).localeCompare(nomeCli(b.cliente), 'pt-BR'); });
    var html = '<section class="pn-ass">' +
      (D().demo ? '<p class="pn-ass__demo">' + ic('i-cadeado') + '<span>Simulação: pacotes, valores e cobranças de exemplo. Na versão final, as cobranças e os avisos de pagamento vêm ' + empresaPag('do') + '.</span></p>' : '') +
      '<div class="pn-kpis">' +
      kpi('Pacotes ativos', num(I.vivas.length), '+' + I.novas30 + ' em 30 dias' + (I.canc30 ? ' · ' + I.canc30 + (I.canc30 === 1 ? ' cancelou' : ' cancelaram') : '')) +
      kpi('Receita recorrente', moeda(I.mrr), 'Por mês, somando os pacotes ativos') +
      kpi('Recebido no mês', moeda(I.recMes), I.nCobMes + (I.nCobMes === 1 ? ' mensalidade paga' : ' mensalidades pagas')) +
      kpi('Pagamentos pendentes', num(I.pend.length), I.pend.length ? moeda(I.aberto) + ' em aberto' : 'Tudo em dia') +
      '</div>' +
      '<div class="pn-ass__grade"><article class="pn-cartao pn-ass__lista"><header class="pn-cartao__cab"><div><h3 class="pn-cartao__titulo">Clientes com pacote</h3><p class="pn-cartao__sub">Quem paga o pacote todo mês</p></div>' +
      P.seg('ass-filtro', [{ valor: 'vivas', texto: 'Ativos', n: I.vivas.length }, { valor: 'atrasada', texto: 'Pendentes', n: I.pend.length || null }, { valor: 'cancelada', texto: 'Cancelados' }, { valor: 'todas', texto: 'Todos' }], EA.filtro) + '</header>' +
      (lista.length ? '<div class="pn-tabela pn-tabela--ass" role="table" aria-label="Assinantes"><div class="pn-tabela__cab" role="row"><span role="columnheader">Cliente</span><span role="columnheader">Pacote</span><span role="columnheader">Uso no mês</span><span role="columnheader">Situação</span><span role="columnheader">Cobrança</span><span role="columnheader"><span class="so-leitor">Ações</span></span></div>' +
        lista.map(linhaAss).join('') + '</div>' :
        vazio('i-clube', 'Nenhum pacote neste filtro', EA.filtro === 'atrasada' ? 'Nenhum pagamento pendente. Tudo em dia.' : 'Quando alguém contratar um pacote pelo site, aparece aqui na hora.')) +
      '</article><div class="pn-ass__lado">' + cartaoPlanos(I) + cartaoPagosSite() + '</div></div></section>';
    return { html: html, montar: function () { var nv = I.l.filter(function (s) { return !s.visto; }); if (nv.length) silencioso(function () { nv.forEach(function (s) { s.visto = true; }); }); } };
  };
  P.aoSeg('ass-filtro', function (v) { EA.filtro = v; render(); });
  function linhaAss(s) {
    var c = B.cliente(s.cliente) || { id: '', nome: '—', telefone: '' }, p = B.plano(s.plano) || { nome: '—', preco: 0, limite: null }, uso = B.usoAssinatura(s.id);
    var pend = s.status === 'atrasada', canc = s.status === 'cancelada', w = pend ? linkWhats(c.telefone, msgCobranca(c, p)) : '';
    return '<div class="pn-tabela__linha' + (pend ? ' pn-ass-linha--pend' : '') + (canc ? ' pn-ass-linha--canc' : '') + '" role="row">' +
      '<span role="cell" class="pn-tabela__cli"><button type="button" class="pn-cli" data-acao="ass-ver" data-id="' + s.id + '" data-foco="ass-' + s.id + '">' + avCli(c) + '<span><b>' + esc(c.nome) + (!s.visto ? '<em class="pn-novo">Nova</em>' : '') + '</b><small>' + (s.origem === 'site' ? 'Pelo site' : 'No painel') + ' · desde ' + U.dataBR(s.inicio) + '</small></span></button></span>' +
      '<span role="cell" data-r="Plano"><b>' + esc(p.nome) + '</b><small class="pn-ass__forma">' + ic(ICONE_PAG[s.forma] || 'i-cartao') + moeda(p.preco) + '/mês · ' + formaPacote(s) + '</small></span>' +
      '<span role="cell" data-r="Uso no mês">' + (canc ? '<small>—</small>' : p.limite == null ? '<b>' + uso + '</b><small>sem limite</small>' : '<b>' + uso + ' de ' + p.limite + '</b><span class="pn-ass__uso" aria-hidden="true"><i style="width:' + Math.min(100, uso / p.limite * 100) + '%"></i></span>') + '</span>' +
      '<span role="cell" data-r="Situação">' + tagAss(s) + '</span>' +
      '<span role="cell" data-r="Cobrança">' + (canc ? '<small>Cancelada em ' + U.dataBR(s.canceladaEm) + '</small>' : pend ? '<b>Em aberto</b><small>desde ' + U.dataBR(pendDesde(s)) + '</small>' : '<b>' + U.dataBR(s.proxima) + '</b><small>' + esc(quando(s.proxima)) + '</small>') + '</span>' +
      '<span role="cell" class="pn-tabela__acoes">' + (w ? '<a class="icone-btn" href="' + esc(w) + '" target="_blank" rel="noopener" aria-label="Cobrar ' + esc(c.nome) + ' no WhatsApp" data-dica="Cobrar no WhatsApp">' + ic('i-msg') + '</a>' : '') +
      '<button type="button" class="icone-btn" data-acao="menu-ass" data-id="' + s.id + '" aria-haspopup="menu" aria-expanded="false" aria-label="Mais ações" data-dica="Mais ações">' + ic('i-pontos') + '</button></span></div>';
  }
  function cartaoPlanos(I) {
    return '<article class="pn-cartao"><header class="pn-cartao__cab"><div><h3 class="pn-cartao__titulo">Pacotes à venda</h3><p class="pn-cartao__sub">O que aparece no site para contratar</p></div></header><ul class="pn-planos">' +
      B.planos().map(function (p) {
        var n = I.vivas.filter(function (s) { return s.plano === p.id; }).length;
        return '<li class="pn-plano' + (p.ativo ? '' : ' pn-plano--off') + '"><span class="pn-plano__ic" aria-hidden="true">' + ic('i-clube') + '</span><span class="pn-plano__info"><b>' + esc(p.nome) + (p.ativo ? '' : ' <small>· fora do site</small>') + '</b><small>' + (p.preco != null ? moeda(p.preco) + '/mês' : 'Sem preço') + ' · ' + (p.limite == null ? 'sem limite' : 'até ' + p.limite + ' por mês') + ' · ' + n + (n === 1 ? ' assinante' : ' assinantes') + '</small></span>' +
          (eAdmin() ? '<button type="button" class="btn btn--linha btn--p" data-acao="plano-editar" data-id="' + p.id + '">' + ic('i-editar') + 'Editar</button>' : '') + '</li>';
      }).join('') + '</ul></article>';
  }
  function cartaoPagosSite() {
    var h = U.hojeIso(), de = U.somaDias(h, -29), tot = 0, porF = { pix: 0, cartao: 0 };
    var l = D().agendamentos.filter(function (a) { return a.pagoSite && (a.pagoSite.em || '').slice(0, 10) >= de && noEscopo(a); });
    l.forEach(function (a) { tot += a.pagoSite.valor || 0; porF[a.pagoSite.forma] = (porF[a.pagoSite.forma] || 0) + (a.pagoSite.valor || 0); });
    var prox = D().agendamentos.filter(function (a) { return a.pagoSite && a.status === 'agendado' && a.data >= h && noEscopo(a); }).sort(porHora).slice(0, 4);
    return '<article class="pn-cartao"><header class="pn-cartao__cab"><div><h3 class="pn-cartao__titulo">Pagos pelo site</h3><p class="pn-cartao__sub">Últimos 30 dias · ' + l.length + (l.length === 1 ? ' horário · ' : ' horários · ') + moeda(tot) + '</p></div></header>' +
      (l.length ? '<ul class="pn-barras">' + ['pix', 'cartao'].map(function (k) {
        return '<li><p class="pn-barras__rot">' + ic(ICONE_PAG[k]) + '<b>' + B.PAGAMENTOS[k] + '</b><span>' + pct(tot ? porF[k] / tot : 0) + '</span></p><div class="pn-barra-h"><span style="width:' + (tot ? porF[k] / tot * 100 : 0) + '%"></span></div><p class="pn-barras__sub">' + moeda(porF[k]) + '</p></li>';
      }).join('') + '</ul>' : '<p class="pn-cartao__vazio">' + ic('i-qr') + 'Quando o cliente pagar pelo site com Pix ou cartão, aparece aqui.</p>') +
      (prox.length ? '<p class="campo-rotulo pn-ass__rot">Próximos já pagos</p><ul class="pn-mini-lista">' + prox.map(function (a) {
        return '<li><button type="button" class="pn-mini" data-acao="ver" data-id="' + a.id + '">' + avCli(B.cliente(a.cliente)) + '<span><b>' + esc(nomeCli(a.cliente)) + '</b><small>' + esc(nomeServ(a.servico)) + ' · ' + esc(curtaHora(a)) + '</small></span><em class="pn-novo pn-novo--pago">' + B.PAGAMENTOS[a.pagoSite.forma] + '</em></button></li>';
      }).join('') + '</ul>' : '') + '</article>';
  }
  function cartaoClube() {
    if (!veValores()) return '';
    var I = infoAss(), novas = I.l.filter(function (s) { return !s.visto; });
    if (!I.l.length) return '';
    return '<article class="pn-cartao' + (I.pend.length ? ' pn-cartao--alerta' : '') + '"><header class="pn-cartao__cab"><div><h3 class="pn-cartao__titulo">Pacotes mensais</h3><p class="pn-cartao__sub">' + I.vivas.length + ' clientes com pacote · ' + moeda(I.mrr) + ' por mês</p></div>' +
      '<button type="button" class="link-btn" data-acao="ir-assinaturas">Ver tudo</button></header><ul class="pn-ficha__fatos">' +
      (novas.length ? '<li>' + ic('i-clube') + '<span><b>' + novas.length + (novas.length === 1 ? ' novidade' : ' novidades') + '</b> pelo site: ' + esc(novas.slice(0, 2).map(function (s) { return primeiroNome(nomeCli(s.cliente)) + (s.status === 'cancelada' ? ' cancelou' : ' assinou'); }).join(', ')) + '</span></li>' : '') +
      '<li>' + ic(I.pend.length ? 'i-alerta' : 'i-check') + '<span>' + (I.pend.length ? '<b>' + I.pend.length + (I.pend.length === 1 ? ' pagamento pendente' : ' pagamentos pendentes') + '</b> · ' + moeda(I.aberto) + ' em aberto' : 'Mensalidades em dia') + '</span></li>' +
      '<li>' + ic('i-dinheiro') + '<span>Recebido no mês: <b>' + moeda(I.recMes) + '</b></span></li></ul></article>';
  }
  function liAssinatura(c) {
    var s = B.assinaturaDoCliente(c.id); if (!s) return '';
    var p = B.plano(s.plano) || { nome: 'Pacote', limite: null };
    return '<li>' + ic('i-clube') + '<span>Cliente do <b>' + esc(p.nome) + '</b> desde ' + U.dataBR(s.inicio) + ' · ' + esc(B.STATUS_ASS[s.status].toLowerCase()) + (p.limite != null ? ' · ' + B.usoAssinatura(s.id) + ' de ' + p.limite + ' no mês' : '') + ' · <button type="button" class="link-btn" data-acao="ass-ver" data-id="' + s.id + '">Ver pacote</button></span></li>';
  }
  function formaPacote(s, longo) { return s.forma === 'pix' ? 'Pix' : s.forma === 'dinheiro' ? 'dinheiro' : longo ? 'cartão de crédito' : 'cartão'; }
  /* Sem pacote ativo: a equipe registra o pacote vendido na barbearia. */
  function liSemPacote(c) {
    if (B.assinaturaDoCliente(c.id) || !pode('assinaturas') || !B.planos(true).length || c.anonimizado) return '';
    return '<li>' + ic('i-clube') + '<span>Sem pacote mensal · <button type="button" class="link-btn" data-acao="pacote-adicionar" data-id="' + c.id + '">Adicionar pacote</button></span></li>';
  }
  function abrirAdicionarPacote(cid) {
    var c = B.cliente(cid); if (!c) return;
    var ps = B.planos(true), F = { plano: ps[0] ? ps[0].id : '', forma: 'pix' };
    P.abrirGaveta({
      titulo: 'Adicionar pacote', sobre: c.nome,
      render: function (corpo, pe) {
        var pl = B.plano(F.plano);
        corpo.innerHTML = '<div class="pn-form">' +
          '<div class="pn-campo"><span class="campo-rotulo" id="rot-pac-plano">Pacote</span><div data-pac-plano></div></div>' +
          '<div class="pn-campo"><p class="campo-rotulo">Primeira mensalidade paga com</p>' + P.seg('pac-forma', Object.keys(B.PAGAMENTOS).map(function (k) { return { valor: k, texto: B.PAGAMENTOS[k], icone: ICONE_PAG[k] }; }), F.forma) + '</div>' +
          (pl ? '<p class="pn-nota">' + esc(pl.nome) + ': ' + moeda(pl.preco) + ' por mês' + (pl.limite != null ? ', até ' + pl.limite + ' atendimentos no mês' : '') + '. A primeira mensalidade entra como paga hoje e a próxima fica para ' + U.dataBR(B.somaMeses(U.hojeIso(), 1)) + '. Nos meses seguintes, use “Registrar mensalidade” no pacote.</p>' : '') +
          (B.assinaturaDoCliente(c.id) ? '<p class="pn-nota">O pacote atual de ' + esc(primeiroNome(c.nome)) + ' é encerrado e trocado por este.</p>' : '') + '</div>';
        pe.innerHTML = '<div class="pn-pe__acoes"><button type="button" class="btn btn--principal" data-pac-salvar>' + ic('i-check') + 'Adicionar pacote</button></div>';
        P.select($('[data-pac-plano]', corpo), { rotuloId: 'rot-pac-plano', valor: F.plano, opcoes: ps.map(function (p) { return { valor: p.id, texto: p.nome + ' · ' + moeda(p.preco) + '/mês' }; }), aoMudar: function (v) { F.plano = v; P.atualizarGaveta(); } });
        P.aoSeg('pac-forma', function (v) { F.forma = v; });
        $('[data-pac-salvar]', pe).addEventListener('click', function () {
          try {
            var s = B.adicionarPacote({ clienteId: c.id, plano: F.plano, forma: F.forma, por: perfilId });
            P.fecharGaveta(); render();
            P.toast('Pacote adicionado', { sub: c.nome + ' · ' + B.plano(s.plano).nome + '. Já vale nos agendamentos pelo site.', acao: { texto: 'Ver', fn: function () { abrirAssinatura(s.id); } } });
          } catch (err) { P.toast('Não foi possível adicionar', { tipo: 'erro', sub: err.message }); }
        });
      }
    });
  }
  function abrirAssinatura(id) {
    var s0 = B.assinatura(id); if (!s0) return;
    if (!s0.visto) silencioso(function () { s0.visto = true; });
    P.abrirGaveta({
      titulo: 'Pacote', sobre: '',
      render: function (corpo, pe) {
        var s = B.assinatura(id); if (!s) { P.fecharGaveta(); return; }
        var c = B.cliente(s.cliente) || { id: '', nome: '—', telefone: '' }, p = B.plano(s.plano) || { nome: '—', preco: 0, limite: null }, uso = B.usoAssinatura(s.id);
        var canc = s.status === 'cancelada', pend = s.status === 'atrasada', w = pend ? linkWhats(c.telefone, msgCobranca(c, p)) : '';
        corpo.innerHTML = '<div class="pn-det">' +
          '<div class="pn-det__topo">' + tagAss(s) + '<p class="pn-det__hora pn-ass__nome">' + esc(p.nome) + '</p><p class="pn-det__dia">' + moeda(p.preco) + ' por mês · ' + formaPacote(s, true) + '</p></div>' +
          '<div class="pn-det__cli"><button type="button" class="pn-cli" data-acao="cliente" data-id="' + c.id + '">' + avCli(c, 'pn-av--g') + '<span><b>' + esc(c.nome) + '</b><small>' + esc(U.fone(c.telefone)) + '</small></span></button></div>' +
          '<dl class="pn-dl pn-dl--det">' +
          '<div><dt>Desde</dt><dd>' + ic('i-calendario') + U.dataBR(s.inicio) + '</dd></div>' +
          '<div><dt>' + (canc ? 'Cancelada em' : pend ? 'Em aberto desde' : 'Próxima cobrança') + '</dt><dd>' + ic(canc ? 'i-x' : 'i-relogio') + U.dataBR(canc ? s.canceladaEm : pend ? pendDesde(s) : s.proxima) + '</dd></div>' +
          '<div><dt>Uso no mês</dt><dd>' + ic('i-tesoura') + (p.limite == null ? uso + (uso === 1 ? ' atendimento' : ' atendimentos') : uso + ' de ' + p.limite) + '</dd></div>' +
          '<div><dt>Origem</dt><dd>' + (s.origem === 'site' ? ic('i-globo') + 'Assinou pelo site' : ic('i-ajustes') + 'Cadastrada no painel') + '</dd></div>' +
          (canc && s.canceladaPor ? '<div class="pn-dl__largo"><dt>Cancelamento</dt><dd>' + ic('i-alerta') + (s.canceladaPor === 'cliente' ? 'Pelo cliente, em Minha conta no site' : s.canceladaPor === 'troca' ? 'O cliente trocou de pacote' : 'Pela barbearia') + '</dd></div>' : '') +
          '</dl>' +
          '<div class="pn-hist"><p class="campo-rotulo">Cobranças</p><ol class="pn-cobs">' + s.cobrancas.slice().reverse().map(function (cb) {
            return '<li class="pn-cob pn-cob--' + cb.status + '"><span class="pn-cob__data"><b>' + U.dataBR(cb.data).slice(0, 5) + '</b><small>' + cb.data.slice(0, 4) + '</small></span><span class="pn-cob__info"><b>' + moeda(cb.valor) + '</b><small>' + ic(ICONE_PAG[cb.forma] || 'i-cartao') + (cb.forma === 'pix' ? 'Pix' : 'Cartão') + '</small></span><span class="pn-cob__st">' + (cb.status === 'paga' ? 'Paga' : cb.status === 'falhou' ? 'Cartão recusado' : 'Aguardando Pix') + '</span></li>';
          }).join('') + '</ol></div>' +
          (D().demo ? '<p class="pn-nota">Simulação: na versão final, as cobranças e os avisos de pagamento chegam ' + empresaPag('do') + '.</p>' : '') + '</div>';
        pe.innerHTML = canc ? '' : '<div class="pn-pe__acoes">' + (w ? '<a class="btn btn--linha" href="' + esc(w) + '" target="_blank" rel="noopener">' + ic('i-msg') + 'Cobrar no WhatsApp</a>' : '') +
          '<button type="button" class="btn btn--linha" data-acao="ass-cancelar" data-id="' + s.id + '">Cancelar pacote</button>' +
          (pend ? '<button type="button" class="btn btn--principal" data-acao="ass-quitar" data-id="' + s.id + '">' + ic('i-check') + 'Registrar pagamento</button>' :
            s.origem === 'painel' && s.proxima && s.proxima <= U.somaDias(U.hojeIso(), 7) ? '<button type="button" class="btn btn--principal" data-acao="ass-renovar" data-id="' + s.id + '">' + ic('i-check') + 'Registrar mensalidade</button>' : '') + '</div>';
      }
    });
  }
  function quitarAss(id) {
    var s = B.assinatura(id); if (!s) return;
    var antes = JSON.parse(JSON.stringify({ status: s.status, cobrancas: s.cobrancas }));
    B.quitarAssinatura(id);
    P.toast('Pagamento registrado', { sub: nomeCli(s.cliente) + ' está em dia.', acao: { texto: 'Desfazer', fn: function () { B.salvar(function () { var x = B.assinatura(id); x.status = antes.status; x.cobrancas = antes.cobrancas; }); } } });
  }
  function cancelarAss(ancora, id) {
    var s = B.assinatura(id); if (!s) return;
    P.confirmar(ancora, { titulo: 'Cancelar o pacote de ' + primeiroNome(nomeCli(s.cliente)) + '?', texto: 'Não haverá novas cobranças. Os horários já marcados continuam.', botao: 'Cancelar pacote' }, function () {
      B.cancelarAssinatura(id, 'barbearia');
      P.toast('Pacote cancelado', { sub: nomeCli(s.cliente) });
    });
  }
  function menuAssinatura(ancora, id) {
    var s = B.assinatura(id); if (!s) return;
    var itens = [{ texto: 'Ver pacote', icone: 'i-seta-diag', fn: function () { abrirAssinatura(id); } }, { texto: 'Ficha do cliente', icone: 'i-clientes', fn: function () { abrirCliente(s.cliente); } }];
    if (s.status === 'atrasada') itens.push({ texto: 'Registrar pagamento', icone: 'i-check', fn: function () { quitarAss(id); } });
    if (s.status !== 'cancelada') { itens.push({ separador: true }); itens.push({ texto: 'Cancelar pacote', icone: 'i-x', perigo: true, fn: function () { cancelarAss(ancora, id); } }); }
    P.menu(ancora, itens, 'Ações do pacote');
  }
  var PL = null;
  P.aoSeg('pl-limite', function (v) { if (PL) PL.limite = v === 'livre' ? null : +v; });
  function abrirPlano(id) {
    var p0 = B.plano(id); if (!p0) return;
    PL = { nome: p0.nome, descricao: p0.descricao || '', preco: p0.preco, limite: p0.limite, servicos: p0.servicos.slice(), ativo: p0.ativo };
    P.abrirGaveta({
      titulo: 'Editar pacote', sobre: 'Pacotes mensais',
      render: function (corpo, pe) {
        var lims = [2, 4, 8].map(function (n) { return { valor: String(n), texto: n + ' por mês' }; }).concat([{ valor: 'livre', texto: 'Sem limite' }]);
        corpo.innerHTML = '<div class="pn-form pn-plano-form">' +
          '<div class="pn-campo"><label class="campo-rotulo" for="pl-nome">Nome do pacote</label><input id="pl-nome" class="campo" maxlength="40" value="' + esc(PL.nome) + '" data-pl="nome"></div>' +
          '<div class="pn-campo"><label class="campo-rotulo" for="pl-desc">Descrição no site</label><input id="pl-desc" class="campo" maxlength="90" value="' + esc(PL.descricao) + '" data-pl="descricao"></div>' +
          '<div class="pn-campo"><label class="campo-rotulo" for="pl-preco">Preço por mês</label><span class="campo campo--icone pn-moeda"><b aria-hidden="true">R$</b><input id="pl-preco" type="text" inputmode="decimal" placeholder="0,00" value="' + (PL.preco != null ? String(PL.preco).replace('.', ',') : '') + '" data-pl="preco"></span><p class="pn-nota" data-pl-erro hidden></p></div>' +
          '<div class="pn-campo"><span class="campo-rotulo">Atendimentos incluídos</span>' + P.seg('pl-limite', lims, PL.limite == null ? 'livre' : String(PL.limite)) + '</div>' +
          '<div class="pn-campo"><span class="campo-rotulo">Serviços do pacote</span><div class="pn-plano-servs">' + B.servicos(true).map(function (s) { return P.caixa('data-pl-serv="' + s.id + '"', PL.servicos.indexOf(s.id) > -1, s.nome); }).join('') + '</div></div>' +
          '<div class="pn-campo pn-campo--linha"><span class="campo-rotulo" id="rot-pl-ativo">Aparece no site para contratar</span>' + P.chave('data-pl-ativo aria-labelledby="rot-pl-ativo"', PL.ativo) + '</div>' +
          '<p class="pn-nota">Quem já tem o pacote continua com o valor e as regras de hoje até a próxima cobrança.</p></div>';
        pe.innerHTML = '<div class="pn-pe__acoes"><button type="button" class="btn btn--linha" data-pl-cancelar>Cancelar</button><button type="button" class="btn btn--principal" data-pl-salvar>' + ic('i-check') + 'Salvar pacote</button></div>';
        P.ligarSegs(corpo);
        var formPl = $('.pn-plano-form', corpo);
        formPl.addEventListener('input', function (e) { var k = e.target.getAttribute('data-pl'); if (k) PL[k] = e.target.value; });
        formPl.addEventListener('click', function (e) {
          var cx = e.target.closest('[data-pl-serv]');
          if (cx) { var sid = cx.getAttribute('data-pl-serv'), on = cx.getAttribute('aria-checked') !== 'true'; cx.setAttribute('aria-checked', on); PL.servicos = PL.servicos.filter(function (x) { return x !== sid; }); if (on) PL.servicos.push(sid); }
          var ch = e.target.closest('[data-pl-ativo]');
          if (ch) { PL.ativo = ch.getAttribute('aria-checked') !== 'true'; ch.setAttribute('aria-checked', PL.ativo); }
        });
        $('[data-pl-cancelar]', pe).addEventListener('click', function () { P.fecharGaveta(); });
        $('[data-pl-salvar]', pe).addEventListener('click', function () {
          var erro = $('[data-pl-erro]', corpo), preco = parseFloat(String(PL.preco).replace(/\./g, '').replace(',', '.'));
          if (!String(PL.nome).trim()) { $('#pl-nome', corpo).focus(); P.toast('Dê um nome ao pacote', { tipo: 'erro' }); return; }
          if (!(preco > 0)) { erro.hidden = false; erro.textContent = 'Informe o preço por mês, por exemplo 99,00.'; $('#pl-preco', corpo).focus(); return; }
          if (!PL.servicos.length) { P.toast('Escolha pelo menos um serviço', { tipo: 'erro', sub: 'O pacote precisa incluir algum serviço.' }); return; }
          B.atualizarPlano(id, { nome: String(PL.nome).trim(), descricao: String(PL.descricao).trim(), preco: Math.round(preco * 100) / 100, limite: PL.limite, servicos: PL.servicos.slice(), ativo: PL.ativo });
          P.fecharGaveta(); P.toast('Pacote salvo', { sub: PL.ativo ? 'O site já mostra o pacote atualizado.' : 'O pacote saiu do site. Quem já tem continua.' });
        });
      }
    });
  }

  /* Registro de quem fez o quê no atendimento (marcou, fechou a comanda, cancelou...). */
  function comRegistro(a, campos, acao) {
    campos.hist = (a.hist || []).concat([{ acao: acao, por: perfilId, em: new Date().toISOString(), pag: campos.pagamento || undefined }]).slice(-15);
    return campos;
  }
  var ACOES_REG = { criado: 'Marcado', remarcado: 'Remarcado', concluido: 'Comanda fechada', faltou: 'Falta registrada', cancelado: 'Cancelado', agendado: 'Reaberto', servico: 'Serviço trocado', extra: 'Serviço adicionado', 'extra-removido': 'Serviço retirado' };
  function registroAg(a) {
    var l = (a.hist || []).slice().reverse(); if (!l.length) return '';
    return '<div class="pn-dl__largo"><dt>Registro</dt><dd><ul class="pn-registro">' + l.map(function (r) {
      var m = r.por ? B.membro(r.por) : null;
      return '<li><b>' + esc(ACOES_REG[r.acao] || r.acao) + (r.pag && B.PAGAMENTOS[r.pag] ? ' · ' + esc(B.PAGAMENTOS[r.pag]) : '') + (r.txt ? ' · ' + esc(r.txt) : '') + '</b><span>' + (m ? 'por ' + esc(m.nome) + (m.perfil === 'recepcao' ? ' (recepção)' : '') + ' · ' : '') + esc(horaCurta(r.em)) + '</span></li>';
    }).join('') + '</ul></dd></div>';
  }
  function mudarStatus(id, campos, msg) {
    var a = B.agendamento(id); if (!a) return;
    if (!pode(campos.status === 'concluido' || campos.status === 'faltou' ? 'comanda' : 'agendar')) { semPermissao(); return; }
    var antes = { status: a.status, pagamento: a.pagamento, hist: a.hist };
    comRegistro(a, campos, campos.status);
    B.atualizar(id, campos);
    P.toast(msg, { sub: nomeCli(a.cliente) + ' · ' + curtaHora(a), acao: { texto: 'Desfazer', fn: function () { B.atualizar(id, antes); } } });
  }
  function escolherPagamento(ancora, id) {
    var a = B.agendamento(id); if (!a) return;
    if (!pode('comanda')) { semPermissao(); return; }
    var html = '<div class="pn-pagar pn-pagar--pop"><p class="pn-confirma__titulo">Fechar comanda · ' + esc(primeiroNome(nomeCli(a.cliente))) + '</p><p class="pn-confirma__texto">' + (pagoAntes(a) ? 'Falta receber ' + esc(moeda(B.aReceber(a))) + ' (o resto já está pago). Como o cliente pagou?' : 'Como o cliente pagou' + (B.aReceber(a) ? ' os ' + esc(moeda(B.aReceber(a))) : '') + '?') + '</p><div class="pn-pagar__op">' +
      Object.keys(B.PAGAMENTOS).map(function (k, i) { return '<button type="button" class="pn-pag" data-pag="' + k + '"' + (i === 0 ? ' data-foco-inicial' : '') + '>' + ic(ICONE_PAG[k]) + '<span>' + B.PAGAMENTOS[k] + '</span></button>'; }).join('') + '</div></div>';
    P.pop(ancora, html, function (el, fechar) {
      el.addEventListener('click', function (e) { var b = e.target.closest('[data-pag]'); if (!b) return; fechar(false); mudarStatus(id, { status: 'concluido', pagamento: b.getAttribute('data-pag'), visto: true }, 'Comanda fechada'); });
    }, { rotulo: 'Forma de pagamento' });
  }
  /* Lista de serviços do profissional do atendimento: troca o serviço principal ou soma um serviço na comanda. */
  function menuServicos(ancora, id, modo) {
    var a = B.agendamento(id); if (!a) return;
    if (!pode(modo === 'trocar' ? 'agendar' : 'comanda')) { semPermissao(); return; }
    var lista = B.servicos(true).filter(function (s) { return B.fazServico(s, a.prof) && (modo !== 'trocar' || s.id !== a.servico); });
    var itens = lista.map(function (s) {
      var pr = B.precoServico(s, a.prof);
      return { texto: s.nome, icone: icServ(s), sub: (pr != null ? moeda(pr) : 'Sob consulta') + ' · ' + B.duracaoServico(s, a.prof) + ' min', fn: function () { modo === 'trocar' ? trocarServico(id, s.id) : somarServico(id, s.id); } };
    });
    if (!itens.length) { P.toast('Nenhum outro serviço para ' + nomeMembro(a.prof)); return; }
    P.menu(ancora, itens, modo === 'trocar' ? 'Trocar o serviço' : 'Somar serviço na comanda');
  }
  function somarServico(id, sid) {
    try {
      var x = B.adicionarExtra(id, sid, perfilId);
      P.toast('Serviço somado na comanda', { sub: x.nome + ' · ' + moeda(x.preco), acao: { texto: 'Desfazer', fn: function () { try { B.removerExtra(id, x.id); } catch (e) { /* já fechada */ } } } });
    } catch (e) { P.toast(e.message, { tipo: 'erro' }); }
  }
  function trocarServico(id, sid) {
    try {
      var a = B.agendamento(id), velho = nomeServ(a.servico), r = B.trocarServico(id, sid, perfilId), a2 = B.agendamento(id);
      var sub = velho + ' → ' + nomeServ(a2.servico) + (a2.assinatura ? ' · pelo pacote' : a2.preco != null ? ' · ' + moeda(a2.preco) : '');
      P.toast('Serviço trocado', { sub: sub, acao: { texto: 'Desfazer', fn: function () { B.atualizar(id, { servico: r.antes.servico, duracao: r.antes.duracao, preco: r.antes.preco, assinatura: r.antes.assinatura, hist: r.antes.hist }); } } });
      if (r.saiuDoPlano) P.toast('Fora do pacote', { sub: nomeServ(a2.servico) + ' não está no pacote do cliente: será cobrado ' + (a2.preco != null ? moeda(a2.preco) : 'à parte') + '.' });
      if (r.conflito) P.toast('Atenção ao próximo horário', { tipo: 'erro', sub: 'Com ' + a2.duracao + ' min, o atendimento vai até ' + fimHora(a2) + ' e encosta em outro horário de ' + nomeMembro(a2.prof) + '. Se precisar, use Remarcar.' });
      if (a2.pagoSite && a2.preco != null && a2.preco < (+a2.pagoSite.valor || 0)) P.toast('Pago a mais pelo site', { sub: 'O cliente pagou ' + moeda(a2.pagoSite.valor) + ' e o novo serviço custa ' + moeda(a2.preco) + '. Combine a diferença com ele.' });
    } catch (e) { P.toast(e.message, { tipo: 'erro' }); }
  }
  function menuAgendamento(ancora, id) {
    var a = B.agendamento(id); if (!a) return;
    var c = B.cliente(a.cliente) || {}, w = linkWhats(c.telefone, msgLembrete(a)), itens = [{ texto: 'Ver detalhes', icone: 'i-seta-diag', fn: function () { abrirDetalhes(id); } }];
    if (a.status === 'agendado') {
      if (pode('agendar')) itens.push({ texto: 'Remarcar', icone: 'i-editar', fn: function () { abrirNovo({ id: id }); } });
      if (w) itens.push({ texto: 'Lembrete no WhatsApp', icone: 'i-msg', href: w });
      if (pode('comanda') || pode('agendar')) itens.push({ separador: true });
      if (pode('comanda')) itens.push({ texto: 'Marcar falta', icone: 'i-alerta', fn: function () { mudarStatus(id, { status: 'faltou', pagamento: null, visto: true }, 'Falta registrada'); } });
      if (pode('agendar')) itens.push({ texto: 'Cancelar horário', icone: 'i-x', perigo: true, fn: function () { mudarStatus(id, { status: 'cancelado', pagamento: null, visto: true }, 'Horário cancelado'); } });
    } else if (pode('agendar')) {
      itens.push({ texto: 'Voltar para agendado', icone: 'i-desfazer', fn: function () { mudarStatus(id, { status: 'agendado', pagamento: null }, 'Agendamento reaberto'); } });
    }
    itens.push({ texto: 'Ficha do cliente', icone: 'i-pessoa', fn: function () { abrirCliente(a.cliente); } });
    P.menu(ancora, itens, 'Ações do agendamento');
  }
  function editarCliente(ancora, id) {
    var c = B.cliente(id);
    var html = '<div class="pn-form pn-form--pop"><p class="pn-confirma__titulo">Editar cliente</p><label class="campo-bloco"><span class="campo-rotulo">Nome</span><input class="campo" type="text" maxlength="60" value="' + esc(c.nome) + '" data-e-nome data-foco-inicial></label>' +
      '<label class="campo-bloco"><span class="campo-rotulo">Celular com DDD</span><input class="campo" type="tel" inputmode="numeric" maxlength="15" value="' + esc(U.mascaraFone(c.telefone)) + '" data-e-tel></label><p class="erro" data-e-erro hidden><span class="ponto ponto--critico" aria-hidden="true"></span><span></span></p>' +
      '<div class="pn-confirma__acoes"><button type="button" class="btn btn--linha btn--p" data-nao>Cancelar</button><button type="button" class="btn btn--principal btn--p" data-sim>Salvar</button></div></div>';
    P.pop(ancora, html, function (el, fechar) {
      var tel = $('[data-e-tel]', el), er = $('[data-e-erro]', el);
      tel.addEventListener('input', function () { tel.value = U.mascaraFone(tel.value); });
      $('[data-nao]', el).addEventListener('click', function () { fechar(true); });
      $('[data-sim]', el).addEventListener('click', function () {
        var nome = $('[data-e-nome]', el).value.trim(), d = U.soDigitos(tel.value), outro = B.clientePorFone(d);
        var msg = !nome ? 'Informe o nome.' : !U.foneValido(d) && d !== c.telefone ? 'Confira o celular: 11 dígitos, com DDD.' : outro && outro.id !== c.id ? 'Esse celular já é de ' + outro.nome + '.' : '';
        if (msg) { er.hidden = false; $('span:last-child', er).textContent = msg; return; }
        fechar(false); B.salvar(function () { c.nome = nome; c.telefone = d; }); P.toast('Cliente atualizado');
      });
    }, { rotulo: 'Editar cliente', alinhar: 'esq' });
  }

  var ACOES = {
    'novo': function (b) { abrirNovo({ data: b.getAttribute('data-d') || (E.rota === 'agenda' ? E.agenda.data : U.hojeIso()) }); },
    'novo-em': function (b) { abrirNovo({ prof: b.getAttribute('data-prof'), data: b.getAttribute('data-d'), hora: b.getAttribute('data-hora') }); },
    'vender': function () { abrirVenda({}); },
    'lembrete-desfazer': function (b) { B.marcarLembrete(b.getAttribute('data-id'), null); P.toast('Lembrete marcado como não enviado'); },
    'lembretes-todos': function () { E.lembretesTodos = !E.lembretesTodos; render(); },
    'pin-redefinir': function (b) {
      var id = b.getAttribute('data-id'), c = B.cliente(id);
      P.confirmar(b, c.pin ? { titulo: 'Redefinir o PIN de ' + primeiroNome(c.nome) + '?', texto: 'No próximo agendamento pelo site, o cliente cria um PIN novo.', botao: 'Redefinir' } : { titulo: 'Liberar o PIN de ' + primeiroNome(c.nome) + '?', texto: 'Por 7 dias, ' + primeiroNome(c.nome) + ' pode criar o PIN ao agendar pelo site com este celular. Faça isso só a pedido do cliente.', botao: 'Liberar' }, function () {
        if (SRV) { B.servidor.removerPinCliente(id).then(function () { P.toast('PIN redefinido', { sub: 'Avise o cliente para criar um novo no próximo agendamento.' }); render(); }, function (e) { P.toast('Não foi possível redefinir', { tipo: 'erro', sub: e.message }); }); return; }
        B.removerPin(id); P.toast('PIN redefinido', { sub: 'Avise o cliente para criar um novo no próximo acesso.' });
      });
    },
    'contador': function () { if (eAdmin()) abrirFechamento(); },
    'vender-ag': function (b) { abrirVenda({ agendamento: b.getAttribute('data-id') }); },
    'trocar-serv': function (b) { menuServicos(b, b.getAttribute('data-id'), 'trocar'); },
    'extra-add': function (b) { menuServicos(b, b.getAttribute('data-id'), 'extra'); },
    'extra-remover': function (b) {
      if (!pode('comanda')) { semPermissao(); return; }
      var id = b.getAttribute('data-id');
      try {
        var x = B.removerExtra(id, b.getAttribute('data-extra'), perfilId); if (!x) return;
        P.toast('Serviço retirado da comanda', { sub: x.nome + ' · ' + moeda(x.preco), acao: { texto: 'Desfazer', fn: function () { B.restaurarExtra(id, x); } } });
      } catch (e) { P.toast(e.message, { tipo: 'erro' }); }
    },
    'venda-remover': function (b) {
      var v = B.removerVenda(b.getAttribute('data-id'), perfilId); if (!v) return;
      P.toast('Venda removida', { sub: descreverItens(v) + ' · ' + moeda(v.total) + ' · voltou ao estoque', acao: { texto: 'Desfazer', fn: function () { B.restaurarVenda(v, perfilId); } } });
    },
    'prod-add': function () {
      var nome = $('[data-prod-novo-nome]'), preco = $('[data-prod-novo-preco]'), er = $('[data-prod-erro]'); if (!nome) return;
      var n = nome.value.trim(), v = precoDigitado(preco.value);
      var msg = !n ? 'Informe o nome do produto.' : isNaN(v) ? 'Informe o preço, ex.: 39 ou 39,90.' : D().produtos.some(function (p) { return P.norm(p.nome) === P.norm(n); }) ? 'Já existe um produto com esse nome.' : '';
      if (msg) { er.hidden = false; $('span:last-child', er).textContent = msg; (n ? preco : nome).focus(); return; }
      B.salvar(function (d) { d.produtos.push({ id: U.novoId('p'), nome: n, preco: v, ativo: true }); });
      P.toast('Produto cadastrado', { sub: n + ' · ' + moeda(v) });
      var f = $('[data-prod-novo-nome]'); if (f) f.focus();
    },
    'prod-ativo': function (b) { var pr = B.produto(b.getAttribute('data-id')); B.salvar(function () { pr.ativo = !pr.ativo; }); P.toast(pr.ativo ? pr.nome + ' voltou para a venda' : pr.nome + ' saiu da lista de venda', { sub: pr.ativo ? '' : 'As vendas já lançadas continuam nos relatórios.' }); },
    'prod-remover': function (b) {
      var id = b.getAttribute('data-id'), pr = B.produto(id);
      P.confirmar(b, { titulo: 'Remover ' + pr.nome + '?', texto: 'Ele sai do cadastro. As vendas já lançadas continuam nos relatórios.', botao: 'Remover' }, function () {
        B.salvar(function (d) { d.produtos = d.produtos.filter(function (x) { return x.id !== id; }); });
        P.toast('Produto removido', { acao: { texto: 'Desfazer', fn: function () { B.salvar(function (d) { d.produtos.push(pr); }); } } });
      });
    },
    'ir-produtos': function () { P.fecharGaveta(); E.ajustes.aba = 'produtos'; if (location.hash === '#ajustes') render(); },
    'novo-cli': function (b) { abrirNovo({ cliente: b.getAttribute('data-id') }); },
    'novo-cli-busca': function () { var q = E.clientes.busca.trim(), d = U.soDigitos(q); abrirNovo({ novoCli: d.length >= 8 ? { nome: '', tel: d } : { nome: q, tel: '' } }); },
    'ver': function (b) { abrirDetalhes(b.getAttribute('data-id')); },
    'cliente': function (b) { abrirCliente(b.getAttribute('data-id')); },
    'remarcar': function (b) { abrirNovo({ id: b.getAttribute('data-id') }); },
    'concluir': function (b) {
      var a = B.agendamento(b.getAttribute('data-id')), pg = a && pagoAntes(a);
      if (pg && !B.aReceber(a)) mudarStatus(a.id, { status: 'concluido', pagamento: pg, visto: true }, a.assinatura ? 'Comanda fechada · pacote' : 'Comanda fechada · já pago pelo site');
      else escolherPagamento(b, b.getAttribute('data-id'));
    },
    'ass-ver': function (b) { abrirAssinatura(b.getAttribute('data-id')); },
    'cli-marketing': function (b) {
      var c = B.cliente(b.getAttribute('data-id')); if (!c) return;
      var on = !B.aceitaMarketing(c);
      B.definirMarketing(c.id, on, 'painel');
      P.toast(on ? 'Autorização registrada' : 'Autorização retirada', { sub: on ? 'Registre só quando o cliente pedir ou concordar.' : primeiroNome(c.nome) + ' não recebe mais convites nem novidades.' });
    },
    'cli-exportar': function (b) {
      var id = b.getAttribute('data-id');
      B.registrarPedido('acesso', id, 'painel');
      P.copiar(JSON.stringify(B.exportarCliente(id), null, 2)).then(function () { P.toast('Dados do cliente copiados', { sub: 'Envie só para o próprio cliente, pelo canal que ele pediu.' }); }, function () { P.toast('Não foi possível copiar', { tipo: 'erro' }); });
    },
    'cli-excluir': function (b) {
      var c = B.cliente(b.getAttribute('data-id')); if (!c || !eAdmin()) return;
      P.confirmar(b, { titulo: 'Excluir os dados de ' + primeiroNome(c.nome) + '?', texto: 'Apaga nome, celular, PIN, anotações e autorizações e cancela horários futuros e o pacote. Não dá para desfazer.', botao: 'Excluir dados' }, function () {
        B.anonimizarCliente(c.id, 'privacidade');
        P.toast('Dados excluídos', { sub: 'Atendimentos passados continuam nos relatórios, sem identificar a pessoa.' });
      });
    },
    'lgpd-inativos': function (b) {
      var l = B.clientesInativos(LG.meses); if (!l.length || !eAdmin()) return;
      P.confirmar(b, { titulo: 'Excluir os dados de ' + l.length + (l.length === 1 ? ' cliente inativo?' : ' clientes inativos?'), texto: 'Sem atendimento há mais de ' + LG.meses + ' meses. Não dá para desfazer.', botao: 'Excluir dados' }, function () {
        var n = B.anonimizarClientes(l.map(function (c) { return c.id; }), 'retencao');
        P.toast(n + (n === 1 ? ' cliente teve' : ' clientes tiveram') + ' os dados excluídos', { sub: 'Registrado em “Registro de pedidos e ações”.' });
      });
    },
    'menu-ass': function (b) { menuAssinatura(b, b.getAttribute('data-id')); },
    'ass-quitar': function (b) { quitarAss(b.getAttribute('data-id')); },
    'ass-renovar': function (b) {
      var id = b.getAttribute('data-id'), s = B.assinatura(id); if (!s) return;
      var antes = JSON.parse(JSON.stringify({ status: s.status, cobrancas: s.cobrancas, proxima: s.proxima }));
      B.renovarAssinatura(id, s.forma, perfilId); render(); P.atualizarGaveta();
      P.toast('Mensalidade registrada', { sub: nomeCli(s.cliente) + ' · próxima em ' + U.dataBR(B.assinatura(id).proxima), acao: { texto: 'Desfazer', fn: function () { B.salvar(function () { var x = B.assinatura(id); x.status = antes.status; x.cobrancas = antes.cobrancas; x.proxima = antes.proxima; }); } } });
    },
    'pacote-adicionar': function (b) { abrirAdicionarPacote(b.getAttribute('data-id')); },
    'ass-cancelar': function (b) { cancelarAss(b, b.getAttribute('data-id')); },
    'plano-editar': function (b) { abrirPlano(b.getAttribute('data-id')); },
    'ir-assinaturas': function () { irPara('assinaturas'); },
    'pagar': function (b) { mudarStatus(b.getAttribute('data-id'), { status: 'concluido', pagamento: b.getAttribute('data-pag'), visto: true }, 'Comanda fechada'); },
    'faltou': function (b) { mudarStatus(b.getAttribute('data-id'), { status: 'faltou', pagamento: null, visto: true }, 'Falta registrada'); },
    'cancelar': function (b) { var id = b.getAttribute('data-id'); P.confirmar(b, { titulo: 'Cancelar este horário?', texto: 'O horário volta a ficar livre no site.', botao: 'Cancelar horário' }, function () { mudarStatus(id, { status: 'cancelado', pagamento: null, visto: true }, 'Horário cancelado'); }); },
    'reabrir': function (b) { mudarStatus(b.getAttribute('data-id'), { status: 'agendado', pagamento: null }, 'Agendamento reaberto'); },
    'trocar-pag': function (b) { escolherPagamento(b, b.getAttribute('data-id')); },
    'menu-ag': function (b) { menuAgendamento(b, b.getAttribute('data-id')); },
    'copiar': function (b) { P.copiar(b.getAttribute('data-txt')).then(function () { P.toast('Celular copiado'); }, function () { P.toast('Não foi possível copiar', { tipo: 'erro' }); }); },
    'cli-editar': function (b) { editarCliente(b, b.getAttribute('data-id')); },
    'vistos': function () { B.salvar(function () { D().agendamentos.forEach(function (a) { if (noEscopo(a)) a.visto = true; }); }); P.toast('Tudo visto'); },
    'ag-dia': function (b) { E.agenda.data = b.getAttribute('data-d'); E.agenda.vista = 'dia'; if (E.rota !== 'agenda') irPara('agenda'); else render(); },
    'ag-hoje': function () { E.agenda.data = U.hojeIso(); render(); },
    'ag-ant': function () { moverAgenda(-1); },
    'ag-prox': function () { moverAgenda(1); },
    'ag-prof': function (b) {
      var id = b.getAttribute('data-prof'), vis = profsVisiveis().slice(), i = vis.indexOf(id);
      if (i > -1) { if (vis.length === 1) { P.toast('Deixe pelo menos um profissional visível'); return; } vis.splice(i, 1); } else vis.push(id);
      E.agenda.profs = vis; E.agenda.rolar = false; render(); E.agenda.rolar = true;
    },
    'ag-cancelados': function () { E.agenda.cancelados = !E.agenda.cancelados; E.agenda.rolar = false; render(); E.agenda.rolar = true; },
    'hoje-tudo': function () { E.hojeTudo = !E.hojeTudo; render(); },
    'cli-mais': function () { E.clientes.limite += 30; renderListaClientes(); },
    'rel-tabela': function () { E.rel.tabela = !E.rel.tabela; render(); },
    'fmes': function (b) { var d = U.deIso(E.folgas.mes); d.setMonth(d.getMonth() + (+b.getAttribute('data-delta'))); E.folgas.mes = U.iso(d); render(); },
    'fdia': function (b) {
      if (b.getAttribute('aria-disabled') === 'true') { P.toast('Esse dia já passou'); return; }
      var F = E.folgas, d = b.getAttribute('data-fdia');
      if (!F.de || F.ate) { F.de = d; F.ate = null; } else if (d >= F.de) F.ate = d; else { F.de = d; F.ate = null; }
      render();
    },
    'flimpar': function () { E.folgas.de = null; E.folgas.ate = null; render(); },
    'fdia-inteiro': function () { E.folgas.diaInteiro = !E.folgas.diaInteiro; render(); },
    'fmotivo': function (b) { E.folgas.motivo = b.getAttribute('data-motivo'); render(); },
    'fcancelar': function () { E.folgas.cancelar = !E.folgas.cancelar; render(); },
    'folga-salvar': function () {
      var F = E.folgas; if (!F.de) return;
      var conf = conflitosFolga(), b = { id: U.novoId('b'), prof: F.quem || null, de: F.de, ate: F.ate || F.de, inicio: F.diaInteiro ? null : F.inicio, fim: F.diaInteiro ? null : F.fim, motivo: F.motivo, obs: F.obs.trim() };
      var cancelados = F.cancelar ? conf.map(function (a) { return a.id; }) : [];
      B.salvar(function (d) { d.bloqueios.push(b); cancelados.forEach(function (id) { var a = B.agendamento(id); if (a) a.status = 'cancelado'; }); });
      var n = U.difDias(b.de, b.ate) + 1;
      F.de = null; F.ate = null; F.obs = ''; F.cancelar = false; render();
      P.toast('Período bloqueado', { sub: (b.prof ? nomeMembro(b.prof) : 'Barbearia toda') + ' · ' + n + (n === 1 ? ' dia' : ' dias') + (cancelados.length ? ' · ' + cancelados.length + ' cancelados' : conf.length ? ' · ' + conf.length + ' clientes para remarcar' : ''), acao: { texto: 'Desfazer', fn: function () { B.salvar(function (d) { d.bloqueios = d.bloqueios.filter(function (x) { return x.id !== b.id; }); cancelados.forEach(function (id) { var a = B.agendamento(id); if (a) a.status = 'agendado'; }); }); } } });
    },
    'folga-remover': function (b) {
      var id = b.getAttribute('data-id'), bl = D().bloqueios.filter(function (x) { return x.id === id; })[0]; if (!bl) return;
      B.salvar(function (d) { d.bloqueios = d.bloqueios.filter(function (x) { return x.id !== id; }); });
      P.toast('Bloqueio removido', { sub: 'Os horários voltaram para a agenda e para o site.', acao: { texto: 'Desfazer', fn: function () { B.salvar(function (d) { d.bloqueios.push(bl); }); } } });
    },
    'ir-horarios': function () { E.ajustes.aba = 'horarios'; },
    'aj-pp-abrir': function (b) { var id = b.getAttribute('data-id'); E.ajustes.pp = E.ajustes.pp || {}; E.ajustes.pp[id] = !E.ajustes.pp[id]; render(); },
    'aj-pp-faz': function (b) {
      var s = B.servico(b.getAttribute('data-id')), prof = b.getAttribute('data-prof'), eq = B.equipe(true).map(function (m) { return m.id; });
      var atuais = s.profs && s.profs.length ? s.profs.slice() : eq.slice(), faz = atuais.indexOf(prof) > -1;
      if (faz && atuais.filter(function (p) { return eq.indexOf(p) > -1; }).length === 1) { P.toast('Alguém precisa fazer o serviço', { tipo: 'erro', sub: 'Para tirar do site, desligue "No site".' }); return; }
      var novos = faz ? atuais.filter(function (p) { return p !== prof; }) : atuais.concat([prof]);
      B.salvar(function () { s.profs = eq.every(function (p) { return novos.indexOf(p) > -1; }) ? [] : novos; });
      P.toast(nomeMembro(prof) + (faz ? ' não faz mais ' : ' agora faz ') + s.nome);
    },
    'aj-serv-ativo': function (b) { var s = B.servico(b.getAttribute('data-id')); if (s.ativo && B.servicos(true).length === 1) { P.toast('Deixe pelo menos um serviço ativo', { tipo: 'erro' }); return; } B.salvar(function () { s.ativo = !s.ativo; }); P.toast(s.ativo ? s.nome + ' voltou para o site' : s.nome + ' saiu do site', { sub: s.ativo ? '' : 'Os agendamentos já marcados continuam valendo.' }); },
    'com-copiar': function () {
      var c = dadosComissoes(periodo(E.rel.periodo));
      P.copiar(textoComissoes(c)).then(function () { P.toast('Comissões copiadas', { sub: 'Cole no WhatsApp da equipe ou na planilha de pagamento.' }); }, function () { P.toast('Não foi possível copiar', { tipo: 'erro' }); });
    },
    'com-baixar': function () {
      var c = dadosComissoes(periodo(E.rel.periodo)), ok = baixarArquivo('comissoes-' + c.de + '-a-' + c.ate + '.csv', planilhaComissoes(c));
      P.toast(ok ? 'Planilha gerada' : 'Não foi possível baixar', { tipo: ok ? '' : 'erro', sub: 'Abre no Excel e no Google Planilhas. Se o download não começar, use “Copiar”.' });
    },
    'est-entrada': function (b) { if (podeEstoque()) popEstoque(b, b.getAttribute('data-id'), 'entrada'); else semPermissao(); },
    'est-contar': function (b) { if (pode('estoqueContar')) popEstoque(b, b.getAttribute('data-id'), 'contagem'); else semPermissao(); },
    'est-hist': function (b) { abrirHistEstoque(b.getAttribute('data-id')); },
    'aj-membro-ativo': function (b) {
      var m = B.membro(b.getAttribute('data-id'));
      if (m.id === perfilId) { P.toast('Você não pode desligar o seu próprio acesso', { tipo: 'erro' }); render(); return; }
      B.salvar(function () { m.ativo = !m.ativo; });
      if (m.perfil === 'recepcao') P.toast(m.ativo ? m.nome + ' voltou a entrar no painel' : m.nome + ' não entra mais no painel', { sub: m.ativo ? '' : 'Se estiver com o painel aberto, sai na hora. O registro do que fez continua.' });
      else P.toast(m.ativo ? m.nome + ' voltou a atender' : m.nome + ' não aparece mais no site', { sub: m.ativo ? '' : 'Os agendamentos já marcados continuam na agenda.' });
    },
    'perm-abrir': function (b) { var id = b.getAttribute('data-id'); E.ajustes.perm = E.ajustes.perm || {}; E.ajustes.perm[id] = !E.ajustes.perm[id]; render(); },
    'perm-alt': function (b) {
      var m = B.membro(b.getAttribute('data-id')), k = b.getAttribute('data-perm'), x = B.PERMISSOES.filter(function (y) { return y.id === k; })[0]; if (!m || !x || !eAdmin()) return;
      var novo = !B.permissoes(m)[k];
      B.definirPermissao(m.id, k, novo);
      P.toast(m.nome + (novo ? ' agora pode: ' : ' não pode mais: ') + x.rot.charAt(0).toLowerCase() + x.rot.slice(1), { sub: 'Vale na hora, inclusive se estiver com o painel aberto.' });
    },
    'perm-padrao': function (b) { var m = B.membro(b.getAttribute('data-id')); if (!m || !eAdmin()) return; B.permissoesPadrao(m.id); P.toast(m.nome + ' voltou ao padrão ' + (m.perfil === 'recepcao' ? 'da recepção' : 'do barbeiro')); },
    'colab-add': function () {
      var inp = $('[data-colab-nome]'); if (!inp) return;
      try {
        var m = B.adicionarColaborador({ nome: inp.value, perfil: E.ajustes.colabPerfil || 'recepcao' });
        E.ajustes.perm = E.ajustes.perm || {}; E.ajustes.perm[m.id] = true;
        P.toast(m.nome + ' entrou na equipe', { sub: (m.perfil === 'recepcao' ? 'Perfil recepção. ' : 'Aparece no site e na agenda. ') + 'Abaixo, ajuste o que pode ver e fazer. No primeiro acesso, a pessoa cria o PIN.', tempo: 7000 });
      } catch (err) { inp.parentNode.classList.add('tem-erro'); P.toast(err.message, { tipo: 'erro' }); inp.focus(); }
    },
    'aj-membro-admin': function (b) {
      var m = B.membro(b.getAttribute('data-id')), outros = D().equipe.filter(function (x) { return x.id !== m.id && x.admin !== false; });
      if (m.admin !== false && !outros.length) { P.toast('Deixe pelo menos um administrador', { tipo: 'erro' }); return; }
      if (m.admin !== false && m.id === perfilId) { P.toast('Você não pode tirar o seu próprio acesso total', { tipo: 'erro', sub: 'Peça para outro administrador fazer isso.' }); return; }
      B.salvar(function () { m.admin = m.admin === false; });
      P.toast(m.admin !== false ? m.nome + ' agora tem acesso total' : m.nome + ' passa a ver só a própria agenda', { sub: m.admin !== false ? 'Ajustes, relatórios da barbearia toda e fechamento do contador.' : 'Sem acesso a ajustes e ao fechamento do contador.' });
    },
    'aj-com': function (b) { var m = B.membro(b.getAttribute('data-id')), v = Math.max(0, Math.min(100, (m.comissao || 0) + (+b.getAttribute('data-delta')))); silencioso(function () { m.comissao = v; }); var el = b.parentNode.querySelector('.pn-passo__v'); if (el) el.textContent = v + '%'; },
    'aj-dia': function (b) { var d = +b.getAttribute('data-dia'), aj = D().ajustes; B.salvar(function () { aj.horarios[d] = aj.horarios[d] ? null : ['09:00', '19:00']; }); P.toast(aj.horarios[d] ? cap(P.DIAS[d]) + ' com atendimento' : cap(P.DIAS[d]) + ' fechado', { sub: aj.horarios[d] ? 'Das ' + aj.horarios[d][0] + ' às ' + aj.horarios[d][1] + '.' : 'O site deixa de oferecer esse dia.' }); },
    'demo-restaurar': function (b) { P.confirmar(b, { titulo: 'Restaurar a demonstração?', texto: 'Os dados atuais são trocados pelos dados fictícios de exemplo.', botao: 'Restaurar' }, function () { B.restaurarDemo(); P.toast('Demonstração restaurada'); }); },
    'demo-zerar': function (b) { P.confirmar(b, { titulo: 'Começar do zero?', texto: 'Apaga clientes, agendamentos e bloqueios. Serviços, equipe e horários ficam.', botao: 'Apagar e começar' }, function () { B.comecarDoZero(); P.toast('Tudo pronto para começar', { sub: 'Os novos agendamentos do site aparecem aqui.' }); }); },
    'perfil-trocar': function () { sairDoPainel(); },
    'pin-equipe-redefinir': function (b) {
      var id = b.getAttribute('data-id'), m = B.membro(id), eu = id === perfilId;
      if (SRV) {
        if (eu) { abrirTrocarPin(); return; }
        P.confirmar(b, { titulo: 'Gerar código de acesso para ' + m.nome + '?', texto: m.pinEquipe ? 'O PIN atual de ' + m.nome + ' deixa de valer. Com o código, ' + m.nome + ' entra e cria um PIN novo.' : 'Com o código, ' + m.nome + ' entra no painel pela primeira vez e cria o próprio PIN.', botao: 'Gerar código' }, function () {
          B.servidor.convite(id).then(function (r) { mostrarCodigo(m, r); render(); }, function (e) { P.toast('Não foi possível gerar o código', { tipo: 'erro', sub: e.message }); });
        });
        return;
      }
      P.confirmar(b, { titulo: eu ? 'Trocar o seu PIN?' : 'Redefinir o PIN de ' + m.nome + '?', texto: eu ? 'Você sai do painel e cria um PIN novo em seguida.' : m.nome + ' cria um PIN novo no próximo acesso.', botao: eu ? 'Trocar PIN' : 'Redefinir' }, function () {
        if (eu) { gravarSessaoEquipe(null); perfilId = null; }
        B.removerPinEquipe(id);
        if (eu) { mostrarEntrada(); passoPin(id); }
        else P.toast('PIN de ' + m.nome + ' redefinido', { sub: 'No próximo acesso, ' + m.nome + ' cria um PIN novo.' });
      });
    },
    'mais': function (b) {
      var itens = [];
      if (pode('vender')) itens.push({ texto: 'Vender produto', icone: 'i-sacola', fn: function () { abrirVenda({}); } });
      if (podeRota('estoque')) itens.push({ texto: 'Estoque', icone: 'i-caixa', fn: function () { irPara('estoque'); } });
      if (podeRota('folgas')) itens.push({ texto: 'Folgas e bloqueios', icone: 'i-folga', fn: function () { irPara('folgas'); } });
      if (veTodos() && !eRecepcao()) itens.unshift({ texto: E.visao === 'minha' ? 'Ver a barbearia toda' : 'Ver só a minha agenda', icone: 'i-clientes', fn: function () { trocarVisao(E.visao === 'minha' ? 'todos' : 'minha'); } });
      if (eAdmin()) itens.push({ texto: 'Fechamento para o contador', icone: 'i-doc', fn: function () { abrirFechamento(); } });
      if (eAdmin()) itens.push({ texto: 'Ajustes', icone: 'i-ajustes', fn: function () { irPara('ajustes'); } });
      if (podeRota('assinaturas')) itens.push({ texto: 'Pacotes', icone: 'i-clube', fn: function () { irPara('assinaturas'); } });
      itens.push({ texto: 'Guia da equipe', icone: 'i-doc', fn: function () { location.href = 'guia.html'; } });
      itens.push({ texto: 'Ver o site', icone: 'i-seta-diag', fn: function () { location.href = 'index.html'; } });
      itens.push({ texto: root.getAttribute('data-theme') === 'escuro' ? 'Usar tema claro' : 'Usar tema escuro', icone: 'i-brilho', fn: function () { trocarTema(); } });
      itens.push({ separador: true });
      itens.push({ texto: 'Trocar de perfil', icone: 'i-sair', fn: ACOES['perfil-trocar'] });
      P.menu(b, itens, 'Mais opções');
    },
    'sino': function (b) {
      var n = novosSite();
      var html = '<div class="pn-sino"><p class="pn-confirma__titulo">Novos pelo site</p>' + (n.length ? '<ul class="pn-mini-lista">' + n.slice(0, 8).map(function (a) {
        return '<li><button type="button" class="pn-mini" data-ver="' + a.id + '">' + avCli(B.cliente(a.cliente)) + '<span><b>' + esc(nomeCli(a.cliente)) + '</b><small>' + esc(nomeServ(a.servico)) + ' · ' + esc(curtaHora(a)) + ' · ' + esc(nomeMembro(a.prof)) + '</small></span>' + seloNovo(a) + '</button></li>';
      }).join('') + '</ul><button type="button" class="link-btn" data-todos>Marcar todos como vistos</button>' : '<p class="pn-cartao__vazio">' + ic('i-check') + 'Nada novo por enquanto.</p>') + '</div>';
      P.pop(b, html, function (el, fechar) {
        el.addEventListener('click', function (e) {
          var v = e.target.closest('[data-ver]'); if (v) { fechar(false); abrirDetalhes(v.getAttribute('data-ver')); return; }
          if (e.target.closest('[data-todos]')) { fechar(true); ACOES.vistos(); }
        });
      }, { rotulo: 'Agendamentos novos pelo site', cls: 'pn-pop--sino' });
    },
    'tema': function (b, e) { trocarTema(e); }
  };
  function moverAgenda(dir) {
    var A = E.agenda;
    if (A.vista === 'dia') {
      var d = A.data;
      for (var i = 0; i < 7; i++) { d = U.somaDias(d, dir); if (B.faixa(d)) break; }
      A.data = d;
    } else if (A.vista === 'semana') A.data = U.somaDias(A.data, 7 * dir);
    else { var x = U.deIso(A.data.slice(0, 8) + '01'); x.setMonth(x.getMonth() + dir); A.data = U.iso(x); }
    render();
  }

  doc.addEventListener('click', function (e) {
    var l = e.target.closest('[data-lembrete]');
    if (l) { var idL = l.getAttribute('data-lembrete'); setTimeout(function () { B.marcarLembrete(idL, new Date().toISOString()); P.toast('Lembrete marcado como enviado', { sub: nomeCli((B.agendamento(idL) || {}).cliente) + ' · confira o envio no WhatsApp.', acao: { texto: 'Desfazer', fn: function () { B.marcarLembrete(idL, null); } } }); }, 400); }
  });
  doc.addEventListener('click', function (e) {
    var b = e.target.closest('[data-acao]'); if (!b) return;
    var fn = ACOES[b.getAttribute('data-acao')]; if (!fn) return;
    if (b.tagName === 'A' && b.getAttribute('data-acao').indexOf('ir-') !== 0) e.preventDefault();
    if (b.disabled) return;
    fn(b, e);
  });

  /* ==========================================================================
     Busca global (topo)
     ========================================================================== */
  function iniciarBusca() {
    var caixaB = $('[data-busca-global]'); if (!caixaB) return;
    var inp = $('input', caixaB), painel = $('.pn-combo__painel', caixaB), lista = $('ul', painel), ops = [], ativo = 0;
    function buscar() {
      var q = P.norm(inp.value.trim()), dig = U.soDigitos(inp.value);
      if (!q) { fechar(); return; }
      ops = D().clientes.filter(function (c) { return !c.anonimizado && (P.norm(c.nome).indexOf(q) > -1 || (dig.length >= 3 && String(c.telefone || '').indexOf(dig) > -1)); }).slice(0, 7);
      ativo = 0;
      lista.innerHTML = ops.length ? ops.map(function (c, i) { return '<li class="select__op' + (i ? '' : ' ativa') + '" role="option" id="bg-' + i + '" data-i="' + i + '">' + avCli(c, 'pn-av--p') + '<span>' + esc(c.nome) + '</span><small>' + esc(U.fone(c.telefone)) + '</small></li>'; }).join('') : '<li class="pn-combo__nada">Nenhum cliente com “' + esc(inp.value.trim()) + '”</li>';
      painel.hidden = false; inp.setAttribute('aria-expanded', 'true');
      if (ops.length) inp.setAttribute('aria-activedescendant', 'bg-0'); else inp.removeAttribute('aria-activedescendant');
    }
    function fechar() { painel.hidden = true; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); }
    function escolher(i) { var c = ops[i]; if (!c) return; inp.value = ''; fechar(); inp.blur(); abrirCliente(c.id); }
    inp.addEventListener('input', buscar);
    inp.addEventListener('focus', function () { if (inp.value.trim()) buscar(); });
    inp.addEventListener('blur', function () { setTimeout(fechar, 150); });
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { inp.value = ''; fechar(); inp.blur(); return; }
      if (painel.hidden || !ops.length) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); ativo = (ativo + (e.key === 'ArrowDown' ? 1 : -1) + ops.length) % ops.length;
        $$('.select__op', lista).forEach(function (li, j) { li.classList.toggle('ativa', j === ativo); }); inp.setAttribute('aria-activedescendant', 'bg-' + ativo);
      } else if (e.key === 'Enter') { e.preventDefault(); escolher(ativo); }
    });
    lista.addEventListener('pointerdown', function (e) { e.preventDefault(); });
    lista.addEventListener('click', function (e) { var li = e.target.closest('[data-i]'); if (li) escolher(+li.dataset.i); });
    doc.addEventListener('keydown', function (e) {
      var alvo = e.target, digitando = alvo.closest && alvo.closest('input, textarea, [contenteditable]');
      if (digitando || e.metaKey || e.ctrlKey || e.altKey || P.gavetaAberta() || !perfil()) return;
      if (e.key === '/') { e.preventDefault(); inp.focus(); }
      else if (e.key === 'n' || e.key === 'N') { e.preventDefault(); abrirNovo({ data: E.rota === 'agenda' ? E.agenda.data : U.hojeIso() }); }
      else if (e.key === 'v' || e.key === 'V') { e.preventDefault(); abrirVenda({}); }
    });
  }

  /* ==========================================================================
     Tema
     ========================================================================== */
  function aplicarTema(t) {
    root.setAttribute('data-theme', t);
    $$('[data-tema]').forEach(function (c) { c.setAttribute('aria-checked', t === 'escuro'); c.setAttribute('aria-label', t === 'escuro' ? 'Tema escuro ativado' : 'Tema claro ativado'); });
    var meta = $('meta[name="theme-color"]'); if (meta) meta.setAttribute('content', t === 'escuro' ? '#0e0e0e' : '#f2f2f2');
  }
  function trocarTema(e) {
    var novo = root.getAttribute('data-theme') === 'escuro' ? 'claro' : 'escuro';
    try { localStorage.setItem('bv-tema', novo); } catch (er) { /* sem armazenamento */ }
    if (!doc.startViewTransition || P.reduz || !e || !e.clientX) { aplicarTema(novo); P.ligarSegs(); return; }
    var x = e.clientX, y = e.clientY, raio = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    doc.startViewTransition(function () { aplicarTema(novo); }).ready.then(function () {
      root.animate({ clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + raio + 'px at ' + x + 'px ' + y + 'px)'] }, { duration: 600, easing: 'cubic-bezier(.2,.8,.2,1)', pseudoElement: '::view-transition-new(root)' });
    });
  }

  /* ==========================================================================
     Entrada (escolha do perfil — demonstração sem senha)
     ========================================================================== */
  /* Com o banco ligado, a lista vem do servidor (nomes e se já tem PIN; nada de clientes). */
  function mostrarEntrada() {
    if (!SRV) { desenharEntrada(); return; }
    var en = $('[data-entrada]');
    abrirCaixaEntrada(en);
    $('[data-entrada-perfis]', en).innerHTML = '<p class="pn-entrada__status" role="status"><span class="pn-sync__ponto" aria-hidden="true"></span>Conectando ao banco da barbearia…</p>';
    B.servidor.equipePublica().then(desenharEntrada, function (e) {
      $('[data-entrada-perfis]', en).innerHTML = '<div class="pn-entrada__status pn-entrada__status--erro" role="alert"><p>' + esc(e.message) + '</p><button type="button" class="btn btn--linha btn--p" data-entrada-tentar>Tentar de novo</button></div>';
      $('[data-entrada-tentar]', en).addEventListener('click', mostrarEntrada);
    });
  }
  function abrirCaixaEntrada(en) {
    $('[data-entrada-perfis]', en).hidden = false; $('[data-entrada-pin]', en).hidden = true; $('[data-entrada-texto]', en).hidden = false; $('[data-entrada-nota]', en).hidden = false;
    en.hidden = false; root.classList.add('travado');
    $('[data-app]').setAttribute('aria-hidden', 'true');
  }
  function desenharEntrada() {
    var en = $('[data-entrada]'), inst = !SRV || B.servidor.instalado();
    $('[data-entrada-nota]', en).textContent = !SRV ? 'Cada pessoa cria o próprio PIN de 6 números no primeiro acesso.' : inst ? 'Cada pessoa entra com o próprio PIN. No primeiro acesso, use o código que o administrador gerou em Ajustes > Equipe.' : 'Primeira instalação: escolha o dono da barbearia e use o código de instalação gerado no Supabase.';
    $('[data-entrada-perfis]', en).innerHTML = B.pessoas(true).map(function (m) {
      return '<button type="button" class="pn-perfil-cartao" data-perfil="' + m.id + '">' + avMembro(m, 'pn-av--gg') + '<span><b>' + esc(m.nome) + '</b><small>' + (m.pinEquipe ? 'Entrar com PIN' : SRV ? (inst ? 'Primeiro acesso: use o seu código' : 'Instalar o painel') : 'Primeiro acesso: crie seu PIN') + ' · ' + (m.perfil === 'recepcao' ? 'recepção' : m.admin !== false ? (m.dono ? 'dono e administrador' : 'administrador') : 'barbeiro') + '</small></span>' + ic('i-seta', 'pn-perfil-cartao__seta') + '</button>';
    }).join('');
    abrirCaixaEntrada(en);
    setTimeout(function () { var b = $('.pn-perfil-cartao', en); if (b) b.focus(); }, 60);
  }
  function pinFacil(p) { return /^(\d)\1+$/.test(p) || '0123456789'.indexOf(p) > -1 || '9876543210'.indexOf(p) > -1; }
  function passoPin(id) {
    var en = $('[data-entrada]'), m = B.membro(id); if (!m) return;
    var criar = !m.pinEquipe, caixaPin = $('[data-entrada-pin]', en);
    $('[data-entrada-perfis]', en).hidden = true; $('[data-entrada-texto]', en).hidden = true; $('[data-entrada-nota]', en).hidden = true; caixaPin.hidden = false;
    caixaPin.innerHTML = '<button type="button" class="link-btn pn-entrada__voltar" data-entrada-voltar>' + ic('i-esq') + 'Trocar de perfil</button>' +
      '<div class="pn-entrada__quem">' + avMembro(m, 'pn-av--gg') + '<b>' + esc(m.nome) + '</b></div>' +
      '<form class="pn-entrada__form" novalidate data-ent-form>' +
      (SRV && criar ? '<label class="pn-campo pn-entrada__codigo"><span class="campo-rotulo">' + (B.servidor.instalado() ? 'Código de primeiro acesso' : 'Código de instalação') + '</span><input class="campo" type="text" data-ent-codigo maxlength="9" inputmode="text" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX" aria-describedby="ent-cod-ajuda"><small class="pn-nota" id="ent-cod-ajuda">' + (B.servidor.instalado() ? 'O administrador gera em Ajustes > Equipe. Vale por 7 dias.' : 'Gerado no Supabase com public.gerar_codigo_instalacao(). Vale por 48 horas.') + '</small></label>' : '') +
      '<p class="campo-rotulo" id="ent-rot1">' + (criar ? 'Crie um PIN de 6 números' : 'Digite seu PIN') + '</p><div data-ent-pin1 role="group" aria-labelledby="ent-rot1"></div>' +
      (criar ? '<p class="campo-rotulo" id="ent-rot2">Repita o PIN</p><div data-ent-pin2 role="group" aria-labelledby="ent-rot2"></div>' : '') +
      '<p class="pn-entrada__msg" data-ent-msg hidden></p>' +
      P.caixa('data-ent-manter', true, 'Manter conectado neste celular') +
      '<button type="submit" class="btn btn--principal btn--bloco" data-ent-enviar>' + (criar ? 'Criar PIN e entrar' : 'Entrar') + '</button></form>' +
      '<p class="pn-entrada__nota">' + (criar ? 'Use um PIN só seu, fácil de lembrar e difícil de adivinhar.' : SRV ? 'Esqueceu o PIN? Peça a outro administrador um código novo em Ajustes > Equipe.' : 'Esqueceu o PIN? Peça para outro administrador redefinir em Ajustes > Equipe.') + '</p>';
    var form = $('[data-ent-form]', caixaPin), msg = $('[data-ent-msg]', caixaPin), manter = $('[data-ent-manter]', caixaPin);
    var codigoEl = $('[data-ent-codigo]', caixaPin), botaoEnviar = $('[data-ent-enviar]', caixaPin);
    if (codigoEl) codigoEl.addEventListener('input', function () {
      var v = codigoEl.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
      codigoEl.value = v.length > 4 ? v.slice(0, 4) + '-' + v.slice(4) : v; codigoEl.classList.remove('tem-erro');
    });
    function ocupado(sim) { botaoEnviar.disabled = sim; if (sim) botaoEnviar.setAttribute('aria-busy', 'true'); else botaoEnviar.removeAttribute('aria-busy'); }
    var pin1 = P.pinCampo($('[data-ent-pin1]', caixaPin), 6, function () { if (criar) pin2.focar(); else enviar(); });
    var pin2 = criar ? P.pinCampo($('[data-ent-pin2]', caixaPin), 6, function () { enviar(); }) : null;
    function aviso(t) { msg.hidden = !t; msg.textContent = t || ''; }
    manter.addEventListener('click', function () { manter.setAttribute('aria-checked', manter.getAttribute('aria-checked') !== 'true'); });
    $('[data-entrada-voltar]', caixaPin).addEventListener('click', mostrarEntrada);
    form.addEventListener('submit', function (e) { e.preventDefault(); enviar(); });
    function enviar() {
      var p1 = pin1.valor(), ficar = manter.getAttribute('aria-checked') === 'true';
      if (p1.length !== 6) { pin1.erro(true); aviso('Digite os 6 números do PIN.'); pin1.focar(); return; }
      if (criar) {
        if (pinFacil(p1)) { pin1.erro(true); aviso('Esse PIN é fácil de adivinhar. Evite sequências como 123456 ou números repetidos.'); pin1.limpar(); pin2.limpar(); pin1.focar(); return; }
        if (pin2.valor() !== p1) { pin2.erro(true); aviso('Os dois PINs não são iguais. Digite de novo.'); pin2.limpar(); pin2.focar(); return; }
        if (SRV) {
          var cod = codigoEl.value.replace(/[^A-Z0-9]/g, '');
          if (cod.length !== 8) { codigoEl.classList.add('tem-erro'); aviso('Digite o código de 8 letras e números.'); codigoEl.focus(); return; }
          ocupado(true); aviso('');
          B.servidor.primeiroAcesso(id, cod, p1, ficar).then(function (r) { entrar(id, ficar, true, r.token); }, function (e) {
            ocupado(false); aviso(e.message);
            if (e.codigo === 'codigo') { codigoEl.classList.add('tem-erro'); codigoEl.focus(); }
          });
          return;
        }
        B.hashPinEquipe(id, p1).then(function (h) { B.definirPinEquipe(id, h); entrar(id, ficar, true); });
        return;
      }
      if (SRV) {
        ocupado(true); aviso('');
        B.servidor.entrar(id, p1, ficar).then(function (r) { entrar(id, ficar, false, r.token); }, function (e) {
          ocupado(false); aviso(e.message);
          if (e.codigo !== 'rede') { pin1.erro(true); pin1.limpar(); pin1.focar(); }
        });
        return;
      }
      if (Date.now() < (bloqueioPin[id] || 0)) { aviso('Muitas tentativas. Espere um minuto e tente de novo.'); return; }
      B.hashPinEquipe(id, p1).then(function (h) {
        var atual = B.membro(id);
        if (atual && atual.pinEquipe && atual.pinEquipe.hash === h) { tentativasPin[id] = 0; entrar(id, ficar, false); return; }
        tentativasPin[id] = (tentativasPin[id] || 0) + 1; pin1.erro(true); pin1.limpar(); pin1.focar();
        if (tentativasPin[id] >= 5) { bloqueioPin[id] = Date.now() + 60000; tentativasPin[id] = 0; aviso('PIN incorreto várias vezes. Espere um minuto e tente de novo.'); }
        else aviso('PIN incorreto. Confira e tente de novo.');
      });
    }
    setTimeout(function () { pin1.focar(); }, 60);
  }
  function entrar(id, manter, criou, token) {
    perfilId = id; gravarSessaoEquipe(id, manter, token); E.visao = 'minha';
    var en = $('[data-entrada]'); en.classList.add('saindo');
    setTimeout(function () { en.hidden = true; en.classList.remove('saindo'); }, P.reduz ? 0 : 320);
    root.classList.remove('travado'); $('[data-app]').removeAttribute('aria-hidden');
    E.agenda.profs = null;
    pintarPerfil(); if (SRV) pintarSincronia(); E.rota = lerRota(); render(true);
    if (criou) P.toast('PIN criado', { sub: manter ? 'Você fica conectado neste celular por ' + DIAS_CONECTADO + ' dias.' : 'Na próxima vez, entre com o mesmo PIN.' });
    else P.toast('Olá, ' + B.membro(id).nome + '!', { sub: eRecepcao() ? 'Você vê a agenda de toda a barbearia, os clientes, os lembretes e o estoque.' : eAdmin() ? 'Abrimos na sua agenda. Para ver a barbearia toda, use “Barbearia toda” no topo.' : 'Você está vendo a sua agenda e os seus números.' });
  }
  function pintarPerfil() {
    var p = perfil(), el = $('[data-perfil-atual]'); if (!p || !el) return;
    el.innerHTML = avMembro(p) + '<span><b>' + esc(p.nome) + '</b><small>' + esc(rotuloPerfil(p)) + '</small></span>';
    var topo = $('[data-topo-perfil]'); if (topo) { topo.innerHTML = avMembro(p, 'pn-av--g'); topo.setAttribute('aria-label', 'Você está como ' + p.nome + '. Ir para Hoje'); }
  }
  doc.addEventListener('click', function (e) { var b = e.target.closest('[data-perfil]'); if (b) passoPin(b.getAttribute('data-perfil')); });

  /* Sai do painel. Com o banco ligado, envia o que faltar, encerra a sessão no servidor e tira os dados da memória e da tela. */
  function sairDoPainel(aviso) {
    gravarSessaoEquipe(null); perfilId = null; P.fecharPop(); P.fecharGaveta();
    if (!SRV) { mostrarEntrada(); if (aviso) P.toast(aviso.titulo, { sub: aviso.sub }); return; }
    conteudo.innerHTML = ''; abrirCaixaEntrada($('[data-entrada]'));
    $('[data-entrada-perfis]', $('[data-entrada]')).innerHTML = '<p class="pn-entrada__status" role="status"><span class="pn-sync__ponto" aria-hidden="true"></span>Saindo…</p>';
    B.servidor.sair().then(function () { mostrarEntrada(); if (aviso) P.toast(aviso.titulo, { sub: aviso.sub }); });
  }

  /* Código de primeiro acesso (ou de PIN esquecido) para passar à pessoa. Aparece uma vez só. */
  function mostrarCodigo(m, r) {
    var ate = new Date(r.expiraEm);
    P.abrirGaveta({
      titulo: 'Código de acesso', sobre: m.nome,
      render: function (corpo, pe) {
        corpo.innerHTML = '<div class="pn-codigo"><p class="pn-texto-corrido">Passe este código para <b>' + esc(m.nome) + '</b>. Na entrada do painel, ' + esc(primeiroNome(m.nome)) + ' toca no próprio nome, digita o código e cria um PIN de 6 números.</p>' +
          '<p class="pn-codigo__valor" data-codigo-valor>' + esc(r.codigo) + '</p>' +
          '<p class="pn-nota">Vale uma vez, até ' + U.dataBR(U.iso(ate)) + ' às ' + U.pad(ate.getHours()) + ':' + U.pad(ate.getMinutes()) + '. Depois que esta janela fechar, o código não aparece de novo: se perder, gere outro.</p></div>';
        pe.innerHTML = '<div class="pn-pe__acoes"><button type="button" class="btn btn--principal" data-codigo-copiar>' + ic('i-copiar') + 'Copiar código</button></div>';
        $('[data-codigo-copiar]', pe).addEventListener('click', function () { P.copiar(r.codigo).then(function () { P.toast('Código copiado', { sub: 'Mande só para ' + primeiroNome(m.nome) + '.' }); }, function () { P.toast('Não deu para copiar', { tipo: 'erro', sub: 'Selecione o código e copie manualmente.' }); }); });
      }
    });
  }

  /* Trocar o próprio PIN (com o banco ligado): PIN atual + novo, conferidos no servidor. */
  function abrirTrocarPin() {
    P.abrirGaveta({
      titulo: 'Trocar meu PIN', sobre: 'Painel da barbearia',
      render: function (corpo, pe) {
        corpo.innerHTML = '<form class="pn-entrada__form" novalidate data-tp-form><p class="campo-rotulo" id="tp-r1">PIN atual</p><div data-tp-1 role="group" aria-labelledby="tp-r1"></div>' +
          '<p class="campo-rotulo" id="tp-r2">PIN novo</p><div data-tp-2 role="group" aria-labelledby="tp-r2"></div>' +
          '<p class="campo-rotulo" id="tp-r3">Repita o PIN novo</p><div data-tp-3 role="group" aria-labelledby="tp-r3"></div>' +
          '<p class="pn-entrada__msg" data-tp-msg hidden></p></form>';
        pe.innerHTML = '<div class="pn-pe__acoes"><button type="button" class="btn btn--principal" data-tp-salvar>' + ic('i-check') + 'Salvar PIN novo</button></div>';
        var msg = $('[data-tp-msg]', corpo), bt = $('[data-tp-salvar]', pe);
        var a = P.pinCampo($('[data-tp-1]', corpo), 6, function () { n1.focar(); }), n1 = P.pinCampo($('[data-tp-2]', corpo), 6, function () { n2.focar(); }), n2 = P.pinCampo($('[data-tp-3]', corpo), 6, salvar);
        function aviso(t) { msg.hidden = !t; msg.textContent = t || ''; }
        function salvar() {
          if (a.valor().length !== 6) { a.erro(true); aviso('Digite o PIN atual.'); a.focar(); return; }
          if (n1.valor().length !== 6 || pinFacil(n1.valor())) { n1.erro(true); aviso('Escolha um PIN novo de 6 números, sem sequências ou números repetidos.'); n1.limpar(); n2.limpar(); n1.focar(); return; }
          if (n2.valor() !== n1.valor()) { n2.erro(true); aviso('Os dois PINs novos não são iguais.'); n2.limpar(); n2.focar(); return; }
          bt.disabled = true; bt.setAttribute('aria-busy', 'true');
          B.servidor.trocarPin(a.valor(), n1.valor()).then(function () { P.fecharGaveta(); P.toast('PIN trocado', { sub: 'Use o PIN novo na próxima entrada.' }); render(); }, function (e) {
            bt.disabled = false; bt.removeAttribute('aria-busy'); aviso(e.message); if (e.codigo === 'pin_incorreto') { a.erro(true); a.limpar(); a.focar(); }
          });
        }
        bt.addEventListener('click', salvar);
        $('[data-tp-form]', corpo).addEventListener('submit', function (e) { e.preventDefault(); salvar(); });
        setTimeout(function () { a.focar(); }, 60);
      }
    });
  }

  /* Situação da sincronia (barra lateral): salvo, salvando ou sem conexão. */
  function pintarSincronia() {
    var el = $('[data-sync]'); if (!el || !SRV) return;
    var est = B.servidor.estado(), txt = { ok: ['Tudo salvo', 'Os outros aparelhos recebem em poucos segundos.'], enviando: ['Salvando…', 'Enviando as mudanças para o banco.'], offline: ['Sem conexão', 'O que você fizer fica neste aparelho e vai quando a internet voltar. Não feche a aba.'] }[est];
    el.hidden = !txt || !perfilId; if (!txt) return;
    el.className = 'pn-sync pn-sync--' + est;
    el.innerHTML = '<p><span class="pn-sync__ponto" aria-hidden="true"></span>' + txt[0] + '</p><small>' + txt[1] + '</small>';
  }
  var estadoAntes = 'parado';
  if (SRV) B.servidor.aoMudarEstado(function (est) {
    pintarSincronia();
    if (perfilId && est === 'offline' && estadoAntes !== 'offline') P.toast('Sem conexão com o banco', { tipo: 'erro', sub: 'Suas mudanças ficam neste aparelho e são enviadas quando a internet voltar.', tempo: 7000 });
    if (perfilId && est === 'ok' && estadoAntes === 'offline') P.toast('Conexão de volta', { sub: 'Tudo o que ficou pendente foi salvo.' });
    estadoAntes = est;
  });
  window.addEventListener('beforeunload', function (e) { if (SRV && perfilId && B.servidor.pendentes()) { e.preventDefault(); e.returnValue = ''; } });

  /* Trava por inatividade: quem entrou sem "manter conectado" (computador ou
     celular de uso comum) volta para a entrada depois de MIN_INATIVO minutos
     sem mexer no painel. Quem marcou "manter conectado" escolheu o contrário. */
  var MIN_INATIVO = 15, ultimoUso = Date.now();
  function sessaoTemporaria() { try { return !localStorage.getItem(CHAVE_EQUIPE); } catch (e) { return true; } }
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (t) { doc.addEventListener(t, function () { ultimoUso = Date.now(); }, { passive: true, capture: true }); });
  function conferirInatividade() {
    if (!perfilId || !sessaoTemporaria() || Date.now() - ultimoUso < MIN_INATIVO * 60000) return;
    sairDoPainel({ titulo: 'Painel travado por inatividade', sub: 'Entre de novo com o seu PIN.' });
  }
  setInterval(conferirInatividade, 30000);
  doc.addEventListener('visibilitychange', function () { if (!doc.hidden) conferirInatividade(); });

  /* ==========================================================================
     Atualização ao vivo (outra aba, por exemplo o site, gravou algo)
     ========================================================================== */
  function chaveNovo(a) { return a.id + ':' + a.status; }
  var novosAntes = novosSite().map(chaveNovo);
  function assNovas() { return B.assinaturas().filter(function (s) { return !s.visto; }); }
  function chaveAss(s) { return s.id + ':' + s.status; }
  var assAntes = assNovas().map(chaveAss);
  B.ouvir(function (origem) {
    if (origem === 'sessao') { if (perfilId) sairDoPainel({ titulo: 'Sua sessão terminou', sub: B.servidor.ultimoErro() || 'Entre de novo com o seu PIN.' }); return; }
    if (origem === 'carga') { novosAntes = novosSite().map(chaveNovo); assAntes = assNovas().map(chaveAss); if (perfil()) { pintarPerfil(); render(); } return; }
    if (origem === 'recusado') P.toast('Mudança não salva', { tipo: 'erro', sub: (B.servidor.ultimoErro() || 'O banco recusou a mudança.') + ' A tela voltou ao que está salvo.' });
    if (perfilId && !perfil()) { sairDoPainel(SRV ? { titulo: 'Seu acesso ao painel mudou', sub: 'Entre de novo com o seu PIN ou com o código que o administrador gerar.' } : { titulo: 'Seu PIN do painel foi redefinido', sub: 'Crie um PIN novo para entrar.' }); return; }
    if (pausarRender) { pausarRender = false; atualizarSelos(); return; }
    var agora = novosSite(), chegaram = agora.filter(function (a) { return novosAntes.indexOf(chaveNovo(a)) < 0; });
    novosAntes = agora.map(chaveNovo);
    var assAgora = assNovas(), assChegou = assAgora.filter(function (s) { return assAntes.indexOf(chaveAss(s)) < 0; });
    assAntes = assAgora.map(chaveAss);
    if (!perfil()) return;
    render();
    P.atualizarGaveta();
    if (origem === 'externo' && assChegou.length && !chegaram.length) {
      var sx = assChegou[0], px = B.plano(sx.plano), cancelou = sx.status === 'cancelada';
      P.toast(cancelou ? 'Pacote cancelado pelo cliente' : 'Novo pacote pelo site', { sub: nomeCli(sx.cliente) + ' · ' + (px ? px.nome : '') + (cancelou ? '' : ' · ' + moeda(px ? px.preco : 0) + '/mês'), tempo: 8000, acao: { texto: 'Ver', fn: function () { abrirAssinatura(sx.id); } } });
      var sn = $('[data-sino]'); if (sn) { sn.classList.remove('tocou'); void sn.offsetWidth; sn.classList.add('tocou'); }
    }
    if (origem === 'externo' && chegaram.length) {
      var a = chegaram[0];
      if (a.status === 'cancelado') { P.toast('Cliente cancelou pelo site', { sub: nomeCli(a.cliente) + ' · ' + nomeServ(a.servico) + ' · ' + curtaHora(a) + '. O horário voltou a ficar livre.', tempo: 8000, acao: { texto: 'Ver', fn: function () { abrirDetalhes(a.id); } } }); return; }
      P.toast('Novo agendamento pelo site', { sub: nomeCli(a.cliente) + ' · ' + nomeServ(a.servico) + ' · ' + curtaHora(a) + ' com ' + nomeMembro(a.prof), tempo: 8000, acao: { texto: 'Ver', fn: function () { abrirDetalhes(a.id); } } });
      var sino = $('[data-sino]'); if (sino) { sino.classList.remove('tocou'); void sino.offsetWidth; sino.classList.add('tocou'); }
    }
  });

  // Atualiza o "agora" da agenda e os textos de tempo a cada minuto
  setInterval(function () { if (perfil() && (E.rota === 'hoje' || E.rota === 'agenda') && !P.gavetaAberta() && !doc.querySelector('.flutua:not([hidden])') && !(doc.activeElement && conteudo.contains(doc.activeElement) && doc.activeElement.matches('input, textarea'))) { E.agenda.rolar = false; render(); E.agenda.rolar = true; } }, 60000);

  /* ---------- Início ---------- */
  aplicarTema(root.getAttribute('data-theme') || 'escuro');
  iniciarBusca();
  $$('[data-tema]').forEach(function (c) { c.addEventListener('click', function (e) { trocarTema(e); }); });
  if (SRV) iniciarComServidor();
  else if (perfil()) { pintarPerfil(); E.rota = lerRota(); render(true); } else mostrarEntrada();

  function iniciarComServidor() {
    var ses = lerSessaoCompleta();
    if (!ses || !ses.token) { mostrarEntrada(); return; }
    var en = $('[data-entrada]'); abrirCaixaEntrada(en);
    $('[data-entrada-perfis]', en).innerHTML = '<p class="pn-entrada__status" role="status"><span class="pn-sync__ponto" aria-hidden="true"></span>Carregando o painel…</p>';
    B.servidor.retomar(ses.token).then(function () {
      perfilId = ses.id;
      if (!perfil()) throw new Error('perfil');
      en.hidden = true; root.classList.remove('travado'); $('[data-app]').removeAttribute('aria-hidden');
      pintarPerfil(); pintarSincronia(); E.rota = lerRota(); render(true);
    }).catch(function (e) {
      perfilId = null; if (e.codigo !== 'rede') gravarSessaoEquipe(null);
      mostrarEntrada();
      if (e.codigo === 'rede') P.toast('Sem conexão com o banco', { tipo: 'erro', sub: 'Confira a internet e toque em “Tentar de novo”.' });
    });
  }
})();
