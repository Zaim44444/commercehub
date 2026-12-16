import { useEffect, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { File } from 'expo-file-system';
import * as Picker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useSave } from '@/lib/seller';
import { Action, Photo, s } from './centre';

export async function compressPhoto(asset: Picker.ImagePickerAsset) {
  const context = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > 1280)
    context.resize(asset.width >= asset.height ? { width: 1280 } : { height: 1280 });
  const bitmap = await context.renderAsync();
  const compressed = await bitmap.saveAsync({ format: SaveFormat.JPEG, compress: 0.72 });
  const size = Platform.OS === 'web' ? (await (await fetch(compressed.uri)).blob()).size
    : new File(compressed.uri).size;
  if (!size || size > 768 * 1024) {
    if (Platform.OS === 'web') URL.revokeObjectURL(compressed.uri);
    throw new Error('Choose a smaller image. The upload limit is 768 KB.');
  }
  return compressed.uri;
}

export function usePhotoPicker() {
  const [preview, setPreview] = useState('');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => () => {
    if (Platform.OS === 'web' && preview.startsWith('blob:')) URL.revokeObjectURL(preview);
  }, [preview]);
  async function select(camera: boolean) {
    setProcessing(true);
    setError('');
    try {
      if (camera && !(await Picker.requestCameraPermissionsAsync()).granted) {
        setError('Allow camera access in device settings to take a photo.');
        return;
      }
      // The system library picker grants access to the selected photo only.
      const result = camera ? await Picker.launchCameraAsync({ mediaTypes: ['images'] })
        : await Picker.launchImageLibraryAsync({ mediaTypes: ['images'] });
      if (result.canceled) return;
      const asset = result.assets[0];
      setPreview(await compressPhoto(asset));
    } catch (e) {
      setError(e instanceof Error && /permission|denied/i.test(e.message)
        ? 'Allow photo access in device settings and try again.'
        : 'Unable to prepare this photo. Try another image.');
    } finally { setProcessing(false); }
  }
  function clear() { setPreview(''); setError(''); }
  return { preview, processing, error, select, clear };
}

export async function imageForm(preview: string | null, productId?: number, previousUpdate?: string | null, form = new FormData(), key = 'file') {
  if (productId) form.append('productId', String(productId));
  if (previousUpdate !== undefined) form.append('previousUpdate', previousUpdate ?? '');
  if (preview === null) form.append('remove', 'true');
  else if (!preview) throw new Error('Choose an image first.');
  else if (Platform.OS === 'web') {
    const response = await fetch(preview);
    if (!response.ok) throw new Error('Unable to read this image.');
    form.append(key, await response.blob(), 'image.jpg');
  } else {
    const file = new File(preview);
    if (!file.exists || !file.size) throw new Error('Photo unavailable. Select it again.');
    form.append(key, file);
  }
  return form;
}

export function ImageEditor({ slot, id, productId, previousUpdate, refresh }: {
  slot: 'product' | 'banner' | 'avatar' | 'logo'; id: string | null; productId?: number;
  previousUpdate?: string | null; refresh: () => void;
}) {
  const { preview, processing, error, select, clear } = usePhotoPicker();
  const { confirmSave, busy, message, setMessage } = useSave();

  function upload(remove: boolean) {
    confirmSave(remove ? 'Remove this image?' : 'Save this photo?', async write => {
      await write('images/' + slot, await imageForm(remove ? null : preview, productId, previousUpdate), 'POST');
      clear();
      refresh();
    });
  }

  return <View style={s.card}>
    <Text style={s.heading}>{slot === 'avatar' ? 'Profile photo' : slot === 'logo' ? 'Store logo' : slot === 'banner' ? 'Store banner' : 'Product image'}</Text>
    {preview ? <Image source={preview} contentFit="contain" style={{ height: 170 }} /> : <Photo id={id} wide={slot === 'product' || slot === 'banner'} />}
    {processing || busy ? <Text style={s.muted}>{busy ? 'Saving image…' : 'Preparing image…'}</Text> :
      <View style={s.wrap}>
        <Action light label="Gallery" icon="images-outline" onPress={() => { setMessage(''); void select(false); }} />
        <Action light label="Camera" icon="camera-outline" onPress={() => { setMessage(''); void select(true); }} />
        {preview ? <>
          <Action label={id ? 'Replace' : 'Upload'} onPress={() => upload(false)} />
          <Action light label="Cancel" onPress={clear} />
        </> : id && <Action light label="Remove" onPress={() => upload(true)} />}
      </View>}
    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    {!!message && !error && <Text style={s.muted}>{message}</Text>}
  </View>;
}
