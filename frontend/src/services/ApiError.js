// Erro usado pelos serviços de API. O campo `code` diz o que aconteceu:
//   CLOSED      -> o laboratório está fora do expediente
//   UNAVAILABLE -> o backend ou o banco de dados não respondeu
export class ApiError extends Error {
  constructor(code) {
    super(code);
    this.name = 'ApiError';
    this.code = code;
  }
}
