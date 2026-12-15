
import os
import time
import logging
import ipaddress
import subprocess
import uuid

import httpx
from dotenv import load_dotenv

# Load project-root .env
PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
load_dotenv(os.path.join(PROJECT_ROOT, ".env"))

API_URL = os.getenv("NETSHADOW_API_URL", "http://127.0.0.1:8000").rstrip("/")
AGENT_ID = os.getenv("ENDPOINT_AGENT_ID", "")
AGENT_TOKEN = os.getenv("ENDPOINT_AGENT_TOKEN", "")

POLL_INTERVAL = 5

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [NETSHADOW AGENT] %(levelname)s: %(message)s",
)
logger = logging.getLogger("netshadow.endpoint-agent")
def apply_block_ip(target_ip: str) -> dict:
    """Apply and verify inbound/outbound Windows Firewall block rules."""

    try:
        address = ipaddress.ip_address(target_ip)

        # Initial lab restriction: documentation-only test addresses.
        if address not in ipaddress.ip_network("203.0.113.0/24"):
            return {
                "success": False,
                "message": "Only reserved documentation IPs are allowed in this test.",
            }

        safe_ip = str(address).replace(":", "_")
        rules = [
            f"NetShadow_Agent_In_{safe_ip}",
            f"NetShadow_Agent_Out_{safe_ip}",
        ]

        created = []

        for rule, direction in zip(rules, ("in", "out")):
            result = subprocess.run(
                [
                    "netsh", "advfirewall", "firewall", "add", "rule",
                    f"name={rule}",
                    f"dir={direction}",
                    "action=block",
                    f"remoteip={address}",
                    "enable=yes",
                    "profile=any",
                ],
                capture_output=True,
                text=True,
                timeout=15,
            )

            if result.returncode != 0:
                for old_rule in created:
                    subprocess.run(
                        [
                            "netsh", "advfirewall", "firewall", "delete",
                            "rule", f"name={old_rule}",
                        ],
                        capture_output=True,
                        text=True,
                        timeout=15,
                    )

                return {
                    "success": False,
                    "message": result.stderr.strip() or result.stdout.strip(),
                }

            created.append(rule)

        # Verify that both rules exist and are enabled.
        for rule in rules:
            check = subprocess.run(
                [
                    "netsh", "advfirewall", "firewall", "show",
                    "rule", f"name={rule}",
                ],
                capture_output=True,
                text=True,
                timeout=15,
            )

            if check.returncode != 0 or "No rules match" in check.stdout:
                return {
                    "success": False,
                    "message": f"Could not verify firewall rule {rule}.",
                }

        return {
            "success": True,
            "message": f"Both Windows Firewall rules applied and verified for {address}.",
        }

    except Exception as exc:
        return {"success": False, "message": str(exc)}



def execute_command(command: dict) -> dict:
    """Execute only explicitly supported actions."""

    action = command.get("action")
    target_ip = command.get("target_ip", "")

    if action == "BLOCK_IP":
        return apply_block_ip(target_ip)

    if action == "ROLLBACK_IP":
        try:
            address = ipaddress.ip_address(target_ip)

            if address not in ipaddress.ip_network("203.0.113.0/24"):
                return {
                    "success": False,
                    "message": "Only reserved documentation IPs are allowed in this test.",
                }

            safe_ip = str(address).replace(":", "_")
            rules = [
                f"NetShadow_Agent_In_{safe_ip}",
                f"NetShadow_Agent_Out_{safe_ip}",
            ]

            for rule in rules:
                result = subprocess.run(
                    [
                        "netsh", "advfirewall", "firewall",
                        "delete", "rule", f"name={rule}",
                    ],
                    capture_output=True,
                    text=True,
                    timeout=15,
                )

                output = (result.stdout or "") + (result.stderr or "")

                if result.returncode != 0 and "No rules match" not in output:
                    return {
                        "success": False,
                        "message": f"Could not remove {rule}: {output.strip()}",
                    }

            # Verify both rules are absent.
            for rule in rules:
                check = subprocess.run(
                    [
                        "netsh", "advfirewall", "firewall",
                        "show", "rule", f"name={rule}",
                    ],
                    capture_output=True,
                    text=True,
                    timeout=15,
                )

                output = (check.stdout or "") + (check.stderr or "")

                if "No rules match" not in output:
                    return {
                        "success": False,
                        "message": f"Could not verify removal of {rule}.",
                    }

            return {
                "success": True,
                "message": f"Both firewall rules removed and verified for {address}.",
            }

        except Exception as exc:
            return {
                "success": False,
                "message": str(exc),
            }

    return {
        "success": False,
        "message": "Unsupported endpoint-agent action.",
    }


def main():
    if not AGENT_ID or not AGENT_TOKEN:
        raise RuntimeError("Endpoint agent credentials are missing from project .env.")

    headers = {
        "X-Endpoint-Agent-Token": AGENT_TOKEN,
    }

    logger.info("Starting agent: %s", AGENT_ID)
    logger.info("Backend: %s", API_URL)

    with httpx.Client(timeout=10.0) as client:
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
                    logger.info("Received command: %s", command_id)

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

                    logger.info(
                        "Command %s: %s",
                        command_id,
                        "SUCCESS" if result["success"] else "FAILED",
                    )

            except httpx.HTTPStatusError as exc:
                logger.error("Backend rejected request: HTTP %s", exc.response.status_code)
            except httpx.HTTPError as exc:
                logger.error("Backend connection error: %s", exc)
            except Exception:
                logger.exception("Agent error")

            time.sleep(POLL_INTERVAL)


if __name__ == "__main__":
    main()
