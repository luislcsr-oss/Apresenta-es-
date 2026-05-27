# Iceberg Digital

Experiência 3D cinematográfica com scroll narrativo, construída com Vite + Three.js e pronta para publicação no GitHub Pages.

## O que foi incluído

- Estrutura `src`, `public` e `assets`.
- Cinco cenas narrativas: superfície do oceano, ponta do iceberg, mergulho, estruturas de IA submersas e núcleo profundo digital.
- Modelos `.glb` carregados com `GLTFLoader`.
- Luzes cinematográficas, fog, partículas e pós-processamento leve com bloom.
- Fallback mobile: menos partículas, DPR reduzido, antialias/post-processing mais leves e fallback textual quando WebGL não existe.
- GitHub Action para deploy automático no GitHub Pages.

## Rodar localmente

```bash
npm install
npm run dev
```

Abra o endereço mostrado pelo Vite, normalmente `http://localhost:5173`.

## Build de produção

```bash
npm run build
```

Os arquivos finais são gerados em `dist`.

Para pré-visualizar o build:

```bash
npm run preview
```

## Modelos 3D

Os arquivos `.glb` ficam em `assets/models` e são gerados localmente:

```bash
npm run generate:models
```

O script não usa serviços pagos, APIs pagas ou dependências fechadas.

## Deploy no GitHub Pages

1. Envie o projeto para um repositório no GitHub.
2. No GitHub, acesse `Settings > Pages`.
3. Em `Build and deployment`, escolha `GitHub Actions`.
4. Faça push na branch `main` ou `master`.
5. A Action `.github/workflows/deploy.yml` instala dependências, roda `npm run build` e publica a pasta `dist`.

## Scripts

- `npm install`: instala Vite e Three.js e garante a geração inicial dos modelos.
- `npm run dev`: inicia o servidor local de desenvolvimento.
- `npm run build`: regenera modelos e cria o build final.
- `npm run preview`: serve localmente o build gerado.
- `npm run generate:models`: recria os arquivos `.glb`.
