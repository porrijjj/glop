"""Write files that a browser, an agent or another copy of this program may be using at the same moment."""
import os
import time
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

FAR = 1 << 30  # Locks a byte past the end, so anyone can still read the file.


def when(stamp=None, exact=False):
    """A file's time, or now, the way every file here writes it. `exact` keeps two that follow each other within a second in order."""
    at = datetime.now(timezone.utc) if stamp is None else datetime.fromtimestamp(stamp, timezone.utc)
    return f"{at:%Y-%m-%dT%H:%M:%S}{f'.{at.microsecond // 1000:03}' if exact else ''}Z"


def utc(at):
    """People and agents may write any time zone, and times are compared as text."""
    try:
        return when(datetime.fromisoformat(at).timestamp())
    except (ValueError, OSError, OverflowError):  # a day that does not exist
        return at


def reason(e):
    """Why something could not be read or saved, without the full path the system puts in it."""
    return e.strerror if isinstance(e, OSError) and e.strerror else str(e)


def write(path, text):
    """Replace a file only when it changes, and never leave half of one behind."""
    data = text if isinstance(text, bytes) else text.encode("utf-8", "replace")
    if path.is_file() and path.read_bytes() == data:
        return False
    path.parent.mkdir(parents=True, exist_ok=True)
    draft = path.with_name(f"{path.name}.{uuid4().hex[:8]}.tmp")  # its own name, so two writers never share one
    try:
        draft.write_bytes(data)
        for attempt in range(20):
            try:
                draft.replace(path)
                return True
            except PermissionError:  # Windows refuses while someone is reading it
                if attempt == 19:
                    raise
                time.sleep(0.05)
    finally:
        draft.unlink(missing_ok=True)


@contextmanager
def alone(path):
    """Wait until nobody else holds this file. The system lets go by itself when a program ends."""
    with open(path, "rb" if Path(path).is_file() else "ab") as f:  # holding a file someone made read-only is fine
        hold(f)
        try:
            yield
        finally:
            let_go(f)


if os.name == "nt":
    import msvcrt

    def hold(f):
        while True:
            os.lseek(f.fileno(), FAR, os.SEEK_SET)
            try:
                return msvcrt.locking(f.fileno(), msvcrt.LK_NBLCK, 1)
            except OSError:
                time.sleep(0.05)

    def let_go(f):
        os.lseek(f.fileno(), FAR, os.SEEK_SET)
        msvcrt.locking(f.fileno(), msvcrt.LK_UNLCK, 1)
else:
    import fcntl

    def hold(f):
        fcntl.flock(f, fcntl.LOCK_EX)

    def let_go(f):
        fcntl.flock(f, fcntl.LOCK_UN)
