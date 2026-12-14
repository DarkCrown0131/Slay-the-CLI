#!/bin/sh
# Slay the CLI installer: the latest single-file binary for this OS and arch.
#
#   curl -fsSL https://raw.githubusercontent.com/DarkCrown0131/Slay-the-CLI-zh/main/install.sh | sh
#
# Linux and macOS. Windows: download slay-the-cli-windows-x64.zip from the
# latest release and run the exe in Windows Terminal.
set -eu

repo="DarkCrown0131/Slay-the-CLI-zh"
home="${SLAY_HOME:-$HOME/.slay-the-cli}"
dest_dir="$home/app/dist"
dest="$dest_dir/slay"

say() { printf '%s\n' "slay: $*"; }
die() { printf '%s\n' "slay: $*" >&2; exit 1; }

case "$(uname -s)" in
  Linux) os=linux ;;
  Darwin) os=darwin ;;
  *) die "unsupported system $(uname -s); download a build from https://github.com/$repo/releases/latest" ;;
esac
case "$(uname -m)" in
  x86_64 | amd64) arch=x64 ;;
  arm64 | aarch64) arch=arm64 ;;
  *) die "unsupported machine $(uname -m)" ;;
esac

asset="slay-the-cli-$os-$arch"
url="https://github.com/$repo/releases/latest/download/$asset.gz"

tmp="$(mktemp "${TMPDIR:-/tmp}/slay.XXXXXX")"
trap 'rm -f "$tmp"' EXIT INT TERM

say "downloading $asset"
if command -v curl >/dev/null 2>&1; then
  curl -fL --retry 3 -o "$tmp" "$url"
elif command -v wget >/dev/null 2>&1; then
  wget -q -O "$tmp" "$url"
else
  die "this installer needs curl or wget"
fi

gunzip -t "$tmp" || die "the download was incomplete, try again"
mkdir -p "$dest_dir"
gunzip -c "$tmp" > "$dest"
chmod +x "$dest"

"$dest" --help >/dev/null 2>&1 || die "the installed binary failed to run"

say "installed $dest"
say "play with: $dest"
say "put $dest_dir on PATH to run it as slay; rerun this installer to upgrade"
