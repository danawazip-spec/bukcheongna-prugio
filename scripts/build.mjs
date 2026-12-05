import {cp,mkdir,rm,readdir,readFile} from 'node:fs/promises';
await rm('dist',{recursive:true,force:true});await mkdir('dist',{recursive:true});await cp('public','dist',{recursive:true,filter:src=>!src.endsWith('/qa.html')});
for(const name of await readdir('dist',{recursive:true}))if(/\.(pdf|mp4|env)$/i.test(name))throw Error('Forbidden deployment file: '+name);
const html=await readFile('dist/index.html','utf8');if(/1855.?1522|1533.?8380|동문건설/.test(html))throw Error('Unrelated project content found');
console.log('Built static site; original media excluded.');
