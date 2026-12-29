const fs = require('node:fs')
const path = require('node:path')
const yazl = require('yazl')
const zip = new yazl.ZipFile()
function add(directory, base = '') {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const relative = path.posix.join(base, entry.name)
    if (entry.isDirectory()) add(path.join(directory, entry.name), relative)
    else zip.addFile(path.join(directory, entry.name), relative)
  }
}
add('dist')
zip.outputStream.pipe(fs.createWriteStream('it-kit.wox')).on('close', () => console.log('Created it-kit.wox'))
zip.end()
