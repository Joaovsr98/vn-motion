# VN Motion

**Biblioteca de movimento da VN Bueno Digital.** Vinte e três efeitos originais (cenas cinematográficas, fotografia viva, 3D e microinterações) feitos para entrar em sites reais sem pesar no celular e sem esquecer a acessibilidade. Versão **1.4.0**.

![Estúdio do VN Motion](docs/screenshots/estudio.webp)

## Destaques

- **Controles previstos para produção:** os efeitos incluem mecanismos de `prefers-reduced-motion`, pausa fora da tela e em abas ocultas, fallback e descarte de recursos, conforme o módulo. A homologação por efeito permanece pendente.
- **Leve no celular:** orçamento de pixels, menos camadas e cerca de 30 quadros por segundo em telas pequenas.
- **Sem dependências nos efeitos nativos:** as cenas cinematográficas, a fotografia e a interface usam WebGL, CSS e SVG puros. Só o motor 3D usa Three.js.
- **Pensado para IA:** um catálogo em JSON, regras em `AGENTS.md` e um `llms.txt` deixam um agente de código escolher o efeito certo pelo ID e integrá-lo sem adivinhar.
- **Versionado:** instale fixando um commit existente (`npm i github:Joaovsr98/vn-motion#63d747a4cb1acfb8a267cd56430fa28a6e0cdf75`). Cada atualização exige novo SHA e validação no site consumidor.
- **Autoria:** efeitos próprios; dependências e texturas da NASA têm proveniência separada em `textures/CREDITS.md`. A revisão completa de licenças continua pendente.

### 3D e cinema

![Efeitos 3D e cinematográficos](docs/screenshots/efeitos-3d.webp)

### Interface

![Efeitos de interface](docs/screenshots/efeitos-ui.webp)

Os efeitos fotográficos (Atmosfera fotográfica, Cinematic Dissolve, Travessia fotográfica e Parallax fotográfico) trabalham sobre as fotos do próprio site, por isso não aparecem nas capturas.

## Documentação

- **Catálogo completo:** [`public/catalog.json`](public/catalog.json) (23 efeitos, com parâmetros, tags e status)
- **Regras para agentes:** [`AGENTS.md`](AGENTS.md)
- **Integração passo a passo:** [`docs/INTEGRATION.md`](docs/INTEGRATION.md)
- **Histórico de versões:** [`CHANGELOG.md`](CHANGELOG.md)

## Efeitos

### Cinema (WebGL nativo, sem dependências)

| ID | Efeito | O que faz | Tecnologia |
|---|---|---|---|
| `motion-kart-chase` | Kart Chase | Três karts em circuito, câmera traseira/aérea/frontal | Native WebGL |
| `motion-truck-logistics` | Truck Logistics | Carreta em estrada montanhosa com câmera cinematográfica | Native WebGL |
| `motion-globe-earth` | Globo realista | Terra com imagens da NASA, oceano com reflexo, nuvens, atmosfera, pontos e rotas animadas; câmera guiada pela rolagem | Three.js / WebGL |
| `motion-globe-route` | Globe Routes | Globo esquemático com conexões entre pontos sul-americanos | Native WebGL |

### Fotografia (fotos reais com movimento)

| ID | Efeito | O que faz | Tecnologia |
|---|---|---|---|
| `motion-photo-sequence` | Travessia fotográfica | Sequência fotográfica com zoom e pan contínuos, transições em loop, reprodução automática independente da rolagem. Não representa movimento físico independente dos veículos. | CSS transforms / native scroll |
| `motion-photo-atmosphere` | Atmosfera fotográfica | Neve em camadas com vento, neblina no vale ou poeira ao sol sobre uma foto real | WebGL / GLSL |
| `motion-cinematic-dissolve` | Cinematic Dissolve | Duas fotografias se fundem por uma máscara gradual com ruído de baixa frequência, leve deslocamento e mistura em luz linear. Câmera contínua nas duas texturas. Não simula movimento físico. | WebGL / GLSL |

### 3D (Three.js)

| ID | Efeito | O que faz | Tecnologia |
|---|---|---|---|
| `motion-orbit` | Órbita metálica | Anéis, objeto metálico e câmera orbital | Three.js / WebGL |
| `motion-particles` | Nebulosa | 2800 pontos e rotação tridimensional | Three.js / WebGL |
| `motion-terrain` | Terreno holográfico | Malha ondulada em tempo real | Three.js / WebGL |
| `motion-shader` | Aurora líquida | Ondas deformadas na GPU | Three.js / WebGL |
| `motion-model` | Prisma GLTF | Modelo original em rotação | Three.js / WebGL |
| `motion-photo` | Foto e vídeo cinematográficos | Zoom, pulsação, profundidade e revelação; enquadramento | Three.js / WebGL |

