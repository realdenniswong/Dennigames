import {stripTypeScriptTypes} from 'node:module';import {readFileSync,writeFileSync} from 'node:fs';
for(const name of ['parser','touch','game'])writeFileSync('dist/'+name+'-v20.js',stripTypeScriptTypes(readFileSync('src/'+name+'.ts','utf8'),{mode:'transform'}));
