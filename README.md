# Loto Inteligente — versão inicial

Aplicativo PWA responsivo para análise estatística e organização de dados de Mega-Sena e Lotofácil.

## Como executar
1. Extraia o ZIP.
2. Sirva a pasta por um servidor HTTP local (por exemplo, `python -m http.server 8000`).
3. Abra `http://localhost:8000` no navegador.

Para instalar como PWA, use HTTPS ou localhost e um navegador compatível.

## O que já funciona
- Navegação pelos módulos.
- Cadastro manual de concursos.
- Importação CSV simples.
- Estatísticas de frequência e atraso sobre dados cadastrados.
- Geração de combinações com limite de orçamento.
- Cálculo de combinações completas.
- Comparação exploratória de jogos com concursos cadastrados.
- Conferência manual.
- Simulador de divisão de cotas.
- Registro financeiro.
- Backup e restauração JSON.
- Persistência local via localStorage.

## Limitações desta entrega
Esta é a primeira base funcional local, não uma implantação de produção:
- Não há ainda autenticação nem sincronização em nuvem.
- A integração automática com a Caixa não está configurada.
- Preços de referência são editáveis e devem ser conferidos nos canais oficiais.
- O backtest atual é exploratório; não é uma simulação preditiva sem vazamento temporal.
- Os dados ficam neste navegador/aparelho até configurar o backend.

## Próxima etapa técnica
Configurar Supabase (projeto, tabelas, autenticação, políticas RLS e variáveis de ambiente), em seguida desenvolver ingestão de resultados com validação e fonte identificada.
