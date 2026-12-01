/* =========================================================
   AVANTI — chat da amostra virtual

   Abre por um ícone flutuante. O visitante envia a arte da
   frente e a do verso, escolhe a cor da caneca e recebe a
   amostra montada pelo Gemini, pronta para baixar e mandar
   no WhatsApp.

   As imagens vão direto para a função /api/amostra, que é
   quem conhece a chave do gerador. Sem a função no ar, o
   chat avisa e manda a pessoa para o WhatsApp.
   ========================================================= */
(function () {
  'use strict';

  var raiz = document.querySelector('[data-chat]');
  var abrir = document.querySelector('[data-chat-abrir]');
  if (!raiz || !abrir) return;

  var cfg = window.AVANTI || {};
  var fechar = raiz.querySelector('[data-chat-fechar]');
  var conversa = raiz.querySelector('[data-chat-conversa]');
  var formulario = raiz.querySelector('[data-chat-form]');
  var campoPedido = raiz.querySelector('[data-chat-pedido]');
  var botaoEnviar = raiz.querySelector('[data-chat-enviar]');
  var LIMITE = 5 * 1024 * 1024;

  var artes = { frente: null, verso: null };
  var cor = 'preta';
  var ocupado = false;

  /* ---------- mensagens ---------- */
  function bolha(quem, conteudo) {
    var item = document.createElement('li');
    item.className = 'chat__msg chat__msg--' + quem;
    if (typeof conteudo === 'string') item.textContent = conteudo;
    else item.appendChild(conteudo);
    conversa.appendChild(item);
    conversa.scrollTop = conversa.scrollHeight;
    return item;
  }

  function daGente(texto) { return bolha('gente', texto); }
  function minha(texto) { return bolha('visitante', texto); }

  /* ---------- artes ---------- */
  function nomeDoLado(lado) { return lado === 'frente' ? 'frente' : 'verso'; }

  function guardarArte(lado, arquivo) {
    if (!/^image\//.test(arquivo.type)) {
      daGente('Esse arquivo não é imagem. Mande um JPG, PNG ou WEBP.');
      return;
    }
    if (arquivo.size > LIMITE) {
      daGente('A arte da ' + nomeDoLado(lado) + ' tem mais de 5 MB. Mande uma menor.');
      return;
    }
    var leitor = new FileReader();
    leitor.onload = function () {
      artes[lado] = leitor.result;
      var slot = raiz.querySelector('[data-chat-slot="' + lado + '"]');
      if (slot) {
        slot.classList.add('is-cheio');
        slot.style.backgroundImage = 'url(' + leitor.result + ')';
        var rotulo = slot.querySelector('[data-rotulo]');
        if (rotulo) rotulo.textContent = nomeDoLado(lado) + ' ✓';
      }
      atualizarBotao();
    };
    leitor.readAsDataURL(arquivo);
  }

  Array.prototype.forEach.call(raiz.querySelectorAll('[data-chat-slot]'), function (slot) {
    var lado = slot.getAttribute('data-chat-slot');
    var campo = raiz.querySelector('[data-chat-arquivo="' + lado + '"]');
    slot.addEventListener('click', function () { campo.click(); });
    campo.addEventListener('change', function () {
      var arquivo = campo.files && campo.files[0];
      if (arquivo) guardarArte(lado, arquivo);
    });
  });

  /* ---------- cor ---------- */
  Array.prototype.forEach.call(raiz.querySelectorAll('[data-chat-cor]'), function (botao) {
    botao.addEventListener('click', function () {
      cor = botao.getAttribute('data-chat-cor');
      Array.prototype.forEach.call(raiz.querySelectorAll('[data-chat-cor]'), function (b) {
        b.setAttribute('aria-pressed', b === botao ? 'true' : 'false');
      });
    });
  });

  function atualizarBotao() {
    var pronto = !!(artes.frente && artes.verso) && !ocupado;
    botaoEnviar.disabled = !pronto;
  }

  /* ---------- envio ---------- */
  function linkWhatsApp(texto) {
    var numero = String(cfg.whatsapp || '').replace(/\D/g, '');
    if (!numero) return null;
    return 'https://wa.me/' + numero + '?text=' + encodeURIComponent(texto);
  }

  function mostrarResultado(dataUrl) {
    var caixa = document.createElement('div');
    caixa.className = 'chat__resultado';

    var img = document.createElement('img');
    img.src = dataUrl;
    img.alt = 'Amostra virtual da caneca com a arte enviada, frente e verso';
    caixa.appendChild(img);

    var acoes = document.createElement('div');
    acoes.className = 'chat__acoes';

    var baixar = document.createElement('a');
    baixar.className = 'chat__baixar';
    baixar.href = dataUrl;
    baixar.download = 'amostra-avanti-caneca.jpg';
    baixar.textContent = 'Baixar .jpg';
    acoes.appendChild(baixar);

    var zap = linkWhatsApp('Olá! Montei uma amostra da caneca no site e quero fazer um orçamento.');
    if (zap) {
      var leva = document.createElement('a');
      leva.className = 'chat__zap';
      leva.href = zap;
      leva.target = '_blank';
      leva.rel = 'noopener';
      leva.textContent = 'Mandar no WhatsApp';
      acoes.appendChild(leva);
    }

    caixa.appendChild(acoes);
    bolha('gente', caixa);
    daGente('Baixe a amostra e mande junto no WhatsApp. Confira ortografia, posição da arte e cores: na impressão elas podem variar até 15%.');
  }

  formulario.addEventListener('submit', function (evento) {
    evento.preventDefault();
    if (ocupado || !artes.frente || !artes.verso) return;

    var pedido = (campoPedido.value || '').trim();
    minha('Frente e verso enviados' + (pedido ? '. ' + pedido : '.'));

    ocupado = true;
    atualizarBotao();
    var esperando = daGente('Montando sua amostra… isso leva alguns segundos.');

    fetch('api/amostra', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ frente: artes.frente, verso: artes.verso, cor: cor, pedido: pedido })
    })
      .then(function (r) {
        return r.json().then(function (corpo) { return { ok: r.ok, corpo: corpo }; });
      })
      .then(function (resposta) {
        esperando.remove();
        if (!resposta.ok || !resposta.corpo.imagem) {
          daGente(resposta.corpo && resposta.corpo.erro
            ? resposta.corpo.erro
            : 'Não consegui montar a amostra agora. Tente de novo em instantes.');
          return;
        }
        mostrarResultado(resposta.corpo.imagem);
      })
      .catch(function () {
        esperando.remove();
        daGente('Não consegui falar com o gerador. Confira sua conexão e tente de novo.');
      })
      .then(function () {
        ocupado = false;
        atualizarBotao();
      });
  });

  /* ---------- abrir e fechar ---------- */
  var devolverFoco = null;

  function abrirChat() {
    devolverFoco = document.activeElement;
    raiz.hidden = false;
    abrir.setAttribute('aria-expanded', 'true');
    document.documentElement.classList.add('chat-aberto');
    if (!conversa.children.length) {
      daGente('Oi! Eu monto uma amostra da sua caneca aqui mesmo.');
      daGente('Mande a arte da frente e a do verso, escolha a cor e eu devolvo a amostra pronta para aprovar.');
      daGente('As imagens vão para o gerador de imagens do Google só para montar a amostra, e a Avanti não guarda nenhuma.');
    }
    var primeiro = raiz.querySelector('[data-chat-slot]');
    if (primeiro) primeiro.focus();
  }

  function fecharChat() {
    raiz.hidden = true;
    abrir.setAttribute('aria-expanded', 'false');
    document.documentElement.classList.remove('chat-aberto');
    if (devolverFoco && devolverFoco.focus) devolverFoco.focus();
  }

  abrir.addEventListener('click', function () {
    if (raiz.hidden) abrirChat();
    else fecharChat();
  });
  if (fechar) fechar.addEventListener('click', fecharChat);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !raiz.hidden) fecharChat();
  });

  atualizarBotao();
})();