### Interface (CSS, SVG e Canvas, sem dependências)

| ID | Efeito | O que faz | Tecnologia |
|---|---|---|---|
| `motion-ui-wave` | Onda paramétrica | Linhas ondulantes | SVG |
| `motion-ui-field` | Campo interativo | Pontos reagem ao ponteiro | Canvas 2D |
| `motion-ui-draw` | Desenho progressivo | Traçado de SVG | SVG |
| `motion-ui-morph` | Transformação geométrica | Círculo em polígono | SVG |
| `motion-ui-glass` | Vidro em profundidade | Cartão inclina com ponteiro | CSS |
| `motion-ui-snap` | Galeria com encaixe | Carrossel horizontal | CSS |
| `motion-ui-type` | Tipografia cinética | Texto em movimento | CSS |
| `motion-ui-marquee` | Faixa infinita | Logos ou palavras rolando sem fim, com pausa no mouse | JS / CSS transforms |
| `motion-ui-word-rotator` | Palavra que troca | Uma palavra do título troca sozinha, acessível | Web Animations API |
| `motion-ui-button` | Botão magnético | Botão acompanha ponteiro | CSS |

Todos os rótulos de desempenho são estimativas, não medições em aparelho.

## Usar em um site

**Opção 1: instalar como dependência fixada em um commit (recomendado após validação).** O SHA abaixo é a referência histórica de código 1.4.0, não uma tag ou release homologada. O acesso privado ao GitHub deve estar autorizado no ambiente consumidor. Não colocar tokens em URLs ou arquivos versionados.

```bash
npm i github:Joaovsr98/vn-motion#63d747a4cb1acfb8a267cd56430fa28a6e0cdf75
```

```js
import {mountCinematic} from 'vn-motion/cinematic';
import {createDissolve} from 'vn-motion/dissolve';
import {mountAtmosphere} from 'vn-motion/atmosphere';
import {mountGlobe} from 'vn-motion/globe'; // exige three@0.169.0
import earthDay from 'vn-motion/textures/earth-day-2k.webp';
import {mountMarquee} from 'vn-motion/marquee';
import {mountWordRotator} from 'vn-motion/word-rotator';
import {mountPhotoSequence, mountAutoplaySequence} from 'vn-motion/photo-sequence';
import {mountEffect} from 'vn-motion/ui';
import 'vn-motion/ui.css';
import {MotionEngine} from 'vn-motion/three'; // exige three@0.169.0
```

**Opção 2: copiar o módulo.** Copie o arquivo de `lib/` para o projeto e registre no topo a versão de origem (por exemplo, `// VN Motion 1.2.0, lib/dissolve.js`).

Os módulos de `lib/cinematic.js`, `lib/dissolve.js`, `lib/atmosphere.js`, `lib/photo-sequence.js` e `lib/ui.js` não têm dependências. Os efeitos 3D (`lib/three/`) usam Three.js 0.169.0 e o modelo em `public/models/`.

## Estrutura

```
lib/                 código da biblioteca (é o que os sites importam)
textures/            imagens da Terra (NASA, domínio público) usadas pelo globo
  cinematic.js       cenas em WebGL nativo: kart, truck, globe
  dissolve.js        transição entre duas fotos em GLSL
  atmosphere.js      neve, neblina e poeira sobre fotos reais
  globe.js           Terra realista com pontos e rotas (Three.js)
  marquee.js         faixa infinita
  word-rotator.js    palavra que troca no título
  photo-sequence.js  sequência fotográfica por rolagem ou automática
  ui.js, ui.css      oito efeitos de interface
  three/             motor Three.js: órbita, partículas, terreno, shader, GLTF, foto e vídeo
public/              catálogo, índice de animações e modelo 3D servidos pelo estúdio
src/                 estúdio de demonstração (não é importado pelos sites)
tests/               testes com node --test
docs/                integração e capturas
labs/design-lab-01/  protótipo de design system que deu origem ao projeto
```

## Desenvolver

Requer Node 22.

```bash
npm ci
npm run dev     # estúdio local
npm run check   # auditoria, testes e build
```

## Regras

- Não copiar código, fontes, imagens ou vídeos de terceiros.
- Implementar em branch e validar em aparelho real antes de produção.
- Ao criar um efeito, atualizar o catálogo, o índice de animações e os testes. Registrar aprovação do dono só quando ela for explícita.
