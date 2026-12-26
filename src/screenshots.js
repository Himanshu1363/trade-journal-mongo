const supported=['image/png','image/jpeg','image/webp']
const isImage=type=>type?.startsWith('image/')

// Extract files synchronously while the browser still exposes the paste event.
// Deliberately leave copied text, HTML and image URLs to the focused field.
export function pastedFile(clipboard){
  const files=Array.from(clipboard?.files||[]).filter(file=>isImage(file.type))
  if(files.length)return files.find(file=>supported.includes(file.type))||files[0]
  for(const item of clipboard?.items||[]){
    if(item.kind!=='file'||!isImage(item.type))continue
    const file=item.getAsFile()
    if(file)return file
  }
  return null
}

// This is only invoked when the user explicitly presses the Paste button.
export async function readClipboardImage(clipboard){
  const fallback='Click a field in this section and paste with your keyboard, or upload the screenshot.'
  if(!clipboard?.read)throw Error('Clipboard access is unavailable. '+fallback)
  let items
  try{items=await clipboard.read()}
  catch{throw Error('Clipboard access was blocked. '+fallback)}
  for(const item of items){
    const type=supported.find(t=>item.types.includes(t))
    if(type){
      try{return await item.getType(type)}
      catch{throw Error('Could not read this screenshot. '+fallback)}
    }
  }
  throw Error('Copy a screenshot first. Use a PNG, JPEG or WebP image.')
}

export function pasteTarget(trade,phase){
  if(phase==='before'||phase==='after')return phase
  if(!trade.before)return 'before'
  if(!trade.after)return 'after'
  return null
}

export async function readScreenshot(file){
  if(!file?.size||!supported.includes(file.type)||file.size>5*1024*1024)
    throw Error('Use a PNG, JPEG or WebP up to 5 MB.')
  const src=await new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(reader.result)
    reader.onerror=reader.onabort=()=>reject(Error('Could not read the screenshot.'))
    reader.readAsDataURL(file)
  })
  const image=new Image()
  image.src=src
  try{await image.decode()}
  catch{throw Error('This screenshot could not be opened. Copy it again or choose a different file.')}
  return src
}
