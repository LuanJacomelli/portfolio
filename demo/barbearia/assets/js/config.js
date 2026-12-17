/* ==========================================================================
   CONFIGURAÇÃO DO SITE — edite só este arquivo.
   Dados vindos do artefato de referência da barbearia (nome, endereço,
   horários, equipe e serviços). Itens marcados com ✏️ ainda faltam.
   Enquanto houver pendência, o console do navegador lista o que falta.
   ========================================================================== */

window.SITE = {
  // Identidade ------------------------------------------------------------
  nome: "Barbearia Vitor Sousa",
  // Endereço oficial do site (domínio registrado no Registro.br), sem barra no final.
  dominio: "https://barbeariavitorsousa.com.br",
  // Empresa (aparece no rodapé do site e na política de privacidade)
  empresa: { razaoSocial: "VITOR SOUSA BARBEARIA LTDA", cnpj: "48.473.436/0001-24" },
  marca: { principal: "Vitor Sousa", secundaria: "Barbearia", curta: "Vitor" },

  // Título do topo: a última palavra troca sozinha entre as opções abaixo.
  heroPalavras: ["excelência", "precisão", "identidade", "atitude"],

  // Contato ---------------------------------------------------------------
  // WhatsApp só com algarismos: DDI + DDD + número. Ex.: 5562912345678
  // Vazio = o site mostra "WhatsApp em breve" e, no agendamento, copia o pedido.
  whatsapp: "5519993238338",               // WhatsApp da barbearia (informado em 18/11/2026)
  telefoneExibicao: "(19) 99323-8338",
  instagram: "barbearia.vitorsousa",

  endereco: {
    rua: "Av. Palestina, 121",
    bairro: "Jardim Flamboyant",
    cidadeUf: "Campinas - SP",
    cep: "13091-150",
    referencia: "",
  },

  // Horário de funcionamento --------------------------------------------
  // Índice = dia da semana (0 = domingo ... 6 = sábado). null = fechado.
  horarios: [
    null,                 // domingo
    null,                 // segunda
    ["09:00", "19:00"],   // terça
    ["09:00", "19:00"],   // quarta
    ["09:00", "19:00"],   // quinta
    ["09:00", "19:00"],   // sexta
    ["08:00", "17:00"],   // sábado
  ],
  intervaloAgenda: 30,      // minutos entre um horário e outro na agenda
  antecedenciaMinima: 30,   // minutos: hoje, só mostra horários a partir de agora + isto
  diasAgendaveis: 45,       // até quantos dias à frente o calendário deixa escolher

  // Sistema de agendamento ------------------------------------------------
  // demonstracao: true = o painel começa com clientes e agendamentos fictícios
  // (para apresentar). Em Painel > Ajustes > Dados dá para começar do zero.
  // Banco único (Fase 1): preencher servidor com o endereço do projeto no Supabase e a
  // chave PUBLICÁVEL (anon/publishable), que é pública por natureza. Nunca a chave de serviço.
  //   sistema: { demonstracao: false, servidor: { url: "https://SEU-PROJETO.supabase.co", chave: "CHAVE-PUBLICAVEL" } },
  // Passo a passo em servidor/README.md.
  sistema: { demonstracao: true, servidor: { url: "", chave: "" } },

  // Empresa que processa Pix e cartão pelo site (a mesma da maquininha da barbearia).
  // Na demonstração o pagamento é só simulado.
  // modo "simulacao": a demonstração, nada é cobrado.
  // modo "mercadopago": cobra de verdade pelas funções do servidor (pasta servidor/).
  //   servidor = endereço das funções, ex.: "https://SEU-PROJETO.supabase.co/functions/v1".
  //   Nenhuma credencial do Mercado Pago entra aqui: elas ficam só no servidor.
  pagamentos: { empresa: "Mercado Pago", modo: "simulacao", servidor: "" },

  // Serviços --------------------------------------------------------------
  // Valores reais: página da barbearia no Trinks (consultada em 17/11/2026) e tabela de
  // valores enviada pela barbearia (PDF, 23/11/2026), que vale quando as duas diferem.
  // icone: tesoura | navalha | combo | sobrancelha | maquina | gota | onda | pinca | brilho
  // preco em reais (ex.: 60) ou null = "Sob consulta". duracao em minutos.
  // porProf: preço e/ou duração diferentes para um profissional (ex.: o Vitor).
  // profs: só esses profissionais fazem o serviço (sem profs = todos).
  // categoria: cabelo | combo | barba | tratamento (abas da seção de serviços).
  servicos: [
    { id: "corte-tradicional", categoria: "cabelo", nome: "Corte Tradicional", icone: "tesoura", preco: 60, duracao: 40,
      porProf: { vitor: { preco: 70 } },
      descricao: "Corte de cabelo tradicional." },
    { id: "corte-barba", categoria: "combo", nome: "Corte e Barba", icone: "combo", preco: 120, duracao: 60,
      porProf: { vitor: { preco: 140 } },
      descricao: "Corte de cabelo com a manutenção da barba. Com o Vitor, desenho da barba personalizado." },
    { id: "barba", categoria: "barba", nome: "Barba", icone: "navalha", preco: 60, duracao: 30,
      porProf: { vitor: { preco: 70 } },
      descricao: "Manutenção da barba. Com o Vitor, desenho de toda a barba." },
    { id: "corte-sobrancelha", categoria: "combo", nome: "Corte e Sobrancelha", icone: "sobrancelha", preco: 85, duracao: 40,
      porProf: { vitor: { preco: 95 } },
      descricao: "Corte de cabelo e desenho da sobrancelha." },
    { id: "corte-barba-sobrancelha", categoria: "combo", nome: "Corte, Barba e Sobrancelha", icone: "combo", preco: 145, duracao: 60,
      descricao: "Corte de cabelo, desenho da barba e sobrancelha." },
    { id: "acabamento", categoria: "cabelo", nome: "Acabamento (Pezinho)", icone: "navalha", preco: 30, duracao: 20,
      porProf: { vitor: { preco: 40, duracao: 30 } },
      descricao: "Acabamento do cabelo, o pezinho." },
    { id: "raspagem", categoria: "cabelo", nome: "Raspagem na Máquina", icone: "maquina", preco: 50, duracao: 30,
      porProf: { vitor: { preco: 60 } },
      descricao: "Raspagem de todo o cabelo na máquina, em um pente só." },
    { id: "raspagem-barba", categoria: "combo", nome: "Raspagem e Barba", icone: "maquina", preco: 110, duracao: 60,
      porProf: { vitor: { preco: 130 } },
      descricao: "Raspagem do cabelo na máquina e manutenção da barba. Com o Vitor, desenho da barba." },
    { id: "corte-infantil", categoria: "cabelo", nome: "Corte Infantil", icone: "tesoura", preco: 60, duracao: 40,
      descricao: "Corte de cabelo para crianças." },
    { id: "visagismo", categoria: "cabelo", nome: "Corte com Técnicas de Visagismo", icone: "brilho", preco: 200, duracao: 50, profs: ["vitor"],
      descricao: "Pensado para valorizar sua imagem, respeitando o formato do seu rosto." },
    { id: "visagismo-barba", categoria: "combo", nome: "Corte e Barba com Técnicas de Visagismo", icone: "brilho", preco: null, duracao: 60, profs: ["vitor"],
      descricao: "Corte e barba pensados para valorizar sua identidade, respeitando o formato do seu rosto." },
    { id: "hidratacao", categoria: "tratamento", nome: "Hidratação", icone: "gota", preco: 50, duracao: 30,
      porProf: { vitor: { preco: 60, duracao: 20 } },
      descricao: "Hidratação de todo o cabelo." },
    { id: "desondulacao", categoria: "tratamento", nome: "Desondulação", icone: "onda", preco: 150, duracao: 40,
      porProf: { vitor: { preco: 160 } },
      descricao: "Desondulação de todo o cabelo." },
    { id: "luzes", categoria: "tratamento", nome: "Luzes", icone: "pigmento", preco: 250, duracao: 60, profs: ["matheus", "marcelo"],
      descricao: "Luzes no cabelo." },
    { id: "platinado", categoria: "tratamento", nome: "Platinado", icone: "pigmento", preco: 300, duracao: 60, profs: ["matheus", "marcelo"],
      descricao: "Cabelo platinado." },
    { id: "sobrancelha", categoria: "barba", nome: "Sobrancelha", icone: "sobrancelha", preco: 25, duracao: 10,
      descricao: "Desenho da sobrancelha." },
    { id: "depilacao-nasal", categoria: "barba", nome: "Depilação Nasal", icone: "pinca", preco: 35, duracao: 20,
      descricao: "Depilação dos pelos do nariz." },
  ],

  // Na barbearia (página do Trinks, consultada em 17/11/2026) -------------
  // comodidades: wifi | estacionamento | criancas | acessibilidade | tv
  comodidades: ["wifi", "estacionamento", "criancas", "acessibilidade", "tv"],
  formasPagamento: [
    { tipo: "Pix" },
    { tipo: "Dinheiro" },
    { tipo: "Crédito", detalhe: "Visa, Mastercard, Elo, American Express e Hipercard" },
    { tipo: "Débito", detalhe: "Maestro, Visa Electron e Elo" },
    { tipo: "Transferência" },
  ],

  // Política de cancelamento: aparece no agendamento e no comprovante.
  // Pelo site, o cliente cancela até X horas antes; depois disso, só falando com a barbearia.
  // Com o banco ligado, X é definido em Painel > Ajustes > Horários; antecedenciaHoras vale só
  // na demonstração e na instalação. {prazo} no texto vira o prazo atual ("1 hora", "2 horas"...).
  cancelamento: {
    antecedenciaHoras: 1,
    texto: "Não pode vir? Avise com pelo menos {prazo} de antecedência. Falta sem aviso está sujeita a multa.",
  },

  // Avaliações da página do Trinks (consultada em 17/11/2026). Sem o nome do cliente:
  // as avaliações foram escritas para o Trinks e o nome é dado pessoal (LGPD).
  // data no formato AAAA-MM.
  avaliacoes: {
    nota: 5.0, total: 15, fonte: "Trinks", consultadoEm: "17/11/2026",
    destaques: [
      { nota: 5, data: "2026-09", texto: "Serviços de alta qualidade, ótima localização, estacionamento e preço justo." },
      { nota: 5, data: "2026-03", texto: "Atendimento top demais, recomendo sem dúvidas, muito obrigado e até a próxima." },
      { nota: 5, data: "2025-11", texto: "Galera top, ambiente top e profissionais de primeira. Cliente fiel aqui." },
      { nota: 5, data: "2025-07", texto: "Melhor barbearia da região." },
    ],
  },

  // Pacotes mensais ----------------------------------
  // Tabela de valores da barbearia (23/11/2026): 4 atendimentos por mês, um por semana,
  // com qualquer barbeiro. São os planos iniciais; no painel dá para editar, pausar ou criar outros.
  planos: [
    { id: "pacote-corte", nome: "Pacote Corte", preco: 216, limite: 4, servicos: ["corte-tradicional"], descricao: "4 cortes por mês, um por semana, com qualquer barbeiro." },
    { id: "pacote-barba", nome: "Pacote Barba", preco: 216, limite: 4, servicos: ["barba"], descricao: "4 barbas por mês, uma por semana, com qualquer barbeiro." },
    { id: "pacote-corte-sobrancelha", nome: "Pacote Corte e Sobrancelha", preco: 306, limite: 4, servicos: ["corte-sobrancelha"], descricao: "4 cortes com sobrancelha por mês, um por semana, com qualquer barbeiro." },
    { id: "pacote-raspagem-barba", nome: "Pacote Raspagem e Barba", preco: 430, limite: 4, servicos: ["raspagem-barba"], descricao: "4 raspagens com barba por mês, uma por semana, com qualquer barbeiro." },
    { id: "pacote-corte-barba", nome: "Pacote Corte e Barba", preco: 432, limite: 4, servicos: ["corte-barba"], descricao: "4 cortes com barba por mês, um por semana, com qualquer barbeiro." },
  ],

  // Equipe ----------------------------------------------------------------
  equipe: [
    // foto: avatar quadrado (agenda e painel) · retrato: foto do cartão da equipe no site
    { id: "vitor", nome: "Vitor", rotulo: "O nome da casa", foto: "assets/img/equipe/vitor-perfil.webp", retrato: "assets/img/equipe/vitor-retrato.webp", instagram: "" },
    { id: "matheus", nome: "Matheus", rotulo: "Barbeiro", foto: "assets/img/equipe/matheus-perfil.webp", retrato: "assets/img/equipe/matheus-retrato.webp", instagram: "" },
    { id: "marcelo", nome: "Marcelo", rotulo: "Barbeiro", foto: "assets/img/equipe/marcelo-perfil.webp", retrato: "assets/img/equipe/marcelo-retrato.webp", instagram: "" },
  ],

  // Trabalhos (galeria do site) -------------------------------------------
  // As fotos do ensaio têm autorização de uso de imagem dos clientes (ensaio
  // profissional, com consentimento; confirmado pela barbearia em 23/11/2026).
  // Foto nova com cliente reconhecível só entra com autorização por escrito (LGPD).
  // Fotos 900x1125 (4:5), em WebP e sem metadados. A ordem daqui é a ordem no site.
  // prof: id da equipe (filtro e botão "Agendar com"); deixe "" se não souber.
  trabalhos: [
    { foto: "assets/img/trabalhos/trabalho-15.webp", prof: "marcelo", titulo: "Acerto no topo", alt: "Marcelo acertando o topo com pente e tesoura; capa com a logo da barbearia" },
    { foto: "assets/img/trabalhos/trabalho-16.webp", prof: "vitor", titulo: "Volume na tesoura", alt: "Vitor tirando volume na tesoura de um cabelo cacheado" },
    { foto: "assets/img/trabalhos/trabalho-17.webp", prof: "matheus", titulo: "Tesoura no grisalho", alt: "Matheus cortando na tesoura o cabelo grisalho de um cliente" },
    { foto: "assets/img/trabalhos/trabalho-01.webp", prof: "marcelo", titulo: "Acabamento na nuca", alt: "Acabamento na máquina, na nuca de um cliente de costas" },
    { foto: "assets/img/trabalhos/trabalho-18.webp", prof: "vitor", titulo: "Desenho do corte", alt: "Vitor desenhando o corte com pente e tesoura" },
    { foto: "assets/img/trabalhos/trabalho-03.webp", prof: "matheus", titulo: "Máquina e acabamento", alt: "Matheus trabalhando com a máquina dourada" },
    { foto: "assets/img/trabalhos/trabalho-19.webp", prof: "marcelo", titulo: "Resultado no perfil", alt: "Marcelo finalizando o corte; o resultado visto de perfil" },
    { foto: "assets/img/trabalhos/trabalho-02.webp", prof: "vitor", titulo: "Corte na tesoura", alt: "Vitor cortando na tesoura, em preto e branco" },
    { foto: "assets/img/trabalhos/trabalho-20.webp", prof: "matheus", titulo: "Finalização", alt: "Matheus finalizando o penteado de um cliente grisalho" },
    { foto: "assets/img/trabalhos/trabalho-11.webp", prof: "vitor", titulo: "Ajuste fino na tesoura", alt: "Vitor sorrindo enquanto corta na tesoura; cliente de costas" },
    { foto: "assets/img/trabalhos/trabalho-05.webp", prof: "marcelo", titulo: "Tesoura e pente", alt: "Marcelo cortando com tesoura e pente; cliente de costas" },
    { foto: "assets/img/trabalhos/trabalho-04.webp", prof: "vitor", titulo: "Cachos na tesoura", alt: "Corte de cabelo cacheado na tesoura e no pente" },
    { foto: "assets/img/trabalhos/trabalho-07.webp", prof: "matheus", titulo: "Contorno na máquina", alt: "Contorno na nuca com a máquina dourada; cliente de costas" },
    { foto: "assets/img/trabalhos/trabalho-08.webp", prof: "marcelo", titulo: "Corte personalizado", alt: "Marcelo finalizando o corte; capa com a logo da barbearia" },
    { foto: "assets/img/trabalhos/trabalho-06.webp", prof: "vitor", titulo: "Medida no pente", alt: "Vitor medindo o corte no pente" },
    { foto: "assets/img/trabalhos/trabalho-10.webp", prof: "matheus", titulo: "Acabamento na máquina", alt: "Matheus fazendo o acabamento com a máquina" },
    { foto: "assets/img/trabalhos/trabalho-14.webp", prof: "vitor", titulo: "Atenção aos detalhes", alt: "Vitor concentrado durante o corte" },
    { foto: "assets/img/trabalhos/trabalho-12.webp", prof: "marcelo", titulo: "Pente e máquina na nuca", alt: "Marcelo acertando a nuca com pente e máquina; cliente de costas" },
    { foto: "assets/img/trabalhos/trabalho-09.webp", prof: "vitor", titulo: "Textura dos cachos", alt: "Detalhe de cachos sendo cortados na tesoura" },
    { foto: "assets/img/trabalhos/trabalho-13.webp", prof: "matheus", titulo: "Laterais na máquina", alt: "Matheus fazendo as laterais com a máquina dourada; cliente de costas" },
  ],

  // O espaço (fotos em "Onde estamos") ------------------------------------
  espaco: [
    { foto: "assets/img/espaco/fachada.webp", titulo: "A fachada", texto: "Av. Palestina, 121 — procure o V", alt: "Fachada da Barbearia Vitor Sousa, com a logo e o poste de barbeiro", largura: 1500, altura: 1000 },
    { foto: "assets/img/espaco/recepcao.webp", titulo: "A casa", texto: "Logo na parede e cantinho do café", alt: "Parede com a logo Vitor Sousa Barbearia e um cantinho com cafeteira", largura: 900, altura: 1125 },
    { foto: "assets/img/espaco/cadeira.webp", titulo: "Na cadeira", texto: "Bancada, espelho e cadeira", alt: "Barbeiro atendendo na cadeira, com a bancada ao fundo", largura: 900, altura: 1125 },
  ],
};
