import { isValidImageCrop, type ImageCrop } from "./image-settings";

export function thumbnailCropGeometry(crop: ImageCrop, frameWidth: number, frameHeight: number) {
  if (!isValidImageCrop(crop) || !Number.isFinite(frameWidth) || !Number.isFinite(frameHeight) || frameWidth <= 0 || frameHeight <= 0) return undefined;
  const cropWidth = crop.width * crop.sourceWidth;
  const cropHeight = crop.height * crop.sourceHeight;
  const scale = Math.max(frameWidth / cropWidth, frameHeight / cropHeight);
  return {
    width: crop.sourceWidth * scale,
    height: crop.sourceHeight * scale,
    left: (frameWidth - cropWidth * scale) / 2 - crop.x * crop.sourceWidth * scale,
    top: (frameHeight - cropHeight * scale) / 2 - crop.y * crop.sourceHeight * scale,
  };
}
