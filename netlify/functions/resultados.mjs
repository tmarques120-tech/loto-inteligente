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
        { erro: 'Modalidade não permitida.' },
        { status: 400 }
      );
    }

    const apiUrl =
      `https://servicebus2.caixa.gov.br/portaldeloterias/api/${codigo}`;

    const response = await fetch(apiUrl, {
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'Mozilla/5.0',
        'Referer': 'https://loterias.caixa.gov.br/'
      },
      signal: AbortSignal.timeout(15000)
    });

    if (!response.ok) {
      throw new Error(`Caixa respondeu com erro ${response.status}`);
    }

    const resultado = await response.json();

    if (
      !resultado.numero ||
      !Array.isArray(resultado.listaDezenas)
    ) {
      throw new Error('Formato de resultado inesperado.');
    }

    return Response.json({
      sucesso: true,
      modalidade,
      resultado
    });

  } catch (error) {
    return Response.json(
      {
        sucesso: false,
        erro: error.message || 'Falha ao consultar resultados.'
      },
      { status: 502 }
    );
  }
}
