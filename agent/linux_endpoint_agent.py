
import os
import time
import logging
import ipaddress
import subprocess

import httpx
from dotenv import load_dotenv

# Load project-root .env
PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
load_dotenv(os.path.join(PROJECT_ROOT, ".env"))

API_URL = os.getenv("NETSHADOW_API_URL", "http://172.31.160.1:8000").rstrip("/")
AGENT_ID = os.getenv("LINUX_ENDPOINT_AGENT_ID", "")
AGENT_TOKEN = os.getenv("LINUX_ENDPOINT_AGENT_TOKEN", "")
POLL_INTERVAL = 5

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [LINUX-AGENT] %(levelname)s: %(message)s",
)
logger = logging.getLogger("netshadow-linux-agent")



def run_iptables(args):
    command = ["iptables"] + args

    if os.geteuid() != 0:
        command = ["sudo", "-n"] + command

    return subprocess.run(
        command,
        capture_output=True,
        text=True,
        timeout=10,
    )


def apply_block_ip(target_ip):
    ip = ipaddress.ip_address(target_ip)

    if ip not in ipaddress.ip_network("203.0.113.0/24"):
        return {"success": False, "message": "IP outside test range."}

    rules = [
        ("INPUT", "-s", str(ip), "-j", "DROP"),
        ("OUTPUT", "-d", str(ip), "-j", "DROP"),
    ]

    created = []

    try:
        for rule in rules:
            check = run_iptables(["-C"] + list(rule))

            if check.returncode == 0:
                continue

            result = run_iptables(["-I", rule[0], "1"] + list(rule[1:]))

            if result.returncode != 0:
                raise RuntimeError(
                    result.stderr.strip() or "iptables rule failed"
                )

            created.append(rule)

        for rule in rules:
            check = run_iptables(["-C"] + list(rule))
            if check.returncode != 0:
                raise RuntimeError("Firewall rule verification failed.")

        return {
            "success": True,
            "message": f"Linux INPUT and OUTPUT firewall rules verified for {ip}.",
        }

    except Exception as exc:
        for rule in reversed(created):
            run_iptables(["-D"] + list(rule))

        return {"success": False, "message": str(exc)}



def rollback_ip(target_ip):
    ip = ipaddress.ip_address(target_ip)

    if ip not in ipaddress.ip_network("203.0.113.0/24"):
        return {"success": False, "message": "IP outside test range."}

    rules = [
        ("INPUT", "-s", str(ip), "-j", "DROP"),
        ("OUTPUT", "-d", str(ip), "-j", "DROP"),
    ]

    for rule in rules:
        check = run_iptables(["-C"] + list(rule))

        if check.returncode == 0:
            result = run_iptables(["-D"] + list(rule))

            if result.returncode != 0:
                return {
                    "success": False,
                    "message": result.stderr.strip() or "Could not remove firewall rule.",
                }

    for rule in rules:
        if run_iptables(["-C"] + list(rule)).returncode == 0:
            return {
                "success": False,
                "message": "Firewall rollback verification failed.",
            }

    return {
        "success": True,
        "message": f"Linux firewall rules removed and verified for {ip}.",
    }



def execute_command(command):
    action = command.get("action")
    target_ip = command.get("target_ip", "")

    try:
        if action == "BLOCK_IP":
            return apply_block_ip(target_ip)

        if action == "ROLLBACK_IP":
            return rollback_ip(target_ip)

        return {"success": False, "message": f"Unsupported action: {action}"}

    except Exception as exc:
        return {"success": False, "message": str(exc)}


def main():
    if not AGENT_ID or not AGENT_TOKEN:
        raise RuntimeError("Linux endpoint agent credentials are missing from .env")

    logger.info("Starting Linux endpoint agent: %s", AGENT_ID)
    logger.info("Backend: %s", API_URL)

    headers = {"X-Endpoint-Agent-Token": AGENT_TOKEN}

    with httpx.Client(timeout=15) as client:
        while True:
            try:
                response = client.get(
                    f"{API_URL}/api/endpoint-agent/{AGENT_ID}/commands",
                    headers=headers,
                )
                response.raise_for_status()

                commands = response.json().get("commands", [])

                for command in commands:
                    command_id = command["command_id"]
                    logger.info("Executing %s for %s", command["action"], command["target_ip"])

                    result = execute_command(command)

                    report = {
                        "command_id": command_id,
                        "success": result["success"],
                        "message": result["message"],
                    }

                    report_response = client.post(
                        f"{API_URL}/api/endpoint-agent/{AGENT_ID}/results",
                        headers=headers,
                        json=report,
                    )
                    report_response.raise_for_status()

                    logger.info("%s: %s", "SUCCESS" if result["success"] else "FAILED", result["message"])

            except Exception as exc:
                logger.error("Agent communication error: %s", exc)

            time.sleep(POLL_INTERVAL)


if __name__ == "__main__":
    main()
