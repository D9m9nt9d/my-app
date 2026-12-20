import * as MediaLibrary from 'expo-media-library';

export const saveToGallery = async (uri: string) => {
  try {
    const { granted } = await MediaLibrary.requestPermissionsAsync(true);
    if (granted) await MediaLibrary.Asset.create(uri);
  } catch (e) {
    console.warn('Could not save photo to gallery', e);
  }
};