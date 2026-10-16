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

    var CORES = {
      preta: { corpo: 0x1b1a1f, tinta: '#F1EEE6', fundo: '#1B1A1F', metal: 0x2a2830 },
      branca: { corpo: 0xf1eee6, tinta: '#17161A', fundo: '#F1EEE6', metal: 0xd9d4c7 }
    };
    var cor = 'preta';

    /* ---------- a arte impressa, desenhada na hora ---------- */
    var tela = document.createElement('canvas');
    tela.width = 1024;
    tela.height = 512;
    var ctx = tela.getContext('2d');
    var textura = new THREE.CanvasTexture(tela);
    textura.anisotropy = 4;
    if ('colorSpace' in textura) textura.colorSpace = THREE.SRGBColorSpace;

    function desenharArte() {
      var c = CORES[cor];
      ctx.fillStyle = c.fundo;
      ctx.fillRect(0, 0, tela.width, tela.height);

      // duas faces iguais, como a impressão dá a volta na caneca de verdade
      for (var face = 0; face < 2; face++) {
        var ox = face * 512;
        ctx.save();
        ctx.translate(ox, 0);
        ctx.textAlign = 'center';
        ctx.fillStyle = c.tinta;

        ctx.font = '400 112px "League Gothic", "Arial Narrow", sans-serif';
        ctx.fillText('TER', 256, 150);
        ctx.fillText('CEI', 256, 248);
        ctx.fillText('RÃO', 256, 346);

        ctx.font = '400 104px "League Gothic", "Arial Narrow", sans-serif';
        ctx.fillText('2026', 410, 248);

        // régua fina, como o filete dos cartazes
        ctx.fillRect(140, 378, 232, 4);

        ctx.font = '700 30px Archivo, system-ui, sans-serif';
        ctx.fillText('SUA TURMA AQUI', 256, 424);
        ctx.restore();
      }
      textura.needsUpdate = true;
    }

    // a letra de cartaz só existe depois que a fonte carrega
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(desenharArte);
    }
    desenharArte();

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
       Medida pelas fotos: copo alto de alumínio que ABRE para cima,
       lábio saliente na boca, frisos no terço de baixo e alça de chapa
       retangular presa por dois rebites. */
    var grupo = new THREE.Group();
    cena.add(grupo);

    var matCorpo = new THREE.MeshStandardMaterial({ map: textura, roughness: 0.42, metalness: 0.22 });
    var matMetal = new THREE.MeshStandardMaterial({ color: CORES[cor].metal, roughness: 0.34, metalness: 0.6 });
    var matTampa = new THREE.MeshStandardMaterial({ color: 0x15141a, roughness: 0.8, metalness: 0.08 });

    function p(x, y) { return new THREE.Vector2(x, y); }

    // base: fundo, curva e os três frisos
    var perfilBase = [
      p(0.00, -1.36), p(0.46, -1.36), p(0.56, -1.31), p(0.60, -1.22),
      p(0.655, -1.15), p(0.60, -1.08),
      p(0.665, -1.00), p(0.61, -0.93),
      p(0.675, -0.85), p(0.63, -0.78)
    ];
    // corpo: abre para cima, é onde a arte é impressa
    var perfilCorpo = [p(0.63, -0.78), p(0.675, -0.40), p(0.72, 0.15), p(0.765, 0.70), p(0.80, 1.02)];
    // lábio da boca, saliente
    var perfilLabio = [p(0.80, 1.02), p(0.865, 1.08), p(0.875, 1.16), p(0.845, 1.19), p(0.80, 1.15)];

    grupo.add(new THREE.Mesh(new THREE.LatheGeometry(perfilBase, 80), matMetal));
    grupo.add(new THREE.Mesh(new THREE.LatheGeometry(perfilCorpo, 80), matCorpo));
    grupo.add(new THREE.Mesh(new THREE.LatheGeometry(perfilLabio, 80), matMetal));

    // tampa preta encaixada na boca, como na caneca escura das fotos
    // tampa levemente abaulada, encaixada por dentro do lábio
    var perfilTampa = [p(0.00, 1.13), p(0.42, 1.12), p(0.68, 1.08), p(0.78, 1.04), p(0.79, 0.99)];
    var tampa = new THREE.Mesh(new THREE.LatheGeometry(perfilTampa, 64), matTampa);
    grupo.add(tampa);

    // alça: chapa retangular vazada, no plano que contém o eixo da caneca
    function chapa(larg, alt, raio) {
      var f = new THREE.Shape();
      f.moveTo(raio, 0);
      f.lineTo(larg - raio, 0);
      f.quadraticCurveTo(larg, 0, larg, raio);
      f.lineTo(larg, alt - raio);
      f.quadraticCurveTo(larg, alt, larg - raio, alt);
      f.lineTo(raio, alt);
      f.quadraticCurveTo(0, alt, 0, alt - raio);
      f.lineTo(0, raio);
      f.quadraticCurveTo(0, 0, raio, 0);
      return f;
    }
    var forma = chapa(0.54, 1.12, 0.16);
    var vazio = chapa(0.34, 0.86, 0.12);
    var buraco = new THREE.Path(vazio.getPoints(40).map(function (v) {
      return new THREE.Vector2(v.x + 0.13, v.y + 0.13);
    }));
    forma.holes.push(buraco);
    var alca = new THREE.Mesh(new THREE.ExtrudeGeometry(forma, {
      depth: 0.07, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012,
      bevelSegments: 2, curveSegments: 14
    }), matMetal);
    alca.position.set(0.60, -0.36, -0.035);
    grupo.add(alca);

    // os dois rebites que prendem a alça
    var rebiteGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.06, 20);
    [0.60, -0.26].forEach(function (y) {
      var rebite = new THREE.Mesh(rebiteGeo, matMetal);
      rebite.rotation.z = Math.PI / 2;
      rebite.position.set(0.70, y, 0);
      grupo.add(rebite);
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
      new THREE.PlaneGeometry(2.9, 1.5),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sombraTela), transparent: true, depthWrite: false })
    );
    sombra.rotation.x = -Math.PI / 2;
    sombra.position.y = -1.37;
    grupo.add(sombra);

    // a caneca real é esguia: mais alta do que larga
    grupo.scale.set(0.95, 1.12, 0.95);
    grupo.rotation.y = -0.45;
    grupo.rotation.x = 0.05;

    function aplicarCor() {
      matCorpo.needsUpdate = true;
      matMetal.color.setHex(CORES[cor].metal);
      desenharArte();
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
