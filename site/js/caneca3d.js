/* =========================================================
   AVANTI — caneca 3D com a arte do visitante (three.js r160)

   O visitante envia uma imagem, ela vira serigrafia (uma cor de
   tinta, com retícula de pontos como na impressão de tela), é
   aplicada na frente da caneca e pode ser girada em 360°. No fim
   dá para baixar uma amostra virtual em .jpeg, com frente, verso
   e os avisos de conferência.

   Tudo acontece no navegador: a imagem não é enviada para lugar
   nenhum. Sem WebGL, sem a biblioteca ou com "reduzir movimento",
   a seção continua mostrando a foto real que está no HTML.
   ========================================================= */
(function () {
  'use strict';

  var palco = document.querySelector('[data-caneca-palco]');
  if (!palco) return;

  var semMovimento = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (semMovimento) return;

  function temWebGL() {
    try {
      var teste = document.createElement('canvas');
      return !!(window.WebGLRenderingContext &&
        (teste.getContext('webgl2') || teste.getContext('webgl')));
    } catch (e) {
      return false;
    }
  }
  if (!temWebGL()) return;

  function agendar(fn) {
    if (document.readyState === 'complete') setTimeout(fn, 600);
    else window.addEventListener('load', function () { setTimeout(fn, 600); });
  }

  agendar(function () {
    import('../vendor/three/three.module.min.js')
      .then(function (THREE) { montar(THREE); })
      .catch(function (erro) {
        console.warn('[Avanti] caneca 3D indisponivel, seguindo com a foto:', erro && erro.message);
      });
  });

  function montar(THREE) {
    var largura = palco.clientWidth;
    var altura = palco.clientHeight;
    if (!largura || !altura) return;

    /* ---------- cores da caneca ---------- */
    var CORES = {
      preta: {
        base: '#15141A',
        metal: 0x1b1a20,
        tinta: [241, 238, 230],
        clara: false,
        nome: 'Preto fosco'
      },
      branca: {
        base: '#F1EEE6',
        metal: 0xe4ded2,
        tinta: [24, 22, 27],
        clara: true,
        nome: 'Branca'
      }
    };
    var cor = 'preta';

    /* ---------- a textura que dá a volta no corpo ----------
       Metade esquerda do canvas = frente, metade direita = verso. */
    var LARG = 2048, ALT = 1024;
    var tela = document.createElement('canvas');
    tela.width = LARG;
    tela.height = ALT;
    var ctx = tela.getContext('2d');
    var textura = new THREE.CanvasTexture(tela);
    textura.anisotropy = 8;
    textura.wrapS = THREE.RepeatWrapping;
    textura.offset.x = 0.25;
    if ('colorSpace' in textura) textura.colorSpace = THREE.SRGBColorSpace;

    var banner = new Image();
    var bannerPronto = false;
    var marcaCor = new Image();   // logo colorido, para a caneca escura
    var marcaMono = new Image();  // logo preto, para a caneca clara
    var marcaPronta = false;
    var arteEnviada = null;

    banner.onload = function () { bannerPronto = true; desenhar(); };
    banner.src = 'img/fundo.jpg';
    marcaCor.onload = function () { marcaPronta = true; desenhar(); };
    marcaCor.src = 'img/logo.png';
    marcaMono.onload = function () { desenhar(); };
    marcaMono.src = 'img/logo-alt.png';

    /* ---------- serigrafia: uma cor de tinta e retícula de pontos ---------- */
    function serigrafar(img, larguraAlvo, alturaAlvo, tinta, claraNoEscuro) {
      var prop = img.width / img.height;
      var w = larguraAlvo, h = Math.round(larguraAlvo / prop);
      if (h > alturaAlvo) { h = alturaAlvo; w = Math.round(alturaAlvo * prop); }
      w = Math.max(16, w);
      h = Math.max(16, h);

      var leitura = document.createElement('canvas');
      leitura.width = w;
      leitura.height = h;
      var lc = leitura.getContext('2d', { willReadFrequently: true });
      lc.drawImage(img, 0, 0, w, h);
      var dados = lc.getImageData(0, 0, w, h).data;

      // média de luz: arte com fundo claro (traço escuro) pede tinta no traço;
      // foto escura, na caneca preta, pede tinta onde a imagem é clara
      var soma = 0, contados = 0;
      for (var m = 0; m < dados.length; m += 16) {
        if (dados[m + 3] < 64) continue;
        soma += (0.2126 * dados[m] + 0.7152 * dados[m + 1] + 0.0722 * dados[m + 2]) / 255;
        contados++;
      }
      var media = contados ? soma / contados : 0.5;
      var tintaNaLuz = claraNoEscuro && media < 0.58;

      var saida = document.createElement('canvas');
      saida.width = w;
      saida.height = h;
      var sc = saida.getContext('2d');
      sc.fillStyle = 'rgb(' + tinta[0] + ',' + tinta[1] + ',' + tinta[2] + ')';

      var passo = Math.max(4, Math.round(w / 150));
      var raioMax = passo * 0.72;
      var cos = Math.cos(Math.PI / 4), sen = Math.sin(Math.PI / 4);
      var diag = Math.ceil((w + h) / passo) + 2;

      for (var a = -diag; a < diag; a++) {
        for (var b = -diag; b < diag; b++) {
          var x = (a * cos - b * sen) * passo + w / 2;
          var y = (a * sen + b * cos) * passo + h / 2;
          if (x < -passo || y < -passo || x > w + passo || y > h + passo) continue;

          var px = Math.min(w - 1, Math.max(0, Math.round(x)));
          var py = Math.min(h - 1, Math.max(0, Math.round(y)));
          var i = (py * w + px) * 4;
          var alfa = dados[i + 3] / 255;
          if (alfa < 0.25) continue;

          var lum = (0.2126 * dados[i] + 0.7152 * dados[i + 1] + 0.0722 * dados[i + 2]) / 255;
          var cobertura = tintaNaLuz ? lum : 1 - lum;
          cobertura = (cobertura - 0.5) * 1.35 + 0.5;
          cobertura = Math.max(0, Math.min(1, cobertura)) * alfa;
          if (cobertura < 0.06) continue;

          sc.beginPath();
          sc.arc(x, y, raioMax * Math.sqrt(cobertura), 0, Math.PI * 2);
          sc.fill();
        }
      }
      return saida;
    }

    var cacheArte = null;
    var cacheChave = '';
    function arteSerigrafada(c) {
      var fonte = arteEnviada || (bannerPronto ? banner : null);
      if (!fonte) return null;
      var chave = (arteEnviada ? 'enviada' : 'banner') + '|' + cor;
      if (cacheChave === chave && cacheArte) return cacheArte;
      cacheArte = serigrafar(fonte, 760, 620, c.tinta, !c.clara);
      cacheChave = chave;
      return cacheArte;
    }

    function logoDaVez(c) {
      return c.clara ? marcaMono : marcaCor;
    }

    function desenhar() {
      var c = CORES[cor];
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = c.base;
      ctx.fillRect(0, 0, LARG, ALT);

      // grão fino: o alumínio pintado não é liso
      ctx.globalAlpha = 0.045;
      for (var i = 0; i < 1200; i++) {
        ctx.fillStyle = i % 2 ? '#FFFFFF' : '#000000';
        ctx.fillRect(Math.random() * LARG, Math.random() * ALT, 2, 2);
      }
      ctx.globalAlpha = 1;

      // FRENTE: a arte do visitante, ou o grafite da marca enquanto não há envio
      var arte = arteSerigrafada(c);
      if (arte) {
        var escala = Math.min(820 / arte.width, 660 / arte.height);
        var aw = arte.width * escala, ah = arte.height * escala;
        ctx.drawImage(arte, 512 - aw / 2, ALT / 2 - ah / 2, aw, ah);
      }

      // VERSO: a marca, do jeito que ela é
      var logo = logoDaVez(c);
      if (logo && logo.complete && logo.naturalWidth) {
        var lw = 620, lh = logo.naturalHeight * (lw / logo.naturalWidth);
        ctx.drawImage(logo, 1536 - lw / 2, ALT / 2 - lh / 2, lw, lh);
      }

      textura.needsUpdate = true;
    }

    desenhar();

    /* ---------- cena ---------- */
    var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(largura, altura, false);
    renderer.domElement.className = 'caneca3d__tela';
    renderer.domElement.setAttribute('aria-hidden', 'true');

    var cena = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(30, largura / altura, 0.1, 50);
    camera.position.set(0, 0.18, 6.1);

    cena.add(new THREE.AmbientLight(0xffffff, 1.05));
    var principal = new THREE.DirectionalLight(0xffffff, 2.2);
    principal.position.set(2.5, 3.5, 4);
    cena.add(principal);
    var contorno = new THREE.DirectionalLight(0xc9a6ff, 1.4);
    contorno.position.set(-3.5, 1.5, -2.5);
    cena.add(contorno);

    /* ---------- a caneca ----------
       Copo reto de alumínio, como o modelo do fabricante: parede quase
       vertical, lábio rolado na boca, base escalonada e alça de vareta
       presa por dois discos. Boca aberta, sem peça por cima. */
    var grupo = new THREE.Group();
    cena.add(grupo);

    var matCorpo = new THREE.MeshStandardMaterial({ map: textura, roughness: 0.62, metalness: 0.18 });
    var matMetal = new THREE.MeshStandardMaterial({ color: CORES[cor].metal, roughness: 0.55, metalness: 0.3 });

    function p(x, y) { return new THREE.Vector2(x, y); }

    var perfilBase = [
      p(0.00, -1.32), p(0.34, -1.33), p(0.52, -1.28), p(0.62, -1.19),
      p(0.66, -1.10),
      p(0.71, -1.06), p(0.71, -0.99),
      p(0.76, -0.95), p(0.76, -0.88)
    ];
    var perfilCorpo = [p(0.76, -0.88), p(0.775, -0.30), p(0.79, 0.35), p(0.80, 0.98)];
    var perfilLabio = [
      p(0.80, 0.98), p(0.845, 1.00), p(0.865, 1.05), p(0.855, 1.10),
      p(0.80, 1.12), p(0.74, 1.10), p(0.735, 1.05), p(0.75, 1.01)
    ];

    grupo.add(new THREE.Mesh(new THREE.LatheGeometry(perfilBase, 80), matMetal));
    grupo.add(new THREE.Mesh(new THREE.LatheGeometry(perfilCorpo, 96), matCorpo));
    grupo.add(new THREE.Mesh(new THREE.LatheGeometry(perfilLabio, 80), matMetal));

    var ALTO = 0.60, BAIXO = -0.38, FORA = 1.48, ENCOSTO = 0.80;
    var curva = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ENCOSTO, ALTO, 0),
      new THREE.Vector3(1.16, ALTO + 0.02, 0),
      new THREE.Vector3(FORA - 0.06, ALTO - 0.06, 0),
      new THREE.Vector3(FORA, ALTO - 0.22, 0),
      new THREE.Vector3(FORA, BAIXO + 0.22, 0),
      new THREE.Vector3(FORA - 0.06, BAIXO + 0.06, 0),
      new THREE.Vector3(1.16, BAIXO - 0.02, 0),
      new THREE.Vector3(ENCOSTO, BAIXO, 0)
    ], false, 'catmullrom', 0.04);
    grupo.add(new THREE.Mesh(new THREE.TubeGeometry(curva, 120, 0.046, 14, false), matMetal));

    var discoGeo = new THREE.CylinderGeometry(0.115, 0.1, 0.07, 24);
    var pinoGeo = new THREE.SphereGeometry(0.035, 12, 10);
    [ALTO, BAIXO].forEach(function (y) {
      var disco = new THREE.Mesh(discoGeo, matMetal);
      disco.rotation.z = Math.PI / 2;
      disco.position.set(0.79, y, 0);
      grupo.add(disco);
      var pino = new THREE.Mesh(pinoGeo, matMetal);
      pino.position.set(0.85, y, 0);
      grupo.add(pino);
    });

    var sombraTela = document.createElement('canvas');
    sombraTela.width = sombraTela.height = 128;
    var sctx = sombraTela.getContext('2d');
    var grad = sctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(18,16,20,0.5)');
    grad.addColorStop(1, 'rgba(18,16,20,0)');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 128, 128);
    var sombra = new THREE.Mesh(
      new THREE.PlaneGeometry(3.1, 1.6),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sombraTela), transparent: true, depthWrite: false })
    );
    sombra.rotation.x = -Math.PI / 2;
    sombra.position.y = -1.33;
    grupo.add(sombra);

    grupo.scale.set(1, 1.02, 1);
    grupo.rotation.y = -0.35;
    grupo.rotation.x = 0.05;

    function aplicarCor() {
      matMetal.color.setHex(CORES[cor].metal);
      cacheArte = null;
      desenhar();
      var etiqueta = document.querySelector('[data-caneca-etiqueta]');
      if (etiqueta) {
        etiqueta.textContent = (arteEnviada ? 'Sua arte em serigrafia' : 'Grafite da Avanti em serigrafia') +
          ' · ' + CORES[cor].nome;
      }
    }

    /* ---------- girar: arraste, teclado e descanso ---------- */
    var giro = grupo.rotation.y;
    var velocidade = 0;
    var arrastando = false;
    var ultimoX = 0;
    var interagiu = 0;
    var relogio = 0;

    palco.addEventListener('pointerdown', function (e) {
      arrastando = true;
      ultimoX = e.clientX;
      interagiu = relogio;
      if (palco.setPointerCapture) palco.setPointerCapture(e.pointerId);
      palco.classList.add('is-girando');
    });
    palco.addEventListener('pointermove', function (e) {
      if (!arrastando) return;
      var dx = e.clientX - ultimoX;
      ultimoX = e.clientX;
      velocidade = dx * 0.012;
      giro += velocidade;
      interagiu = relogio;
    }, { passive: true });
    function soltar() {
      arrastando = false;
      palco.classList.remove('is-girando');
    }
    palco.addEventListener('pointerup', soltar);
    palco.addEventListener('pointercancel', soltar);
    palco.addEventListener('pointerleave', soltar);

    palco.setAttribute('tabindex', '0');
    palco.setAttribute('role', 'img');
    palco.setAttribute('aria-label', 'Caneca personalizada em 3D. Use as setas para girar.');
    palco.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { giro -= 0.22; interagiu = relogio; e.preventDefault(); }
      if (e.key === 'ArrowRight') { giro += 0.22; interagiu = relogio; e.preventDefault(); }
    });

    /* ---------- controles ---------- */
    var controle = document.querySelector('[data-caneca-cor]');
    if (controle) {
      controle.hidden = false;
      var botoes = controle.querySelectorAll('[data-cor]');
      Array.prototype.forEach.call(botoes, function (botao) {
        botao.addEventListener('click', function () {
          cor = botao.getAttribute('data-cor');
          aplicarCor();
          Array.prototype.forEach.call(botoes, function (b) {
            b.setAttribute('aria-pressed', b === botao ? 'true' : 'false');
          });
        });
      });
    }
    var dica = document.querySelector('[data-caneca-dica]');
    if (dica) dica.hidden = false;

    var acoes = document.querySelector('[data-caneca-acoes]');
    var campo = document.querySelector('[data-caneca-arquivo]');
    var botaoEnviar = document.querySelector('[data-caneca-enviar]');
    var botaoBaixar = document.querySelector('[data-caneca-baixar]');
    var estado = document.querySelector('[data-caneca-estado]');

    if (acoes) acoes.hidden = false;
    if (botaoEnviar && campo) {
      botaoEnviar.addEventListener('click', function () { campo.click(); });
      campo.addEventListener('change', function () {
        var arquivo = campo.files && campo.files[0];
        if (!arquivo) return;
        if (!/^image\//.test(arquivo.type)) {
          if (estado) estado.textContent = 'Esse arquivo não é uma imagem. Envie um JPG, PNG ou WEBP.';
          return;
        }
        if (arquivo.size > 12 * 1024 * 1024) {
          if (estado) estado.textContent = 'A imagem passa de 12 MB. Envie uma menor.';
          return;
        }
        if (estado) estado.textContent = 'Processando a arte…';
        var leitor = new FileReader();
        leitor.onload = function () {
          var img = new Image();
          img.onload = function () {
            arteEnviada = img;
            cacheArte = null;
            cacheChave = '';
            aplicarCor();
            botaoEnviar.textContent = 'Trocar a arte';
            if (botaoBaixar) botaoBaixar.hidden = false;
            if (estado) estado.textContent = 'Arte aplicada. Gire a caneca para ver o verso.';
          };
          img.onerror = function () {
            if (estado) estado.textContent = 'Não consegui abrir essa imagem. Tente outra.';
          };
          img.src = leitor.result;
        };
        leitor.readAsDataURL(arquivo);
      });
    }

    /* ---------- amostra virtual em .jpeg ---------- */
    function renderizarLado(anguloY, larguraPx, alturaPx) {
      var antesW = renderer.domElement.width;
      var antesH = renderer.domElement.height;
      var antesGiro = grupo.rotation.y;
      var antesZ = camera.position.z;
      var antesInclinacao = grupo.rotation.x;
      renderer.setSize(larguraPx, alturaPx, false);
      camera.aspect = larguraPx / alturaPx;
      camera.position.z = 7.4;   // afasta: na amostra a caneca aparece inteira
      grupo.rotation.x = 0.02;
      camera.updateProjectionMatrix();
      grupo.rotation.y = anguloY;
      renderer.render(cena, camera);
      var url = renderer.domElement.toDataURL('image/png');
      grupo.rotation.y = antesGiro;
      grupo.rotation.x = antesInclinacao;
      camera.position.z = antesZ;
      renderer.setSize(antesW, antesH, false);
      camera.aspect = antesW / antesH;
      camera.updateProjectionMatrix();
      renderer.render(cena, camera);
      return url;
    }

    function carregar(url) {
      return new Promise(function (res, rej) {
        var i = new Image();
        i.onload = function () { res(i); };
        i.onerror = rej;
        i.src = url;
      });
    }

    function escreverParagrafo(f, rotulo, texto, x, y, limite) {
      f.font = '800 30px Archivo, system-ui, sans-serif';
      var larguraRotulo = f.measureText(rotulo).width;
      f.fillText(rotulo, x, y);
      f.font = '400 30px Archivo, system-ui, sans-serif';
      var linha = '';
      var cursor = x + larguraRotulo;
      var palavras = texto.split(' ');
      for (var i = 0; i < palavras.length; i++) {
        var teste = linha + palavras[i] + ' ';
        if (f.measureText(teste).width > limite - (cursor - x)) {
          f.fillText(linha, cursor, y);
          linha = palavras[i] + ' ';
          y += 40;
          cursor = x;
        } else {
          linha = teste;
        }
      }
      f.fillText(linha, cursor, y);
      return y + 54;
    }

    function baixarAmostra() {
      if (estado) estado.textContent = 'Montando a amostra…';
      var LARGF = 1200, ALTF = 1600;
      var folha = document.createElement('canvas');
      folha.width = LARGF;
      folha.height = ALTF;
      var f = folha.getContext('2d');

      f.fillStyle = '#EDEAE4';
      f.fillRect(0, 0, LARGF, ALTF);
      if (bannerPronto) {
        f.save();
        f.globalAlpha = 0.07;
        f.filter = 'grayscale(1) invert(1)';
        var pad = f.createPattern(banner, 'repeat');
        if (pad && pad.setTransform && window.DOMMatrix) {
          pad.setTransform(new DOMMatrix([0.5, 0, 0, 0.5, 0, 0]));
        }
        f.fillStyle = pad || '#EDEAE4';
        f.fillRect(0, 0, LARGF, ALTF);
        f.restore();
      }

      var tinta = '#17161A';
      f.fillStyle = tinta;
      f.textAlign = 'left';
      f.font = '400 76px "League Gothic", "Arial Narrow", sans-serif';
      f.fillText('400 ML', 70, 112);
      f.font = '700 26px Archivo, system-ui, sans-serif';
      f.fillText(CORES[cor].nome.toUpperCase(), 72, 150);

      if (marcaMono.complete && marcaMono.naturalWidth) {
        var lw = 280, lh = marcaMono.naturalHeight * (lw / marcaMono.naturalWidth);
        f.drawImage(marcaMono, LARGF - lw - 70, 58, lw, lh);
      }

      f.textAlign = 'center';
      f.font = '400 86px "League Gothic", "Arial Narrow", sans-serif';
      f.fillText('AMOSTRA VIRTUAL', LARGF / 2, 258);

      Promise.all([
        carregar(renderizarLado(0, 760, 1000)),
        carregar(renderizarLado(Math.PI, 760, 1000))
      ]).then(function (lados) {
        var larguraLado = 520, alturaLado = 684;
        f.font = '700 34px Archivo, system-ui, sans-serif';
        f.fillStyle = tinta;
        f.fillText('FRENTE', 40 + larguraLado / 2, 320);
        f.fillText('VERSO', LARGF - 40 - larguraLado / 2, 320);
        f.drawImage(lados[0], 40, 340, larguraLado, alturaLado);
        f.drawImage(lados[1], LARGF - larguraLado - 40, 340, larguraLado, alturaLado);

        var y = 1080;
        f.fillStyle = '#A509FA';
        f.fillRect(120, y, LARGF - 240, 74);
        f.fillStyle = '#FFFFFF';
        f.font = '400 62px "League Gothic", "Arial Narrow", sans-serif';
        f.fillText('O QUE VERIFICAR NA ARTE?', LARGF / 2, y + 57);

        f.textAlign = 'left';
        f.fillStyle = tinta;
        var ly = y + 150;
        ly = escreverParagrafo(f, 'ORTOGRAFIA: ', 'confira nomes e datas. Toda digitação pode ter erro;', 120, ly, LARGF - 240);
        ly = escreverParagrafo(f, 'CORES: ', 'podem variar até 15% entre a tela e a impressão;', 120, ly, LARGF - 240);
        ly = escreverParagrafo(f, 'POSIÇÃO: ', 'veja se a arte está do tamanho e no lugar que você quer;', 120, ly, LARGF - 240);
        ly = escreverParagrafo(f, 'APROVAÇÃO: ', 'estando tudo certo, responda no WhatsApp "layout 100% aprovado".', 120, ly, LARGF - 240);

        f.font = '400 24px Archivo, system-ui, sans-serif';
        f.fillStyle = '#58535E';
        f.fillText('Avanti Personalizados · amostra gerada no site, sem compromisso', 120, ALTF - 58);

        folha.toBlob(function (blob) {
          if (!blob) {
            if (estado) estado.textContent = 'Não consegui gerar a amostra neste navegador.';
            return;
          }
          var url = URL.createObjectURL(blob);
          var link = document.createElement('a');
          link.href = url;
          link.download = 'amostra-avanti-caneca.jpg';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
          if (estado) estado.textContent = 'Amostra baixada. Mande no WhatsApp junto com o orçamento.';
        }, 'image/jpeg', 0.92);
      }).catch(function () {
        if (estado) estado.textContent = 'Não consegui montar a amostra agora.';
      });
    }

    if (botaoBaixar) botaoBaixar.addEventListener('click', baixarAmostra);

    /* ---------- laço ---------- */
    var visivel = true;
    var rodando = true;
    var pedido = null;
    var ultimo = performance.now();

    function passo(agora) {
      pedido = null;
      if (!rodando || !visivel) return;
      var dt = Math.min((agora - ultimo) / 1000, 0.05);
      ultimo = agora;
      relogio += dt;

      if (!arrastando) {
        velocidade *= 0.94;
        if (relogio - interagiu > 2.2) {
          velocidade += (0.0035 - velocidade) * 0.02;
        }
        giro += velocidade;
      }
      grupo.rotation.y = giro;
      renderer.render(cena, camera);
      pedido = requestAnimationFrame(passo);
    }
    function tocar() {
      if (!pedido && rodando && visivel) {
        ultimo = performance.now();
        pedido = requestAnimationFrame(passo);
      }
    }
    document.addEventListener('visibilitychange', function () {
      rodando = !document.hidden;
      tocar();
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entradas) {
        visivel = entradas[0].isIntersecting;
        tocar();
      }, { rootMargin: '200px' }).observe(palco);
    }

    /* ---------- encaixe ---------- */
    palco.appendChild(renderer.domElement);
    palco.classList.add('is-3d');
    aplicarCor();
    tocar();

    var espera;
    function ajustar() {
      largura = palco.clientWidth;
      altura = palco.clientHeight;
      if (!largura || !altura) return;
      renderer.setSize(largura, altura, false);
      camera.aspect = largura / altura;
      camera.updateProjectionMatrix();
      tocar();
    }
    function agendarAjuste() {
      clearTimeout(espera);
      espera = setTimeout(ajustar, 150);
    }
    if ('ResizeObserver' in window) new ResizeObserver(agendarAjuste).observe(palco);
    else window.addEventListener('resize', agendarAjuste);
  }
})();
