---
version: 1
slug: "site-index-html"
primary_target: "site/index.html"
related_targets: []
---

# Surface brief: landing Avanti (site/index.html)

Mode: Persuade. Uma página; a única conversão é abrir o WhatsApp em "Faça seu orçamento".
Público: comissão de formatura, pais e professores, quase sempre no celular vindo de link compartilhado em grupo.
Prova disponível: fotos reais de turmas e produtos, posts do Instagram, CNPJ, NF, 50/50, seguro de carga, "desde 2018 · +6 mil clientes".
Pinado pelo usuário: redesign completo; clima rua/grafite autêntico; nunca bagunçado ou infantil, nunca corporativo ou frio; banner de grafite (img/fundo.jpg) presente; carrossel do Instagram mantido (sem o post-5); dois temas (claro e escuro) com seletor; garantias podem ser reescritas como promessas curtas com os mesmos fatos.
Aberto: og:image precisa de URL absoluta quando o domínio final existir; prazos e formas de pagamento seguem vazios no config.

## Direction contract

THESIS: A página é um muro de lambe-lambe colado em grade rígida; cada seção é um cartaz com um recado só. Recusa o template de SaaS escuro com rótulo pequeno, título, parágrafo e grade de cards iguais.

OWN-WORLD: Muro de concreto (noturno no tema escuro, de dia no claro) com cartazes em papel offset quase branco impressos em tinta preta, letra de tipo de madeira condensada (League Gothic) e texto em gótico de gráfica (Archivo). O padrão de grafite da Avanti entra como cartaz impresso. Roxo #A509FA só em ação (tira de orçamento, WhatsApp) e no escorrido do logo. Tarja preta de título igual em todo cartaz. Borda rasgada só onde cartaz sobrepõe cartaz. Etiqueta de tiragem com dados reais em cada foto.

STORY: O visitante entende que a Avanti faz personalizados de terceirão com a arte de graça, vê a mesma arte virar moletom, caneca e tirante, confere as turmas reais e as quatro garantias por escrito, e toca na tira roxa para pedir orçamento no WhatsApp.

FIRST VIEWPORT: Desktop: muro em 12 colunas. Cartaz do banner de grafite ocupando ~7 colunas e quase a altura toda à esquerda; cartaz de oferta em papel sobrepondo pela direita (~6 colunas) com o h1 em League Gothic enorme, uma frase de apoio e a tira roxa "Faça seu orçamento" colada levemente torta logo abaixo, com a nota "você só paga depois de aprovar"; tira preta estreita colada na base com "Arte grátis · Mínimo de 10 unidades · Envio para todo o Brasil" e "Desde 2018 · +6 mil clientes". Celular: banner em faixa no topo, cartaz de oferta colado por cima com a tira roxa acima da dobra.

FORM: Parede de Lambe-Lambe, candidato 4 da lista ordenada por ressonância; seed key 84015205. Interação-assinatura: controle Moletom/Caneca/Tirante que aproxima a mesma arte da arara na foto real. Movimento: sem revelação de cartazes na rolagem (removida depois de deixar metade da página preta num navegador real; nenhum conteúdo pode depender de animação para aparecer). A seção da caneca 3D saiu da página: o modelo virou o motor da amostra, acionado por um chat em ícone flutuante. O visitante manda a arte da frente e a do verso, escolhe a cor e recebe a folha 1200x1600 para baixar. Tudo no navegador, sem IA e sem servidor: a arte é aplicada como textura, nunca redesenhada, porque é nessa imagem que o cliente aprova o layout. Momento autoral: o banner da abertura é um muro pintável em WebGL (three.js), onde o visitante passa o spray com cursor ou dedo e a arte acende no rastro, secando depois; sem interação uma lata pinta sozinha a cada 6,5s. Reserva: passada de spray em CSS (7s) sem WebGL, e arte estática com reduced-motion. Sempre decorativo e por tempo, nunca por rolagem. O resto do movimento é pequeno e nunca esconde conteúdo: a tira roxa endireitando no hover, o zoom do kit e o carrossel do Instagram.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
