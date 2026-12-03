import {cp,mkdir,readFile,writeFile} from 'node:fs/promises';
import {build} from 'esbuild';
await mkdir('android-web',{recursive:true});
await cp('public','android-web',{recursive:true});
await build({entryPoints:['src/offline/transport.ts'],bundle:true,format:'iife',globalName:'OfflineBundle',outfile:'android-web/offline.js',target:'es2022',footer:{js:'window.OfflineTransport=OfflineBundle.OfflineTransport;'}});
const html=(await readFile('public/index.html','utf8')).replace(/<script src="https:\/\/telegram\.org\/js\/telegram-web-app\.js"><\/script>/,'<script src="/offline.js"></script>');
await writeFile('android-web/index.html',html);
