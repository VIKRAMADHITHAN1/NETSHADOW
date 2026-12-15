// DEMO DATA only. Shown when the backend is unreachable; never present as real telemetry.
const ev = (time, event, source, type, severity, status) => ({ id: `${time}-${source}`, time, event, source, type, severity, status })
export const mock = {
  summary: { threats: 24, threatsDelta: 8, incidents: 3, incidentNote: '2 investigating, 1 contained', devices: 128, risk: 'Low' },
  health: { score: 94, healthy: 124, warning: 3, isolated: 1 },
  events: [
    ev('19:42:31', 'Suspicious DNS request', '192.168.1.24', 'Anomaly', 'HIGH', 'Investigating'),
    ev('19:41:18', 'Port scan detected', '192.168.1.51', 'Network scan', 'MEDIUM', 'Contained'),
    ev('19:40:02', 'Malicious payload', '192.168.1.73', 'Signature', 'CRITICAL', 'Blocked'),
    ev('19:38:47', 'Repeated SSH auth failures', '10.24.18.7', 'Brute force', 'HIGH', 'Contained'),
    ev('19:36:12', 'Unusual outbound volume', '10.0.0.24', 'Anomaly', 'MEDIUM', 'Monitoring'),
    ev('19:33:55', 'TLS certificate mismatch', '172.16.4.21', 'Intrusion', 'LOW', 'Resolved'),
  ],
  sources: [{ ip: '192.168.1.24', country: 'India', count: 42 }, { ip: '10.24.18.7', country: 'United States', count: 27 }, { ip: '172.16.4.21', country: 'Brazil', count: 19 }, { ip: '192.168.1.51', country: 'India', count: 11 }],
  trends: [['Anomaly', [3, 4, 4, 6, 5, 8, 7, 9]], ['Malware', [2, 2, 3, 2, 3, 2, 2, 3]], ['DNS', [1, 3, 2, 4, 4, 5, 4, 6]], ['Port scan', [6, 5, 5, 4, 4, 3, 3, 3]], ['Brute force', [2, 2, 4, 3, 5, 4, 3, 4]], ['Intrusion', [1, 1, 1, 2, 1, 1, 2, 1]]].map(([name, points]) => ({ name, points })),
  healing: {
    steps: [['Threat detected', 'Suspicious DNS behavior', '19:42:31'], ['AI analysis', 'Anomaly confidence 94%', '19:42:33'], ['Response selected', 'Isolate endpoint', '19:42:34'], ['Action executed', 'Device isolated', '19:42:36'], ['Verification', 'Traffic normalized', '19:43:02'], ['System recovered', 'Network stable', '19:43:10']].map(([title, detail, time]) => ({ title, detail, time })),
    stats: { actions: 17, ok: 15, failed: 1, rolledBack: 1, avgSec: 4.8 },
  },
  intelligence: { status: 'Active', confidence: 94.2, score: 0.81, model: 'Isolation Forest', version: 'v1.4' },
}
export const livePool = [
  ev('', 'Beaconing to rare domain', '10.0.0.24', 'Anomaly', 'HIGH', 'Investigating'), ev('', 'SMB enumeration', '192.168.1.51', 'Network scan', 'MEDIUM', 'Monitoring'),
  ev('', 'Known exploit signature', '192.168.1.73', 'Signature', 'CRITICAL', 'Blocked'), ev('', 'DNS tunnelling pattern', '192.168.1.24', 'Anomaly', 'HIGH', 'Investigating'),
]
export function threatSeries(range) {
  const n = { '1H': 30, '6H': 36, '24H': 24, '7D': 28 }[range]; let s = n * 7
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  return Array.from({ length: n }, (_, i) => ({ t: i, normal: Math.round(46 + 8 * Math.sin(i / 3) + (r() - .5) * 11), suspicious: Math.max(1, Math.round(14 + 6 * Math.sin(i / 2.6) + (r() - .5) * 8)), critical: Math.max(0, Math.round(5 + 4 * Math.sin(i / 2) + (r() - .5) * 5)) }))
}
