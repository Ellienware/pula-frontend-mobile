import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useState } from 'react';

export interface AttachedImage {
  /** data:image/jpeg;base64,... — exactly what AssistantRequest.imageDataUrl expects. */
  dataUrl: string;
  /** Local file uri, for rendering the preview without re-decoding the data URL. */
  previewUri: string;
}

interface UseAskPulaImageResult {
  image: AttachedImage | null;
  isProcessing: boolean;
  error: string | null;
  pickFromCamera: () => Promise<void>;
  pickFromGallery: () => Promise<void>;
  clear: () => void;
}

// The backend rejects images over ~8MB once base64-decoded
// (AssistantService.validateImageDataUrl). Resizing to a sane max dimension
// and re-encoding as JPEG at this quality keeps real phone-camera photos
// (often 10-40MB HEIC/PNG) well under that without visibly degrading a
// receipt or product photo.
const MAX_DIMENSION = 1600;
const JPEG_QUALITY = 0.7;

async function processImage(uri: string): Promise<AttachedImage> {
  const context = ImageManipulator.manipulate(uri).resize({ width: MAX_DIMENSION });
  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({ compress: JPEG_QUALITY, format: SaveFormat.JPEG, base64: true });
  if (!saved.base64) {
    throw new Error("Couldn't process that image. Please try a different one.");
  }
  return { dataUrl: `data:image/jpeg;base64,${saved.base64}`, previewUri: saved.uri };
}

export function useAskPulaImage(): UseAskPulaImageResult {
  const [image, setImage] = useState<AttachedImage | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pickFromCamera = useCallback(async () => {
    setError(null);
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setError('Camera access is needed to take a photo. You can allow it in your phone settings.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.9, allowsEditing: false });
    if (result.canceled || !result.assets[0]) return;
    setIsProcessing(true);
    try {
      setImage(await processImage(result.assets[0].uri));
    } catch {
      setError("Couldn't process that photo. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  }, []);

  const pickFromGallery = useCallback(async () => {
    setError(null);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError('Photo library access is needed to choose an image. You can allow it in your phone settings.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ quality: 0.9, allowsEditing: false, mediaTypes: ['images'] });
    if (result.canceled || !result.assets[0]) return;
    setIsProcessing(true);
    try {
      setImage(await processImage(result.assets[0].uri));
    } catch {
      setError("Couldn't process that image. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  }, []);

  const clear = useCallback(() => {
    setImage(null);
    setError(null);
  }, []);

  return { image, isProcessing, error, pickFromCamera, pickFromGallery, clear };
}
