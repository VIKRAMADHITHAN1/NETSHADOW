import { request } from './client'
export const getDevices = () => request('/api/devices')
