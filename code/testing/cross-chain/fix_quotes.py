#!/usr/bin/env python3
import os
import re

def fix_js_files(directory):
    for root, dirs, files in os.walk(directory):
        for file in files:
            if file.endswith('.js'):
                file_path = os.path.join(root, file)
                try:
                    with open(file_path, 'r', encoding='utf-8') as f:
                        content = f.read()
                    
                    # 修复引号问题
                    original_content = content
                    content = re.sub(r"失败:,\s*error\.message\)", "失败:", error.message)", content)
                    content = re.sub(r"失败:,\s*error\.message;", "失败:", error.message;", content)
                    
                    if content != original_content:
                        with open(file_path, 'w', encoding='utf-8') as f:
                            f.write(content)
                        print(f"Fixed: {file_path}")
                except Exception as e:
                    print(f"Error processing {file_path}: {e}")

if __name__ == "__main__":
    fix_js_files(".")
    print("All JS files processed.")