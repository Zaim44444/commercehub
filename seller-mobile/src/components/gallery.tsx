import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Image } from 'expo-image';
import * as Picker from 'expo-image-picker';
import { Action, Photo, green, s } from './centre';
import { compressPhoto, imageForm } from './image-editor';

type Entry = { id?: string; uri?: string };
const limit = 5;

export function useGallery(original: string[]) {
  const [items, setItems] = useState<Entry[]>(() => original.map(id => ({ id })));
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState('');
  const previews = useRef<string[]>([]);
  useEffect(() => {
    const urls = previews.current;
    return () => {
      if (Platform.OS === 'web') urls.forEach(uri => URL.revokeObjectURL(uri));
    };
  }, []);

  async function select(camera: boolean, replace?: number) {
    const remaining = replace === undefined ? limit - items.length : 1;
    if (remaining <= 0) return;
    setProcessing(true);
    setError('');
    try {
      if (camera && !(await Picker.requestCameraPermissionsAsync()).granted)
        throw new Error('Allow camera access in settings.');
      const result = camera ? await Picker.launchCameraAsync({ mediaTypes: ['images'] })
        : await Picker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: remaining > 1,
          selectionLimit: remaining, orderedSelection: true });
      if (result.canceled) return;
      const next = [...items];
      const errors: string[] = [];
      for (const [i, asset] of result.assets.slice(0, remaining).entries()) {
        setProgress(`Preparing ${i + 1} of ${result.assets.length}`);
        try {
          const uri = await compressPhoto(asset);
          previews.current.push(uri);
          if (replace === undefined) next.push({ uri });
          else next[replace] = { uri };
        } catch {
          errors.push(`Selection ${i + 1} failed. Choose a readable photo under 768 KB after compression.`);
        }
      }
      setItems(next);
      setError(errors.join('\n'));
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to select photos.'); }
    finally { setProcessing(false); setProgress(''); }
  }

  function move(index: number, target: number) {
    const next = [...items];
    const [entry] = next.splice(index, 1);
    if (target >= 0) next.splice(target, 0, entry);
    setItems(next);
  }

  async function prepare(version: string | null) {
    const form = new FormData();
    form.append('previousUpdate', version ?? '');
    form.append('count', String(items.length));
    for (const [i, entry] of items.entries()) {
      if (entry.id) form.append('image' + i, entry.id);
      else {
        setProgress(`Attaching image ${i + 1} of ${items.length}`);
        try { await imageForm(entry.uri ?? '', undefined, undefined, form, 'image' + i); }
        catch { throw new Error(`Image ${i + 1} unavailable. Replace it and retry.`); }
      }
    }
    setProgress(`Saving gallery · ${items.length} images`);
    return form;
  }
  const changed = original.length !== items.length || items.some((entry,i) => !entry.id || entry.id !== original[i]);
  return { items, changed, processing, error, progress, select, move, prepare };
}

export function GalleryEditor({ gallery, disabled, busy }: {
  gallery: ReturnType<typeof useGallery>; disabled: boolean; busy: boolean;
}) {
  const { items, select, move, error, processing, progress } = gallery;
  return <View style={{ gap: 12 }}>
    <Text style={s.heading}>{items.length}/5 images</Text>
    {items.map((entry,i) => <View key={entry.id ?? entry.uri} style={{ gap: 6 }}>
      <View style={s.row}>
        {entry.uri ? <Image source={entry.uri} cachePolicy="none" style={{ width: 72, height: 72, borderRadius: 12 }} />
          : <Photo id={entry.id} size={72} />}
        <Text style={s.label}>{i === 0 ? 'Primary image' : 'Image ' + (i + 1)}</Text>
      </View>
      <View style={s.wrap}>
        {i > 0 && <Action disabled={disabled} light label="Make primary" onPress={() => move(i, 0)} />}
        {i > 1 && <Action disabled={disabled} light label="Earlier" onPress={() => move(i, i - 1)} />}
        {i < items.length - 1 && <Action disabled={disabled} light label="Later" onPress={() => move(i, i + 1)} />}
        <Action disabled={disabled} light label="Replace" onPress={() => select(false, i)} />
        <Action disabled={disabled} light label="Remove" onPress={() => move(i, -1)} />
      </View>
    </View>)}
    {items.length < limit && <View style={s.wrap}>
      <Action disabled={disabled} light label="Add images" icon="images-outline" onPress={() => select(false)} />
      <Action disabled={disabled} light label="Camera" icon="camera-outline" onPress={() => select(true)} />
    </View>}
    {(processing || busy) && <View style={s.row}><ActivityIndicator color={green} /><Text>{progress || 'Saving product…'}</Text></View>}
    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
  </View>;
}

export function Carousel({ ids }: { ids: string[] }) {
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const active = Math.max(0, Math.min(index, ids.length - 1));
  useEffect(() => {
    scroll.current?.scrollTo({ x: active * width, animated: false });
  }, [width, active]);
  if (!ids.length) return <Photo wide id={null} />;
  return <View style={s.card}>
    <View onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 && <ScrollView ref={scroll} horizontal pagingEnabled showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={event => setIndex(Math.round(event.nativeEvent.contentOffset.x / width))}>
        {ids.map(id => <View key={id} style={{ width }}><Photo wide id={id} /></View>)}
      </ScrollView>}
    </View>
    <Text style={s.label}>{active + 1} / {ids.length}{active === 0 ? ' · Primary' : ''}</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      {ids.map((id,i) => <Pressable key={id} accessibilityRole="button" accessibilityLabel={'Image ' + (i + 1)}
        accessibilityState={{ selected: active === i }} onPress={() => setIndex(i)}
        style={{ marginRight: 6, borderWidth: 2, borderRadius: 14, borderColor: i === active ? green : 'transparent' }}>
        <Photo id={id} size={48} />
      </Pressable>)}
    </ScrollView>
  </View>;
}
