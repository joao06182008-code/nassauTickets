import * as mockApi from './mockReportsApi.js';
import * as httpApi from './httpReportsApi.js';

const useMock = import.meta.env.VITE_USE_MOCK !== 'false';
const api = useMock ? mockApi : httpApi;

export const getSummaryReport = api.getSummaryReport;
