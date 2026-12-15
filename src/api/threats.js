import { request } from './client'
export const getThreats = () => request('/api/threats')
export const getThreat = (id) => request(`/api/threats/${encodeURIComponent(id)}`)
