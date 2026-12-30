/* Rebuilds site/engine from Web KaTrain. Last built from commit 7bbbebb; see the README.
   Usage: node tools/build-engine.mjs <path to a web-katrain checkout with its packages installed>
   Then raise V in site/sw.js so browsers fetch the new files. */
import path from 'node:path';import {pathToFileURL,fileURLToPath} from 'node:url';
const R=path.resolve(process.argv[2])+'/',O=fileURLToPath(new URL('../site/engine/',import.meta.url));
const {build}=await import(pathToFileURL(R+'node_modules/esbuild/lib/main.js'));
import fs from 'node:fs';import zlib from 'node:zlib';
const net=zlib.gunzipSync(fs.readFileSync(R+'public/models/katago-small.bin.gz'));
fs.writeFileSync(O+'net.bin',net);
for(const f of ['tfjs-backend-wasm-simd','tfjs-backend-wasm','tfjs-backend-wasm-threaded-simd'])fs.copyFileSync(R+'node_modules/@tensorflow/tfjs-backend-wasm/dist/'+f+'.wasm',O+'tfjs/'+f+'.wasm');
const banner=`/* Goxira engine worker. Bundled from Web KaTrain (MIT, github.com/Sir-Teo/web-katrain) and TensorFlow.js (Apache-2.0). See LICENSES.txt. */
self.__BASE=self.name;
{const f=self.fetch.bind(self);self.fetch=async(u,o)=>{const r=await f(u,o);if(!String(u.url||u).includes('net.bin')||!r.ok||!r.body)return r;
const rd=r.body.getReader(),a=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;a.push(value);n+=value.length;self.postMessage({type:'dl',got:n})}
return new Response(new Blob(a),{status:200})}}`;
const r=await build({entryPoints:[R+'src/engine/katago/worker.ts'],bundle:true,format:'iife',minify:true,target:'es2020',outfile:O+'worker.js',banner:{js:banner},define:{'__APP_VERSION__':'"goxira-test"','__APP_COMMIT__':'"goxira1"','__APP_COMMIT_DATE__':'"2026-12-29"','import.meta.env.BASE_URL':'self.__BASE','import.meta.env.DEV':'false','import.meta.env.PROD':'true','import.meta.url':'self.__BASE'},logLevel:'info'});
fs.writeFileSync(O+'LICENSES.txt','WEB KATRAIN\n'+fs.readFileSync(R+'LICENSE','utf8')+'\n\n'+fs.readFileSync(R+'THIRD_PARTY_NOTICES.md','utf8')+'\n\nTENSORFLOW.JS\nCopyright Google LLC. Licensed under the Apache License, Version 2.0: https://www.apache.org/licenses/LICENSE-2.0\n\n'+fs.readFileSync(R+'public/native/NOTICE.txt','utf8'));
console.log(net.length);
