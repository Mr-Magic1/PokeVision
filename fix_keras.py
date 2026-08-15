import zipfile
import json
import os
import shutil

keras_file = "pokemon_classifier_prod.keras"
fixed_keras_file = "pokemon_classifier_prod_fixed.keras"
temp_dir = "temp_keras_unzip"

if os.path.exists(temp_dir):
    shutil.rmtree(temp_dir)

os.makedirs(temp_dir, exist_ok=True)

with zipfile.ZipFile(keras_file, 'r') as zip_ref:
    zip_ref.extractall(temp_dir)

config_path = os.path.join(temp_dir, "config.json")
if os.path.exists(config_path):
    with open(config_path, "r") as f:
        config_data = json.load(f)

    def remove_quantization_config(obj):
        if isinstance(obj, dict):
            obj.pop("quantization_config", None)
            for k, v in obj.items():
                remove_quantization_config(v)
        elif isinstance(obj, list):
            for item in obj:
                remove_quantization_config(item)

    remove_quantization_config(config_data)

    with open(config_path, "w") as f:
        json.dump(config_data, f)

with zipfile.ZipFile(fixed_keras_file, 'w', zipfile.ZIP_DEFLATED) as zipf:
    for root, dirs, files in os.walk(temp_dir):
        for file in files:
            file_path = os.path.join(root, file)
            arcname = os.path.relpath(file_path, temp_dir)
            zipf.write(file_path, arcname)

print("Created", fixed_keras_file)
shutil.rmtree(temp_dir)
