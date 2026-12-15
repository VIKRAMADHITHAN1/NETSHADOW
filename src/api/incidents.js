import { request } from './client'
export const getIncidents = () => request('/api/incidents')
