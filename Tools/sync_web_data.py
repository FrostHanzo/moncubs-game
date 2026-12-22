"""Copies the game data (maps, MonCubs, items) from the Unity project into the web version.
Run it after any of the gen_*.py scripts:  python Tools/sync_web_data.py"""
import os, shutil
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = os.path.join(root, "Assets", "Game", "Resources")
dst = os.path.join(root, "Web", "data")
os.makedirs(dst, exist_ok=True)
for name in ("moncubs.json", "maps.json", "items.json", "people.json"):
    shutil.copyfile(os.path.join(src, name), os.path.join(dst, name))
    print("copied", name)
