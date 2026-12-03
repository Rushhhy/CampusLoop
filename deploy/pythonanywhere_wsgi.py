import os
import sys
from pathlib import Path

home = Path("/home/YOURUSERNAME")
sys.path.insert(0, str(home / "CampusLoop"))

os.environ["CAMPUSLOOP_SECRET_KEY"] = (home / ".campusloop-secret").read_text(
    encoding="utf-8"
).strip()
os.environ["CAMPUSLOOP_HTTPS"] = "1"

from app import app as application
