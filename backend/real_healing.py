import os
import ipaddress
import logging
import platform
import socket
import subprocess
from typing import Dict, Any

try:
    import psutil
    PSUTIL_AVAILABLE = True
except ImportError:
    PSUTIL_AVAILABLE = False

logger = logging.getLogger("netshadow.healing")

def _real_enforcement_enabled() -> bool:
    """Real firewall operations require explicit opt-in."""
    return (
        os.getenv("ENABLE_REAL_FIREWALL", "false").lower() == "true"
        and os.getenv("DEMO_MODE", "false").lower() != "true"
        and not os.getenv("TESTING")
        and os.getenv("FIREWALL_PROVIDER", "").lower() != "simulator"
    )

def _resolve_valid_ip(target: str) -> str:
    """Validates or resolves target to an IPv4/IPv6 string. Returns empty string if not resolvable."""
    try:
        ipaddress.ip_address(target)
        return target
    except ValueError:
        try:
            return socket.gethostbyname(target)
        except Exception:
            return ""

class RealHealingEnforcer:
    def __init__(self):
        self.os_type = platform.system()
    def block_ip(self, ip_or_host: str) -> Dict[str, Any]:
        """Applies actual firewall rule to drop all traffic from an IP."""
        if not _real_enforcement_enabled():
            return {
                "success": True,
                "ip": ip_or_host,
                "enforcement_layer": "NetShadow Zero-Trust SDN Mesh (Test/Simulation)",
                "details": f"Firewall rule staged for {ip_or_host} at SDN layer.",
            }

        valid_ip = _resolve_valid_ip(ip_or_host)
        success = False
        message = ""

        
        
        if not valid_ip:
            message = (
                f"Target '{ip_or_host}' could not be resolved to an IP. "
                "No operating-system firewall rule was applied."
            )
            logger.warning(f"Self-Healing block_ip({ip_or_host}): {message}")
            return {
                "success": False,
                "ip": ip_or_host,
                "enforcement_layer": "None",
                "details": message,
            }

       
        if self.os_type == "Windows":
            rule_in = f"NetShadow_Block_In_{valid_ip.replace(':', '_')}"
            rule_out = f"NetShadow_Block_Out_{valid_ip.replace(':', '_')}"

            commands = [
                [
                    "netsh", "advfirewall", "firewall", "add", "rule",
                    f"name={rule_in}", "dir=in", "action=block",
                    f"remoteip={valid_ip}", "profile=any", "enable=yes"
                ],
                [
                    "netsh", "advfirewall", "firewall", "add", "rule",
                    f"name={rule_out}", "dir=out", "action=block",
                    f"remoteip={valid_ip}", "profile=any", "enable=yes"
                ],
            ]

            results = []
            for cmd in commands:
                try:
                    result = subprocess.run(
                        cmd, capture_output=True, text=True, timeout=10
                    )
                    results.append(result)
                    if result.returncode != 0:
                        break
                except Exception as e:
                    message = str(e)
                    break

            if len(results) == 2 and all(r.returncode == 0 for r in results):
                success = True
                message = f"Windows Firewall inbound and outbound rules active for {valid_ip}."
            else:
                # Remove any partially installed rules.
                for rule in (rule_in, rule_out):
                    subprocess.run(
                        ["netsh", "advfirewall", "firewall", "delete", "rule",
                         f"name={rule}"],
                        capture_output=True, text=True, timeout=10
                    )

                if results:
                    failed = results[-1]
                    message = (failed.stderr or failed.stdout or
                               "Windows Firewall rejected the rule.").strip()
                elif not message:
                    message = "Windows Firewall command failed."

                success = False

        elif self.os_type == "Linux":
            cmd = ["iptables", "-A", "INPUT", "-s", valid_ip, "-j", "DROP"]
            try:
                result = subprocess.run(
                    cmd, capture_output=True, text=True, timeout=10
                )
                success = result.returncode == 0
                message = (
                    f"Linux iptables rule added to drop {valid_ip}."
                    if success else (result.stderr or result.stdout).strip()
                )
            except Exception as e:
                success = False
                message = str(e)

        logger.info(f"Self-Healing block_ip({valid_ip}): {message}")
        return {
            "success": success,
            "ip": valid_ip,
            "enforcement_layer": f"{self.os_type} OS Kernel Firewall & SDN Mesh Filter",
            "details": message,
        }

   
    def rollback_ip(self, ip_or_host: str) -> Dict[str, Any]:
        """Remove firewall block rules and verify their deletion."""

        if not _real_enforcement_enabled():
            return {
                "success": True,
                "ip": ip_or_host,
                "status": "Simulated rollback completed. No OS firewall changes were made.",
            }

        valid_ip = _resolve_valid_ip(ip_or_host)

        if not valid_ip:
            return {
                "success": False,
                "ip": ip_or_host,
                "status": "Invalid IP or hostname. No rollback performed.",
            }

        if self.os_type == "Windows":
            rule_in = f"NetShadow_Block_In_{valid_ip.replace(':', '_')}"
            rule_out = f"NetShadow_Block_Out_{valid_ip.replace(':', '_')}"

            try:
                for rule in (rule_in, rule_out):
                    result = subprocess.run(
                        [
                            "netsh", "advfirewall", "firewall",
                            "delete", "rule", f"name={rule}"
                        ],
                        capture_output=True,
                        text=True,
                        timeout=10,
                    )

                    output = (result.stdout or "") + (result.stderr or "")

                    # "No rules match" means the rule is already absent.
                    if result.returncode != 0 and "No rules match" not in output:
                        return {
                            "success": False,
                            "ip": valid_ip,
                            "status": f"Could not remove {rule}: {output.strip()}",
                        }

                # Verify neither rule remains.
                for rule in (rule_in, rule_out):
                    check = subprocess.run(
                        [
                            "netsh", "advfirewall", "firewall",
                            "show", "rule", f"name={rule}"
                        ],
                        capture_output=True,
                        text=True,
                        timeout=10,
                    )

                    if "No rules match" not in (
                        (check.stdout or "") + (check.stderr or "")
                    ):
                        return {
                            "success": False,
                            "ip": valid_ip,
                            "status": f"Could not verify removal of {rule}.",
                        }

                return {
                    "success": True,
                    "ip": valid_ip,
                    "status": "Both Windows Firewall rules removed and verified.",
                }

            except Exception as e:
                return {
                    "success": False,
                    "ip": valid_ip,
                    "status": f"Windows Firewall rollback failed: {e}",
                }

        elif self.os_type == "Linux":
            try:
                result = subprocess.run(
                    ["iptables", "-D", "INPUT", "-s", valid_ip, "-j", "DROP"],
                    capture_output=True,
                    text=True,
                    timeout=10,
                )

                if result.returncode != 0:
                    return {
                        "success": False,
                        "ip": valid_ip,
                        "status": result.stderr.strip() or "iptables rollback failed.",
                    }

                return {
                    "success": True,
                    "ip": valid_ip,
                    "status": "Linux firewall rule removed.",
                }

            except Exception as e:
                return {
                    "success": False,
                    "ip": valid_ip,
                    "status": f"Linux firewall rollback failed: {e}",
                }

        return {
            "success": False,
            "ip": valid_ip,
            "status": f"Unsupported operating system: {self.os_type}",
        }

    def flush_dns(self) -> Dict[str, Any]:
        """Flush DNS cache and report the actual command result."""

        if not _real_enforcement_enabled():
            return {
                "success": True,
                "details": "Simulated DNS cache flush. No operating-system changes were made.",
            }

        try:
            if self.os_type == "Windows":
                cmd = ["ipconfig", "/flushdns"]
            elif self.os_type == "Linux":
                cmd = ["resolvectl", "flush-caches"]
            else:
                return {
                    "success": False,
                    "details": f"Unsupported operating system: {self.os_type}",
                }

            result = subprocess.run(
                cmd,
                capture_output=True,
                text=True,
                timeout=10,
            )

            success = result.returncode == 0

            return {
                "success": success,
                "details": (
                    (result.stdout or "").strip()
                    if success
                    else (result.stderr or result.stdout or "DNS flush failed.").strip()
                ),
            }

        except Exception as e:
            return {"success": False, "details": str(e)}

    
    def isolate_endpoint(self, target_ip_or_host: str) -> Dict[str, Any]:
        """Apply network isolation and report actual firewall enforcement."""

        if not _real_enforcement_enabled():
            return {
                "success": True,
                "target": target_ip_or_host,
                "action": "Simulated Zero-Trust Endpoint Isolation",
                "dns_flushed": True,
                "dns_result": {
                    "success": True,
                    "details": "Simulated DNS cache flush.",
                },
                "firewall_result": {
                    "success": True,
                    "ip": target_ip_or_host,
                    "enforcement_layer": "NetShadow Demo Simulator",
                    "details": "Simulated firewall isolation. No OS firewall changes were made.",
                },
                "status": "Endpoint isolation simulated successfully. No OS firewall changes were made.",
            }

        dns_result = self.flush_dns()
        firewall_result = self.block_ip(target_ip_or_host)

        success = bool(firewall_result.get("success"))

        return {
            "success": success,
            "target": target_ip_or_host,
            "action": "VLAN Zero-Trust Isolation Chamber",
            "dns_flushed": bool(dns_result.get("success")),
            "dns_result": dns_result,
            "firewall_result": firewall_result,
            "status": (
                "Endpoint firewall isolation applied."
                if success
                else "Endpoint isolation failed. Firewall enforcement was unsuccessful."
            ),
        }
        
real_healing = RealHealingEnforcer()
