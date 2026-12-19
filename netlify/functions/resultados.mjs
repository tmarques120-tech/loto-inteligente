const LOTERIAS = {
  mega: 'megasena',
  loto: 'lotofacil'
};

export default async function handler(request) {
  try {
    const url = new URL(request.url);
    const modalidade = url.searchParams.get('modalidade') || 'mega';

    const codigo = LOTERIAS[modalidade];

    if (!codigo) {
      return Response.json(
        { sucesso: false, erro: 'Modalidade inválida.' },
        { status: 400 }
      );
    }

    const apiUrl = `https://lotoquant.com.br/v1/resultados/${codigo}`;

    const response = await fetch(apiUrl, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(15000)
    });

    if (!response.ok) {
      throw new Error(`Erro na fonte alternativa: ${response.status}`);
    }

    const dados = await response.json();

    if (!dados.dados || !dados.dados.dezenas || !dados.dados.concurso) {
      throw new Error('Dados recebidos em formato inválido.');
    }

    return Response.json({
      sucesso: true,
      modalidade,
      fonte: dados.fonte,
      resultado: dados.dados
    });

  } catch (error) {
    return Response.json({
      sucesso: false,
      erro: error.message
    }, { status: 502 });
  }
}
