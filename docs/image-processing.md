# Image processing

identify checks signatures and dimensions before decoding. The editor supports crop, fixed ratios, rotation, flips, perspective corners, brightness, contrast, saturation, grayscale, sharpening, background flattening and optional PPI metadata. JPEG quality is searched with measured Blob sizes. Dimensions are reduced or enlarged only when the user enables the relevant control.

Browser limits are 40 MB input and a device-aware 8 or 24 megapixel decoded guard. EXIF orientation is normalized by createImageBitmap. New exports do not copy EXIF. Exact byte targets are best-effort and report when they cannot be reached.
