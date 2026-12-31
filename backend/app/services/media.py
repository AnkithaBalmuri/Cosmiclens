import io
import time
import uuid
from pathlib import Path
from urllib.parse import unquote, urlsplit

import cloudinary.uploader
import cloudinary.utils
import httpx
from cloudinary.exceptions import Error as CloudinaryError
from fastapi import HTTPException
from PIL import ExifTags, Image, ImageFilter, ImageStat, UnidentifiedImageError
from urllib3.exceptions import HTTPError as TransportError

from app.core.config import Settings
from app.schemas.explorer import Analysis

MAX_IMAGE_BYTES = 8 * 1024 * 1024
MAX_PIXELS = 24_000_000


def image_metadata(raw: bytes) -> dict:
    """Read optional camera metadata before the display image is resized."""
    prepare_image(raw)
    with Image.open(io.BytesIO(raw)) as image:
        exif = image.getexif()
        details = exif.get_ifd(ExifTags.IFD.Exif) if exif else {}
        gps = exif.get_ifd(ExifTags.IFD.GPSInfo) if exif else {}
        date = details.get(36867) or exif.get(306)
        capture_date = capture_time = None
        if isinstance(date, str):
            try:
                from datetime import datetime
                parsed = datetime.strptime(date, "%Y:%m:%d %H:%M:%S")
                capture_date, capture_time = parsed.date().isoformat(), parsed.time().isoformat()
            except ValueError:
                pass

        def coordinate(values, direction):
            try:
                value = float(values[0]) + float(values[1])/60 + float(values[2])/3600
                return -value if direction in ("S", "W", b"S", b"W") else value
            except (TypeError, ValueError, IndexError, ZeroDivisionError):
                return None

        lat = coordinate(gps.get(2), gps.get(1))
        lon = coordinate(gps.get(4), gps.get(3))
        return {"width": image.width, "height": image.height, "format": image.format,
                "capture_date": capture_date, "capture_time": capture_time,
                "latitude": lat if lat is not None and abs(lat) <= 90 else None,
                "longitude": lon if lon is not None and abs(lon) <= 180 else None}


def prepare_image(raw: bytes) -> bytes:
    if not raw or len(raw) > MAX_IMAGE_BYTES:
        raise HTTPException(413, "Image must be between 1 byte and 8 MB")
    try:
        with Image.open(io.BytesIO(raw)) as image:
            if image.format not in {"JPEG", "PNG", "WEBP"} or image.width * image.height > MAX_PIXELS:
                raise HTTPException(422, "Use a JPG, PNG or WEBP image up to 24 megapixels")
            image.load()
            image.thumbnail((1600, 1600))
            result = io.BytesIO()
            image.convert("RGB").save(result, format="JPEG", quality=88, optimize=True)
            return result.getvalue()
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError, ValueError):
        raise HTTPException(422, "The image could not be decoded") from None


def pixel_analysis(data: bytes) -> Analysis:
    with Image.open(io.BytesIO(data)) as image:
        sample = image.resize((128, 128))
        means = ImageStat.Stat(sample).mean
        brightness = ImageStat.Stat(sample.convert("L")).mean[0]
        edge = ImageStat.Stat(sample.convert("L").filter(ImageFilter.FIND_EDGES)).mean[0]
    dominant = ["red", "green", "blue"][means.index(max(means))] if max(means)-min(means) > 12 else "neutral"
    return Analysis(category="Unclassified", method="local_pixel_analysis",
                    visual_description=f"The image has a {dominant} colour balance and "
                    f"{'low' if brightness < 85 else 'moderate' if brightness < 170 else 'high'} brightness. "
                    f"Its sampled edge strength is {edge:.1f} on a 0–255 scale.",
                    explanation="This local analysis measures pixels only. It cannot classify an astronomical object.",
                    uncertainty="No astronomical identity can be established from these measurements.")


