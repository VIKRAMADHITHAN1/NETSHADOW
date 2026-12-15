import { request } from './client'
export const getActions = () => request('/api/self-healing/actions')
export const getStatus = () => request('/api/self-healing/status')
// Dangerous actions: the UI must confirm first; FastAPI validates and executes.
export const isolate = (deviceId) => request('/api/self-healing/isolate', { method: 'POST', body: { device_id: deviceId } })
export const blockIp = (ip) => request('/api/self-healing/block-ip', { method: 'POST', body: { ip } })
export const rollback = (actionId) => request('/api/self-healing/rollback', { method: 'POST', body: { action_id: actionId } })
export const sendEndpointCommand = (agentId, action, targetIp) =>
  request('/api/endpoint-agent/commands', {
    method: 'POST',
    body: {
      agent_id: agentId,
      action,
      target_ip: targetIp,
    },
  })
  
export const getEndpointCommandStatus = (commandId) =>
  request(`/api/endpoint-agent/commands/${commandId}`)