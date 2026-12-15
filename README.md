# NETSHADOW — Self-Healing Network Security Mesh

**NETSHADOW** is a network security monitoring and response prototype developed for the Smart India Hackathon (SIH). It combines network telemetry, threat monitoring, and endpoint-level response into a unified dashboard.

> **Project status:** Hackathon prototype. Not intended for production deployment without further security testing and hardening.

## Overview

NETSHADOW aims to help security teams monitor network activity, identify suspicious behavior, and respond to selected threats through controlled endpoint actions.

## Architecture

```mermaid
flowchart TD
    A[Suricata + Zeek + System Metrics] --> B[Telemetry Sensor]
    B --> C[FastAPI Backend]
    C --> D[React Security Dashboard]
    C --> E[Windows Endpoint Agent]
    C --> F[Linux Endpoint Agent]
    E --> G[Windows Firewall]
    F --> H[Linux iptables]
    C --> I[SQLite Authentication]
    C -. Optional integration .-> J[Supabase]
```

## Key Features

- Live network telemetry ingestion from Suricata and Zeek.
- System metrics collection using psutil.
- Centralized security dashboard.
- FastAPI REST endpoints and WebSocket telemetry.
- Threat and incident monitoring views.
- User authentication and administrator access.
- Windows endpoint agent for firewall actions.
- Linux endpoint agent for firewall actions.
- Controlled IP blocking and rollback functionality.
- Optional Supabase integration.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, Vite, Tailwind CSS |
| Visualization | Three.js |
| Backend | Python, FastAPI |
| Network monitoring | Suricata, Zeek |
| System monitoring | psutil |
| Authentication storage | SQLite |
| Optional cloud integration | Supabase |
| Endpoint response | Windows Firewall, Linux iptables |

## Project Structure

```text
NETSHADOW/
├── agent/
│   ├── endpoint_agent.py
│   └── linux_endpoint_agent.py
├── backend/
│   ├── main.py
│   ├── auth_db.py
│   ├── auth_service.py
│   ├── real_healing.py
│   ├── real_monitor.py
│   └── requirements.txt
├── sensor/
│   ├── sensor.py
│   ├── config.py
│   ├── suricata_reader.py
│   ├── zeek_reader.py
│   └── requirements.txt
├── src/
├── supabase/
├── .env.example
├── docker-compose.yml
├── package.json
└── README.md
```

## Prerequisites

- Windows 10/11 or a compatible Linux environment.
- Python 3.11 or a compatible version supported by the dependencies.
- Node.js and npm.
- WSL2 with Ubuntu for the Linux network sensor setup.
- Suricata and Zeek for network telemetry collection.
- Administrator/root privileges for endpoint firewall operations.

## Setup

### 1. Clone the repository

```bash
git clone https://github.com/VIKRAMADHITHAN1/NETSHADOW.git
cd NETSHADOW
```

### 2. Configure environment variables

Copy `.env.example` to `.env`.

On PowerShell:

```powershell
Copy-Item .env.example .env
```

Configure unique, strong values for:

- `JWT_SECRET`
- `INITIAL_ADMIN_PASSWORD`
- `SENSOR_AUTH_TOKEN`
- `ENDPOINT_AGENT_TOKEN`
- `LINUX_ENDPOINT_AGENT_TOKEN`

Use the same sensor authentication token in the backend and sensor configuration. Never commit your actual `.env` file or share private tokens.

The initial administrator password is needed when provisioning the first administrator in a fresh database. Existing administrator accounts are not automatically replaced.

### 3. Install frontend dependencies

```bash
npm install
```

### 4. Install backend dependencies

Create a Python virtual environment from the project root:

```powershell
python -m venv .venv
```

Install dependencies:

```powershell
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

### 5. Start the backend

Open a terminal:

```powershell
cd backend
..\.\.venv\Scripts\python.exe -m uvicorn main:app --host 0.0.0.0 --port 8000
```

The API will be available at:

`http://localhost:8000`

Health check:

`http://localhost:8000/health`

### 6. Start the frontend

Open another terminal in the project root:

```bash
npm run dev
```

Open:

`http://localhost:5173`

### 7. Start the network sensor

Use WSL Ubuntu.

Install the sensor dependencies in your Linux Python environment:

```bash
python3 -m pip install -r sensor/requirements.txt
```

Configure the sensor environment, including the backend URL and matching authentication token.

For WSL2, the backend URL may need to use the Windows host gateway address rather than `localhost`. Find the gateway with:

```bash
ip route | awk '/default/ {print $3; exit}'
```

Then start the sensor from the project root:

```bash
python3 sensor/sensor.py
```

Ensure Suricata and Zeek are installed, running, and writing logs to the configured paths.

### 8. Start endpoint agents (optional)

Run the Windows agent with the configured Windows agent credentials:

```powershell
python agent\endpoint_agent.py
```

Run the Linux agent from WSL with the configured Linux agent credentials:

```bash
sudo python3 agent/linux_endpoint_agent.py
```

Endpoint firewall actions require appropriate privileges. Only run these agents in a controlled test environment.

## Testing

Build the frontend:

```bash
npm run build
```

Compile backend and agent Python files:

```powershell
.\.venv\Scripts\python.exe -m py_compile backend\main.py backend\auth_db.py backend\auth_service.py agent\endpoint_agent.py agent\linux_endpoint_agent.py sensor\sensor.py
```

Check backend health:

`http://localhost:8000/health`

## Security and Safety Notes

- Test only in an isolated lab or controlled environment.
- Firewall operations can affect network connectivity.
- Do not test against real external systems without authorization.
- The prototype uses the reserved documentation IP range `203.0.113.0/24` for safe firewall testing.
- Never commit `.env`, database files, private keys, tokens, or real credentials.
- Review every automated response action before enabling it in a real environment.

## Current Limitations

- This is a hackathon prototype, not a production-ready security platform.
- Authentication data is stored locally in SQLite.
- Non-authentication application state may use local in-memory storage when cloud persistence is unavailable or not configured.
- In-memory state can be lost when the backend restarts.
- Supabase integration is optional and requires valid project configuration.
- Some dashboard analytics or historical threat entries may be demonstration or seeded data. Live telemetry events do not automatically mean confirmed threats.

## Future Improvements

- Persistent cloud storage and richer incident history.
- Improved threat correlation and detection accuracy.
- Expanded endpoint support.
- Stronger role-based access controls.
- Production-grade deployment, monitoring, and security testing.

## License

No open-source license has been assigned yet. All rights reserved unless a license is added to this repository.
