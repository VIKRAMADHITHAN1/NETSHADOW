import { request } from './client'
export const getTopology = () => request('/api/network/topology')
