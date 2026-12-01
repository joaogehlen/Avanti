/* =========================================================
   AVANTI — geração da amostra virtual da caneca (Gemini)

   Função serverless da Vercel. Ela existe por um motivo só:
   guardar a chave do Gemini. O navegador manda as duas artes
   para cá, esta função chama o modelo e devolve a imagem.
   A chave nunca chega ao visitante.

   Variáveis de ambiente (Vercel → Settings → Environment Variables):
     GEMINI_API_KEY   obrigatória
     GEMINI_MODEL     opcional (padrão: gemini-nano-banana-2.1)
     GEMINI_REVISION  opcional (padrão: 2026-05-20)
   ========================================================= */

const BASE = 'https://generativelanguage.googleapis.com/v1beta';
const REVISAO_PADRAO = '2026-05-20';

/* Dois caminhos para a mesma coisa. O primeiro é a API nova de imagem; o
   segundo é o generateContent clássico, que funciona em contas mais antigas.
   Se um falhar com erro de modelo ou de rota, o outro é tentado. */
const CAMINHOS = [
  { modo: 'generate', modelo: 'gemini-2.5-flash-image' },
  { modo: 'generate', modelo: 'gemini-2.0-flash-preview-image-generation' },
  { modo: 'interactions', modelo: 'gemini-nano-banana-2.1' },
  { modo: 'interactions', modelo: 'gemini-3.1-flash-image' },
  { modo: 'generate', modelo: 'gemini-2.5-flash-image-preview' }
];

const TIPOS_ACEITOS = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
const LIMITE_BASE64 = 7 * 1024 * 1024;   // ~5 MB de imagem por lado
const LIMITE_PEDIDO = 600;               // caracteres do texto livre

/* A caneca da Avanti, descrita para o modelo não inventar outra forma.
   Mexa aqui para mudar o estilo da amostra. */
const PROMPT = [
  'Monte uma AMOSTRA VIRTUAL de caneca personalizada, no formato de prova de layout que gráficas enviam para o cliente aprovar.',
  '',
  'A CANECA (sempre a mesma, não invente outro modelo):',
  '- caneca de alumínio de 400 ml, corpo cilíndrico reto que abre levemente para cima;',
  '- lábio rolado na boca, base com dois frisos e pé arredondado;',
  '- alça de vareta redonda em formato de D, presa ao corpo por dois discos com pino;',
  '- acabamento {ACABAMENTO}, sem brilho espelhado.',
  '',
  'A COMPOSIÇÃO:',
  '- fundo cinza claro, liso e neutro, com sombra suave sob as canecas;',
  '- duas canecas lado a lado, do mesmo tamanho, vistas de frente e levemente de cima;',
  '- a da esquerda mostra a PRIMEIRA imagem enviada, impressa no corpo;',
  '- a da direita mostra a SEGUNDA imagem enviada, impressa no corpo;',
  '- escreva "FRENTE" acima da caneca da esquerda e "VERSO" acima da da direita, em caixa alta, tipografia sem serifa, preta;',
  '- no topo da imagem, à esquerda, escreva "400ML" e abaixo "{ACABAMENTO_ROTULO}";',
  '- no centro do topo escreva "AMOSTRA VIRTUAL" em caixa alta.',
  '',
  'A IMPRESSÃO:',
  '- aplique cada arte como serigrafia real: a tinta acompanha a curva do corpo, com leve deformação cilíndrica e a mesma luz da caneca;',
  '- {TINTA}',
  '- a arte ocupa a área central do corpo, sem invadir a alça, o lábio nem os frisos da base;',
  '- não recorte nem corte a arte; mantenha as proporções originais dela;',
  '- não acrescente texto, selo, marca d\'água ou elemento que não esteja nas imagens enviadas.',
  '',
  'Resultado: uma única imagem de catálogo, nítida, realista, pronta para o cliente aprovar o layout.'
].join('\n');

function responder(res, status, corpo) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(corpo));
}

function lerImagem(valor, rotulo) {
  if (typeof valor !== 'string' || !valor) {
    return { erro: 'Faltou a imagem da ' + rotulo + '.' };
  }
  const partes = /^data:([^;]+);base64,(.+)$/.exec(valor.trim());
  if (!partes) return { erro: 'A imagem da ' + rotulo + ' veio em um formato que não entendi.' };
  const tipo = partes[1].toLowerCase();
  if (TIPOS_ACEITOS.indexOf(tipo) < 0) {
    return { erro: 'A ' + rotulo + ' precisa ser PNG, JPG ou WEBP.' };
  }
  if (partes[2].length > LIMITE_BASE64) {
    return { erro: 'A imagem da ' + rotulo + ' é grande demais. Envie uma menor que 5 MB.' };
  }
  return { mime_type: tipo === 'image/jpg' ? 'image/jpeg' : tipo, data: partes[2] };
}

