"""Inspect the local Next build for known review artefacts without logging values."""
import re
import sys
from pathlib import Path

APP = Path(__file__).resolve().parents[1] / "make-it-fly-current"
BUILD = APP / ".next"
BLOCKED = re.compile(rb"review-event-|RevisaoLocal2026|sandboxcompra@example\.test"
                     rb"|Simular acesso antigo ao Radar|demo-name|Valide o acesso real por conta"
                     rb"|Controle de dados fict|Condi.{0,8} exclusiva da ficha sint"
                     rb"|qa-run\.mjs|qa-service\.mjs|apogee-ux-review|\.agents/skills/(?:break-ui|web-design-guidelines)"
                     rb"|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----"
                     rb"|(?:sk|rk)_(?:live|test)_[a-zA-Z0-9]{20,}|gh[pousr]_[a-zA-Z0-9]{36,}"
                     rb"|postgres(?:ql)?://[^/\s:@]{1,80}:[^/\s@]{5,120}@")


def inspect(build):
    if not (build / "BUILD_ID").is_file():
        raise ValueError("Compile o aplicativo antes de conferir o pacote.")
    count = 0
    errors = []
    for name in ("static", "server", "standalone"):
        folder = build / name
        if not folder.is_dir():
            raise ValueError("Diretório ausente no build: " + name)
        before = count
        for path in folder.rglob("*"):
            if path.is_symlink():
                # Do not traverse targets outside this artifact or read unknown linked files.
                if not path.resolve().is_relative_to(build.resolve()):
                    errors.append(str(path.relative_to(build)))
                continue
            if not path.is_file():
                continue
            relative = path.relative_to(folder)
            if (path.name.startswith(".env") or ".agents" in relative.parts
                    or path.name in {"ux.sha256", "qa-service.mjs", "qa-run.mjs", "SKILL.md",
                                     "offer-preview.tsx", "review-catalogue.ts"}):
                errors.append(str(path.relative_to(build)))
                continue
            if path.suffix not in {".js", ".mjs", ".json", ".html", ".css", ".rsc", ".map", ".txt", ".ts", ".tsx"}:
                continue
            count += 1
            if BLOCKED.search(path.read_bytes()):
                errors.append(str(path.relative_to(build)))
        if before == count:
            raise ValueError("Diretório sem artefatos: " + name)
    if errors:
        raise ValueError("Revise os marcadores de teste ou dados sensíveis em " + ", ".join(errors[:8]))
    return count


if __name__ == "__main__":
    try:
        total = inspect(BUILD)
    except (ValueError, OSError) as error:
        sys.exit(str(error))
    print(f"Pacote de UX sem os marcadores conhecidos em {total} arquivos de texto.")
