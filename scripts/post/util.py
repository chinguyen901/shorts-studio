#!/usr/bin/env python3
"""Shared helpers for the finishing step: PATH refresh (winget ffmpeg), ffmpeg lookup, word-time cleanup."""
import os, pathlib, shutil, sys

def refresh_path():
    """Tools installed after the shell started (winget ffmpeg, ~/.local/bin) may be missing from PATH."""
    parts = os.environ.get("PATH", "").split(os.pathsep)
    extra = [str(pathlib.Path.home() / ".local/bin")]
    if os.name == "nt":
        try:
            import winreg
            for root, key in ((winreg.HKEY_LOCAL_MACHINE, r"SYSTEM\CurrentControlSet\Control\Session Manager\Environment"),
                              (winreg.HKEY_CURRENT_USER, "Environment")):
                with winreg.OpenKey(root, key) as k:
                    extra += os.path.expandvars(winreg.QueryValueEx(k, "Path")[0]).split(";")
        except OSError:
            pass
        extra.append(os.path.expandvars(r"%LOCALAPPDATA%\Microsoft\WinGet\Links"))
    os.environ["PATH"] = os.pathsep.join(dict.fromkeys(x for x in parts + extra if x))


refresh_path()


def clean_words(words):
    """Make word times strictly ordered and non-overlapping (the engine rejects anything else)."""
    out, last = [], 0.0
    for w in words:
        text = str(w.get("w", "")).strip()
        if not text:
            continue
        s = max(float(w["s"]), last)
        e = max(float(w["e"]), s)
        out.append({"w": text, "s": round(s, 3), "e": round(e, 3)})
        last = out[-1]["e"]
    return out


def ffmpeg():
    exe = shutil.which("ffmpeg")
    if exe:
        return exe
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except ImportError:
        sys.exit("ffmpeg not found: run scripts/setup.ps1")
