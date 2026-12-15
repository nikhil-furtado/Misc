"""Spike: foundry_kit is a PEP 420 namespace package, so modules copied side by side merge into one import root."""

import subprocess
import sys
import textwrap


def make_module(root, module_id, name):
    package = root / module_id / "foundry_kit" / name
    package.mkdir(parents=True)
    (package / "__init__.py").write_text(f"NAME = {name!r}\n")
    return root / module_id


def test_two_modules_share_one_foundry_kit_import_root(tmp_path):
    first = make_module(tmp_path, "py-alpha", "alpha")
    second = make_module(tmp_path, "py-beta", "beta")
    program = textwrap.dedent(
        """
        import foundry_kit, foundry_kit.alpha, foundry_kit.beta
        assert foundry_kit.__file__ is None, "foundry_kit must have no __init__.py anywhere"
        assert len(list(foundry_kit.__path__)) == 2
        print(foundry_kit.alpha.NAME, foundry_kit.beta.NAME)
        """
    )
    result = subprocess.run(
        [sys.executable, "-c", program],
        cwd=tmp_path,
        env={"PYTHONPATH": f"{first}:{second}"},
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode == 0, result.stderr
    assert result.stdout.split() == ["alpha", "beta"]
