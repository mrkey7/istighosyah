

const path = require('path');
const fs = require('fs');
const root = path.resolve(__dirname, '../..');
const config = JSON.parse(fs.readFileSync(path.join(root,'app/path.json'),'utf8'));
module.exports = {
 server:{baseDir:root},
 files:config.development.watch.map(pattern=>path.join(root,pattern)),
 watchEvents:['change','add','unlink'],
 port:config.development.browserSync.port,
 open:config.development.browserSync.open === 1,
 notify:config.development.browserSync.notify === 1,
 ui:config.development.browserSync.ui === 1,
 logPrefix:'Istighosah',logFileChanges:true
};
