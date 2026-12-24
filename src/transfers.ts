export type Progress={stage:string; percent:number; done:boolean; failed?:boolean};
const chunk=3*1024*1024;
const limit=6*1024*1024;
export const size=(bytes:number)=> bytes<1000000?Math.ceil(bytes/1000)+' KB':(bytes/1000000).toFixed(1)+' MB';
export async function sha(bytes:ArrayBuffer) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(n=>n.toString(16).padStart(2,'0')).join('');
}
const update=(stage:string,percent:number,done=false,failed=false)=>
  window.dispatchEvent(new CustomEvent<Progress>('transfer',{detail:{stage,percent,done,failed}}));
async function optimize(file:File) {
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)) return file;
  if(file.size>64*1024*1024)throw Error('Use an image up to 64 MB.');
  const image=await createImageBitmap(file);
  try{
    const canvas=document.createElement('canvas');
    const ratio=Math.min(1,2560/Math.max(image.width,image.height));
    canvas.width=Math.max(1,Math.round(image.width*ratio));
    canvas.height=Math.max(1,Math.round(image.height*ratio));
    const ctx=canvas.getContext('2d');
    if(!ctx) throw Error('Cannot resize this image.');
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    for(const quality of [.91,.82,.72]) {
      const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/webp',quality));
      if(blob?.type==='image/webp' && blob.size<=limit){
        if(file.type==='image/webp' && ratio===1 && file.size<=blob.size)return file;
        return new File([blob],'photo.webp',{type:blob.type});
      }
    }
    throw Error('This picture could not be optimized. Choose a smaller image.');
  }finally{image.close()}
}
type Result={id:string;duplicate?:boolean};
function send(route:string,body:File|object,stage:string,start:number,end:number):Promise<Result> {
  return new Promise((resolve,reject)=>{
    const xhr=new XMLHttpRequest();
    xhr.open('POST','/api/'+route);
    xhr.setRequestHeader('X-Portfolio-Editor','1');
    xhr.setRequestHeader('Content-Type',body instanceof File?'application/octet-stream':'application/json');
    xhr.responseType='json';
    xhr.timeout=180000;
    xhr.upload.onprogress=e=>{
      if(e.lengthComputable)update(stage,Math.round(start+(end-start)*e.loaded/e.total));
    };
    const fail=()=>reject(Object.assign(new Error(xhr.response?.error||'Upload interrupted. Please try again.'),
      {retry:!xhr.status||xhr.status===408||xhr.status===429||xhr.status>=500}));
    xhr.onerror=xhr.ontimeout=xhr.onabort=fail;
    xhr.onload=()=>xhr.status===200 && xhr.response ? resolve(xhr.response) : fail();
    xhr.send(body instanceof File?body:JSON.stringify(body));
  });
}
async function retry<T>(fn:()=>Promise<T>,progress:number) {
  for(let i=0;;i++){
    try{return await fn()}catch(e){
      if(i>=2||!(e as {retry?:boolean}).retry)throw e;
      update('Connection interrupted · retry '+(i+1)+' of 2',progress);
      await new Promise(resolve=>setTimeout(resolve,1000*2**i));
    }
  }
}
export async function transfer(kind:string,source:File) {
  update('Preparing '+source.name,0);
  try {
    const file=kind==='video'?source:await optimize(source);
    const ext=kind==='video'?'mp4':file.type==='application/pdf'?'pdf':'webp';
    if(!file.size || file.size>(kind==='video'?128*1024*1024:limit))throw Error('Choose a smaller file.');
    const id=await sha(await file.arrayBuffer())+'.'+ext;
    const check=await retry(()=>send('check-file',{id,size:file.size},'Checking for duplicates',1,3),1);
    if(check.duplicate){
      update('Already uploaded · reused the existing file',100,true);
      return {id,duplicate:true};
    }
    const stage='Uploading '+size(file.size);
    let result:Result;
    if(file.size<=chunk)result=await retry(()=>send(kind,file,stage,3,98),3);
    else{
      const group=crypto.randomUUID();
      const count=Math.ceil(file.size/chunk);
      for(let index=0;index<count;index++){
        const part=new File([file.slice(index*chunk,(index+1)*chunk)],'part');
        const start=3+90*index/count;
        await retry(()=>send('part?group='+group+'&index='+index,part,stage,start,start+90/count),Math.floor(start));
      }
      result=await retry(()=>send('finish',{group,count,kind,id},'Verifying upload',94,98),94);
    }
    if(result.id!==id)throw Error('Upload verification failed. Check the file type.');
    update(ext==='webp'?'WebP · '+size(source.size)+' → '+size(file.size):'Uploaded · '+size(file.size),100,true);
    return result;
  }catch(e){
    update(e instanceof Error?e.message:'Upload failed',0,true,true);
    throw e;
  }
}
