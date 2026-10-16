/* =========================================================
   AVANTI — caneca que o visitante gira (WebGL, three.js r160)

   Uma caneca térmica montada em 3D, com a arte impressa dando
   a volta no corpo. Arraste (ou use as setas do teclado) para
   girar. Dá para trocar a cor entre preta e branca.

   É demonstração, não conteúdo: sem WebGL, sem a biblioteca ou
   com "reduzir movimento", fica a foto real da caneca que já
   está no HTML. A arte impressa é um exemplo ("sua turma
   aqui"), nunca uma turma inventada.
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

    /* ---------- a impressão: recorte das fotos reais ----------
       Cada cor usa a foto de uma caneca que a Avanti produziu. O recorte
       pega só a área impressa; a cor de fundo é amostrada da própria foto,
       para a emenda com o resto do corpo não aparecer. */
    var FOTOS = {
      preta: {
        src: 'img/caneca3.jpg',
        corte: [0.36, 0.33, 0.32, 0.30],   // x, y, largura, altura (0 a 1)
        amostra: [0.42, 0.66],             // ponto do corpo usado como cor de base
        metal: 0x1d1c21,
        etiqueta: 'Terceirão 2026'
      },
      branca: {
        src: 'img/caneca2.jpg',
        corte: [0.44, 0.33, 0.26, 0.26],
        amostra: [0.50, 0.62],
        metal: 0xe4ded2,
        etiqueta: 'Formandos 311 · Terceirão 2026'
      }
    };
    var cor = 'preta';
    var imagens = {};

    var tela = document.createElement('canvas');
    tela.width = 1024;
    tela.height = 512;
    var ctx = tela.getContext('2d');
    var textura = new THREE.CanvasTexture(tela);
    textura.anisotropy = 4;
    if ('colorSpace' in textura) textura.colorSpace = THREE.SRGBColorSpace;

    var leitor = document.createElement('canvas');
    leitor.width = leitor.height = 1;
    var lctx = leitor.getContext('2d', { willReadFrequently: true });

    function corDoPonto(img, ponto) {
      try {
        lctx.clearRect(0, 0, 1, 1);
        lctx.drawImage(img, img.width * ponto[0], img.height * ponto[1], 1, 1, 0, 0, 1, 1);
        var d = lctx.getImageData(0, 0, 1, 1).data;
        return 'rgb(' + d[0] + ',' + d[1] + ',' + d[2] + ')';
      } catch (e) {
        return cor === 'preta' ? '#1B1A1F' : '#F1EEE6';
      }
    }

    function desenharArte() {
      var f = FOTOS[cor];
      var img = imagens[cor];
      ctx.fillStyle = img ? corDoPonto(img, f.amostra) : (cor === 'preta' ? '#1B1A1F' : '#F1EEE6');
      ctx.fillRect(0, 0, tela.width, tela.height);

      if (img) {
        var sx = img.width * f.corte[0];
        var sy = img.height * f.corte[1];
        var sw = img.width * f.corte[2];
        var sh = img.height * f.corte[3];
        // duas faces, como a impressão que dá a volta na caneca
        var painel = 512;
        var alvoH = tela.height * 0.66;
        var alvoW = alvoH * (sw / sh);
        if (alvoW > painel * 0.82) { alvoW = painel * 0.82; alvoH = alvoW * (sh / sw); }

        // o recorte entra com as bordas esfumadas: sem isso a emenda vira
        // um retângulo mais claro no meio do corpo
        var selo = document.createElement('canvas');
        selo.width = Math.round(alvoW);
        selo.height = Math.round(alvoH);
        var s = selo.getContext('2d');
        s.drawImage(img, sx, sy, sw, sh, 0, 0, selo.width, selo.height);
        s.globalCompositeOperation = 'destination-out';
        var pena = Math.round(Math.min(selo.width, selo.height) * 0.16);
        function apagarBorda(x0, y0, x1, y1, rx, ry, rw, rh) {
          var g = s.createLinearGradient(x0, y0, x1, y1);
          g.addColorStop(0, 'rgba(0,0,0,1)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          s.fillStyle = g;
          s.fillRect(rx, ry, rw, rh);
        }
        apagarBorda(0, 0, pena, 0, 0, 0, pena, selo.height);
        apagarBorda(selo.width, 0, selo.width - pena, 0, selo.width - pena, 0, pena, selo.height);
        apagarBorda(0, 0, 0, pena, 0, 0, selo.width, pena);
        apagarBorda(0, selo.height, 0, selo.height - pena, 0, selo.height - pena, selo.width, pena);

        // duas faces, como a impressão que dá a volta na caneca
        for (var face = 0; face < 2; face++) {
          ctx.drawImage(selo, face * painel + (painel - alvoW) / 2, (tela.height - alvoH) / 2);
        }
      }
      textura.needsUpdate = true;
    }

    function carregarFoto(nome) {
      if (imagens[nome]) { desenharArte(); return; }
      var img = new Image();
      img.onload = function () { imagens[nome] = img; desenharArte(); };
      img.onerror = function () { console.warn('[Avanti] foto da caneca nao carregou:', nome); };
      img.src = FOTOS[nome].src;
    }
    desenharArte();
    carregarFoto('preta');

    /* ---------- cena ---------- */
    var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(largura, altura, false);
    renderer.domElement.className = 'caneca3d__tela';
    renderer.domElement.setAttribute('aria-hidden', 'true');

    var cena = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(30, largura / altura, 0.1, 50);
    camera.position.set(0, 0.18, 6.1);

    cena.add(new THREE.AmbientLight(0xffffff, 1.1));
    var principal = new THREE.DirectionalLight(0xffffff, 2.3);
    principal.position.set(2.5, 3.5, 4);
    cena.add(principal);
    var contorno = new THREE.DirectionalLight(0xc9a6ff, 1.5); // leve roxo da marca na borda
    contorno.position.set(-3.5, 1.5, -2.5);
    cena.add(contorno);

    /* ---------- a caneca ----------
       Copo reto de alumínio, como o modelo da Avanti: parede quase vertical,
       lábio rolado na boca, base escalonada e alça de vareta redonda presa
       por dois discos, e boca aberta, sem nenhuma peça por cima. */
    var grupo = new THREE.Group();
    cena.add(grupo);

    var matCorpo = new THREE.MeshStandardMaterial({ map: textura, roughness: 0.62, metalness: 0.18 });
    var matMetal = new THREE.MeshStandardMaterial({ color: FOTOS[cor].metal, roughness: 0.55, metalness: 0.3 });

    function p(x, y) { return new THREE.Vector2(x, y); }

    // base: pé arredondado e dois degraus até a parede
    var perfilBase = [
      p(0.00, -1.32), p(0.34, -1.33), p(0.52, -1.28), p(0.62, -1.19),
      p(0.66, -1.10),
      p(0.71, -1.06), p(0.71, -0.99),
      p(0.76, -0.95), p(0.76, -0.88)
    ];
    // corpo: parede reta, com pouquíssima conicidade, é onde a arte é impressa
    var perfilCorpo = [p(0.76, -0.88), p(0.775, -0.30), p(0.79, 0.35), p(0.80, 0.98)];
    // lábio rolado da boca
    var perfilLabio = [
      p(0.80, 0.98), p(0.845, 1.00), p(0.865, 1.05), p(0.855, 1.10),
      p(0.80, 1.12), p(0.74, 1.10), p(0.735, 1.05), p(0.75, 1.01)
    ];

    grupo.add(new THREE.Mesh(new THREE.LatheGeometry(perfilBase, 80), matMetal));
    grupo.add(new THREE.Mesh(new THREE.LatheGeometry(perfilCorpo, 80), matCorpo));
    grupo.add(new THREE.Mesh(new THREE.LatheGeometry(perfilLabio, 80), matMetal));

    // alça de vareta: um D de cantos vivos, como o da foto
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

    // os dois discos que prendem a alça no corpo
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

    // sombra de contato, para a caneca pousar no papel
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
    grupo.rotation.y = -0.5;
    grupo.rotation.x = 0.05;

    function aplicarCor() {
      matCorpo.needsUpdate = true;
      matMetal.color.setHex(FOTOS[cor].metal);
      var etiqueta = document.querySelector('[data-caneca-etiqueta]');
      if (etiqueta) etiqueta.textContent = FOTOS[cor].etiqueta + ' · arte de uma turma atendida';
      carregarFoto(cor);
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
      palco.setPointerCapture && palco.setPointerCapture(e.pointerId);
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
    palco.setAttribute('aria-label', 'Caneca térmica personalizada em 3D. Use as setas para girar.');
    palco.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { giro -= 0.22; interagiu = relogio; e.preventDefault(); }
      if (e.key === 'ArrowRight') { giro += 0.22; interagiu = relogio; e.preventDefault(); }
    });

    /* ---------- botões de cor ---------- */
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
        velocidade *= 0.94;                       // inércia depois do arraste
        if (relogio - interagiu > 2.2) {
          velocidade += (0.0035 - velocidade) * 0.02; // volta a girar sozinha, devagar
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
