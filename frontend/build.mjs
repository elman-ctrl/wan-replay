import {cp, copyFile} from 'node:fs/promises'
await cp('src','dist',{recursive:true})
await copyFile('../template/index.html','dist/index.html')
