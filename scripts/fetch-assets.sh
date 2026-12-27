#!/usr/bin/env bash
set -euo pipefail

BASE_URL="https://raw.githubusercontent.com/PandhuWibowo/asia-3d-assets/b741fe75cbf71a9cd4b875bd02d5779c88d6a999"
OUT_MODELS="/home/gunturaa/Documents/jogja-life/public/assets/models"
OUT_TEXTURES="/home/gunturaa/Documents/jogja-life/public/assets/textures"
OUT_LICENSES="/home/gunturaa/Documents/jogja-life/public/assets/licenses"

mkdir -p "$OUT_MODELS" "$OUT_TEXTURES" "$OUT_LICENSES"

download() {
  local src="$1"
  local dst="$2"
  if [ -s "$dst" ]; then
    echo "skip: $(basename "$dst")"
    return
  fi
  echo "fetch: $src"
  curl -fL --retry 3 --silent --show-error "$BASE_URL/$src" -o "$dst"
}

# Licenses
download "LICENSE" "$OUT_LICENSES/LICENSE-CC-BY-4.0.txt"
download "LICENSE-Rocketbox.txt" "$OUT_LICENSES/LICENSE-Rocketbox.txt"
download "CREDITS.md" "$OUT_LICENSES/CREDITS-asia-3d-assets.md"

# Milestone 1 core models
download "assets/characters/villager_man/villager_man.glb" "$OUT_MODELS/player.glb"
download "assets/buildings/warung/warung_lod1.glb" "$OUT_MODELS/warung_lod1.glb"
download "assets/buildings/kampung_house/kampung_house_lod1.glb" "$OUT_MODELS/kampung_house_lod1.glb"
download "assets/furniture/wooden_table/wooden_table_lod1.glb" "$OUT_MODELS/wooden_table_lod1.glb"
download "assets/furniture/plastic_chair/plastic_chair_lod1.glb" "$OUT_MODELS/plastic_chair_lod1.glb"
download "assets/furniture/plastic_stool/plastic_stool_lod1.glb" "$OUT_MODELS/plastic_stool_lod1.glb"
download "assets/products/iced_tea_glass/iced_tea_glass_lod1.glb" "$OUT_MODELS/iced_tea_glass_lod1.glb"
download "assets/market/market_umbrella/market_umbrella_lod1.glb" "$OUT_MODELS/market_umbrella_lod1.glb"
download "assets/street/utility_pole/utility_pole_lod1.glb" "$OUT_MODELS/utility_pole_lod1.glb"
download "assets/nature/coconut_palm/coconut_palm_lod1.glb" "$OUT_MODELS/coconut_palm_lod1.glb"
download "assets/nature/banana_plant/banana_plant_lod1.glb" "$OUT_MODELS/banana_plant_lod1.glb"

# Milestone 2 vehicles
download "assets/vehicles/underbone_motorcycle/underbone_motorcycle_lod1.glb" "$OUT_MODELS/underbone_motorcycle_lod1.glb"
download "assets/vehicles/becak/becak_lod1.glb" "$OUT_MODELS/becak_lod1.glb"
download "assets/vehicles/angkot/angkot_lod1.glb" "$OUT_MODELS/angkot_lod1.glb"

# Milestone 3 Condongcatur district buildings & props
download "assets/buildings/minimarket/minimarket_lod1.glb" "$OUT_MODELS/minimarket_lod1.glb"
download "assets/buildings/fuel_station/fuel_station_lod1.glb" "$OUT_MODELS/fuel_station_lod1.glb"
download "assets/buildings/shophouse/shophouse_lod1.glb" "$OUT_MODELS/shophouse_lod1.glb"
download "assets/buildings/small_mosque/small_mosque_lod1.glb" "$OUT_MODELS/small_mosque_lod1.glb"
download "assets/buildings/coffee_kiosk/coffee_kiosk_lod1.glb" "$OUT_MODELS/coffee_kiosk_lod1.glb"
download "assets/buildings/joglo/joglo_lod1.glb" "$OUT_MODELS/joglo_lod1.glb"
download "assets/buildings/closed_kiosk/closed_kiosk_lod1.glb" "$OUT_MODELS/closed_kiosk_lod1.glb"
download "assets/buildings/guard_post/guard_post_lod1.glb" "$OUT_MODELS/guard_post_lod1.glb"
download "assets/vehicles/bakso_cart/bakso_cart_lod1.glb" "$OUT_MODELS/bakso_cart_lod1.glb"
download "assets/street/traffic_light/traffic_light_lod1.glb" "$OUT_MODELS/traffic_light_lod1.glb"
download "assets/nature/mango_tree/mango_tree_lod1.glb" "$OUT_MODELS/mango_tree_lod1.glb"
download "assets/nature/rain_tree/rain_tree_lod1.glb" "$OUT_MODELS/rain_tree_lod1.glb"

# CC0 Poly Haven PBR texture sets (color + normal + arm)
for mat in concrete_pavement_02 concrete_floor_worn_001 aerial_grass_rock worn_plaster_wall clay_roof_tiles_02; do
  for map in color normal arm; do
    download "tools/textures/${mat}_${map}.jpg" "$OUT_TEXTURES/${mat}_${map}.jpg"
  done
done

echo "All Milestone 1-3 assets and PBR textures ready."
ls -lh "$OUT_MODELS"
ls -lh "$OUT_TEXTURES"
