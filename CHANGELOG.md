# Changelog

## Não lançado — Timeline Export 0.1.1
- Mostra miniatura, nome e estado da fotografia do capítulo selecionado. Bloqueia o início de PNG e ZIP enquanto a importação estiver pendente, preservando a captura de exportações já em andamento.

## Não lançado — Timeline Export raster pilot
- PNG de quadro atual e ZIP de 48 quadros em tempo fixo, horizontal/vertical, reaproveitando composição e atmosfera. Sem MP4, áudio, upload, dependências ou novo efeito de catálogo.

## Não lançado — Timeline Atmosphere pilot
- Neve/névoa e poeira/luz quente opcionais sincronizadas com o mesmo relógio do Timeline via renderer existente, com fallback, pausa, movimento reduzido e descarte. Sem novo shader, scheduler, dependência ou efeito de catálogo.

## Não lançado — Timeline Photo pilot
- Importação local de fotografia por capítulo, com orçamento de canvas, descarte de resultados obsoletos, substituição/restauração de ilustração e pausa explícita. Sem upload, exportação, dependência ou novo efeito de catálogo.

## Não lançado — Timeline Visual pilot
- Adaptador experimental de relógio e ciclo de vida no navegador, play explícito, pause fora da tela, modo manual e movimento reduzido; estúdio demonstrativo com cinco capítulos e ilustrações geométricas originais. Sem alteração do núcleo ou dos 23 efeitos, sem exportação visual.

## Não lançado — Timeline core experimental
- Núcleo puro de capítulos, trilhas numéricas e keyframes sincronizados, seek, player com relógio explícito, pausa, loop opcional e valores estáticos de movimento reduzido. Export experimental, sem integração visual ou alteração dos 23 efeitos.

## Não lançado — Adaptive sampling
- Amostra quadros lentos acima de 250 ms, reinicia janelas em descontinuidades e mudanças de alvo, restaura escala manual imediatamente e protege o relógio contra deltas não finitos. Limites gráficos mantidos; desempenho físico ainda não homologado.

## Não lançado — Motion UI lifecycle
- Corrige pausa manual/foco/hover, clones inertes, movimento reduzido, descarte e remontagem em marquee e rotator. Testes de ciclo de vida com APIs simuladas; aprovação em navegador permanece pendente.

## Não lançado — Quality 1.0
- Corrige metadados do lockfile para a versão 1.4.0 sem mudar dependências resolvidas.
- Referência de instalação por SHA histórico existente, sem afirmar tag ou release homologada.
- Valida paridade do catálogo/índice e conteúdo distribuível; CI de PR sem etapa de publicação. Homologação visual, segurança e desempenho por efeito permanecem pendentes.

## 1.4.0
- **Globo realista** (`motion-globe-earth`, `lib/globe.js`, export `vn-motion/globe`): a Terra com imagens reais da NASA (cor, luzes noturnas e máscara de água para o reflexo do sol), nuvens procedurais, atmosfera na borda, pontos pulsantes e rotas em arco que se desenham com uma luz percorrendo. A câmera voa do Atlântico até a região de foco conforme a rolagem. `setActive(id)` destaca um ponto e suas rotas, e `project(id)` dá a posição na tela para um balão. Opção `endDistance` (1,6 a 4, padrão 2,32) aproxima o enquadramento final para separar cidades vizinhas. Opção `vehicles` (`[{path:['a','b','c'],duration}]`): caminhões vistos de cima andam pelas rotas e giram conforme a direção do caminho. As texturas ficam em `textures/` (export `vn-motion/textures/*`), com créditos em `textures/CREDITS.md`.
- **Faixa infinita** (`motion-ui-marquee`, `lib/marquee.js`): logos ou palavras rolando sem fim. Pausa com o mouse em cima, com foco, fora da tela e com movimento reduzido.
- **Palavra que troca** (`motion-ui-word-rotator`, `lib/word-rotator.js`): troca de palavra no título com Web Animations. O leitor de tela ouve a frase completa uma vez.
- Padrões estudados nas referências (globo com escritórios, faixa de logos e palavra rotativa) e reimplementados do zero. Nenhum código, modelo ou imagem dessas páginas foi copiado.

## 1.3.0
- Atmosfera fotográfica (`motion-photo-atmosphere`, `lib/atmosphere.js`, export `vn-motion/atmosphere`): neve em até seis camadas de profundidade com vento e desfoque nos flocos próximos, neblina no vale, ou poeira ao sol com véu quente, desenhadas num canvas transparente sobre uma foto real. No celular usa 4 camadas, 0,6 MP e cerca de 30 fps.
- Aplicada na prévia de um site de transporte (hero e seção de rotas). Aprovação visual pendente.
- README reescrito como apresentação de portfólio, com capturas do estúdio e dos efeitos. Removidos dos arquivos atuais os nomes de clientes e o registro de experimentos.

## 1.2.0
- Repositório reorganizado como biblioteca: código em `lib/`, estúdio de demonstração em `src/`.
- `package.json` com `exports` (`vn-motion/cinematic`, `vn-motion/dissolve`, `vn-motion/photo-sequence`, `vn-motion/ui`, `vn-motion/ui.css`, `vn-motion/three`) para instalar via `npm i github:Joaovsr98/vn-motion#v1.2.0`.
- GSAP e Lenis passam a ser dependências só do estúdio. Quem instala a biblioteca recebe apenas `three`.
- Removidas cópias duplicadas (`src/cinematic.js`, `public/AGENTS.md`, `public/integration.md`).
- O registro de experimentos com sites de clientes saiu do repositório.
- O protótipo Design Lab 01 foi preservado em `labs/design-lab-01/`.
- Links do catálogo e do `llms.txt` apontam para a branch `main`.

## 1.1.0
- Cinematic Dissolve: transição entre duas fotos em GLSL com máscara suave de ruído, mistura em luz linear e câmera independente.

## 1.0.1
- Sequência fotográfica (`motion-photo-sequence`), com rolagem e reprodução contínua automática.
- Registrado o retorno de revisão: a carreta geométrica foi considerada fraca para uma marca de transporte realista. Preferir fotos reais com texto legível separado.

## 1.0.0
- Catálogo pensado para agentes (AI-first) com três cenas cinematográficas em WebGL nativo: Kart Chase, Truck Logistics e Globe Routes.
- Módulo distribuível separado do bundle do Vite, com teste de paridade.

## 0.7.0
- Enquadramento responsivo contain/cover, zoom de 0,5 a 2,5, deslocamento X/Y e cinco modos de animação para foto e vídeo.
- Lenis desligado em telas de toque, PMREM criado sob demanda, renderização estática quando nada muda e vídeo pausado fora da tela.

## 0.6.1
- Corrige fotos invertidas: leitura do EXIF, CanvasTexture com flipY explícito, limite de 2048 px.

## 0.6.0
- VN Motion UI: oito efeitos em CSS, SVG e Canvas 2D (onda, campo interativo, desenho, morph, vidro, galeria com encaixe, tipografia e botão magnético), com exportação independente.

## 0.5.0
- Controles de desempenho, áudio sintetizado opcional, vídeo e exportação em ZIP de projeto reutilizável.

## 0.2.0
- Motor com GLSL, modelo GLTF original, fotos locais e auditoria.
