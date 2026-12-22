"""
Bosh sahifadagi 3D Yer uchun rasmlar: NASA suratlari → `public/osmon/*.webp`.

Manba (ochiq, public domain): NASA Black Marble 2016 (tungi chiroqlar) va
Blue Marble Next Generation (kunduz), GIBS xizmati orqali, 2026-12-22.
Yuklab olish (4 ta surat, ~4.7 MB) manzili:
  https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap
    &VERSION=1.3.0&CRS=EPSG:4326&STYLES=&FORMAT=image/jpeg&LAYERS=…&BBOX=…&WIDTH=…&HEIGHT=…
  tun-yaqin.jpg  VIIRS_Black_Marble          24,42,56,90     4096×2731
  tun-keng.jpg   VIIRS_Black_Marble          -10,-10,86,144  4096×2553
  kun-yaqin.jpg  BlueMarble_NextGeneration   24,42,56,90     4096×2731
  kun-keng.jpg   BlueMarble_NextGeneration   -10,-10,86,144  4096×2553

Yasash:  python scripts/osmon-yer.py <suratlar papkasi> public/osmon

Rasm markazida — Samarqand viloyati. Markaz zichroq, chekka siyrakroq: xuddi
shu formula `engine/shaders-space.ts` ichida ham bor (CHART), ikkalasi birga o'zgaradi.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image

# Tumanlar xaritasining (district-map-data.ts) o'rtasi
LAT, LON = np.radians(39.934), np.radians(66.33)
SPAN, PINCH = 0.68, 3.4
NEAR = (24, 42, 56, 90)
WIDE = (-10, -10, 86, 144)
BLEND_DEGREES = 2.5
SIZES = (2048, 1024)


def load(path: Path) -> np.ndarray:
    return np.asarray(Image.open(path).convert("RGB"), dtype=np.float32) / 255


def sample(image: np.ndarray, box, lat, lon) -> np.ndarray:
    """Ikki chiziqli o'qish: graduslar → rang."""
    south, west, north, east = box
    height, width, _ = image.shape
    x = np.clip((lon - west) / (east - west) * width - 0.5, 0, width - 1.001)
    y = np.clip((north - lat) / (north - south) * height - 0.5, 0, height - 1.001)
    x0, y0 = x.astype(np.int32), y.astype(np.int32)
    fx, fy = (x - x0)[..., None], (y - y0)[..., None]
    top = image[y0, x0] * (1 - fx) + image[y0, x0 + 1] * fx
    low = image[y0 + 1, x0] * (1 - fx) + image[y0 + 1, x0 + 1] * fx
    return top * (1 - fy) + low * fy


def coordinates(size: int):
    """Rasmning har bir nuqtasi Yerning qayerida: x — sharq, y — janub."""
    t = (np.arange(size, dtype=np.float32) + 0.5) / size * 2 - 1
    q = SPAN * np.sinh(t * PINCH) / np.sinh(PINCH)
    east, south = np.meshgrid(q, q)
    angle = np.maximum(np.hypot(east, south), 1e-9)
    s, c = np.sin(angle), np.cos(angle)
    lat = np.arcsin(np.clip(c * np.sin(LAT) - south * s * np.cos(LAT) / angle, -1, 1))
    lon = LON + np.arctan2(east * s, angle * np.cos(LAT) * c + south * np.sin(LAT) * s)
    return np.degrees(lat), np.degrees(lon)


def compose(near: np.ndarray, wide: np.ndarray, lat, lon) -> np.ndarray:
    south, west, north, east = NEAR
    margin = np.minimum.reduce([lat - south, north - lat, lon - west, east - lon])
    mix = np.clip(margin / BLEND_DEGREES, 0, 1)[..., None]
    return sample(wide, WIDE, lat, lon) * (1 - mix) + sample(near, NEAR, lat, lon) * mix


def lights(night: np.ndarray) -> np.ndarray:
    """Tungi suratdan faqat chiroqlar: ko'kimtir yer foni olib tashlanadi."""
    warm = night[..., 0] - 0.45 * night[..., 2]
    return np.clip((warm - 0.075) / 0.5, 0, 1) ** 0.8


def main(source: Path, target: Path) -> None:
    target.mkdir(parents=True, exist_ok=True)
    images = {name: load(source / f"{name}.jpg") for name in ("tun-yaqin", "tun-keng", "kun-yaqin", "kun-keng")}
    lat, lon = coordinates(SIZES[0])
    day = compose(images["kun-yaqin"], images["kun-keng"], lat, lon)
    night = lights(compose(images["tun-yaqin"], images["tun-keng"], lat, lon))
    for name, data, quality in (("kun", day, 70), ("tun", night, 78)):
        full = Image.fromarray((np.clip(data, 0, 1) * 255 + 0.5).astype(np.uint8))
        for size in SIZES:
            path = target / f"yer-{name}-{size}.webp"
            image = full if size == SIZES[0] else full.resize((size, size), Image.Resampling.LANCZOS)
            image.save(path, quality=quality, method=6)
            print(path.name, f"{path.stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