async function corpoDaRequisicao(req) {
  if (req.body && typeof req.body === 'object') return req.body;   // a Vercel já entrega assim
  const pedacos = [];
  let tamanho = 0;
  for await (const pedaco of req) {
    tamanho += pedaco.length;
    if (tamanho > 24 * 1024 * 1024) throw new Error('pedido grande demais');
    pedacos.push(pedaco);
  }
  const texto = Buffer.concat(pedacos).toString('utf8');
  return texto ? JSON.parse(texto) : {};
}

async function referenciaDaCaneca(req) {
  // manda uma foto real da caneca junto, para o modelo acertar a forma
  try {
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    if (!host) return null;
    const protocolo = /^localhost|^127\./.test(host) ? 'http' : 'https';
    const resposta = await fetch(protocolo + '://' + host + '/img/caneca3.jpg');
    if (!resposta.ok) return null;
    const bytes = Buffer.from(await resposta.arrayBuffer());
    if (bytes.length > 3 * 1024 * 1024) return null;
    return { type: 'image', mime_type: 'image/jpeg', data: bytes.toString('base64') };
  } catch (e) {
    return null;
  }
}

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.end();
  }
  if (req.method !== 'POST') {
    return responder(res, 405, { erro: 'Use POST.' });
  }

  const chave = process.env.GEMINI_API_KEY;
  if (!chave) {
    return responder(res, 503, {
      erro: 'A geração de amostras ainda não está ligada. Fale com a gente no WhatsApp que montamos o layout para você.'
    });
  }

  let dados;
  try {
    dados = await corpoDaRequisicao(req);
  } catch (e) {
    return responder(res, 400, { erro: 'Não consegui ler o envio. Tente de novo com imagens menores.' });
  }

  const frente = lerImagem(dados.frente, 'frente');
  if (frente.erro) return responder(res, 400, { erro: frente.erro });
  const verso = lerImagem(dados.verso, 'verso');
  if (verso.erro) return responder(res, 400, { erro: verso.erro });

  const clara = dados.cor === 'branca';
  const pedido = typeof dados.pedido === 'string' ? dados.pedido.slice(0, LIMITE_PEDIDO).trim() : '';

  const instrucoes = PROMPT
    .replace('{ACABAMENTO}', clara ? 'branco fosco' : 'preto fosco')
    .replace('{ACABAMENTO_ROTULO}', clara ? 'BRANCO FOSCO' : 'PRETO FOSCO')
    .replace('{TINTA}', clara
      ? 'a caneca é branca: a arte aparece nas cores dela sobre o corpo claro;'
      : 'a caneca é preta: respeite as cores da arte, e o que for branco na arte fica branco sobre o corpo escuro;');

  const entrada = [
    { type: 'text', text: instrucoes + (pedido ? '\n\nPedido do cliente: ' + pedido : '') },
    { type: 'image', mime_type: frente.mime_type, data: frente.data },
    { type: 'image', mime_type: verso.mime_type, data: verso.data }
  ];

  const referencia = await referenciaDaCaneca(req);
  if (referencia) {
    entrada.splice(1, 0, { type: 'text', text: 'A próxima imagem é uma foto do modelo de caneca que deve ser reproduzido. Use a forma dela, ignore a arte que estiver impressa nessa foto.' });
    entrada.splice(2, 0, referencia);
    entrada.splice(3, 0, { type: 'text', text: 'As duas imagens a seguir são as artes do cliente: a primeira é a frente, a segunda é o verso.' });
  }

  // o texto e as imagens, nos dois formatos de requisição
  const textoCompleto = instrucoes + (pedido ? '\n\nPedido do cliente: ' + pedido : '');
  const imagens = entrada.filter(function (p) { return p.type === 'image'; });
  const textos = entrada.filter(function (p) { return p.type === 'text'; }).map(function (p) { return p.text; });

  function corpoInteractions(modelo) {
    return {
      model: modelo,
      input: entrada,
      response_format: { type: 'image', aspect_ratio: '4:5', image_size: '2K' }
    };
  }

  function corpoGenerate() {
    const partes = [];
    entrada.forEach(function (p) {
      if (p.type === 'text') partes.push({ text: p.text });
      else partes.push({ inlineData: { mimeType: p.mime_type, data: p.data } });
    });
    return {
      contents: [{ role: 'user', parts: partes }],
      generationConfig: { responseModalities: ['IMAGE'] }
    };
  }

  function imagemDaResposta(json, modo) {
    if (modo === 'interactions') {
      const saida = json && (json.output_image || (json.interaction && json.interaction.output_image));
      if (saida && saida.data) return { data: saida.data, mime: saida.mime_type || 'image/png' };
      return null;
    }
    const candidatos = json && json.candidates;
    const partes = candidatos && candidatos[0] && candidatos[0].content && candidatos[0].content.parts;
    if (!partes) return null;
    for (let i = 0; i < partes.length; i++) {
      const bruto = partes[i].inlineData || partes[i].inline_data;
      if (bruto && bruto.data) return { data: bruto.data, mime: bruto.mimeType || bruto.mime_type || 'image/png' };
    }
    return null;
  }

  // uma conta pode ter só um dos modelos; tenta na ordem e guarda o último erro
  const forcado = process.env.GEMINI_MODEL
    ? [{ modo: process.env.GEMINI_MODO === 'generate' ? 'generate' : 'interactions', modelo: process.env.GEMINI_MODEL }]
    : CAMINHOS;

  let ultimoErro = null;
  let semPlano = false;   // modelo existe, mas não está liberado para esta conta
  let ocupado = false;    // excesso de uso de verdade

  for (let i = 0; i < forcado.length; i++) {
    const tentativa = forcado[i];
    const url = tentativa.modo === 'interactions'
      ? BASE + '/interactions'
      : BASE + '/models/' + tentativa.modelo + ':generateContent';

    try {
      const resposta = await fetch(url, {
        method: 'POST',
        headers: {
          'x-goog-api-key': chave,
          'Content-Type': 'application/json',
          'Api-Revision': process.env.GEMINI_REVISION || REVISAO_PADRAO
        },
        body: JSON.stringify(tentativa.modo === 'interactions' ? corpoInteractions(tentativa.modelo) : corpoGenerate())
      });

      const texto = await resposta.text();
      let json = null;
      try { json = JSON.parse(texto); } catch (e) { /* resposta não-JSON */ }

      if (!resposta.ok) {
        const mensagem = (json && json.error && json.error.message) || texto.slice(0, 200);
        ultimoErro = tentativa.modo + ' ' + tentativa.modelo + ' → HTTP ' + resposta.status + ': ' + mensagem;
        console.error('[amostra] ' + ultimoErro);
        // 429 aqui costuma ser "modelo fora do seu plano" (limite de 0 por minuto),
        // não excesso de uso: vale tentar o próximo da fila do mesmo jeito.
        if (/limit: 0|not available|upgrade your tier/i.test(mensagem)) semPlano = true;
        else if (resposta.status === 429) ocupado = true;
        continue;
      }

      const imagem = imagemDaResposta(json, tentativa.modo);
      if (!imagem) {
        ultimoErro = tentativa.modo + ' ' + tentativa.modelo + ' respondeu sem imagem: ' + texto.slice(0, 200);
        console.error('[amostra] ' + ultimoErro);
        continue;
      }

      console.log('[amostra] gerada por ' + tentativa.modo + ' ' + tentativa.modelo);
      return responder(res, 200, {
        imagem: 'data:' + imagem.mime + ';base64,' + imagem.data,
        gerador: tentativa.modelo
      });
    } catch (erro) {
      ultimoErro = tentativa.modo + ' ' + tentativa.modelo + ' falhou: ' + (erro && erro.message);
      console.error('[amostra] ' + ultimoErro);
    }
  }

  const mensagemFinal = semPlano
    ? 'O gerador de amostras está fora do ar no momento. Chame a gente no WhatsApp que montamos o layout para você.'
    : ocupado
      ? 'O gerador está ocupado agora. Tente de novo em alguns minutos.'
      : 'Não consegui gerar a amostra agora. Tente de novo ou chame a gente no WhatsApp.';

  return responder(res, 502, {
    erro: mensagemFinal,
    detalhe: ultimoErro || 'nenhuma tentativa respondeu'
  });
};
