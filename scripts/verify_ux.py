"""Read-only verifier. Run a reviewed copy with python3 -IB, never import the target."""
import hashlib
import stat
import sys
from pathlib import Path

# Approval 89e762cac165c96f382828520edd2854f20547d4. Keep the verifier outside
# the reviewed folders and take it from the trusted base when reviewing changes.
MANIFEST = "277fb9e76c4a36a052a7474e15360fa707b175728532db4e3b5ce1ba265d09c2"
PREFIX = ".agents/skills/"
LOCAL = {
    "apogee-ux-review/SKILL.md": "90f91ca2c2eda7cbe79da8cd6d03697678e54921a30c15fe9ccb3cf18caee210",
    "apogee-ux-review/references/percursos.md": "d200eb014b1acb0dbc92c29ac18b4a44f95797c933fd3b7b81a6b8de85b708ce",
}
FOLDERS = {"apogee-ux-review", "break-ui", "web-design-guidelines"}


def read_file(path):
    info = path.lstat()
    if (not stat.S_ISREG(info.st_mode) or info.st_nlink != 1
            or info.st_mode & 0o7133 or info.st_size > 512 * 1024):
        raise ValueError(f"arquivo ou permissões inesperadas em {path.name!r}")
    return path.read_bytes()


def directory(path):
    info = path.lstat()
    if not stat.S_ISDIR(info.st_mode) or info.st_mode & 0o7022:
        raise ValueError(f"diretório ou permissões inesperadas em {path.name!r}")


def verify(root):
    base = root / ".agents" / "skills"
    directory(base.parent)
    directory(base)
    manifest = read_file(base / "ux.sha256")
    if hashlib.sha256(manifest).hexdigest() != MANIFEST:
        raise ValueError("manifesto difere da revisão aprovada")
    expected = LOCAL.copy()
    for line in manifest.decode("utf-8").splitlines():
        if not line or line.startswith("#"):
            continue
        digest, name = line.split("  ")
        expected[name.removeprefix(PREFIX)] = digest

    def visit(folder):
        path = base / folder
        directory(path)
        children = {item[len(folder) + 1:].split("/")[0] for item in expected
                    if item.startswith(folder + "/")}
        if {p.name for p in path.iterdir()} != children:
            raise ValueError(f"arquivos ausentes ou extras em {folder}")
        for child in sorted(children):
            name = folder + "/" + child
            if name not in expected:
                visit(name)
            elif hashlib.sha256(read_file(base / name)).hexdigest() != expected[name]:
                raise ValueError(f"conteúdo alterado em {name}")

    for folder in sorted(FOLDERS):
        visit(folder)
    return len(expected)


if __name__ == "__main__":
    try:
        count = verify(Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve(strict=True))
    except (ValueError, OSError) as error:
        sys.exit(f"Revisão de UX suspensa — {error}")
    print(f"Integridade de UX confirmada para {count} arquivos e o manifesto.")
