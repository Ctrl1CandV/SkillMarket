# Runs Google's Colab CLI on native Windows through uvx.
#
# Usage:  powershell -NoProfile -ExecutionPolicy Bypass -File colab.ps1 <colab args>
#         e.g. ... -File colab.ps1 run --timeout 240 --gpu T4 train.py
#
# Why this wrapper exists: the CLI saves its OAuth token in the OS keyring.
# Windows Credential Manager caps one entry at 2560 bytes (~1280 UTF-16 chars),
# while the Colab token JSON is ~2.5-3 KB, so the save fails with only a stderr
# warning and every later command asks to sign in again. keyrings.alt's
# EncryptedKeyring stores the token in a per-user DPAPI-encrypted file with no
# such limit.
#
# Optional environment variables:
#   COLAB_CLI_VERSION  google-colab-cli version to run (default: 0.8.1, tested;
#                      0.8.0 also passed a full CPU/T4/L4 run on 2026-12-06)
#   COLAB_PYTHON       Python interpreter for uvx (default: let uv choose)

$ErrorActionPreference = 'Stop'
$env:PYTHON_KEYRING_BACKEND = 'keyrings.alt.Windows.EncryptedKeyring'
$env:PYTHONIOENCODING = 'utf-8'
$env:NO_COLOR = '1'

$version = if ($env:COLAB_CLI_VERSION) { $env:COLAB_CLI_VERSION } else { '0.8.1' }
$uvx = Get-Command uvx -ErrorAction SilentlyContinue
if (-not $uvx) {
    [Console]::Error.WriteLine('uvx not found. Install uv first: https://docs.astral.sh/uv/')
    exit 127
}

$uvArgs = @()
if ($env:COLAB_PYTHON) { $uvArgs += @('--python', $env:COLAB_PYTHON) }
$uvArgs += @('--from', "google-colab-cli==$version", '--with', 'keyrings.alt', 'colab')

& $uvx.Source @uvArgs @args
exit $LASTEXITCODE
