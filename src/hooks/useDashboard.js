import { getDashboard } from '../api/dashboard'
import { mock } from '../data/mock'
import { useApi } from './useApi'
export const useDashboard = () => useApi(getDashboard, mock)
