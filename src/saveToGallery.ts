import * as MediaLibrary from 'expo-media-library';

export const saveToGallery = async (uri: string): Promise<boolean> => {
  try {
    const { granted } = await MediaLibrary.requestPermissionsAsync(true);
    if (!granted) return false;
    await MediaLibrary.Asset.create(uri);
    return true;
  } catch (e) {
    console.warn('Could not save photo to gallery', e);
    return false;
  }
};