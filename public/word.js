let fallback;
function loadLocal(){if(!fallback)fallback=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='docx-local.js';script.onload=resolve;script.onerror=()=>{fallback=null;reject(Error('載入失敗'))};document.head.append(script)});return fallback}
// 依 paginate.js 的分頁結果輸出：每一頁一張表格，頁與頁之間強制換頁，所以頁數與預覽一致。
// 行高固定為 15pt（exact），與預覽的 20px 相同，避免字型度量差異造成多出空白頁。
function buildWord(X,data){
const {Document,Table,TableRow,TableCell,TextRun,Paragraph,ImageRun}=X;
const font={ascii:'標楷體',eastAsia:'標楷體',hAnsi:'標楷體',cs:'標楷體'},cols=[2367,3846,3649],width=9862;
const p=(t,opt={})=>new Paragraph({alignment:opt.center?'center':'left',spacing:{before:0,after:0,line:opt.title?400:300,lineRule:'exact'},children:[new TextRun({text:t,font,size:opt.title?32:24,bold:!!opt.title})]});
const cell=(t,span=1,opts={})=>new TableCell({columnSpan:span,verticalAlign:'center',children:String(t).split(/\r?\n/).map(v=>p(v,{center:opts.center})),...opts});
const row=(...children)=>new TableRow({children,cantSplit:true}),pair=(a,b)=>row(cell(a),cell(b,2));
const borders=Object.fromEntries(['top','bottom','left','right','insideHorizontal','insideVertical'].map(k=>[k,{style:'single',size:4,color:'333333'}]));
const table=(rows,ws)=>new Table({rows,columnWidths:ws,width:{size:width,type:'dxa'},layout:'fixed',borders,margins:{top:65,bottom:65,left:85,right:85}});
const toRows=r=>{
  if(r.t==='info')return[row(cell('幼兒年齡層／班別：'+data.age,2,{verticalMerge:'restart'}),cell('實習生姓名：'+data.intern)),row(cell('',2,{verticalMerge:'continue'}),cell('試教班級：'+data.cls)),row(cell('',2,{verticalMerge:'continue'}),cell('試教日期：'+roc(data.date)))];
  if(r.t==='pair')return[pair(r.label,r.text)];
  if(r.t==='head')return[row(cell('活動過程',2,{center:true}),cell('學習指標',1,{center:true}))];
  if(r.t==='stage')return[row(cell(r.a,2),cell(r.b))];
  // 試教省思：至少保留約 8 行的書寫空間（2550 twips = 170px，與預覽 .refl 相同），文字從上方開始
  return[new TableRow({cantSplit:true,...(r.head?{height:{value:2550,rule:'atLeast'}}:{}),children:[cell((r.head?r.head+'\n':'')+r.text,3,{verticalAlign:'top'})]})];
};
const breakP=()=>new Paragraph({pageBreakBefore:true,spacing:{before:0,after:0,line:20,lineRule:'exact'},children:[new TextRun({text:'',size:2})]});
const photos=[row(cell('照片',2,{center:true}))];for(let i=0;i<4;i+=2){photos.push(new TableRow({height:{value:3300,rule:'atLeast'},children:[i,i+1].map(j=>{const img=data.photos[j];if(!img)return cell('');const ratio=Math.min(300/img.w,202/img.h,1);return cell('',1,{children:[new Paragraph({alignment:'center',children:[new ImageRun({type:'jpg',data:Uint8Array.from(atob(img.src.split(',')[1]),x=>x.charCodeAt(0)),transformation:{width:Math.max(1,Math.round(img.w*ratio)),height:Math.max(1,Math.round(img.h*ratio))}})]})]})})}))}
const children=[];
paginate(data).forEach((pg,i)=>{
  if(pg.photos){children.push(breakP(),table(photos,[4931,4931]));return}
  if(i===0)children.push(p(title,{center:true,title:true}));else children.push(breakP());
  children.push(table(pg.flatMap(toRows),cols));
});
return new Document({styles:{default:{document:{run:{font,size:24},paragraph:{spacing:{after:0}}}}},sections:[{properties:{page:{size:{width:11906,height:16838},margin:{top:850,bottom:850,left:1022,right:1022}}},children}]})}
async function downloadWord(){const btn=$('export');btn.disabled=true;btn.textContent='正在產生…';try{if(!window.docx)await loadLocal();const blob=await docx.Packer.toBlob(buildWord(docx,d));const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='教案_'+(d.name.trim()||'未命名活動').replace(/[\\/:*?"<>|]/g,'_')+'_'+(roc(d.date)||'未填日期')+'.docx';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}catch{alert('Word 檔未能產生，請重新嘗試。')}finally{btn.disabled=false;btn.textContent='⇩　匯出 Word'}}
$('export').onclick=()=>{const missing=Object.entries({age:'幼兒年齡層／班別',intern:'實習生姓名',date:'試教日期',name:'活動名稱'}).filter(([k])=>!d[k].trim()).map(x=>x[1]);if(missing.length)ask('教案還有空白欄位','尚未填寫「'+missing.join('、')+'」。你可以返回補填，或保留空白匯出。','仍要匯出',downloadWord);else downloadWord()};
