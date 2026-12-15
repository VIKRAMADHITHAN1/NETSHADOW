import { request } from './client'
// Expected shape: { summary, health, events, sources, trends, healing, intelligence } (see src/data/mock.js)
export const getDashboard = () => request('/api/dashboard/summary')
