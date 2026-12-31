import sharp from 'sharp';
import { readdir, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
const source = 'C:/Users/HYPESTDAW/Documents/ONG/fundacion-unaisone/assets/Communities';
const target = 'public/assets/observatorio-banners';
await mkdir(target, { recursive: true });
const files = (await readdir(source)).filter(f => /\.(jpg|jpeg|png|webp)$/i.test(f)).sort();
const manifest = [];
for (const [i, file] of files.entries()) {
  const name = `territorio-${String(i + 1).padStart(2,'0')}.webp`;
  await sharp(path.join(source,file)).rotate().resize({width:1600, withoutEnlargement:true}).webp({quality:85}).toFile(path.join(target,name));
  manifest.push({ image:`/assets/observatorio-banners/${name}`, original:file });
}
await writeFile('app/observatorio/banner-manifest.json', JSON.stringify(manifest,null,2));
console.log(`${manifest.length} imágenes preparadas`);