class MediaStorage:
    def __init__(self, settings: Settings):
        self.settings = settings
        self.root = Path(settings.upload_path).resolve()
        configured = bool(settings.cloudinary_url.get_secret_value())
        self.cloud = settings.storage_mode == "cloudinary" or (settings.storage_mode == "auto" and (configured or settings.app_env == "production"))

    def cloud_options(self) -> dict:
        parsed = urlsplit(self.settings.cloudinary_url.get_secret_value())
        if parsed.scheme != "cloudinary" or not parsed.hostname or not parsed.username or not parsed.password:
            raise HTTPException(503, "Cloudinary is not configured correctly")
        return {"cloud_name": parsed.hostname, "api_key": unquote(parsed.username),
                "api_secret": unquote(parsed.password), "secure": True}

    def put(self, data: bytes) -> dict:
        key = uuid.uuid4().hex
        if self.cloud:
            options = self.cloud_options()
            try:
                response = cloudinary.uploader.upload(io.BytesIO(data), public_id=f"cosmiclens/{key}",
                    type="authenticated", resource_type="image", format="jpg", overwrite=False, **options)
                return {"backend": "cloudinary", "key": response["public_id"], "format": response["format"], "secure_url": response.get("secure_url")}
            except (CloudinaryError, TransportError, OSError, ValueError, KeyError, TypeError):
                raise HTTPException(502, "Cloud image storage is unavailable") from None
        try:
            self.root.mkdir(parents=True, exist_ok=True)
            (self.root / f"{key}.jpg").write_bytes(data)
            return {"backend": "local", "key": key, "format": "jpg"}
        except OSError:
            raise HTTPException(503, "Local image storage is unavailable") from None

    def put_original(self, data: bytes, image_format: str) -> dict:
        extension = {"JPEG": "jpg", "PNG": "png", "WEBP": "webp"}[image_format]
        key = uuid.uuid4().hex
        if self.cloud:
            try:
                result = cloudinary.uploader.upload(io.BytesIO(data), public_id=f"cosmiclens/{key}",
                    type="authenticated", resource_type="image", overwrite=False, **self.cloud_options())
                return {"backend": "cloudinary", "key": result["public_id"], "format": result["format"], "secure_url": result.get("secure_url")}
            except (CloudinaryError, TransportError, OSError, ValueError, KeyError, TypeError):
                raise HTTPException(502, "Cloud image storage is unavailable") from None
        try:
            self.root.mkdir(parents=True, exist_ok=True)
            (self.root / f"{key}.{extension}").write_bytes(data)
            return {"backend": "local", "key": key, "format": extension}
        except OSError:
            raise HTTPException(503, "Local image storage is unavailable") from None

    def read(self, ref: dict) -> bytes:
        if ref["backend"] == "cloudinary":
            try:
                url = cloudinary.utils.private_download_url(ref["key"], ref["format"], type="authenticated",
                    resource_type="image", expires_at=int(time.time())+60, **self.cloud_options())
                response = httpx.get(url, timeout=20)
                response.raise_for_status()
                return response.content
            except (CloudinaryError, httpx.HTTPError, OSError, ValueError, KeyError, TypeError):
                raise HTTPException(502, "Cloud image storage is unavailable") from None
        key = ref["key"]
        if len(key) != 32 or any(c not in "0123456789abcdef" for c in key):
            raise HTTPException(404, "Image not found")
        try:
            extension = ref.get("format", "jpg")
            if extension not in {"jpg", "jpeg", "png", "webp"}:
                raise HTTPException(404, "Image not found")
            return (self.root / f"{key}.{extension}").read_bytes()
        except OSError:
            raise HTTPException(404, "Image not found") from None

    def delete(self, ref: dict) -> None:
        if ref["backend"] == "cloudinary":
            try:
                result = cloudinary.uploader.destroy(ref["key"], type="authenticated", **self.cloud_options())
                if result.get("result") not in {"ok", "not found"}:
                    raise ValueError("delete failed")
            except (CloudinaryError, TransportError, OSError, ValueError, KeyError, TypeError):
                raise HTTPException(502, "Cloud image deletion failed") from None
        else:
            key = ref["key"]
            if len(key) != 32 or any(c not in "0123456789abcdef" for c in key):
                raise HTTPException(404, "Image not found")
            try:
                extension = ref.get("format", "jpg")
                if extension not in {"jpg", "jpeg", "png", "webp"}:
                    raise HTTPException(404, "Image not found")
                (self.root / f"{key}.{extension}").unlink(missing_ok=True)
            except OSError:
                raise HTTPException(503, "Local image deletion failed") from None
