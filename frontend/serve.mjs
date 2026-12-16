import {spawn} from 'node:child_process'
const server=spawn('python',['-m','http.server',process.env.PORT || '8080','--bind','127.0.0.1','--directory','frontend/dist'],{stdio:'inherit'})
server.on('exit',code=>process.exit(code??1))
