/* ==========================================================================
   Barbearia Vitor Sousa — dados do sistema de agendamento
   Serviços, equipe, horários, clientes, agendamentos e bloqueios (folgas,
   feriados), além das regras de horário livre usadas pelo site e pelo painel.

   Nesta versão de demonstração, tudo fica guardado no próprio navegador
   (localStorage). Para colocar em produção, troque ler()/gravar() por
   chamadas a um banco na nuvem; o site e o painel continuam iguais.
   ========================================================================== */
(function () {
  'use strict';

  var C = window.SITE || {};
  var CHAVE = 'bv-sistema-v1';
  var VERSAO = 6;   // 2: serviços reais, com preço por profissional · 3: recepção e estoque · 4: tabela de valores (23/11/2026) · 5: luzes e platinado · 6: pacotes mensais
  var D = null, memoria = null, indice = null, ouvintes = [];
  // Fase 1: com o endereço do Supabase em config.js, os dados vêm do banco único (ver "Servidor" abaixo).
  var SRV = C.sistema && C.sistema.servidor && C.sistema.servidor.url ? C.sistema.servidor : null;

  /* ---------- Datas (sempre 'AAAA-MM-DD' no armazenamento) ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function deIso(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function somaDias(s, n) { var d = deIso(s); d.setDate(d.getDate() + n); return iso(d); }
  function hojeIso() { return iso(new Date()); }
  function diaSemana(s) { return deIso(s).getDay(); }
  function difDias(a, b) { return Math.round((deIso(b) - deIso(a)) / 864e5); }
  function paraMin(h) { var p = String(h).split(':'); return (+p[0]) * 60 + (+p[1] || 0); }
  function paraHora(m) { return pad(Math.floor(m / 60)) + ':' + pad(m % 60); }
  function agoraMin() { var a = new Date(); return a.getHours() * 60 + a.getMinutes(); }
  function dataBR(s) { var p = String(s).split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }

  /* ---------- Formatos ---------- */
  function moeda(v, casas) {
    v = +v || 0;
    var c = casas == null ? (v % 1 ? 2 : 0) : casas;
    return 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c });
  }
  function soDigitos(s) { return String(s == null ? '' : s).replace(/\D/g, ''); }
  function fone(s) {
    var d = soDigitos(s);
    if (d.length === 11) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
    if (d.length === 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
    return d;
  }
  function mascaraFone(v) {
    var d = soDigitos(v).slice(0, 11);
    if (d.length > 7) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
    if (d.length > 2) return '(' + d.slice(0, 2) + ') ' + d.slice(2);
    if (d.length) return '(' + d;
    return '';
  }
  function foneValido(s) { var d = soDigitos(s); return d.length === 11 && d.charAt(2) === '9'; }
  function novoId(p) { return (p || 'x') + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  /* PIN do cliente: nunca guardado em texto, só o resumo (hash) junto do celular.
     Na versão em produção, a conferência passa para o servidor. */
  function hashPin(tel, pin) { return hashTexto(soDigitos(tel) + ':' + String(pin) + ':bv-pin'); }
  /* PIN da equipe: o resumo leva o id da pessoa, então PINs iguais geram resumos diferentes. */
  function hashPinEquipe(id, pin) { return hashTexto('equipe:' + id + ':' + String(pin) + ':bv-equipe'); }
  function hashTexto(texto) {
    if (window.crypto && crypto.subtle && window.TextEncoder) {
      return crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto)).then(function (buf) {
        return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
      });
    }
    var h = 2166136261; for (var i = 0; i < texto.length; i++) { h ^= texto.charCodeAt(i); h = Math.imul(h, 16777619); }
    return Promise.resolve('f' + (h >>> 0).toString(16));
  }

  var MOTIVOS = { feriado: 'Feriado', folga: 'Folga', ferias: 'Férias', curso: 'Curso', outro: 'Outro' };
  var PAGAMENTOS = { pix: 'Pix', cartao: 'Cartão', dinheiro: 'Dinheiro' };
  var PAG_ROTULOS = { pix: 'Pix', cartao: 'Cartão', dinheiro: 'Dinheiro', assinatura: 'Pacote' };
  var STATUS_ASS = { ativa: 'Em dia', atrasada: 'Pagamento pendente', cancelada: 'Cancelado' };
  var STATUS = { agendado: 'Agendado', concluido: 'Concluído', faltou: 'Faltou', cancelado: 'Cancelado' };
  var DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  var DIAS_PLURAL = ['aos domingos', 'às segundas-feiras', 'às terças-feiras', 'às quartas-feiras', 'às quintas-feiras', 'às sextas-feiras', 'aos sábados'];

  /* Feriados nacionais de data fixa (usados só nos dados de demonstração). */
  var FERIADOS = {
    '01-01': 'Confraternização Universal', '04-21': 'Tiradentes', '05-01': 'Dia do Trabalho',
    '09-07': 'Independência do Brasil', '10-12': 'Nossa Senhora Aparecida', '11-02': 'Finados',
    '11-15': 'Proclamação da República', '11-20': 'Dia Nacional de Zumbi e da Consciência Negra', '12-25': 'Natal'
  };

  /* ==========================================================================
     Estrutura inicial (a partir de config.js)
     ========================================================================== */
  /* Serviço: preco e duracao valem para todos; porProf[id] troca o preço e/ou a
     duração de um profissional; profs limita quem faz (vazio = todos). */
  function servicoDaConfig(s, aj) {
    var porProf = {};
    Object.keys(s.porProf || {}).forEach(function (k) {
      var o = s.porProf[k] || {}, x = {};
      if (typeof o.preco === 'number') x.preco = o.preco;
      if (o.duracao) x.duracao = o.duracao;
      if (Object.keys(x).length) porProf[k] = x;
    });
    return {
      id: s.id, nome: s.nome, icone: s.icone, categoria: s.categoria || '', descricao: s.descricao || '',
      preco: typeof s.preco === 'number' ? s.preco : null, duracao: s.duracao || (aj && aj.intervalo) || 30,
      porProf: porProf, profs: (s.profs || []).slice(), ativo: true
    };
  }

  function base() {
    var aj = {
      intervalo: C.intervaloAgenda || 30,
      antecedencia: C.antecedenciaMinima || 0,
      diasAgendaveis: C.diasAgendaveis || 45,
      horarios: (C.horarios || []).map(function (h) { return h ? h.slice() : null; })
    };
    return {
      versao: VERSAO, demo: false, criadoEm: new Date().toISOString(), semente: hojeIso(),
      ajustes: aj,
      servicos: (C.servicos || []).map(function (s) {
        return servicoDaConfig(s, aj);
      }),
      equipe: (C.equipe || []).map(function (m, i) {
        return { id: m.id, nome: m.nome, rotulo: m.rotulo || '', foto: m.foto || '', ativo: true, comissao: null, dono: i === 0, admin: true };
      }),
      clientes: [], agendamentos: [], bloqueios: [], produtos: [], vendas: [], estoque: [], planos: planosDaConfig(), assinaturas: [],
      // Registro dos pedidos dos titulares e das ações de privacidade (sem dados pessoais).
      lgpd: []
    };
  }

  /* ==========================================================================
     Dados de demonstração — fictícios, gerados de forma determinística
     a partir do dia em que o painel é aberto pela primeira vez.
     ========================================================================== */
  function gerador(semente) {
    var a = semente >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function demo() {
    var B = base(), hoje = hojeIso(), agora = agoraMin();
    B.demo = true;
    var rnd = gerador(20261114);
    function pesado(pares) {
      var t = 0, i; for (i = 0; i < pares.length; i++) t += pares[i][1];
      var r = rnd() * t;
      for (i = 0; i < pares.length; i++) { r -= pares[i][1]; if (r <= 0) return pares[i][0]; }
      return pares[pares.length - 1][0];
    }

    B.equipe.forEach(function (m) { if (!m.dono) m.comissao = 40; });

    // Quanto cada serviço aparece na agenda fictícia (os preços e durações vêm de config.js).
    var pesoServ = { 'corte-tradicional': 34, 'corte-barba': 22, barba: 12, 'corte-sobrancelha': 8, 'corte-barba-sobrancelha': 4, acabamento: 5, raspagem: 5, 'raspagem-barba': 2, 'corte-infantil': 4, visagismo: 2, 'visagismo-barba': 1, hidratacao: 2, desondulacao: 1, sobrancelha: 1, 'depilacao-nasal': 2 };
    var servPares = B.servicos.map(function (s) { return [s.id, pesoServ[s.id] || 3]; });
    var profs = B.equipe.map(function (m) { return m.id; });
    var pesoProf = [1.1, .9, .76];

    // Clientes fictícios
    var nomes = ['Rafael', 'Bruno', 'Lucas', 'Gabriel', 'Pedro', 'Thiago', 'Felipe', 'Gustavo', 'Diego', 'André', 'Rodrigo', 'Leandro', 'Caio', 'Vinícius', 'Igor', 'Murilo', 'Henrique', 'Eduardo', 'Daniel', 'João', 'Arthur', 'Samuel', 'Davi', 'Enzo', 'Heitor', 'Otávio', 'Renato', 'Fábio', 'Márcio', 'Paulo', 'Ricardo', 'Sérgio', 'Wesley', 'Kaique', 'Nicolas', 'Leonardo', 'Guilherme', 'Ivan', 'Hugo', 'Alexandre', 'Cauã', 'Breno', 'Luciano', 'Fernando', 'Roberto', 'Júlio', 'César', 'Mauro', 'Wagner', 'Raul', 'Elias', 'Ítalo', 'Benício', 'Lorenzo', 'Miguel', 'Bernardo', 'Emanuel', 'Yuri', 'Tomás', 'Edson'];
    var sobrenomes = ['Almeida', 'Barbosa', 'Carvalho', 'Dias', 'Ferreira', 'Gomes', 'Lima', 'Martins', 'Nogueira', 'Oliveira', 'Pereira', 'Queiroz', 'Rocha', 'Santos', 'Teixeira', 'Vieira', 'Moura', 'Araújo', 'Costa', 'Souza', 'Ribeiro', 'Cardoso', 'Freitas', 'Mendes'];
    var clientes = [], fones = {};
    for (var ci = 0; ci < 400; ci++) {
      var tel; do { tel = '009' + String(Math.floor(rnd() * 1e8)).padStart(8, '0'); } while (fones[tel]); fones[tel] = 1;
      var sob = sobrenomes[(ci * 7 + Math.floor(ci / nomes.length) * 5 + 3) % sobrenomes.length];
      clientes.push({
        id: 'c' + (ci + 1), nome: nomes[ci % nomes.length] + ' ' + sob, telefone: tel, criadoEm: null, obs: '',
        _prof: pesado([[0, .38], [1, .34], [2, .28]]),
        _serv: pesado(servPares),
        _ciclo: pesado([[7, .08], [14, .27], [21, .3], [30, .22], [45, .13]]),
        _ultimo: -999,
        _inicio: rnd() < .7 ? -999 : -85 + Math.floor(rnd() * 100),
        _fim: rnd() < .14 ? -75 + Math.floor(rnd() * 40) : 999
      });
    }

    // Bloqueios de exemplo: feriados nacionais (casa toda), uma folga e um curso.
    function aberto(dia) { return !!B.ajustes.horarios[diaSemana(dia)]; }
    for (var o = -90; o <= 45; o++) {
      var dia = somaDias(hoje, o), chave = dia.slice(5);
      if (FERIADOS[chave] && aberto(dia)) B.bloqueios.push({ id: 'b-fer-' + dia, prof: null, de: dia, ate: dia, inicio: null, fim: null, motivo: 'feriado', obs: FERIADOS[chave] });
    }
    function proximoAberto(dePartida) { var d = dePartida; for (var k = 0; k < 14; k++) { if (aberto(d) && !feriado(d)) return d; d = somaDias(d, 1); } return dePartida; }
    function feriado(d) { return B.bloqueios.some(function (b) { return !b.prof && b.de <= d && b.ate >= d; }); }
    if (profs[2]) { var df = proximoAberto(somaDias(hoje, 5)); B.bloqueios.push({ id: 'b-folga', prof: profs[2], de: df, ate: df, inicio: null, fim: null, motivo: 'folga', obs: '' }); }
    if (profs[1]) { var dc = proximoAberto(somaDias(hoje, 9)); B.bloqueios.push({ id: 'b-curso', prof: profs[1], de: dc, ate: dc, inicio: '14:00', fim: '17:00', motivo: 'curso', obs: 'Curso de colorimetria' }); }
    function bloqueado(prof, d, ini, f) {
      return B.bloqueios.some(function (b) {
        if (b.de > d || b.ate < d || (b.prof && b.prof !== prof)) return false;
        if (!b.inicio) return true;
        return ini < paraMin(b.fim) && f > paraMin(b.inicio);
      });
    }

    var fatorDia = { 0: .5, 1: .5, 2: .5, 3: .52, 4: .58, 5: .7, 6: .82 };
    var ags = [], seq = 0, novosSite = 0;
    for (var off = -90; off <= 21; off++) {
      var data = somaDias(hoje, off), dow = diaSemana(data), h = B.ajustes.horarios[dow];
      if (!h || feriado(data)) continue;
      var ini = paraMin(h[0]), fecha = paraMin(h[1]);
      var fut = off <= 0 ? 1 : off <= 2 ? .78 : off <= 7 ? .52 : off <= 14 ? .26 : .1;
      var noDia = {};
      var prox = profs.map(function () { return ini; });
      for (var m = ini; m + 15 <= fecha; m += 30) {
        var ordem = profs.map(function (p, i) { return i; }).sort(function () { return rnd() - .5; });
        for (var oi = 0; oi < ordem.length; oi++) {
          var pi = ordem[oi], p = profs[pi];
          if (prox[pi] > m) continue;
          var hora = m / 60, fh = hora < 11 ? .72 : hora < 12 ? .85 : hora < 13 ? .5 : hora < 17 ? .86 : 1.15;
          if (dow === 6 && hora < 12) fh = 1.12;
          var chance = fatorDia[dow] * fh * fut * (pesoProf[pi] || .85);
          if (rnd() >= chance) continue;
          // cliente: favorece quem prefere este barbeiro e quem já está no tempo de voltar
          var cands = clientes.filter(function (c) { return c._inicio <= off && off <= c._fim && !noDia[c.id] && off - c._ultimo >= c._ciclo * .75; });
          if (!cands.length) continue;
          var c = pesado(cands.map(function (c) { return [c, (c._prof === pi ? 6 : 1) * Math.min(3, (off - c._ultimo) / c._ciclo)]; }));
          var sid = rnd() < .62 ? c._serv : pesado(servPares);
          var s = B.servicos.filter(function (x) { return x.id === sid; })[0];
          if (!s || !fazServico(s, p)) continue;
          var durS = duracaoServico(s, p), precoS = precoServico(s, p);
          if (m + durS > fecha || bloqueado(p, data, m, m + durS)) continue;
          noDia[c.id] = 1; c._ultimo = off;
          var passou = off < 0 || (off === 0 && m + durS <= agora), r = rnd(), status = 'agendado', pag = null;
          if (passou) {
            if (r < .055) status = 'faltou';
            else if (r < .12) status = 'cancelado';
            else { status = 'concluido'; pag = pesado([['pix', .52], ['cartao', .33], ['dinheiro', .15]]); }
          } else if (r < .03) status = 'cancelado';
          var site = rnd() < .18 + .3 * (off + 90) / 111;
          var antes = Math.floor(rnd() * 7);
          var criado = deIso(somaDias(data, -antes)); criado.setHours(8 + Math.floor(rnd() * 13), Math.floor(rnd() * 60));
          var visto = true;
          if (!passou && site && off >= 1 && novosSite < 3 && status === 'agendado') { visto = false; novosSite++; criado = new Date(Date.now() - (novosSite * 47 + 12) * 60000); }
          ags.push({
            id: 'a' + (++seq), cliente: c.id, servico: s.id, prof: p, data: data, inicio: paraHora(m), duracao: durS, preco: precoS,
            status: status, pagamento: pag, origem: site ? 'site' : 'painel', criadoEm: criado.toISOString(), visto: visto, obs: '', seed: 1
          });
          if (!c.criadoEm || data < c.criadoEm) c.criadoEm = data;
          prox[pi] = m + Math.ceil(durS / 30) * 30;
        }
      }
    }
    B.agendamentos = ags;
    B.produtos = produtosDemo();
    B.vendas = vendasDemo(B);
    B.estoque = estoqueDemo(B);
    B.equipe.push({ id: 'm-recepcao', nome: 'Ana', rotulo: 'Recepção', foto: '', ativo: true, comissao: null, dono: false, admin: false, perfil: 'recepcao' });
    B.clientes = clientes.filter(function (c) { return c.criadoEm; }).map(function (c) {
      return { id: c.id, nome: c.nome, telefone: c.telefone, criadoEm: c.criadoEm, obs: '' };
    });
    B.clientes.sort(function (a, b) { return a.criadoEm < b.criadoEm ? -1 : 1; });
    if (B.clientes[0]) B.clientes[0].obs = 'Prefere o acabamento baixo nas laterais. Gosta de café sem açúcar.';
    marketingDemo(B);
    B.planos = planosDemo(B);
    financeiroDemo(B);
    B.bloqueios = B.bloqueios.filter(function (b) { return b.ate >= hoje; });
    return B;
  }

  /* Produtos de exemplo (preços fictícios, editáveis em Ajustes > Produtos) */
  function produtosDemo() {
    return [
      { id: 'p-shampoo', nome: 'Shampoo', preco: 39, ativo: true, estoque: 12, minimo: 4 },
      { id: 'p-condicionador', nome: 'Condicionador', preco: 39, ativo: true, estoque: 7, minimo: 4 },
      { id: 'p-pomada', nome: 'Pomada modeladora', preco: 45, ativo: true, estoque: 3, minimo: 5 },
      { id: 'p-oleo', nome: 'Óleo para barba', preco: 35, ativo: true, estoque: 0, minimo: 3 },
      { id: 'p-balm', nome: 'Balm pós-barba', preco: 32, ativo: true, estoque: 9, minimo: 3 },
      { id: 'p-cera', nome: 'Cera capilar', preco: 38, ativo: true, estoque: 15, minimo: 5 }
    ];
  }
  /* Histórico de estoque fictício: uma contagem há 30 dias e uma entrada de mercadoria. */
  function estoqueDemo(B) {
    var mov = [], hoje = hojeIso(), seq = 0;
    function em(dias, h) { var d = deIso(somaDias(hoje, dias)); d.setHours(h, 10); return d.toISOString(); }
    B.produtos.forEach(function (pr) {
      var contagem = pr.estoque + 6, chegou = pr.id === 'p-shampoo' || pr.id === 'p-cera' ? 10 : 0;
      mov.push({ id: 'e' + (++seq), produto: pr.id, tipo: 'ajuste', qtd: contagem - chegou, saldo: contagem - chegou, por: null, em: em(-30, 9), obs: 'Contagem inicial', seed: 1 });
      if (chegou) mov.push({ id: 'e' + (++seq), produto: pr.id, tipo: 'entrada', qtd: chegou, saldo: contagem, por: null, em: em(-12, 11), obs: 'Pedido do fornecedor', seed: 1 });
      mov.push({ id: 'e' + (++seq), produto: pr.id, tipo: 'venda', qtd: -6, saldo: pr.estoque, por: null, em: em(-1, 18), obs: 'Vendas do mês', seed: 1 });
    });
    return mov;
  }
  /* Vendas fictícias: parte dos atendimentos concluídos leva um produto, e há vendas avulsas no balcão */
  function vendasDemo(B) {
    var rnd = gerador(7041), prods = B.produtos, vendas = [], seq = 0;
    var pesos = { 'p-pomada': 30, 'p-shampoo': 22, 'p-oleo': 16, 'p-condicionador': 12, 'p-cera': 12, 'p-balm': 8 };
    function sorteia() { var t = 0, i; for (i = 0; i < prods.length; i++) t += pesos[prods[i].id] || 5; var r = rnd() * t; for (i = 0; i < prods.length; i++) { r -= pesos[prods[i].id] || 5; if (r <= 0) return prods[i]; } return prods[0]; }
    function itens() {
      var lista = [], n = rnd() < .18 ? 2 : 1;
      for (var k = 0; k < n; k++) { var p = sorteia(), ja = lista.filter(function (x) { return x.produto === p.id; })[0]; if (ja) ja.qtd++; else lista.push({ produto: p.id, nome: p.nome, preco: p.preco, qtd: 1 }); }
      return lista;
    }
    function total(l) { var t = 0; l.forEach(function (x) { t += x.preco * x.qtd; }); return t; }
    B.agendamentos.forEach(function (a) {
      if (a.status !== 'concluido' || rnd() >= .14) return;
      var l = itens(), fim = paraMin(a.inicio) + a.duracao, c = deIso(a.data); c.setHours(Math.floor(fim / 60), fim % 60);
      vendas.push({ id: 'v' + (++seq), data: a.data, itens: l, total: total(l), pagamento: a.pagamento, prof: a.prof, cliente: a.cliente, agendamento: a.id, criadoEm: c.toISOString(), seed: 1 });
    });
    var hoje = hojeIso();
    for (var o = -90; o <= 0; o++) {
      var dia = somaDias(hoje, o), h = B.ajustes.horarios[diaSemana(dia)];
      if (!h || rnd() >= .3) continue;
      var l = itens(), hr = paraMin(h[0]) + Math.floor(rnd() * (paraMin(h[1]) - paraMin(h[0])));
      if (o === 0 && hr > agoraMin()) continue;
      var c = deIso(dia); c.setHours(Math.floor(hr / 60), hr % 60);
      var cli = rnd() < .5 && B.clientes.length ? B.clientes[Math.floor(rnd() * B.clientes.length)].id : null;
      vendas.push({ id: 'v' + (++seq), data: dia, itens: l, total: total(l), pagamento: ['pix', 'cartao', 'dinheiro'][Math.floor(rnd() * 3)], prof: B.equipe[Math.floor(rnd() * B.equipe.length)].id, cliente: cli, agendamento: null, criadoEm: c.toISOString(), seed: 1 });
    }
    return vendas;
  }

  /* ==========================================================================
     Clube de assinatura e pagamentos pelo site — exemplos da demonstração.
     Planos e valores são fictícios e editáveis no painel.
     ========================================================================== */
  function somaMeses(dia, n) {
    var d = deIso(dia), dd = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n);
    d.setDate(Math.min(dd, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
    return iso(d);
  }
  /* Pacotes mensais do config.js (só com serviços que existem). */
  function planosDaConfig() {
    var ids = (C.servicos || []).map(function (s) { return s.id; });
    return (C.planos || []).map(function (p) {
      return { id: p.id, nome: p.nome, preco: p.preco, limite: p.limite == null ? null : p.limite, servicos: (p.servicos || []).filter(function (id) { return ids.indexOf(id) > -1; }), ativo: p.ativo !== false, descricao: p.descricao || '' };
    }).filter(function (p) { return p.servicos.length && p.preco > 0; });
  }
  function planosDemo(B) {
    var reais = planosDaConfig(); if (reais.length) return reais;
    var tem = function (id) { return B.servicos.some(function (s) { return s.id === id; }); };
    return [
      { id: 'clube-corte', nome: 'Pacote Corte (antigo)', preco: 99, servicos: ['corte-tradicional'].filter(tem), limite: 4, ativo: true, descricao: 'Até 4 cortes por mês, com qualquer barbeiro.' },
      { id: 'clube-completo', nome: 'Pacote Corte + Barba (antigo)', preco: 159, servicos: ['corte-tradicional', 'barba', 'corte-barba'].filter(tem), limite: 4, ativo: true, descricao: 'Até 4 atendimentos por mês: corte, barba ou os dois juntos.' }
    ];
  }
  /* Assinantes fictícios (clientes que voltam com frequência) e parte dos horários pagos pelo site. */
  function financeiroDemo(B) {
    var rnd = gerador(5150), hoje = hojeIso(), seq = 0, planos = B.planos.filter(function (p) { return p.ativo; });
    B.assinaturas = [];
    if (!planos.length) return;
    var porCli = {};
    B.agendamentos.forEach(function (a) { var d = difDias(a.data, hoje); if (a.status === 'concluido' && d >= 0 && d <= 75) (porCli[a.cliente] = porCli[a.cliente] || []).push(a); });
    Object.keys(porCli).filter(function (id) { return porCli[id].length >= 3; }).sort().forEach(function (cid) {
      if (rnd() >= .32) return;
      var favs = {}; porCli[cid].forEach(function (a) { favs[a.servico] = (favs[a.servico] || 0) + 1; });
      var pl = (favs.barba || favs['corte-barba']) && planos[1] ? planos[1] : planos[0];
      var inicio = somaDias(hoje, -(18 + Math.floor(rnd() * 72))), forma = rnd() < .68 ? 'cartao' : 'pix';
      var r = rnd(), fim = r >= .1 && r < .18 ? somaDias(hoje, -1 - Math.floor(rnd() * 15)) : null, atrasada = r < .1;
      if (fim && fim <= inicio) fim = null;
      var s = { id: 's' + (++seq), cliente: cid, plano: pl.id, forma: forma, status: 'ativa', inicio: inicio, proxima: null, cobrancas: [], origem: rnd() < .55 ? 'site' : 'painel', criadoEm: deIso(inicio).toISOString(), visto: true, seed: 1 };
      for (var d = inicio; d <= hoje && (!fim || d <= fim); d = somaMeses(d, 1)) {
        var ultima = somaMeses(d, 1) > hoje;
        s.cobrancas.push({ id: 'cb' + seq + '-' + s.cobrancas.length, data: d, valor: pl.preco, forma: forma, status: atrasada && ultima ? (forma === 'cartao' ? 'falhou' : 'pendente') : 'paga' });
        s.proxima = somaMeses(d, 1);
      }
      if (atrasada) s.status = 'atrasada';
      if (fim) { s.status = 'cancelada'; s.canceladaEm = fim; s.canceladaPor = rnd() < .6 ? 'cliente' : 'barbearia'; s.proxima = null; }
      var uso = {};
      B.agendamentos.filter(function (a) { return a.cliente === cid && a.data >= inicio && a.status !== 'cancelado' && (!fim || a.data <= fim) && pl.servicos.indexOf(a.servico) > -1; })
        .sort(function (a, b) { return a.data < b.data ? -1 : 1; }).forEach(function (a) {
          var k = a.data.slice(0, 7); if ((uso[k] || 0) >= pl.limite) return;
          uso[k] = (uso[k] || 0) + 1; a.assinatura = s.id; if (a.status === 'concluido') a.pagamento = 'assinatura';
        });
      B.assinaturas.push(s);
    });
    var novas = B.assinaturas.filter(function (s) { return s.origem === 'site' && s.status === 'ativa'; }).sort(function (a, b) { return a.inicio < b.inicio ? 1 : -1; });
    if (novas[0]) novas[0].visto = false;
    B.agendamentos.forEach(function (a) {
      if (a.origem !== 'site' || a.assinatura || a.preco == null || a.status === 'cancelado' || a.data < somaDias(hoje, -45) || rnd() >= .24) return;
      var forma = rnd() < .7 ? 'pix' : 'cartao';
      a.pagoSite = { forma: forma, valor: a.preco, em: a.criadoEm };
      if (a.status === 'concluido') a.pagamento = forma;
    });
  }

  /* Clientes fictícios: cerca de metade autorizou mensagens de novidades (para a demonstração do painel). */
  function marketingDemo(B) {
    var rnd = gerador(4242);
    B.clientes.forEach(function (c) { if (c.marketing === undefined) c.marketing = rnd() < .52 ? { aceito: true, em: c.criadoEm + 'T12:00:00.000Z', origem: rnd() < .6 ? 'site' : 'painel' } : null; });
  }

  /* Bases antigas ganham os campos novos sem perder nada */
  function migrar() {
    var mudou = false;
    if (!D.produtos) { D.produtos = D.demo ? produtosDemo() : []; mudou = true; }
    if (!D.vendas) { D.vendas = D.demo ? vendasDemo(D) : []; mudou = true; }
    D.equipe.forEach(function (m) { if (m.admin === undefined) { m.admin = true; mudou = true; } });
    if (!D.planos) { D.planos = D.demo ? planosDemo(D) : []; if (D.demo) financeiroDemo(D); mudou = true; }
    if (!D.assinaturas) { D.assinaturas = []; mudou = true; }
    if (!D.lgpd) { D.lgpd = []; if (D.demo) marketingDemo(D); mudou = true; }
    if (!D.estoque) { D.estoque = []; mudou = true; }
    // A foto de cada profissional vem do config (o painel não troca foto): acompanha quando ela muda.
    (C.equipe || []).forEach(function (c) {
      var m = D.equipe.filter(function (x) { return x.id === c.id; })[0];
      if (m && c.foto && m.foto !== c.foto) { m.foto = c.foto; mudou = true; }
    });
    // A barbearia vende pacotes, não "clube": renomeia os planos antigos da demonstração.
    var NOMES_ANTIGOS = { 'Clube Corte': 'Pacote Corte (antigo)', 'Clube Corte + Barba': 'Pacote Corte + Barba (antigo)' };
    (D.planos || []).forEach(function (p) { if (NOMES_ANTIGOS[p.nome]) { p.nome = NOMES_ANTIGOS[p.nome]; mudou = true; } });
    return mudou;
  }

  /* Mantém a demonstração atual: avança as datas em semanas inteiras e dá
     baixa nos atendimentos fictícios que já passaram. */
  function atualizarDemo() {
    if (!D.demo) return;
    var hoje = hojeIso(), dif = difDias(D.semente, hoje), mudou = false;
    if (dif >= 7) {
      var n = Math.floor(dif / 7) * 7;
      D.agendamentos.forEach(function (a) { a.data = somaDias(a.data, n); });
      (D.vendas || []).forEach(function (v) { v.data = somaDias(v.data, n); });
      (D.estoque || []).forEach(function (e) { if (e.seed) { var d = new Date(e.em); d.setDate(d.getDate() + n); e.em = d.toISOString(); } });
      D.bloqueios.forEach(function (b) { b.de = somaDias(b.de, n); b.ate = somaDias(b.ate, n); });
      D.clientes.forEach(function (c) { if (c.criadoEm) c.criadoEm = somaDias(c.criadoEm, n); });
      (D.assinaturas || []).forEach(function (s) {
        if (!s.seed) return;
        s.inicio = somaDias(s.inicio, n); if (s.proxima) s.proxima = somaDias(s.proxima, n); if (s.canceladaEm) s.canceladaEm = somaDias(s.canceladaEm, n);
        s.cobrancas.forEach(function (cb) { cb.data = somaDias(cb.data, n); });
      });
      D.semente = somaDias(D.semente, n); mudou = true;
    }
    var agora = agoraMin(), pags = ['pix', 'pix', 'cartao', 'pix', 'cartao', 'dinheiro'];
    D.agendamentos.forEach(function (a, i) {
      if (!a.seed || a.status !== 'agendado') return;
      if (a.data < hoje || (a.data === hoje && paraMin(a.inicio) + a.duracao <= agora)) { a.status = 'concluido'; a.pagamento = a.assinatura ? 'assinatura' : a.pagoSite ? a.pagoSite.forma : pags[i % pags.length]; mudou = true; }
    });
    // Assinaturas fictícias em dia renovam sozinhas no dia da cobrança.
    (D.assinaturas || []).forEach(function (s) {
      if (!s.seed || s.status !== 'ativa' || !s.proxima) return;
      var p = plano(s.plano);
      while (s.proxima <= hoje) { s.cobrancas.push({ id: novoId('cb'), data: s.proxima, valor: p ? p.preco : 0, forma: s.forma, status: 'paga' }); s.proxima = somaMeses(s.proxima, 1); mudou = true; }
    });
    if (mudou) gravar();
  }

  /* ==========================================================================
     Armazenamento
     ========================================================================== */
  function ler() {
    try { var t = localStorage.getItem(CHAVE); return t ? JSON.parse(t) : null; }
    catch (e) { return memoria; }
  }
  function gravar() {
    memoria = D;
    // Com servidor, nada vai para o navegador: a mudança segue para o banco em seguida.
    if (SRV) { agendarEnvio(); return; }
    try { localStorage.setItem(CHAVE, JSON.stringify(D)); } catch (e) { /* sem armazenamento: segue em memória */ }
  }
  function notificar(origem) { ouvintes.slice().forEach(function (fn) { try { fn(origem); } catch (e) { if (window.console) console.error(e); } }); }
  function salvar(fn) { fn(D); indice = null; gravar(); notificar('local'); }
  function ouvir(fn) { ouvintes.push(fn); return function () { ouvintes = ouvintes.filter(function (f) { return f !== fn; }); }; }

  function iniciar() {
    // Com servidor: começa só com o que está no config.js (serviços, equipe, horários) até o banco responder.
    if (SRV) { D = base(); memoria = D; return; }
    var salvo = ler(), versaoLida = salvo && salvo.versao;
    if (salvo && salvo.versao === 1 && !salvo.demo) salvo = deVersao1(salvo);
    if (salvo && salvo.versao === 2 && !salvo.demo) { salvo.estoque = salvo.estoque || []; salvo.versao = 3; }
    if (salvo && salvo.versao === 3) salvo = deVersao3(salvo);
    if (salvo && salvo.versao === 4) salvo = deVersao4(salvo);
    if (salvo && salvo.versao === 5) salvo = deVersao5(salvo);
    if (salvo && salvo.versao === VERSAO) { D = salvo; if (migrar() || versaoLida !== VERSAO) gravar(); atualizarDemo(); }
    else { D = (C.sistema && C.sistema.demonstracao === false) ? base() : demo(); gravar(); }
  }
  /* Versão 1 -> 2: a demonstração é refeita com os serviços reais. Uma base de verdade
     mantém tudo e só ganha os serviços novos de config.js e os campos por profissional. */
  /* Versão 3 -> 4: preços da tabela de valores da barbearia (23/11/2026). Só troca o que ainda
     está com o valor antigo; preço mudado à mão no painel fica como está. */
  function deVersao3(v) {
    (v.servicos || []).forEach(function (s) {
      if (s.id === 'raspagem-barba' && s.preco == null) s.preco = 110;
      if (s.id === 'sobrancelha' && s.preco == null) s.preco = 25;
      if (s.id === 'desondulacao' && s.preco === 160 && (s.profs || []).join() === 'vitor' && !(s.porProf || {}).vitor) {
        s.preco = 150; s.porProf = s.porProf || {}; s.porProf.vitor = { preco: 160 }; s.profs = [];
      }
    });
    v.versao = 4;
    return v;
  }
  /* Versão 4 -> 5: Luzes e Platinado (com Marcelo e Matheus). Entram só se ainda não existem. */
  function deVersao4(v) {
    v.servicos = v.servicos || [];
    ['luzes', 'platinado'].forEach(function (id) {
      if (v.servicos.some(function (s) { return s.id === id; })) return;
      var c = (C.servicos || []).filter(function (s) { return s.id === id; })[0];
      if (c) v.servicos.push(servicoDaConfig(c, v.ajustes));
    });
    v.versao = 5;
    return v;
  }
  /* Versão 5 -> 6: pacotes mensais reais. Entram os que ainda não existem; na demonstração,
     os planos de exemplo saem do site (ficam pausados, para não quebrar as assinaturas fictícias). */
  function deVersao5(v) {
    v.planos = v.planos || [];
    planosDaConfig().forEach(function (p) { if (!v.planos.some(function (x) { return x.id === p.id; })) v.planos.push(p); });
    if (v.demo) v.planos.forEach(function (p) { if (p.id === 'clube-corte' || p.id === 'clube-completo') p.ativo = false; });
    v.versao = 6;
    return v;
  }
  function deVersao1(v) {
    var tem = {};
    v.servicos.forEach(function (s) { tem[s.id] = 1; if (!s.porProf) s.porProf = {}; if (!s.profs) s.profs = []; if (s.categoria == null) s.categoria = ''; });
    (C.servicos || []).forEach(function (s) { if (!tem[s.id]) v.servicos.push(servicoDaConfig(s, v.ajustes)); });
    v.versao = 2;
    return v;
  }

  // Outra aba (o site ou o painel) mudou os dados: atualiza na hora.
  window.addEventListener('storage', function (e) {
    if (SRV || e.key !== CHAVE) return;
    if (!e.newValue) { iniciar(); } else { try { D = JSON.parse(e.newValue); } catch (er) { return; } }
    indice = null; notificar('externo');
  });

  /* ==========================================================================
     Consultas
     ========================================================================== */
  function achar(lista, id) { for (var i = 0; i < lista.length; i++) if (lista[i].id === id) return lista[i]; return null; }
  function servico(id) { return achar(D.servicos, id); }
  function membro(id) { return achar(D.equipe, id); }
  function cliente(id) { return achar(D.clientes, id); }
  function agendamento(id) { return achar(D.agendamentos, id); }
  function servicos(ativos) { return D.servicos.filter(function (s) { return !ativos || s.ativo; }); }
  function servObj(s) { return typeof s === 'string' ? servico(s) : s; }
  /* Quem faz o serviço, preço e duração conforme o profissional. */
  function fazServico(s, prof) { s = servObj(s); return !!s && (!s.profs || !s.profs.length || s.profs.indexOf(prof) > -1); }
  function precoServico(s, prof) { s = servObj(s); if (!s) return null; var o = prof && s.porProf && s.porProf[prof]; return o && typeof o.preco === 'number' ? o.preco : s.preco; }
  function duracaoServico(s, prof) { s = servObj(s); if (!s) return 0; var o = prof && s.porProf && s.porProf[prof]; return (o && o.duracao) || s.duracao; }
  function profsDoServico(s) { s = servObj(s); return equipe(true).filter(function (m) { return fazServico(s, m.id); }).map(function (m) { return m.id; }); }
  /* Preços do serviço agrupados: [{ preco, duracao, profs: [ids] }]. */
  function precosDoServico(s) {
    s = servObj(s); if (!s) return [];
    var grupos = [];
    profsDoServico(s).forEach(function (p) {
      var pr = precoServico(s, p), du = duracaoServico(s, p);
      var g = grupos.filter(function (x) { return x.preco === pr && x.duracao === du; })[0];
      if (g) g.profs.push(p); else grupos.push({ preco: pr, duracao: du, profs: [p] });
    });
    // Primeiro o grupo que segue o valor do serviço; depois, o que tem mais gente.
    function eBase(g) { return g.preco === s.preco && g.duracao === s.duracao ? 1 : 0; }
    return grupos.sort(function (a, b) { return (eBase(b) - eBase(a)) || (b.profs.length - a.profs.length); });
  }
  /* Quem atende (barbeiros): aparece no site, na agenda e nos relatórios. */
  function equipe(ativos) { return D.equipe.filter(function (m) { return m.perfil !== 'recepcao' && (!ativos || m.ativo); }); }
  /* Todos que entram no painel, inclusive a recepção. */
  function pessoas(ativos) { return D.equipe.filter(function (m) { return !ativos || m.ativo; }); }
  function porData(dia) {
    if (!indice) { indice = {}; D.agendamentos.forEach(function (a) { (indice[a.data] = indice[a.data] || []).push(a); }); }
    return indice[dia] || [];
  }
  function clientePorFone(tel) { var d = soDigitos(tel); if (!d) return null; for (var i = 0; i < D.clientes.length; i++) if (D.clientes[i].telefone === d) return D.clientes[i]; return null; }

  function faixa(dia) { var h = D.ajustes.horarios[diaSemana(dia)]; return h ? [paraMin(h[0]), paraMin(h[1])] : null; }
  function bloqueiosDoDia(dia, prof) {
    return D.bloqueios.filter(function (b) { return b.de <= dia && b.ate >= dia && (prof === undefined || !b.prof || b.prof === prof); });
  }
  function bloqueioCasa(dia) { return D.bloqueios.filter(function (b) { return !b.prof && !b.inicio && b.de <= dia && b.ate >= dia; })[0] || null; }
  function bloqueioProf(dia, prof) { return D.bloqueios.filter(function (b) { return b.prof === prof && !b.inicio && b.de <= dia && b.ate >= dia; })[0] || null; }

  /* Devolve o que ocupa o horário (agendamento ou bloqueio) ou null. */
  function ocupado(prof, dia, ini, fim, ignorar) {
    var lista = porData(dia), i, a, s;
    for (i = 0; i < lista.length; i++) {
      a = lista[i];
      if (a.prof !== prof || a.status === 'cancelado' || a.id === ignorar) continue;
      s = paraMin(a.inicio);
      if (ini < s + a.duracao && fim > s) return a;
    }
    var bs = bloqueiosDoDia(dia, prof);
    for (i = 0; i < bs.length; i++) {
      if (!bs[i].inicio) return bs[i];
      if (ini < paraMin(bs[i].fim) && fim > paraMin(bs[i].inicio)) return bs[i];
    }
    return null;
  }

  /* Horários do dia para um serviço. prof vazio = qualquer profissional.
     opts.painel: ignora antecedência e janela de dias (uso interno).
     opts.ignorar: id de agendamento que está sendo remarcado. */
  function slots(dia, servicoId, prof, opts) {
    opts = opts || {};
    var f = faixa(dia); if (!f || bloqueioCasa(dia)) return [];
    var s = servicoId ? servico(servicoId) : null, passo = D.ajustes.intervalo;
    var limite = -1, h = hojeIso();
    if (!opts.painel) { if (dia < h) return []; if (dia === h) limite = agoraMin() + (D.ajustes.antecedencia || 0); }
    var lista = (prof ? [prof] : equipe(true).map(function (m) { return m.id; })).filter(function (p) { return !s || fazServico(s, p); });
    if (!lista.length) return [];
    function durDe(p) { return opts.duracao || (s && duracaoServico(s, p)) || D.ajustes.intervalo; }
    var menor = Math.min.apply(null, lista.map(durDe)), out = [];
    for (var m = f[0]; m + menor <= f[1]; m += passo) {
      var livres = lista.filter(function (p) { var d = durDe(p); return m + d <= f[1] && !ocupado(p, dia, m, m + d, opts.ignorar); });
      out.push({ min: m, hora: paraHora(m), livre: m >= limite && livres.length > 0, profs: livres, passou: m < limite });
    }
    return out;
  }

  function motivoDia(dia, servicoId, prof, opts) {
    opts = opts || {};
    var h = hojeIso(), dow = diaSemana(dia);
    if (!opts.painel) {
      if (dia < h) return 'Essa data já passou.';
      var max = somaDias(h, D.ajustes.diasAgendaveis || 45);
      if (dia > max) return 'A agenda está aberta até ' + dataBR(max) + '.';
    }
    if (prof && servicoId && !fazServico(servicoId, prof)) return ((membro(prof) || {}).nome || 'Esse profissional') + ' não faz esse serviço. Escolha outro profissional.';
    if (!faixa(dia)) return 'Fechado ' + DIAS_PLURAL[dow] + '. Escolha outra data.';
    var bc = bloqueioCasa(dia);
    if (bc) return (bc.motivo === 'feriado' ? 'Feriado' + (bc.obs ? ' (' + bc.obs + ')' : '') : 'A barbearia não atende nesse dia') + '. Escolha outra data.';
    if (prof) {
      var bp = bloqueioProf(dia, prof), m = membro(prof);
      if (bp) return (m ? m.nome : 'O profissional') + ' não atende nesse dia (' + (MOTIVOS[bp.motivo] || 'folga').toLowerCase() + '). Escolha outra data ou outro profissional.';
    }
    if (!slots(dia, servicoId, prof, opts).some(function (x) { return x.livre; })) return 'Não há mais horários livres nesse dia. Escolha outra data' + (prof ? ' ou outro profissional.' : '.');
    return '';
  }

  /* ==========================================================================
     Gravações
     ========================================================================== */
  /* "Sem preferência": quem cobra menos por esse serviço; empate, quem tem menos atendimentos no dia. */
  function escolherProf(livres, dia, s) {
    var carga = {}; porData(dia).forEach(function (a) { if (a.status !== 'cancelado') carga[a.prof] = (carga[a.prof] || 0) + 1; });
    function preco(p) { var v = s ? precoServico(s, p) : null; return v == null ? Infinity : v; }
    return livres.slice().sort(function (a, b) { return (preco(a) - preco(b)) || ((carga[a] || 0) - (carga[b] || 0)); })[0];
  }
  /* Quem atenderia esse horário (para mostrar o valor certo antes de confirmar). */
  function profPara(dia, servicoId, hora, prof) {
    if (prof) return prof;
    var sl = slots(dia, servicoId, '').filter(function (x) { return x.hora === hora && x.livre; })[0];
    return sl ? escolherProf(sl.profs, dia, servico(servicoId)) : null;
  }

  function garantirCliente(nome, tel) {
    var c = clientePorFone(tel);
    if (c) return c;
    c = { id: novoId('c'), nome: String(nome).trim(), telefone: soDigitos(tel), criadoEm: hojeIso(), obs: '' };
    D.clientes.push(c);
    return c;
  }

  /* p: { servico, prof ('' = sem preferência), data, hora, nome, telefone | clienteId, origem, obs, painel } */
  function agendar(p) {
    var s = servico(p.servico);
    if (!s) throw new Error('Escolha o serviço.');
    if (p.prof && !fazServico(s, p.prof)) throw new Error(((membro(p.prof) || {}).nome || 'Esse profissional') + ' não faz esse serviço.');
    var sl = slots(p.data, p.servico, p.prof, { painel: p.painel }).filter(function (x) { return x.hora === p.hora; })[0];
    if (!sl || !sl.livre) { var e = new Error('Esse horário acabou de ser ocupado. Escolha outro.'); e.codigo = 'ocupado'; throw e; }
    var a;
    salvar(function () {
      var c = p.clienteId ? cliente(p.clienteId) : garantirCliente(p.nome, p.telefone);
      var quem = p.prof || escolherProf(sl.profs, p.data, s), valor = precoServico(s, quem);
      a = {
        id: novoId('a'), cliente: c.id, servico: s.id, prof: quem, data: p.data, inicio: p.hora,
        duracao: duracaoServico(s, quem), preco: valor, status: 'agendado', pagamento: null, origem: p.origem || 'site',
        criadoEm: new Date().toISOString(), visto: p.origem === 'painel', obs: p.obs || '', semPin: p.semPin ? true : undefined
      };
      if (p.por) a.hist = [{ acao: 'criado', por: p.por, em: a.criadoEm }];
      if (p.marketing === true && !(c.marketing && c.marketing.aceito)) { c.marketing = { aceito: true, em: new Date().toISOString(), origem: p.origem || 'site' }; registrar('consentimento', c.id, p.origem || 'site'); }
      if (p.usarAssinatura) { var cob = cobertura(c.id, s.id, p.data); if (cob && cob.cobre) a.assinatura = cob.assinatura.id; }
      if (!a.assinatura && p.pagoSite && valor != null) a.pagoSite = { forma: p.pagoSite, valor: valor, em: a.criadoEm, id: p.pagamentoId || undefined };
      D.agendamentos.push(a);
    });
    return a;
  }

  /* Remarca ou troca serviço/profissional, conferindo o horário. */
  function remarcar(id, p) {
    var a = agendamento(id); if (!a) throw new Error('Agendamento não encontrado.');
    var s = servico(p.servico || a.servico), prof = p.prof || a.prof;
    if (!fazServico(s, prof)) throw new Error(((membro(prof) || {}).nome || 'Esse profissional') + ' não faz ' + s.nome + '.');
    var sl = slots(p.data, s.id, prof, { painel: true, ignorar: id }).filter(function (x) { return x.hora === p.hora; })[0];
    if (!sl || !sl.livre) { var e = new Error('Esse horário não está livre para ' + (membro(prof) || {}).nome + '.'); e.codigo = 'ocupado'; throw e; }
    salvar(function () {
      a.data = p.data; a.inicio = p.hora; a.prof = prof; a.servico = s.id; a.duracao = duracaoServico(s, prof);
      if (p.por) a.hist = (a.hist || []).concat([{ acao: 'remarcado', por: p.por, em: new Date().toISOString() }]).slice(-15);
      if (a.status !== 'concluido') a.preco = precoServico(s, prof);
      if (p.obs != null) a.obs = p.obs;
    });
    return a;
  }

  function atualizar(id, campos) {
    var a = agendamento(id); if (!a) return null;
    salvar(function () { Object.keys(campos).forEach(function (k) { a[k] = campos[k]; }); });
    return a;
  }

  /* ---------- Comanda: serviços pedidos na hora e troca de serviço ----------
     Os serviços a mais ficam em a.extras e entram no valor do atendimento, na comissão e nos relatórios.
     a.preco continua sendo o preço do serviço principal. */
  function extrasDe(a) { return (a && a.extras) || []; }
  function somaExtras(a) { var t = 0; extrasDe(a).forEach(function (x) { t += +x.preco || 0; }); return Math.round(t * 100) / 100; }
  /* Valor em serviços: o principal (zero quando é da assinatura) mais os serviços a mais. */
  function valorServicos(a) { return Math.round(((a.assinatura ? 0 : (+a.preco || 0)) + somaExtras(a)) * 100) / 100; }
  /* Quanto falta receber dos serviços ao fechar a comanda (desconta o que já foi pago pelo site). */
  function aReceber(a) { return Math.max(0, Math.round((valorServicos(a) - (a.pagoSite ? (+a.pagoSite.valor || 0) : 0)) * 100) / 100); }
  function comandaAberta(a) {
    if (!a) throw new Error('Agendamento não encontrado.');
    if (a.status !== 'agendado') throw new Error('Essa comanda já foi fechada. Volte o atendimento para "agendado" para mudar.');
  }
  function anotar(a, acao, por, txt) { if (por) a.hist = (a.hist || []).concat([{ acao: acao, por: por, em: new Date().toISOString(), txt: txt }]).slice(-15); }
  function adicionarExtra(id, servicoId, por) {
    var a = agendamento(id); comandaAberta(a);
    var s = servico(servicoId); if (!s) throw new Error('Serviço não encontrado.');
    if (!fazServico(s, a.prof)) throw new Error(((membro(a.prof) || {}).nome || 'Esse profissional') + ' não faz ' + s.nome + '.');
    var preco = precoServico(s, a.prof);
    if (preco == null) throw new Error(s.nome + ' está como "Sob consulta". Defina o preço em Ajustes > Serviços.');
    var x;
    salvar(function () {
      x = { id: novoId('x'), servico: s.id, nome: s.nome, preco: preco, em: new Date().toISOString() };
      if (por) x.por = por;
      a.extras = extrasDe(a).concat([x]);
      anotar(a, 'extra', por, s.nome);
    });
    return x;
  }
  function removerExtra(id, extraId, por) {
    var a = agendamento(id); comandaAberta(a);
    var x = extrasDe(a).filter(function (e) { return e.id === extraId; })[0]; if (!x) return null;
    salvar(function () {
      a.extras = extrasDe(a).filter(function (e) { return e.id !== extraId; });
      if (!a.extras.length) delete a.extras;
      anotar(a, 'extra-removido', por, x.nome);
    });
    return x;
  }
  function restaurarExtra(id, x) {
    var a = agendamento(id); if (!a || !x || extrasDe(a).some(function (e) { return e.id === x.id; })) return;
    salvar(function () { a.extras = extrasDe(a).concat([x]); });
  }
  /* Troca o serviço principal no mesmo horário (o cliente mudou de ideia). O preço passa a ser o do
     novo serviço; se era da assinatura e o plano não cobre o novo, deixa de ser da assinatura.
     Não bloqueia quando o novo tempo encosta no próximo horário: só avisa (conflito). */
  function trocarServico(id, servicoId, por) {
    var a = agendamento(id); comandaAberta(a);
    var s = servico(servicoId); if (!s) throw new Error('Serviço não encontrado.');
    if (!fazServico(s, a.prof)) throw new Error(((membro(a.prof) || {}).nome || 'Esse profissional') + ' não faz ' + s.nome + '.');
    var antes = { servico: a.servico, duracao: a.duracao, preco: a.preco, assinatura: a.assinatura, hist: a.hist };
    if (s.id === a.servico) return { antes: antes, conflito: false, saiuDoPlano: false };
    var dur = duracaoServico(s, a.prof), ini = paraMin(a.inicio);
    var conflito = ocupado(a.prof, a.data, ini, ini + dur, a.id), saiuDoPlano = false, velho = servico(a.servico);
    salvar(function () {
      a.servico = s.id; a.duracao = dur; a.preco = precoServico(s, a.prof);
      if (a.assinatura) {
        var sa = assinatura(a.assinatura), p = sa && plano(sa.plano);
        if (!p || p.servicos.indexOf(s.id) < 0) { delete a.assinatura; saiuDoPlano = true; }
      }
      anotar(a, 'servico', por, (velho ? velho.nome : '') + ' → ' + s.nome);
    });
    return { antes: antes, conflito: !!conflito, saiuDoPlano: saiuDoPlano };
  }

  /* ---------- Permissões de quem não é administrador ----------
     O dono liga e desliga cada item por pessoa; o que não foi mexido segue o padrão do perfil. */
  var PERMISSOES = [
    { id: 'agendaToda', grupo: 'ver', rot: 'Agenda e clientes de toda a barbearia', sub: 'Desligado, vê só os próprios atendimentos e clientes.' },
    { id: 'valores', grupo: 'ver', rot: 'Valores e faturamento', sub: 'Faturamento do dia, total gasto pelos clientes e ganhos.' },
    { id: 'relatorios', grupo: 'ver', rot: 'Relatórios e comissões', sub: 'Gráficos, ranking e comissões do período.' },
    { id: 'assinaturas', grupo: 'ver', rot: 'Pacotes mensais', sub: 'Clientes com pacote, pacotes e cobranças.' },
    { id: 'folgas', grupo: 'ver', rot: 'Folgas e bloqueios', sub: 'Ver e marcar folgas na agenda.' },
    { id: 'estoque', grupo: 'ver', rot: 'Estoque', sub: 'Quantidade de cada produto e histórico.' },
    { id: 'agendar', grupo: 'fazer', rot: 'Marcar, remarcar e cancelar horários' },
    { id: 'comanda', grupo: 'fazer', rot: 'Fechar comanda e registrar falta' },
    { id: 'vender', grupo: 'fazer', rot: 'Vender produtos' },
    { id: 'estoqueEntrada', grupo: 'fazer', rot: 'Registrar entrada de mercadoria' },
    { id: 'estoqueContar', grupo: 'fazer', rot: 'Contar o estoque e mudar o mínimo' }
  ];
  var PADRAO_PERM = {
    recepcao: { agendaToda: true, valores: false, relatorios: false, assinaturas: false, folgas: false, estoque: true, agendar: true, comanda: true, vender: true, estoqueEntrada: true, estoqueContar: false },
    barbeiro: { agendaToda: false, valores: true, relatorios: true, assinaturas: true, folgas: true, estoque: true, agendar: true, comanda: true, vender: true, estoqueEntrada: false, estoqueContar: false }
  };
  function eAdminMembro(m) { return !!m && m.perfil !== 'recepcao' && m.admin !== false; }
  function permissoes(m) {
    var out = {};
    PERMISSOES.forEach(function (x) { out[x.id] = eAdminMembro(m) || !!(m && ((m.permissoes || {})[x.id] != null ? m.permissoes[x.id] : PADRAO_PERM[m.perfil === 'recepcao' ? 'recepcao' : 'barbeiro'][x.id])); });
    if (m && m.perfil === 'recepcao') out.agendaToda = true;   // a recepção não tem agenda própria
    return out;
  }
  function permissaoPadrao(m, chave) { return PADRAO_PERM[m.perfil === 'recepcao' ? 'recepcao' : 'barbeiro'][chave]; }
  function definirPermissao(id, chave, valor) {
    var m = membro(id); if (!m || !PERMISSOES.some(function (x) { return x.id === chave; })) return null;
    salvar(function () {
      var p = m.permissoes || {};
      if (!!valor === permissaoPadrao(m, chave)) delete p[chave]; else p[chave] = !!valor;
      if (Object.keys(p).length) m.permissoes = p; else delete m.permissoes;
    });
    return m;
  }
  function permissoesPadrao(id) { var m = membro(id); if (!m) return null; salvar(function () { delete m.permissoes; }); return m; }

  /* ---------- Colaboradores ----------
     p: { nome, perfil: 'barbeiro' | 'recepcao', rotulo } */
  var PERFIS = { barbeiro: 'Barbeiro', recepcao: 'Recepção' };
  function adicionarColaborador(p) {
    var nome = String(p.nome || '').replace(/\s+/g, ' ').trim().slice(0, 30);
    if (nome.length < 2) throw new Error('Informe o nome do colaborador.');
    if (D.equipe.some(function (m) { return m.nome.toLowerCase() === nome.toLowerCase(); })) throw new Error('Já existe alguém com esse nome na equipe.');
    var perfil = p.perfil === 'recepcao' ? 'recepcao' : 'barbeiro', m;
    salvar(function () {
      m = { id: novoId('m'), nome: nome, rotulo: String(p.rotulo || PERFIS[perfil]).trim().slice(0, 30), foto: '', ativo: true, comissao: perfil === 'recepcao' ? null : 40, dono: false, admin: false, perfil: perfil, criadoEm: new Date().toISOString() };
      D.equipe.push(m);
    });
    return m;
  }

  /* ---------- Produtos e vendas ---------- */
  function produto(id) { return achar(D.produtos, id); }
  function produtos(ativos) { return D.produtos.filter(function (p) { return !ativos || p.ativo; }); }
  /* Estoque: estoque = unidades na barbearia (null = ainda não controla); minimo = avisa quando chegar nele.
     Cada mudança fica no histórico D.estoque: { produto, tipo: entrada | venda | estorno | ajuste, qtd (+/-), saldo, por, em, obs }. */
  function controlaEstoque(pr) { return pr && typeof pr.estoque === 'number'; }
  function situacaoEstoque(pr) {
    if (!controlaEstoque(pr)) return 'sem-controle';
    if (pr.estoque <= 0) return 'esgotado';
    return pr.minimo != null && pr.estoque <= pr.minimo ? 'baixo' : 'ok';
  }
  function movimentar(pr, tipo, qtd, por, obs) {
    if (!controlaEstoque(pr)) return;
    pr.estoque = Math.max(0, pr.estoque + qtd);
    D.estoque.push({ id: novoId('e'), produto: pr.id, tipo: tipo, qtd: qtd, saldo: pr.estoque, por: por || null, em: new Date().toISOString(), obs: obs || '' });
    if (D.estoque.length > 2000) D.estoque = D.estoque.slice(-2000);
  }
  function inteiroPositivo(n, msg) { n = Math.round(+n); if (!isFinite(n) || n < 0 || n > 99999) throw new Error(msg); return n; }
  /* Chegou mercadoria. */
  function entradaEstoque(id, qtd, por, obs) {
    var pr = produto(id); if (!pr) throw new Error('Produto não encontrado.');
    qtd = inteiroPositivo(qtd, 'Informe quantas unidades chegaram.'); if (!qtd) throw new Error('Informe quantas unidades chegaram.');
    salvar(function () { if (!controlaEstoque(pr)) pr.estoque = 0; movimentar(pr, 'entrada', qtd, por, obs); });
    return pr;
  }
  /* Contagem: o estoque passa a ser o número contado. */
  function ajustarEstoque(id, saldo, por, obs) {
    var pr = produto(id); if (!pr) throw new Error('Produto não encontrado.');
    saldo = inteiroPositivo(saldo, 'Informe a quantidade contada (0 ou mais).');
    salvar(function () {
      if (!controlaEstoque(pr)) { pr.estoque = 0; movimentar(pr, 'ajuste', saldo, por, obs || 'Contagem inicial'); return; }
      var dif = saldo - pr.estoque; if (dif) movimentar(pr, 'ajuste', dif, por, obs || 'Contagem');
    });
    return pr;
  }
  function definirMinimo(id, minimo) {
    var pr = produto(id); if (!pr) return null;
    salvar(function () { pr.minimo = minimo === '' || minimo == null ? null : inteiroPositivo(minimo, 'Mínimo inválido.'); });
    return pr;
  }
  function movimentosEstoque(id) { return D.estoque.filter(function (e) { return !id || e.produto === id; }).slice().reverse(); }
  function vendasDoAgendamento(id) { return D.vendas.filter(function (v) { return v.agendamento === id; }); }
  /* p: { itens: [{ produto, qtd }], cliente, prof, agendamento, pagamento, data, novoCli: { nome, telefone } } */
  function vender(p) {
    var itens = (p.itens || []).filter(function (x) { return x.qtd > 0; }).map(function (x) {
      var pr = produto(x.produto); if (!pr) throw new Error('Produto não encontrado.');
      if (controlaEstoque(pr) && x.qtd > pr.estoque) throw new Error(pr.estoque ? 'Só há ' + pr.estoque + ' ' + pr.nome + ' no estoque.' : pr.nome + ' está sem estoque.');
      return { produto: pr.id, nome: pr.nome, preco: pr.preco, qtd: x.qtd };
    });
    if (!itens.length) throw new Error('Escolha pelo menos um produto.');
    var v;
    salvar(function () {
      var cli = p.cliente || null;
      if (!cli && p.novoCli && p.novoCli.nome && p.novoCli.telefone) cli = garantirCliente(p.novoCli.nome, p.novoCli.telefone).id;
      var t = 0; itens.forEach(function (x) { t += x.preco * x.qtd; });
      v = { id: novoId('v'), data: p.data || hojeIso(), itens: itens, total: Math.round(t * 100) / 100, pagamento: p.pagamento || null, prof: p.prof || null, cliente: cli, agendamento: p.agendamento || null, criadoEm: new Date().toISOString() };
      if (p.por) v.por = p.por;
      D.vendas.push(v);
      itens.forEach(function (x) { movimentar(produto(x.produto), 'venda', -x.qtd, p.por, v.id); });
    });
    return v;
  }
  /* Desfazer uma venda devolve os produtos ao estoque; refazer tira de novo. */
  function removerVenda(id, por) {
    var v = achar(D.vendas, id); if (!v) return null;
    salvar(function () {
      D.vendas = D.vendas.filter(function (x) { return x.id !== id; });
      v.itens.forEach(function (x) { movimentar(produto(x.produto), 'estorno', x.qtd, por, v.id); });
    });
    return v;
  }
  function restaurarVenda(v, por) {
    salvar(function () {
      if (achar(D.vendas, v.id)) return;
      D.vendas.push(v);
      v.itens.forEach(function (x) { movimentar(produto(x.produto), 'venda', -x.qtd, por, v.id); });
    });
  }

  /* ---------- Acesso do cliente (celular + PIN) ---------- */
  function definirPin(clienteId, hash) { var c = cliente(clienteId); if (!c) return null; salvar(function () { c.pin = { hash: hash, criadoEm: new Date().toISOString() }; }); return c; }
  function removerPin(clienteId) { var c = cliente(clienteId); if (!c) return null; salvar(function () { delete c.pin; }); return c; }
  function agendamentosDoCliente(clienteId) { return D.agendamentos.filter(function (a) { return a.cliente === clienteId; }).sort(function (a, b) { return a.data === b.data ? (a.inicio < b.inicio ? -1 : 1) : (a.data < b.data ? -1 : 1); }); }
  /* O próprio cliente cancela um horário futuro. */
  /* Pelo site, o cliente cancela até X horas antes. X vem de Painel > Ajustes > Horários
     (ajustes.cancelamentoHoras, o mesmo valor que o banco confere); sem ele, do config.js. */
  function horasCancelamento() {
    var h = D && D.ajustes ? D.ajustes.cancelamentoHoras : null;
    if (typeof h === 'number' && isFinite(h) && h >= 0) return h;
    return +((C.cancelamento || {}).antecedenciaHoras) || 0;
  }
  function podeCancelarCliente(a) {
    if (!a || a.status !== 'agendado') return false;
    var ini = deIso(a.data); ini.setHours(0, paraMin(a.inicio), 0, 0);
    return ini.getTime() - Date.now() >= horasCancelamento() * 3600000;
  }
  function cancelarPeloCliente(agId, clienteId) {
    var a = agendamento(agId); if (!a || a.cliente !== clienteId || a.status !== 'agendado') throw new Error('Esse horário não pode mais ser cancelado.');
    var h = hojeIso(); if (a.data < h || (a.data === h && paraMin(a.inicio) <= agoraMin())) throw new Error('Esse horário já passou.');
    if (!podeCancelarCliente(a)) throw new Error('Faltando menos de ' + horasCancelamento() + ' hora(s), o cancelamento é só com a barbearia.');
    salvar(function () { a.status = 'cancelado'; a.canceladoPor = 'cliente'; a.canceladoEm = new Date().toISOString(); a.visto = false; });
    return a;
  }
  /* Lembrete da véspera enviado (ou desfeito). */
  function definirPinEquipe(id, hash) { var m = membro(id); if (!m) return null; salvar(function () { m.pinEquipe = { hash: hash, criadoEm: new Date().toISOString() }; }); return m; }
  function removerPinEquipe(id) { var m = membro(id); if (!m) return null; salvar(function () { delete m.pinEquipe; }); return m; }
  function marcarLembrete(agId, quando) { var a = agendamento(agId); if (!a) return null; salvar(function () { if (quando) a.lembreteEm = quando; else delete a.lembreteEm; }); return a; }

  function restaurarDemo() { if (SRV) throw new Error('Com o banco ligado, a demonstração não é usada.'); D = demo(); indice = null; gravar(); notificar('local'); }
  function comecarDoZero() {
    if (SRV) throw new Error('Com o banco ligado, apagar tudo de uma vez não é permitido.');
    salvar(function () { D.demo = false; D.clientes = []; D.agendamentos = []; D.bloqueios = []; D.vendas = []; D.assinaturas = []; });
  }

  /* ==========================================================================
     Privacidade (LGPD)
     ========================================================================== */
  // Guarda só o tipo, a data, a origem e o id interno do cliente: nada que identifique a pessoa.
  function registrar(tipo, clienteId, origem) {
    D.lgpd = D.lgpd || [];
    D.lgpd.push({ id: novoId('l'), tipo: tipo, cliente: clienteId || null, origem: origem || 'painel', em: new Date().toISOString() });
    if (D.lgpd.length > 500) D.lgpd = D.lgpd.slice(-500);
  }
  function registrarPedido(tipo, clienteId, origem) { salvar(function () { registrar(tipo, clienteId, origem); }); }
  /* Consentimento para mensagens de novidades e convites para voltar (art. 7º, I): data e origem ficam guardadas. */
  function definirMarketing(clienteId, aceito, origem) {
    var c = cliente(clienteId); if (!c) return null;
    salvar(function () { c.marketing = { aceito: !!aceito, em: new Date().toISOString(), origem: origem || 'painel' }; registrar(aceito ? 'consentimento' : 'revogacao', c.id, origem); });
    return c;
  }
  function aceitaMarketing(c) { return !!(c && c.marketing && c.marketing.aceito); }
  /* Correção de dados (art. 18, III). */
  function corrigirCliente(clienteId, campos, origem) {
    var c = cliente(clienteId); if (!c) return null;
    var nome = String(campos.nome || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    if (nome.length < 2) throw new Error('Informe o nome.');
    salvar(function () { c.nome = nome; registrar('correcao', c.id, origem); });
    return c;
  }
  /* Cópia dos dados do titular (art. 18, II e V): formato legível e estruturado. */
  function exportarCliente(clienteId) {
    var c = cliente(clienteId); if (!c) return null;
    var nomeServ = function (id) { var s = servico(id); return s ? s.nome : id; }, nomeProf = function (id) { var m = membro(id); return m ? m.nome : id; };
    return {
      geradoEm: new Date().toISOString(),
      controlador: C.nome || 'Barbearia',
      titular: { nome: c.nome, celular: c.telefone, clienteDesde: c.criadoEm, temPin: !!c.pin, anotacoes: c.obs || '',
        mensagensDeNovidades: c.marketing ? { autorizado: !!c.marketing.aceito, em: c.marketing.em, origem: c.marketing.origem } : { autorizado: false } },
      agendamentos: agendamentosDoCliente(c.id).map(function (a) {
        return { data: a.data, hora: a.inicio, servico: nomeServ(a.servico) + extrasDe(a).map(function (x) { return ' + ' + x.nome; }).join(''), profissional: nomeProf(a.prof), situacao: STATUS[a.status] || a.status, valor: valorServicos(a), pagamento: a.pagamento ? (PAG_ROTULOS[a.pagamento] || a.pagamento) : null, pagoPeloSite: !!a.pagoSite, origem: a.origem };
      }),
      compras: (D.vendas || []).filter(function (v) { return v.cliente === c.id; }).map(function (v) { return { data: v.data, itens: v.itens.map(function (x) { return x.qtd + 'x ' + x.nome; }), total: v.total }; }),
      assinaturas: (D.assinaturas || []).filter(function (s) { return s.cliente === c.id; }).map(function (s) {
        var p = plano(s.plano); return { plano: p ? p.nome : s.plano, forma: s.forma, situacao: STATUS_ASS[s.status] || s.status, inicio: s.inicio, cobrancas: s.cobrancas.map(function (cb) { return { data: cb.data, valor: cb.valor, situacao: cb.status }; }) };
      })
    };
  }
  /*
   * Eliminação a pedido do titular ou por inatividade (art. 16 e 18, VI): apaga nome, celular, PIN, anotações e
   * autorização de mensagens, cancela horários futuros e assinatura. Atendimentos e pagamentos passados ficam,
   * sem identificar a pessoa, para relatórios e obrigações fiscais.
   */
  function anonimizarCliente(clienteId, origem) {
    var c = cliente(clienteId); if (!c || c.anonimizado) return null;
    salvar(function () { anonimizarDentro(c, origem); });
    return c;
  }
  function anonimizarClientes(ids, origem) {
    var n = 0;
    salvar(function () { ids.forEach(function (id) { var c = cliente(id); if (c && !c.anonimizado) { anonimizarDentro(c, origem); n++; } }); });
    return n;
  }
  function anonimizarDentro(c, origem) {
    var hoje = hojeIso(), agora = agoraMin();
    (function () {
      c.nome = 'Cliente removido'; c.telefone = null; c.obs = ''; c.marketing = null; delete c.pin;
      c.anonimizado = new Date().toISOString();
      D.agendamentos.forEach(function (a) {
        if (a.cliente !== c.id || a.status !== 'agendado') return;
        if (a.data > hoje || (a.data === hoje && paraMin(a.inicio) > agora)) { a.status = 'cancelado'; a.canceladoPor = 'privacidade'; a.canceladoEm = new Date().toISOString(); }
      });
      (D.assinaturas || []).forEach(function (s) { if (s.cliente === c.id && s.status !== 'cancelada') { s.status = 'cancelada'; s.canceladaEm = hoje; s.canceladaPor = 'privacidade'; s.proxima = null; } });
      registrar('eliminacao', c.id, origem);
    })();
  }
  /* Clientes sem atendimento há mais de N meses, sem horário futuro e sem assinatura ativa. */
  function clientesInativos(meses) {
    var limite = somaMeses(hojeIso(), -meses), ultimo = {}, futuro = {}, ativo = {};
    D.agendamentos.forEach(function (a) {
      if (a.status === 'agendado' && a.data >= hojeIso()) futuro[a.cliente] = 1;
      if (!ultimo[a.cliente] || a.data > ultimo[a.cliente]) ultimo[a.cliente] = a.data;
    });
    (D.assinaturas || []).forEach(function (s) { if (s.status !== 'cancelada') ativo[s.cliente] = 1; });
    return D.clientes.filter(function (c) { return !c.anonimizado && !futuro[c.id] && !ativo[c.id] && (ultimo[c.id] || c.criadoEm || hojeIso()) < limite; });
  }

  /* Clube de assinatura */
  function planos(soAtivos) { return (D.planos || []).filter(function (p) { return !soAtivos || p.ativo; }); }
  function plano(id) { return (D.planos || []).filter(function (p) { return p.id === id; })[0] || null; }
  function assinaturas() { return D.assinaturas || []; }
  function assinatura(id) { return (D.assinaturas || []).filter(function (s) { return s.id === id; })[0] || null; }
  function assinaturaDoCliente(cid) { var l = (D.assinaturas || []).filter(function (s) { return s.cliente === cid && s.status !== 'cancelada'; }); return l[l.length - 1] || null; }
  function usoAssinatura(sid, dia, ignorar) { var k = (dia || hojeIso()).slice(0, 7); return D.agendamentos.filter(function (a) { return a.assinatura === sid && a.status !== 'cancelado' && a.data.slice(0, 7) === k && a.id !== ignorar; }).length; }
  /* Diz se um horário entra na assinatura do cliente (plano inclui o serviço, está em dia e ainda tem uso no mês). */
  function cobertura(cid, servicoId, dia) {
    var s = cid ? assinaturaDoCliente(cid) : null, p = s ? plano(s.plano) : null; if (!p) return null;
    var usados = usoAssinatura(s.id, dia), inclui = p.servicos.indexOf(servicoId) > -1;
    return { assinatura: s, plano: p, usados: usados, limite: p.limite, inclui: inclui, emDia: s.status === 'ativa', cobre: inclui && s.status === 'ativa' && (p.limite == null || usados < p.limite) };
  }
  function assinar(p) {
    var pl = plano(p.plano); if (!pl || !pl.ativo) throw new Error('Pacote indisponível.');
    var s;
    salvar(function () {
      var c = p.clienteId ? cliente(p.clienteId) : garantirCliente(p.nome, p.telefone), h = hojeIso();
      (D.assinaturas || []).forEach(function (x) { if (x.cliente === c.id && x.status !== 'cancelada') { x.status = 'cancelada'; x.canceladaEm = h; x.canceladaPor = 'troca'; x.proxima = null; } });
      s = { id: novoId('s'), servidorId: p.servidorId || undefined, cliente: c.id, plano: pl.id, forma: p.forma, status: 'ativa', inicio: h, proxima: somaMeses(h, 1), cobrancas: [{ id: novoId('cb'), data: h, valor: pl.preco, forma: p.forma, status: 'paga' }], origem: p.origem || 'site', criadoEm: new Date().toISOString(), visto: p.origem === 'painel' };
      D.assinaturas.push(s);
    });
    return s;
  }
  function cancelarAssinatura(id, por) {
    var s = assinatura(id); if (!s) return null;
    salvar(function () { s.status = 'cancelada'; s.canceladaEm = hojeIso(); s.canceladaPor = por || 'barbearia'; s.proxima = null; if (por === 'cliente') s.visto = false; });
    return s;
  }
  /* Quita a cobrança pendente (simula o Pix pago ou o cartão aprovado na nova tentativa). */
  function quitarAssinatura(id) {
    var s = assinatura(id); if (!s) return null;
    salvar(function () { s.cobrancas.forEach(function (cb) { if (cb.status !== 'paga') { cb.status = 'paga'; cb.pagaEm = hojeIso(); } }); s.status = 'ativa'; });
    return s;
  }
  /* Pacote vendido na barbearia (sem pagamento online): a primeira mensalidade já entra paga. */
  function adicionarPacote(p) {
    var pl = plano(p.plano), c = cliente(p.clienteId);
    if (!pl || !pl.ativo) throw new Error('Escolha o pacote.');
    if (!c || c.anonimizado) throw new Error('Cliente não encontrado.');
    if (!PAGAMENTOS[p.forma]) throw new Error('Escolha a forma de pagamento.');
    var s;
    salvar(function () {
      var h = hojeIso();
      (D.assinaturas || []).forEach(function (x) { if (x.cliente === c.id && x.status !== 'cancelada') { x.status = 'cancelada'; x.canceladaEm = h; x.canceladaPor = 'troca'; x.proxima = null; } });
      s = { id: novoId('s'), cliente: c.id, plano: pl.id, forma: p.forma, status: 'ativa', inicio: h, proxima: somaMeses(h, 1), cobrancas: [{ id: novoId('cb'), data: h, valor: pl.preco, forma: p.forma, status: 'paga' }], origem: 'painel', criadoEm: new Date().toISOString(), visto: true };
      if (p.por) s.por = p.por;
      D.assinaturas.push(s);
    });
    return s;
  }
  /* Mensalidade paga na barbearia: entra a cobrança do mês e a próxima data anda um mês
     (a partir da data combinada, ou de hoje se já tinha passado). */
  function renovarAssinatura(id, forma, por) {
    var s = assinatura(id); if (!s || s.status === 'cancelada') return null;
    var pl = plano(s.plano);
    salvar(function () {
      var h = hojeIso(), ref = s.proxima && s.proxima >= h ? s.proxima : h;
      s.cobrancas.forEach(function (cb) { if (cb.status !== 'paga') { cb.status = 'paga'; cb.pagaEm = h; } });
      s.cobrancas.push({ id: novoId('cb'), data: h, valor: pl ? pl.preco : 0, forma: forma || s.forma, status: 'paga', por: por || undefined });
      s.status = 'ativa'; s.proxima = somaMeses(ref, 1);
    });
    return s;
  }
  function atualizarPlano(id, campos) { var p = plano(id); if (!p) return null; salvar(function () { Object.keys(campos).forEach(function (k) { p[k] = campos[k]; }); }); return p; }
  function cadastrarCliente(nome, tel) { var c; salvar(function () { c = garantirCliente(nome, tel); }); return c; }
  function cobrancasEm(de, ate) {
    var out = [];
    (D.assinaturas || []).forEach(function (s) { s.cobrancas.forEach(function (cb) { if (cb.status === 'paga' && cb.data >= de && cb.data <= ate) out.push({ s: s, cb: cb }); }); });
    return out.sort(function (a, b) { return a.cb.data < b.cb.data ? -1 : 1; });
  }

  /* ==========================================================================
     Servidor (Fase 1): banco único no Supabase
     Ligado quando config.js > sistema.servidor.url está preenchido. Os dados
     ficam só em memória (nada de clientes no armazenamento do navegador). O
     painel envia só o que mudou e, a cada poucos segundos, recebe só o que os
     outros aparelhos mudaram. Sem internet, as mudanças esperam neste aparelho
     e seguem quando a conexão volta (com a aba aberta).
     ========================================================================== */
  var COLECOES = ['servicos', 'equipe', 'clientes', 'agendamentos', 'bloqueios', 'produtos', 'vendas', 'estoque', 'planos', 'assinaturas', 'lgpd'];
  var INTERVALO_SYNC = 8000;
  var S = { token: null, eu: null, versao: 0, ultimo: {}, enviando: null, pendente: false, timer: 0, estado: 'parado', avisos: [], instalado: true, erro: '' };
  function vazio() { var b = base(); b.demo = false; COLECOES.forEach(function (c) { b[c] = []; }); return b; }

  /* Chamada a uma função do banco (POST /rest/v1/rpc/<nome>). Erros chegam com .codigo e uma mensagem pronta. */
  function rpc(nome, corpo, opcoes) {
    var url = String(SRV.url).replace(/\/$/, '') + '/rest/v1/rpc/' + nome, chave = SRV.chave || '';
    return fetch(url, {
      method: 'POST', keepalive: !!(opcoes && opcoes.keepalive), credentials: 'omit',
      headers: { 'Content-Type': 'application/json', apikey: chave, Authorization: 'Bearer ' + chave },
      body: JSON.stringify(corpo || {})
    }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (j) {
        var e;
        if (!r.ok) { e = new Error(j && j.hint ? j.message : 'O servidor não respondeu como esperado. Tente de novo.'); e.codigo = (j && j.hint) || 'servidor'; throw e; }
        if (j && j.erro) { e = new Error(j.mensagem || 'Não foi possível concluir.'); e.codigo = j.erro; throw e; }
        return j;
      });
    }, function () { var e = new Error('Sem conexão com o servidor. Confira a internet e tente de novo.'); e.codigo = 'rede'; throw e; });
  }

  /* JSON com as chaves em ordem: o banco reordena as chaves, então a comparação precisa ignorar a ordem. */
  function canon(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v === undefined ? null : v);
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    return '{' + Object.keys(v).filter(function (k) { return v[k] !== undefined; }).sort().map(function (k) { return JSON.stringify(k) + ':' + canon(v[k]); }).join(',') + '}';
  }
  function chaveDe(c, id) { return c + '/' + id; }
  function substituir(alvo, novo) { Object.keys(alvo).forEach(function (k) { delete alvo[k]; }); Object.keys(novo).forEach(function (k) { alvo[k] = novo[k]; }); }
  function posicao(lista, id) { for (var i = 0; i < lista.length; i++) if (lista[i] && lista[i].id === id) return i; return -1; }
  function definirEstado(e) { if (S.estado === e) return; S.estado = e; S.avisos.slice().forEach(function (fn) { try { fn(e); } catch (er) { /* aviso de tela */ } }); }

  /* Equipe, serviços, pacotes e produtos seguem a ordem do config.js ("ordem"); os criados depois vão para o fim. */
  function ordenar(d) {
    ['servicos', 'equipe', 'planos', 'produtos'].forEach(function (c) {
      var l = d[c] || [];
      l.forEach(function (x, i) { x._i = i; });
      l.sort(function (a, b) { var oa = typeof a.ordem === 'number' ? a.ordem : 1e6, ob = typeof b.ordem === 'number' ? b.ordem : 1e6; return (oa - ob) || (a._i - b._i); });
      l.forEach(function (x) { delete x._i; });
    });
  }
  function marcarTudo() {
    S.ultimo = {};
    COLECOES.forEach(function (c) { D[c].forEach(function (x) { if (x && x.id) S.ultimo[chaveDe(c, x.id)] = canon(x); }); });
    S.ultimo['config/ajustes'] = canon(D.ajustes);
  }
  function aplicarCarga(r) {
    var novo = vazio(), temAjustes = false;
    (r.itens || []).forEach(function (par) {
      var c = par[0], d = par[1];
      if (c === 'config') { if (d && d.id === 'ajustes') { novo.ajustes = d; temAjustes = true; } }
      else if (novo[c]) novo[c].push(d);
    });
    if (!temAjustes) novo.ajustes = base().ajustes;
    ordenar(novo);
    D = novo; memoria = D; indice = null; S.versao = r.versao || 0; S.eu = r.eu || null;
    marcarTudo(); definirEstado('ok');
    notificar('carga');
  }
  /* O que mudou neste aparelho desde o último envio (inclui o que foi apagado). */
  function diferencas() {
    var mud = [], vistos = {};
    COLECOES.forEach(function (c) {
      (D[c] || []).forEach(function (x) {
        if (!x || !x.id) return;
        var k = chaveDe(c, x.id), j = canon(x); vistos[k] = 1;
        if (S.ultimo[k] !== j) mud.push({ c: c, id: x.id, d: x, k: k, j: j });
      });
    });
    var ja = canon(D.ajustes); vistos['config/ajustes'] = 1;
    if (S.ultimo['config/ajustes'] !== ja) mud.push({ c: 'config', id: 'ajustes', d: D.ajustes, k: 'config/ajustes', j: ja });
    Object.keys(S.ultimo).forEach(function (k) { if (!vistos[k]) { var i = k.indexOf('/'); mud.push({ c: k.slice(0, i), id: k.slice(i + 1), d: null, k: k, j: null }); } });
    return mud;
  }
  /* Mudanças vindas do banco. Item que este aparelho mexeu e ainda não enviou fica como está aqui (segue no próximo envio). */
  function aplicarMudancas(lista) {
    var mexeu = false;
    (lista || []).forEach(function (m) {
      var k = chaveDe(m.c, m.id);
      if (m.c === 'config') {
        if (m.id !== 'ajustes' || !m.d || canon(D.ajustes) !== S.ultimo[k]) return;
        if (canon(m.d) !== S.ultimo[k]) { substituir(D.ajustes, m.d); mexeu = true; }
        S.ultimo[k] = canon(D.ajustes); return;
      }
      var arr = D[m.c]; if (!arr) return;
      var i = posicao(arr, m.id), local = i > -1 ? arr[i] : null;
      if (local && canon(local) !== S.ultimo[k]) return;
      if (!local && S.ultimo[k] !== undefined) { if (!m.d) delete S.ultimo[k]; return; }
      if (!m.d) { if (local) { arr.splice(i, 1); mexeu = true; } delete S.ultimo[k]; return; }
      var j = canon(m.d);
      if (local) { if (j !== S.ultimo[k]) { substituir(local, m.d); mexeu = true; } }
      else { arr.push(m.d); mexeu = true; }
      S.ultimo[k] = j;
    });
    if (mexeu) indice = null;
    return mexeu;
  }
  function agendarEnvio() {
    if (!S.token) return;
    clearTimeout(S.timer); S.timer = setTimeout(sincronizar, 350);
    definirEstado('enviando');
  }
  function carregar() { return rpc('painel_carregar', { token: S.token }).then(aplicarCarga); }
  function encerrarLocal() {
    clearTimeout(S.timer); S.token = null; S.eu = null; S.versao = 0; S.ultimo = {}; S.pendente = false;
    D = vazio(); memoria = D; indice = null; definirEstado('parado');
  }
  /* Envia o que mudou aqui e recebe o que mudou nos outros aparelhos, numa chamada só. */
  function sincronizar(opcoes) {
    if (!SRV || !S.token) return Promise.resolve();
    if (S.enviando) { S.pendente = true; return S.enviando; }
    clearTimeout(S.timer);
    var mud = diferencas(), lote = mud.slice(0, 300);
    if (lote.length) definirEstado('enviando');
    S.enviando = rpc('painel_sincronizar', { token: S.token, desde: S.versao, mudancas: lote.map(function (m) { return { c: m.c, id: m.id, d: m.d }; }) }, opcoes)
      .then(function (r) {
        lote.forEach(function (m) { if (m.j === null) delete S.ultimo[m.k]; else S.ultimo[m.k] = m.j; });
        var mexeu = aplicarMudancas(r.mudancas);
        S.versao = r.versao || S.versao; S.enviando = null; S.erro = '';
        definirEstado(diferencas().length ? 'enviando' : 'ok');
        if (mexeu) notificar('externo');
        if (r.mais || mud.length > lote.length || S.pendente) { S.pendente = false; return sincronizar(); }
      }, function (e) {
        S.enviando = null;
        if (e.codigo === 'sessao') { encerrarLocal(); S.erro = e.message; notificar('sessao'); return; }
        if (e.codigo === 'rede' || e.codigo === 'servidor') { definirEstado('offline'); return; }
        // O banco recusou (sem permissão ou dado inválido): volta ao que está lá e avisa.
        S.erro = e.message;
        return carregar().then(function () { notificar('recusado'); }, function () { definirEstado('offline'); });
      });
    return S.enviando;
  }
  if (SRV) {
    setInterval(function () { if (S.token && !document.hidden) sincronizar(); }, INTERVALO_SYNC);
    document.addEventListener('visibilitychange', function () { if (S.token) sincronizar(document.hidden ? { keepalive: true } : null); });
    window.addEventListener('online', function () { if (S.token) sincronizar(); });
    window.addEventListener('pagehide', function () { if (S.token && diferencas().length) sincronizar({ keepalive: true }); });
  }

  /* ---------- Entrada da equipe ---------- */
  function abrirSessaoEquipe(r) { S.token = r.token; return carregar().then(function () { return { token: r.token, id: r.sujeito, expiraEm: r.expiraEm }; }); }
  var servidor = {
    ativo: !!SRV,
    estado: function () { return S.estado; },
    aoMudarEstado: function (fn) { S.avisos.push(fn); },
    ultimoErro: function () { return S.erro; },
    instalado: function () { return S.instalado; },
    /* Quem aparece na entrada do painel. Antes da instalação, vale a equipe do config.js. */
    equipePublica: function () {
      return rpc('equipe_publico', {}).then(function (r) {
        S.instalado = !!r.instalado;
        if (!S.token) { D = r.instalado ? vazio() : base(); if (r.instalado) D.equipe = r.equipe || []; D.demo = false; memoria = D; indice = null; }
        return r;
      });
    },
    entrar: function (id, pin, manter) { return rpc('equipe_entrar', { membro: id, pin: pin, manter: !!manter }).then(abrirSessaoEquipe); },
    /* Primeiro acesso com o código: o de instalação (painel ainda vazio) ou o convite do administrador. */
    primeiroAcesso: function (id, codigo, pin, manter) {
      var b = base();
      var p = S.instalado
        ? rpc('equipe_primeiro_acesso', { membro: id, codigo: codigo, pin: pin, manter: !!manter })
        : rpc('painel_instalar', { membro: id, codigo: codigo, pin: pin, manter: !!manter, dados: { ajustes: Object.assign({}, b.ajustes, { cancelamentoHoras: horasCancelamento() }), servicos: b.servicos, equipe: b.equipe, planos: b.planos, produtos: [] } });
      return p.then(function (r) { S.instalado = true; return abrirSessaoEquipe(r); });
    },
    retomar: function (token) { S.token = token; return carregar().catch(function (e) { S.token = null; throw e; }); },
    sair: function () {
      var t = S.token; if (!t) { encerrarLocal(); return Promise.resolve(); }
      return sincronizar().catch(function () { /* sem conexão: sai assim mesmo */ }).then(function () {
        encerrarLocal();
        return rpc('equipe_sair', { token: t }).catch(function () { /* a sessão vence sozinha */ });
      });
    },
    sincronizar: function () { return sincronizar(); },
    pendentes: function () { return S.token ? diferencas().length : 0; },
    convite: function (id) { return rpc('equipe_convite', { token: S.token, membro: id }).then(function (r) { return sincronizar().then(function () { return r; }); }); },
    trocarPin: function (atual, novo) { return rpc('equipe_trocar_pin', { token: S.token, atual: atual, novo: novo }); },
    removerPinCliente: function (id) { return rpc('painel_remover_pin_cliente', { token: S.token, cliente: id }).then(function () { return sincronizar(); }); },
    rpc: function (nome, corpo) { return rpc(nome, corpo); }
  };

  /* ---------- Site público ----------
     O site recebe serviços, equipe, horários, pacotes, folgas e a ocupação da agenda
     ([barbeiro, dia, hora, duração], sem clientes). Com o cliente conectado, entram
     também os horários, o pacote e as compras dele. Marcar e mexer na conta vão
     para o banco, que confere tudo de novo. */
  var SITE = { token: null, conta: null, publico: null, celulares: {}, iniciado: false };
  function nada() { /* falha silenciosa: a próxima atualização tenta de novo */ }
  function montarSite() {
    var pub = SITE.publico, b = base(), novo = vazio();
    novo.ajustes = pub && pub.ajustes && pub.ajustes.horarios ? pub.ajustes : b.ajustes;
    novo.servicos = pub ? pub.servicos || [] : b.servicos;
    novo.equipe = pub ? (pub.equipe || []).map(function (m) { return { id: m.id, nome: m.nome, rotulo: m.rotulo || '', foto: m.foto || '', ativo: m.ativo !== false, perfil: m.perfil || undefined, ordem: m.ordem, admin: true, dono: false, comissao: null }; }) : b.equipe;
    novo.planos = pub ? pub.planos || [] : b.planos;
    novo.bloqueios = pub ? pub.bloqueios || [] : [];
    var meus = SITE.conta ? SITE.conta.agendamentos : [], dosMeus = {};
    meus.forEach(function (a) { if (a.status !== 'cancelado') dosMeus[a.prof + '|' + a.data + '|' + a.inicio] = 1; });
    novo.agendamentos = ((pub && pub.ocupacao) || []).filter(function (o) { return !dosMeus[o[0] + '|' + o[1] + '|' + o[2]]; })
      .map(function (o, i) { return { id: 'o' + i, cliente: null, prof: o[0], data: o[1], inicio: o[2], duracao: o[3], status: 'agendado', ocupacao: true }; })
      .concat(meus);
    if (SITE.conta) { novo.clientes = [SITE.conta.cliente]; novo.assinaturas = SITE.conta.assinaturas; novo.vendas = SITE.conta.vendas; }
    ordenar(novo);
    D = novo; memoria = D; indice = null;
  }
  function carregarPublico() {
    return rpc('site_publico', {}).then(function (r) { SITE.publico = r && r.instalado ? r : null; montarSite(); notificar('externo'); return r; });
  }
  function aplicarConta(r) {
    SITE.conta = { cliente: r.cliente, agendamentos: r.agendamentos || [], assinaturas: r.assinaturas || [], vendas: r.vendas || [] };
    montarSite(); notificar('externo');
  }
  function contaEncerrada() { SITE.token = null; SITE.conta = null; montarSite(); notificar('sessao-cliente'); }
  function recarregarConta() {
    if (!SITE.token) return carregarPublico().catch(nada);
    return Promise.all([
      carregarPublico().catch(nada),
      rpc('cliente_conta', { token: SITE.token }).then(aplicarConta, function (e) { if (e.codigo === 'sessao') contaEncerrada(); })
    ]);
  }
  servidor.site = {
    /* Busca o público agora e de novo a cada minuto (e quando a aba volta a ficar visível). */
    iniciar: function () {
      if (SITE.iniciado) return carregarPublico();
      SITE.iniciado = true;
      setInterval(function () { if (!document.hidden) carregarPublico().catch(nada); }, 60000);
      document.addEventListener('visibilitychange', function () { if (!document.hidden) recarregarConta(); });
      return carregarPublico();
    },
    /* O celular já tem conta com PIN? Só isso (sem nome). */
    celular: function (tel) {
      var d = soDigitos(tel); if (SITE.celulares[d]) return Promise.resolve(SITE.celulares[d]);
      return rpc('site_celular', { telefone: d }).then(function (r) { SITE.celulares[d] = r; return r; });
    },
    entrar: function (tel, pin, manter) {
      return rpc('cliente_entrar', { telefone: soDigitos(tel), pin: String(pin), manter: !!manter }).then(function (r) { SITE.token = r.token; aplicarConta(r); return r; });
    },
    retomar: function (token) {
      SITE.token = token;
      return rpc('cliente_conta', { token: token }).then(function (r) { aplicarConta(r); return r; }, function (e) { if (e.codigo === 'sessao') { SITE.token = null; SITE.conta = null; montarSite(); } throw e; });
    },
    /* p: { servico, prof, data, hora, nome, telefone, pin, marketing, usarPacote, pagamentoId } (o token entra sozinho) */
    agendar: function (p) {
      var corpo = {}; Object.keys(p).forEach(function (k) { if (p[k] != null && p[k] !== '') corpo[k] = p[k]; });
      if (!corpo.token && SITE.token) corpo.token = SITE.token;
      return rpc('site_agendar', corpo).then(function (r) { delete SITE.celulares[soDigitos(p.telefone)]; return recarregarConta().then(function () { return r; }); });
    },
    cancelar: function (id) { return rpc('cliente_cancelar', { token: SITE.token, agendamento: id }).then(function (r) { return recarregarConta().then(function () { return r.agendamento; }); }); },
    atualizar: function (campos) { var c = { token: SITE.token }; Object.keys(campos).forEach(function (k) { c[k] = campos[k]; }); return rpc('cliente_atualizar', c).then(function (r) { return recarregarConta().then(function () { return r.cliente; }); }); },
    pedido: function (tipo) { return rpc('cliente_pedido', { token: SITE.token, tipo: tipo }).then(function (r) { aplicarConta(r); return r; }); },
    excluir: function () { return rpc('cliente_excluir', { token: SITE.token }).then(function (r) { SITE.token = null; SITE.conta = null; return carregarPublico().catch(nada).then(function () { montarSite(); notificar('externo'); return r; }); }); },
    sair: function () { var t = SITE.token; SITE.token = null; SITE.conta = null; montarSite(); notificar('externo'); return t ? rpc('cliente_sair', { token: t }).catch(nada) : Promise.resolve(); },
    token: function () { return SITE.token; },
    /* Confere o PIN de quem já tem conta antes de cobrar (sessão curta, fechada logo depois de agendar). */
    conferirPin: function (tel, pin) { return rpc('cliente_entrar', { telefone: soDigitos(tel), pin: String(pin), manter: false }).then(function (r) { return r.token; }); },
    fecharSessao: function (token) { return rpc('cliente_sair', { token: token }).catch(nada); }
  };

  iniciar();

  window.BV = {
    servidor: servidor,
    dados: function () { return D; },
    salvar: salvar, ouvir: ouvir,
    servico: servico, membro: membro, cliente: cliente, agendamento: agendamento,
    servicos: servicos, equipe: equipe, pessoas: pessoas, adicionarColaborador: adicionarColaborador, PERFIS: PERFIS,
    PERMISSOES: PERMISSOES, permissoes: permissoes, permissaoPadrao: permissaoPadrao, definirPermissao: definirPermissao, permissoesPadrao: permissoesPadrao,
    controlaEstoque: controlaEstoque, situacaoEstoque: situacaoEstoque, entradaEstoque: entradaEstoque, ajustarEstoque: ajustarEstoque, definirMinimo: definirMinimo, movimentosEstoque: movimentosEstoque,
    podeCancelarCliente: podeCancelarCliente, horasCancelamento: horasCancelamento,
    fazServico: fazServico, precoServico: precoServico, duracaoServico: duracaoServico, profsDoServico: profsDoServico, precosDoServico: precosDoServico, profPara: profPara, porData: porData, clientePorFone: clientePorFone,
    faixa: faixa, slots: slots, motivoDia: motivoDia, ocupado: ocupado,
    bloqueiosDoDia: bloqueiosDoDia, bloqueioCasa: bloqueioCasa, bloqueioProf: bloqueioProf,
    agendar: agendar, remarcar: remarcar, atualizar: atualizar,
    extrasDe: extrasDe, somaExtras: somaExtras, valorServicos: valorServicos, aReceber: aReceber,
    adicionarExtra: adicionarExtra, removerExtra: removerExtra, restaurarExtra: restaurarExtra, trocarServico: trocarServico,
    restaurarDemo: restaurarDemo, comecarDoZero: comecarDoZero,
    produto: produto, produtos: produtos, vendasDoAgendamento: vendasDoAgendamento, vender: vender, removerVenda: removerVenda, restaurarVenda: restaurarVenda,
    definirMarketing: definirMarketing, aceitaMarketing: aceitaMarketing, corrigirCliente: corrigirCliente, exportarCliente: exportarCliente,
    anonimizarCliente: anonimizarCliente, anonimizarClientes: anonimizarClientes, clientesInativos: clientesInativos, registrarPedido: registrarPedido,
    planos: planos, plano: plano, assinaturas: assinaturas, assinatura: assinatura, assinaturaDoCliente: assinaturaDoCliente, usoAssinatura: usoAssinatura, cobertura: cobertura,
    assinar: assinar, adicionarPacote: adicionarPacote, renovarAssinatura: renovarAssinatura, cancelarAssinatura: cancelarAssinatura, quitarAssinatura: quitarAssinatura, atualizarPlano: atualizarPlano, cadastrarCliente: cadastrarCliente, cobrancasEm: cobrancasEm, somaMeses: somaMeses,
    hashPin: hashPin, hashPinEquipe: hashPinEquipe, definirPinEquipe: definirPinEquipe, removerPinEquipe: removerPinEquipe, definirPin: definirPin, removerPin: removerPin, agendamentosDoCliente: agendamentosDoCliente, cancelarPeloCliente: cancelarPeloCliente, marcarLembrete: marcarLembrete,
    MOTIVOS: MOTIVOS, PAGAMENTOS: PAGAMENTOS, PAG_ROTULOS: PAG_ROTULOS, STATUS_ASS: STATUS_ASS, STATUS: STATUS, DIAS: DIAS,
    util: {
      pad: pad, iso: iso, deIso: deIso, somaDias: somaDias, hojeIso: hojeIso, diaSemana: diaSemana, difDias: difDias,
      paraMin: paraMin, paraHora: paraHora, agoraMin: agoraMin, dataBR: dataBR,
      moeda: moeda, fone: fone, mascaraFone: mascaraFone, foneValido: foneValido, soDigitos: soDigitos, novoId: novoId
    }
  };
})();
