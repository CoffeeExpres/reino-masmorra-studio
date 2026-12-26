# Reino & Masmorra Studio (Fases 1 e 2, parcial)
Executar: `npm install && npm start` e abrir o endereço exibido. Testar: `npm test`.
Publicar: envie para o ramo `main` e, em Settings > Pages, escolha "GitHub Actions".

Arquitetura: `types` (modelo), `math` (geometria), `project` (persistência e histórico), `render` (desenho), `main` (edição e interface).

Uso: Adicionar bloco/token cria o objeto no ponto clicado; Selecionar arrasta; roda ou pinça dá zoom; dois dedos movem a câmera.

## Pronto
Câmera, zoom, grid quadrado/hexagonal, 3 camadas, seleção, mover/rotacionar/redimensionar por campos, duplicar, excluir, desfazer/refazer, salvar no navegador, JSON.

## Ainda não implementado
Árvores, terrenos, materiais das casas (salas e tokens são provisórios), chunks e cache, alças de rotação/escala no mapa, reordenar camadas, edição avançada de tokens, fases 2 a 6. Referências visuais para a fase 2: telhados com volume, copas em camadas, relevo sombreado.
