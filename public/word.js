let fallback;
function loadLocal(){if(!fallback)fallback=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='docx-local.js';script.onload=resolve;script.onerror=()=>{fallback=null;reject(Error('載入失敗'))};document.head.append(script)});return fallback}
// 依「嶺東科技大學幼兒保育系幼兒園教保實習活動課程設計」範本輸出，並照 paginate.js 的分頁結果：
// 每一頁一張表格、頁與頁之間強制換頁，所以頁數與預覽一致。規格見 paginate.js 開頭說明。
function buildWord(X,data){
const {Document,Table,TableRow,TableCell,TextRun,Paragraph,ImageRun}=X;
const F1={ascii:'標楷體',eastAsia:'標楷體',hAnsi:'標楷體',cs:'標楷體'},F2={ascii:'Times New Roman',eastAsia:'標楷體',hAnsi:'Times New Roman',cs:'Times New Roman'};
const para=(t,o={})=>new Paragraph({alignment:o.center?'center':'left',spacing:{before:o.before||0,after:o.after||0,line:o.line||LINE_TW,lineRule:'exact'},children:[new TextRun({text:t,font:o.font||F1,size:o.title?32:22,bold:!!o.title})]});
const paras=(list,o={})=>{const sp=paraSpec(list);return(list.length?list:[{k:'p',t:''}]).map((p,i)=>para(p.t,{...o,before:(sp[i]||{}).before,after:(sp[i]||{}).after}))};
const cell=(children,w,o={})=>new TableCell({width:{size:w,type:'dxa'},columnSpan:o.span||1,verticalAlign:o.vc?'center':'top',verticalMerge:o.vMerge,borders:o.borders,children});
const row=(tw,children)=>new TableRow({cantSplit:true,height:tw?{value:tw,rule:'atLeast'}:undefined,children});
const line=(size,sz)=>({style:'single',size:sz,color:'000000'});
const borders={top:line(0,12),bottom:line(0,12),left:line(0,12),right:line(0,12),insideHorizontal:line(0,4),insideVertical:line(0,4)};
const table=(rows,ws)=>new Table({rows,columnWidths:ws,width:{size:ws.reduce((a,b)=>a+b,0),type:'dxa'},alignment:'center',layout:'fixed',borders,margins:{top:0,bottom:0,left:108,right:108}});
const [C1,C2,C3]=COLS,W12=C1+C2,W23=C2+C3,WALL=C1+C2+C3;
const NOB={style:'nil',size:0,color:'auto'};
const stgB=(prev,next)=>{const b={};if(isStg(prev))b.top=NOB;if(isStg(next))b.bottom=NOB;return Object.keys(b).length?b:undefined};   // 活動階段之間不畫橫線，看起來和範本一樣是一大格
const toRows=(r,prev,next)=>{
  if(r.t==='info')return[
    row(TWH.info,[cell(paras([{k:'p',t:'幼兒年齡層／班別：'+data.age}]),W12,{span:2,vMerge:'restart'}),cell(paras([{k:'p',t:'實習生姓名：'+data.intern}]),C3,{vc:1})]),
    row(TWH.info,[cell(paras([]),W12,{span:2,vMerge:'continue'}),cell(paras([{k:'p',t:'試教班級：'+data.cls}]),C3,{vc:1})]),
    row(TWH.info,[cell(paras([]),W12,{span:2,vMerge:'continue'}),cell(paras([{k:'p',t:'試教日期：'+roc(data.date)}]),C3,{vc:1})])];
  if(r.t==='pair')return[row(TWH.pair,[cell(paras([{k:'p',t:r.label}],{center:1}),C1,{vc:1}),cell(paras(lineParas(r.text)),W23,{span:2,vc:1})])];
  if(r.t==='dom')return[row(TWH.dom,[cell(paras([{k:'p',t:'課程六大領域'}],{center:1}),C1,{vc:1}),cell(paras(domainLines(data).map(t=>({k:'p',t}))),W23,{span:2,vc:1})])];
  if(r.t==='goals')return[row(r.cont?0:TWH.goals,[cell(paras([{k:'p',t:r.label}],{center:1}),C1,{vc:1}),cell(paras(lineParas(r.text)),W23,{span:2})])];
  if(r.t==='head')return[row(TWH.head,[cell(paras([{k:'p',t:'活動過程'}],{center:1}),W12,{span:2,vc:1}),cell(paras([{k:'p',t:'學習指標'}],{center:1}),C3,{vc:1})])];
  if(r.t==='stage'){const b=stgB(prev,next);return[row(0,[cell(paras(r.left,{font:F2}),W12,{span:2,borders:b}),cell(paras(r.right,{font:F2}),C3,{borders:b})])]}
  if(r.t==='fill'){const b=stgB(prev,next);return[row(Math.round(r.h*15),[cell(paras([]),W12,{span:2,borders:b}),cell(paras([]),C3,{borders:b})])]}
  return[row(r.head?TWH.refl:0,[cell(paras([...(r.head?[{k:'p',t:r.head}]:[]),...lineParas(r.text)]),WALL,{span:3})])];
};
const imgCell=j=>{const img=data.photos[j];if(!img)return cell(paras([]),C3,{vc:1});const [w,h]=photoSize(img);return cell([new Paragraph({alignment:'center',children:[new ImageRun({type:'jpg',data:Uint8Array.from(atob(img.src.split(',')[1]),x=>x.charCodeAt(0)),transformation:{width:w,height:h}})]})],C3,{vc:1})};
const photos=[row(TWH.phHead,[cell(paras([{k:'p',t:'照片'}],{center:1}),C3*2,{span:2,vc:1})]),row(TWH.ph1,[imgCell(0),imgCell(1)]),row(TWH.ph2,[imgCell(2),imgCell(3)])];
const breakP=()=>new Paragraph({pageBreakBefore:true,spacing:{before:0,after:0,line:20,lineRule:'exact'},children:[new TextRun({text:'',size:2})]});
const marker=()=>new Paragraph({spacing:{before:0,after:0,line:20,lineRule:'exact'},children:[new TextRun({text:'.',size:2})]});   // 僅供版面測試：量表格底部
const children=[];
paginate(data).forEach((pg,i)=>{
  if(pg.photos){children.push(breakP(),table(photos,[C3,C3]));if(window.__wordMarkers)children.push(marker());return}
  if(i===0)children.push(para(title,{center:1,title:1,line:500}));else children.push(breakP());
  children.push(table(pg.flatMap((r,j)=>toRows(r,pg[j-1],pg[j+1])),COLS));
  if(window.__wordMarkers)children.push(marker());
});
return new Document({styles:{default:{document:{run:{font:F1,size:22},paragraph:{spacing:{after:0}}}}},sections:[{properties:{page:{size:{width:11906,height:16838},margin:{top:850,bottom:850,left:1020,right:1020}}},children}]})}
async function downloadWord(){const btn=$('export');btn.disabled=true;btn.textContent='正在產生…';try{if(!window.docx)await loadLocal();const blob=await docx.Packer.toBlob(buildWord(docx,d));const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='教案_'+(d.name.trim()||'未命名活動').replace(/[\\/:*?"<>|]/g,'_')+'_'+(roc(d.date)||'未填日期')+'.docx';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}catch{alert('Word 檔未能產生，請重新嘗試。')}finally{btn.disabled=false;btn.textContent='⇩　匯出 Word'}}
$('export').onclick=()=>{const missing=Object.entries({age:'幼兒年齡層／班別',intern:'實習生姓名',date:'試教日期',name:'活動名稱'}).filter(([k])=>!d[k].trim()).map(x=>x[1]);if(missing.length)ask('教案還有空白欄位','尚未填寫「'+missing.join('、')+'」。你可以返回補填，或保留空白匯出。','仍要匯出',downloadWord);else downloadWord()};
