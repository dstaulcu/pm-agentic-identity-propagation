"""Run every sample app's tests, each in its own process (the apps share module names)."""
import glob
import os
import subprocess
import sys

root = os.path.dirname(os.path.abspath(__file__))
failed = []
for folder in sorted(glob.glob(os.path.join(root, "app*"))):
    print(f"== {os.path.basename(folder)}")
    result = subprocess.run([sys.executable, "-m", "unittest", "discover", "-s", folder, "-p", "test_*.py"])
    if result.returncode:
        failed.append(os.path.basename(folder))
print("\nFAILED: " + ", ".join(failed) if failed else "\nAll sample apps pass.")
sys.exit(1 if failed else 0)
