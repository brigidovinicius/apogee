"""Run only Apogee's approved, already provisioned design detector."""
import hashlib
import os
from pathlib import Path
import platform
import stat
import sys

ROOT = Path(__file__).resolve().parents[1]
VERSION = "0.1.32"
DIGESTS = {
    ("Darwin", "arm64"): "36daa783fff56b9bc08836a311cf8cbe37cae92017b6e60e944dd06704e49024",
    ("Darwin", "x86_64"): "bf1e266be92696793fe395c044730e335559f6ac8907c019b6f2d3b6f6e9cff4",
    ("Linux", "x86_64"): "739c719efdca8f93e0c7ce1499588c47d26bbde2f8bb63b093cd6a5ccf6a6913",
    ("Linux", "aarch64"): "02725065db488780d86954f4106be6cc0cdf373e88e7c19891cb4c357889a85d",
    ("Windows", "AMD64"): "97f56fc57d14fee25af6f0656703a0471292ce2319a482c680c71afec06ce0cb",
}
MAC_PROFILE = """(version 1)
(allow default)
(deny network*)
(deny file-write*)
(deny file-read-data (subpath (param "USERHOME")))
(allow file-read-data (subpath (param "PROJECT")) (literal (param "ENGINE")))
(deny file-read-data (regex #"/[.]env($|[.])") (regex #"/[.]git(/|$)"))
"""


def approved_engine():
    key = platform.system(), platform.machine()
    filename = "impeccable.exe" if os.name == "nt" else "impeccable"
    default = Path.home() / ".impeccable" / "bin" / VERSION / filename
    binary = Path(os.environ.get("IMPECCABLE_BIN", default))
    mode = binary.lstat().st_mode
    if (not binary.is_absolute() or not stat.S_ISREG(mode)
            or (os.name != "nt" and mode & 0o7022)
            or not os.access(binary, os.X_OK)
            or hashlib.sha256(binary.read_bytes()).hexdigest() != DIGESTS.get(key)):
        raise ValueError("motor ou permissões fora da revisão aprovada")
    return binary.resolve(strict=True)


def main(args):
    if args not in (["hook"], ["engine-probe"], ["hooks", "status"]) and args != [
        "detect", "--json", "--no-config", "--no-advisory",
        "make-it-fly-current/app", "make-it-fly-current/components",
        "make-it-fly-current/public/design-system",
    ]:
        raise ValueError("operação fora do escopo de revisão")
    binary = str(approved_engine())
    env = {"CI": "1", "IMPECCABLE_SKILL_DIR": str(ROOT / ".agents/skills/impeccable")}
    if os.name == "nt":
        env["SystemRoot"] = os.environ["SystemRoot"]
    os.chdir(ROOT)
    command = [binary, *args]
    if platform.system() == "Darwin":
        command = ["/usr/bin/sandbox-exec", "-D", f"PROJECT={ROOT}", "-D",
                   f"ENGINE={binary}", "-D", f"USERHOME={Path.home()}",
                   "-p", MAC_PROFILE, *command]
    os.execve(command[0], command, env)


if __name__ == "__main__":
    try:
        main(sys.argv[1:])
    except (OSError, ValueError) as error:
        sys.exit(f"Motor local indisponível — {error}")
