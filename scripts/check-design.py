"""Validate Apogee's shared CSS tokens and detect new Impeccable findings."""
import argparse
from collections import Counter
import json
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / ".agents/skills/impeccable/scripts"
ENGINE = (SKILL / "VERSION").read_text().strip()
BASELINE = ROOT / ".impeccable/ci-baseline.json"
APP = Path("make-it-fly-current")
TARGETS = [APP / name for name in ("app", "components", "public/design-system")]
TOKENS = ROOT / TARGETS[2] / "apogee.css"
SIDECAR = ROOT / ".impeccable/design.json"

# Paired text and focus roles used by the public and member layouts.
CONTRAST_PAIRS = [
    (foreground, background, minimum)
    for foreground, minimum in (("text", 4.5), ("muted", 4.5), ("accent", 4.5), ("focus", 3.0))
    for background in ("canvas", "surface", "section")
] + [
    ("glass-edge", surface, 3.0) for surface in ("canvas", "surface", "section", "frost")
] + [
    ("glass-ink", "glass-" + role, 4.5) for role in ("secondary", "chip", "icon", "disclosure")
] + [
    ("on-navy", "navy", 4.5),
    ("destructive", "surface", 4.5),
    ("focus", "frost", 3.0),
] + [
    pair
    for role in ("primary", "secondary", "destructive", "checkout")
    for state in ("fill", "hover", "pressed")
    for fill in ["destructive" if (role, state) == ("destructive", "fill") else f"{role}-{state}"]
    for pair in [(role + "-ink", fill, 4.5)] + [
        (fill, surface, 3.0) for surface in ("canvas", "section", "surface", "card-fill", "frost")
    ]
]


def colors(value):
    hex_color = r"#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3}"
    if re.fullmatch(hex_color, value):
        return value, value
    paired = re.fullmatch(rf"light-dark\(\s*({hex_color})\s*,\s*({hex_color})\s*\)", value)
    if not paired:
        raise ValueError(f"esperada cor hexadecimal sólida ou par light-dark, encontrado {value!r}")
    return paired.groups()


def luminance(color):
    digits = color[1:]
    if len(digits) == 3:
        digits = "".join(char * 2 for char in digits)
    srgb = [int(digits[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    linear = [channel / 12.92 if channel <= 0.04045 else ((channel + 0.055) / 1.055) ** 2.4
              for channel in srgb]
    return sum(channel * weight for channel, weight in zip(linear, (0.2126, 0.7152, 0.0722)))


def check_tokens(css, sidecar):
    values = {}
    for name, value in re.findall(r"^\s*--ap-([\w-]+):\s*([^;\n]+);", css, flags=re.M):
        if name in values and any(name in pair[:2] for pair in CONTRAST_PAIRS):
            raise ValueError(f"definição duplicada para --ap-{name}")
        values[name] = value.strip()

    def resolve(name, path=()):
        if name in path or name not in values:
            raise ValueError(f"referência inválida de cor --ap-{name}")
        return re.sub(r"var\(--ap-([\w-]+)\)", lambda m: resolve(m[1], (*path, name)), values[name])

    errors = []
    for fg, bg, minimum in CONTRAST_PAIRS:
        for theme, foreground, background in zip(("claro", "escuro"), colors(resolve(fg)), colors(resolve(bg))):
            low, high = sorted((luminance(foreground), luminance(background)))
            ratio = (high + 0.05) / (low + 0.05)
            if ratio < minimum:
                errors.append(f"Contraste {theme} --ap-{fg}/--ap-{bg} {ratio:.2f}:1 < {minimum:g}:1")

    for group in ("shadows", "motion"):
        for token in sidecar["extensions"][group]:
            name = token["name"]
            if token["value"] != values.get(name.removeprefix("ap-")):
                errors.append(f"Token {name} divergente entre apogee.css e .impeccable/design.json")
    return errors


def fingerprint(finding):
    path = (ROOT / finding["file"]).resolve().relative_to(ROOT)
    if not any(target in path.parents for target in TARGETS):
        raise ValueError(f"achado fora dos alvos de UI: {path}")
    return finding["antipattern"], path.as_posix(), finding["snippet"]


def compare(baseline, findings):
    remaining = Counter(fingerprint(item) for item in baseline)
    regressions = []
    for item in findings:
        key = fingerprint(item)
        if remaining[key] > 0:
            remaining[key] -= 1
        else:
            regressions.append(item)
    return regressions, sum(remaining.values())


def scan():
    launcher = [sys.executable, "-IB", str(ROOT / "scripts/ux_engine.py")]
    version = subprocess.check_output([*launcher, "engine-probe"], cwd=ROOT, text=True, timeout=90).strip()
    if version != f"impeccable-engine {ENGINE}":
        raise ValueError(f"motor esperado {ENGINE}, recebido {version!r}")
    result = subprocess.run(
        [*launcher, "detect", "--json", "--no-config", "--no-advisory", *map(str, TARGETS)],
        cwd=ROOT, text=True, stdout=subprocess.PIPE, timeout=90,
    )
    if result.returncode not in (0, 2):
        raise ValueError(f"detector falhou (saída {result.returncode})")
    findings = json.loads(result.stdout)
    if not isinstance(findings, list) or bool(findings) != (result.returncode == 2):
        raise ValueError("JSON e status do detector inconsistentes")
    for finding in findings:
        finding["file"] = fingerprint(finding)[1]
    return findings


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--report", type=Path, help="Caminho para gravar o relatório JSON")
    args = parser.parse_args()
    try:
        token_errors = check_tokens(TOKENS.read_text(encoding="utf-8"), json.loads(SIDECAR.read_text(encoding="utf-8")))
        baseline = json.loads(BASELINE.read_text(encoding="utf-8"))
        if baseline["engine"] != ENGINE or not isinstance(baseline["findings"], list):
            raise ValueError("baseline incompatível com o motor fixado")
        findings = scan()
        regressions, removed = compare(baseline["findings"], findings)
        if args.report:
            args.report.write_text(json.dumps({
                "engine": ENGINE, "findings": findings, "newFindings": regressions,
                "removedFindings": removed, "tokenErrors": token_errors,
            }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError) as error:
        print(f"Checagem de design incompleta: {error}", file=sys.stderr)
        return 2

    for message in token_errors:
        print(message, file=sys.stderr)
    for item in regressions:
        print(f"{item['file']}:{item['line']} {item['antipattern']} — {item['description']}", file=sys.stderr)
    print(f"Impeccable {ENGINE} · {len(findings) - len(regressions)} achados conhecidos · "
          f"{len(regressions)} novos · {removed} removidos · {len(token_errors)} erros de tokens")
    return int(bool(regressions or token_errors))


if __name__ == "__main__":
    sys.exit(main())
