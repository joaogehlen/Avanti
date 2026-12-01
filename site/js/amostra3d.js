/* =========================================================
   AVANTI — motor da amostra virtual (three.js r160)

   Recebe duas artes (frente e verso), aplica na caneca como
   textura e devolve a folha de amostra pronta, em .jpg.

   A arte não é redesenhada: ela é colada no modelo exatamente
   como veio. É isso que permite o cliente aprovar o layout
   sem risco de um nome sair trocado.

   Tudo roda no navegador. Nenhuma imagem sai do aparelho.

   Uso:
     window.AVANTI_AMOSTRA.montar({ frente, verso, cor })
       → Promise<dataURL jpeg>
   ========================================================= */
(function () {
  'use strict';

  var CORES = {
    preta: { base: '#15141A', metal: 0x1b1a20, nome: 'Preto fosco' },
    branca: { base: '#F1EEE6', metal: 0xe4ded2, nome: 'Branca' }
  };

  var LARG = 2048, ALT = 1024;    // textura: metade esquerda é a frente, direita é o verso
  var FOLHA_L = 1200, FOLHA_A = 1600;

  var cena = null;                // montado uma vez só e reaproveitado
  var promessa = null;

  function temWebGL() {
    try {
      var teste = document.createElement('canvas');
      return !!(window.WebGLRenderingContext &&
        (teste.getContext('webgl2') || teste.getContext('webgl')));
    } catch (e) {
      return false;
    }
  }

  function carregarImagem(fonte) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('imagem não abriu')); };
      img.src = fonte;
    });
  }

  /* ---------- a caneca ----------
     Modelo do fabricante: parede reta, lábio rolado na boca, base
     escalonada e alça de vareta presa por dois discos. */
  function construir(THREE) {
    var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);

    var tela = document.createElement('canvas');
    tela.width = LARG;
    tela.height = ALT;
    var ctx = tela.getContext('2d');

    var textura = new THREE.CanvasTexture(tela);
    textura.anisotropy = 8;
    textura.wrapS = THREE.RepeatWrapping;
    textura.offset.x = 0.25;      // alinha a frente com a câmera
    if ('colorSpace' in textura) textura.colorSpace = THREE.SRGBColorSpace;

    var palco = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(30, 0.76, 0.1, 50);
    camera.position.set(0, 0.18, 7.4);

    palco.add(new THREE.AmbientLight(0xffffff, 1.05));
    var principal = new THREE.DirectionalLight(0xffffff, 2.2);
    principal.position.set(2.5, 3.5, 4);
    palco.add(principal);
    var contorno = new THREE.DirectionalLight(0xc9a6ff, 1.4);
    contorno.position.set(-3.5, 1.5, -2.5);
    palco.add(contorno);

    var grupo = new THREE.Group();
    palco.add(grupo);

    var matCorpo = new THREE.MeshStandardMaterial({ map: textura, roughness: 0.62, metalness: 0.18 });
    var matMetal = new THREE.MeshStandardMaterial({ color: CORES.preta.metal, roughness: 0.55, metalness: 0.3 });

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

    // sombra de contato
    var sombraTela = document.createElement('canvas');
    sombraTela.width = sombraTela.height = 128;
    var sctx = sombraTela.getContext('2d');
    var grad = sctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(18,16,20,0.45)');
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
    grupo.rotation.x = 0.03;

    return {
      THREE: THREE,
      renderer: renderer,
      palco: palco,
      camera: camera,
      grupo: grupo,
      matMetal: matMetal,
      ctx: ctx,
      textura: textura
    };
  }

  function preparar() {
    if (promessa) return promessa;
    if (!temWebGL()) {
      promessa = Promise.reject(new Error('sem WebGL'));
      return promessa;
    }
    promessa = import('../vendor/three/three.module.min.js').then(function (THREE) {
      cena = construir(THREE);
      return cena;
    });
    return promessa;
  }

  /* ---------- fundo liso sai, arte fica ----------
     Arte com fundo branco viraria um retângulo branco na caneca preta,
     e na impressão de verdade esse fundo não é impresso. A varredura sai
     das bordas para dentro, então o branco de dentro do desenho (olhos,
     letras vazadas) continua lá. */
  function removerFundo(img) {
    var w = img.naturalWidth || img.width;
    var h = img.naturalHeight || img.height;
    if (!w || !h) return img;

    var tela = document.createElement('canvas');
    tela.width = w;
    tela.height = h;
    var ctx = tela.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);

    var quadro;
    try { quadro = ctx.getImageData(0, 0, w, h); } catch (e) { return img; }
    var d = quadro.data;

    function cor(i) { return [d[i], d[i + 1], d[i + 2], d[i + 3]]; }
    function distancia(a, b) {
      return Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
    }

    // o fundo precisa ser o mesmo nos quatro cantos, senão não mexe em nada
    var cantos = [0, (w - 1) * 4, (h - 1) * w * 4, ((h - 1) * w + w - 1) * 4].map(cor);
    if (cantos[0][3] < 250) return img;   // já tem transparência: a arte veio pronta
    for (var k = 1; k < cantos.length; k++) {
      if (distancia(cantos[0], cantos[k]) > 26) return img;
    }

    var fundo = cantos[0];
    var TOLERANCIA = 42;
    var visitado = new Uint8Array(w * h);
    var pilha = [];

    for (var x = 0; x < w; x++) {
      pilha.push(x);
      pilha.push((h - 1) * w + x);
    }
    for (var y = 0; y < h; y++) {
      pilha.push(y * w);
      pilha.push(y * w + w - 1);
    }

    var removidos = 0;
    while (pilha.length) {
      var p = pilha.pop();
      if (p < 0 || p >= w * h || visitado[p]) continue;
      visitado[p] = 1;
      var i = p * 4;
      if (distancia(cor(i), fundo) > TOLERANCIA) continue;
      d[i + 3] = 0;
      removidos++;
      var px = p % w;
      if (px > 0) pilha.push(p - 1);
      if (px < w - 1) pilha.push(p + 1);
      pilha.push(p - w);
      pilha.push(p + w);
    }

    // se quase tudo sumiu, a imagem era um fundo liso: melhor deixar como estava
    if (removidos > w * h * 0.96) return img;
    ctx.putImageData(quadro, 0, 0);
    return tela;
  }

  /* ---------- tinta que aparece ----------
     Arte escura em caneca preta não se vê. Na produção o impressor troca a
     tinta para branco nesse caso. Aqui é igual: a forma da arte não muda,
     só a cor da tinta, e só quando quase tudo ficaria invisível. */
  function luz(r, g, b) { return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; }

  function ajustarTinta(fonte, cor) {
    var clara = cor === 'branca';
    var luzDoCorpo = clara ? 0.93 : 0.08;
    var w = fonte.naturalWidth || fonte.width;
    var h = fonte.naturalHeight || fonte.height;
    if (!w || !h) return { arte: fonte, trocou: false };

    var tela = document.createElement('canvas');
    tela.width = w;
    tela.height = h;
    var ctx = tela.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(fonte, 0, 0);

    var quadro;
    try { quadro = ctx.getImageData(0, 0, w, h); } catch (e) { return { arte: fonte, trocou: false }; }
    var d = quadro.data;

    var opacos = 0, apagados = 0;
    for (var i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 40) continue;
      opacos++;
      if (Math.abs(luz(d[i], d[i + 1], d[i + 2]) - luzDoCorpo) < 0.11) apagados++;
    }
    if (!opacos || apagados / opacos < 0.65) return { arte: fonte, trocou: false };

    // uma cor de tinta só, como na serigrafia: a forma fica, a cor muda
    var tinta = clara ? [24, 22, 27] : [241, 238, 230];
    for (var j = 0; j < d.length; j += 4) {
      if (d[j + 3] < 8) continue;
      d[j] = tinta[0];
      d[j + 1] = tinta[1];
      d[j + 2] = tinta[2];
    }
    ctx.putImageData(quadro, 0, 0);
    return { arte: tela, trocou: true };
  }

  /* ---------- a textura: as artes do cliente, como vieram ---------- */
  function pintarTextura(ctx, cor, frente, verso) {
    var avisos = [];
    var c = CORES[cor] || CORES.preta;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = c.base;
    ctx.fillRect(0, 0, LARG, ALT);

    // grão fino: alumínio pintado não é liso
    ctx.globalAlpha = 0.045;
    for (var i = 0; i < 1200; i++) {
      ctx.fillStyle = i % 2 ? '#FFFFFF' : '#000000';
      ctx.fillRect(Math.random() * LARG, Math.random() * ALT, 2, 2);
    }
    ctx.globalAlpha = 1;

    // área de impressão de cada lado, com folga para alça e frisos
    [[frente, 512, 'da frente'], [verso, 1536, 'do verso']].forEach(function (par) {
      var limpa = removerFundo(par[0]);
      var ajuste = ajustarTinta(limpa, cor);
      var arte = ajuste.arte;
      var centro = par[1];
      if (ajuste.trocou) avisos.push(par[2]);
      if (!arte) return;
      var escala = Math.min(820 / arte.width, 660 / arte.height);
      var w = arte.width * escala;
      var h = arte.height * escala;
      ctx.drawImage(arte, centro - w / 2, ALT / 2 - h / 2, w, h);
    });
    return avisos;
  }

  function renderizarLado(ctx3d, angulo, largura, altura) {
    var r = ctx3d.renderer;
    r.setSize(largura, altura, false);
    ctx3d.camera.aspect = largura / altura;
    ctx3d.camera.updateProjectionMatrix();
    ctx3d.grupo.rotation.y = angulo;
    r.render(ctx3d.palco, ctx3d.camera);
    return r.domElement.toDataURL('image/png');
  }

  /* ---------- a folha de amostra ---------- */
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

  function montarFolha(cor, lados, marca, padrao) {
    var folha = document.createElement('canvas');
    folha.width = FOLHA_L;
    folha.height = FOLHA_A;
    var f = folha.getContext('2d');
    var tinta = '#17161A';

    f.fillStyle = '#EDEAE4';
    f.fillRect(0, 0, FOLHA_L, FOLHA_A);
    if (padrao) {
      f.save();
      f.globalAlpha = 0.07;
      f.filter = 'grayscale(1) invert(1)';
      var pat = f.createPattern(padrao, 'repeat');
      if (pat && pat.setTransform && window.DOMMatrix) {
        pat.setTransform(new DOMMatrix([0.5, 0, 0, 0.5, 0, 0]));
      }
      f.fillStyle = pat || '#EDEAE4';
      f.fillRect(0, 0, FOLHA_L, FOLHA_A);
      f.restore();
    }

    f.fillStyle = tinta;
    f.textAlign = 'left';
    f.font = '400 76px "League Gothic", "Arial Narrow", sans-serif';
    f.fillText('400 ML', 70, 112);
    f.font = '700 26px Archivo, system-ui, sans-serif';
    f.fillText((CORES[cor] || CORES.preta).nome.toUpperCase(), 72, 150);

    if (marca) {
      var lw = 280, lh = marca.naturalHeight * (lw / marca.naturalWidth);
      f.drawImage(marca, FOLHA_L - lw - 70, 58, lw, lh);
    }

    f.textAlign = 'center';
    f.font = '400 86px "League Gothic", "Arial Narrow", sans-serif';
    f.fillText('AMOSTRA VIRTUAL', FOLHA_L / 2, 258);

    var larguraLado = 520, alturaLado = 684;
    f.font = '700 34px Archivo, system-ui, sans-serif';
    f.fillText('FRENTE', 40 + larguraLado / 2, 320);
    f.fillText('VERSO', FOLHA_L - 40 - larguraLado / 2, 320);
    f.drawImage(lados[0], 40, 340, larguraLado, alturaLado);
    f.drawImage(lados[1], FOLHA_L - larguraLado - 40, 340, larguraLado, alturaLado);

    var y = 1080;
    f.fillStyle = '#A509FA';
    f.fillRect(120, y, FOLHA_L - 240, 74);
    f.fillStyle = '#FFFFFF';
    f.font = '400 62px "League Gothic", "Arial Narrow", sans-serif';
    f.fillText('O QUE VERIFICAR NA ARTE?', FOLHA_L / 2, y + 57);

    f.textAlign = 'left';
    f.fillStyle = tinta;
    var ly = y + 150;
    ly = escreverParagrafo(f, 'ORTOGRAFIA: ', 'confira nomes e datas. Toda digitação pode ter erro;', 120, ly, FOLHA_L - 240);
    ly = escreverParagrafo(f, 'CORES: ', 'podem variar até 15% entre a tela e a impressão;', 120, ly, FOLHA_L - 240);
    ly = escreverParagrafo(f, 'POSIÇÃO: ', 'veja se a arte está do tamanho e no lugar que você quer;', 120, ly, FOLHA_L - 240);
    escreverParagrafo(f, 'APROVAÇÃO: ', 'estando tudo certo, responda no WhatsApp "layout 100% aprovado".', 120, ly, FOLHA_L - 240);

    f.font = '400 24px Archivo, system-ui, sans-serif';
    f.fillStyle = '#58535E';
    f.fillText('Avanti Personalizados · amostra gerada no site, sem compromisso', 120, FOLHA_A - 58);

    return folha.toDataURL('image/jpeg', 0.92);
  }

  var marcaCache = null;
  var padraoCache = null;

  function extras() {
    var tarefas = [];
    if (!marcaCache) {
      tarefas.push(carregarImagem('img/logo-alt.png').then(function (i) { marcaCache = i; }).catch(function () {}));
    }
    if (!padraoCache) {
      tarefas.push(carregarImagem('img/fundo.jpg').then(function (i) { padraoCache = i; }).catch(function () {}));
    }
    return Promise.all(tarefas);
  }

  window.AVANTI_AMOSTRA = {
    disponivel: temWebGL,
    montar: function (opcoes) {
      var cor = (opcoes && opcoes.cor) === 'branca' ? 'branca' : 'preta';
      return preparar().then(function (ctx3d) {
        return Promise.all([
          carregarImagem(opcoes.frente),
          carregarImagem(opcoes.verso),
          extras()
        ]).then(function (itens) {
          var avisos = pintarTextura(ctx3d.ctx, cor, itens[0], itens[1]);
          ctx3d.textura.needsUpdate = true;
          ctx3d.matMetal.color.setHex(CORES[cor].metal);

          return Promise.all([
            carregarImagem(renderizarLado(ctx3d, 0, 760, 1000)),
            carregarImagem(renderizarLado(ctx3d, Math.PI, 760, 1000))
          ]).then(function (lados) {
            return { imagem: montarFolha(cor, lados, marcaCache, padraoCache), tintaTrocada: avisos };
          });
        });
      });
    }
  };
})();
