import os
import zipfile

PROJECT_DIR = r"c:\Users\vikra\Downloads\netshadow-frontend"
OUTPUT_ZIP_1 = r"c:\Users\vikra\Downloads\netshadow-complete-project.zip"
OUTPUT_ZIP_2 = os.path.join(PROJECT_DIR, "netshadow-complete-project.zip")

EXCLUDED_DIRS = {
    ".git",
    ".venv",
    "node_modules",
    "__pycache__",
    "netshadow-full-production",
}

EXCLUDED_FILES = {
    "netshadow-full-production.zip",
    "netshadow-complete-project.zip",
}

def should_exclude(rel_path):
    parts = rel_path.replace("\\", "/").split("/")
    for part in parts:
        if part in EXCLUDED_DIRS:
            return True
    if parts[-1] in EXCLUDED_FILES:
        return True
    return False

def make_zip(out_path):
    count = 0
    with zipfile.ZipFile(out_path, "w", zipfile.ZIP_DEFLATED) as zipf:
        for root, dirs, files in os.walk(PROJECT_DIR):
            dirs[:] = [d for d in dirs if d not in EXCLUDED_DIRS]
            for file in files:
                if file in EXCLUDED_FILES:
                    continue
                full_path = os.path.join(root, file)
                rel_path = os.path.relpath(full_path, PROJECT_DIR)
                if should_exclude(rel_path):
                    continue
                zipf.write(full_path, rel_path)
                count += 1
    print(f"Added {count} files to {out_path}")
    size_mb = os.path.getsize(out_path) / (1024 * 1024)
    print(f"Archive size: {size_mb:.2f} MB")

if __name__ == "__main__":
    make_zip(OUTPUT_ZIP_1)
    # Also save a copy inside project directory
    import shutil
    shutil.copy2(OUTPUT_ZIP_1, OUTPUT_ZIP_2)
    print("Copied zip to project folder as well!")
