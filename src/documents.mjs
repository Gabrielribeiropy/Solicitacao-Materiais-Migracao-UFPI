import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { PassThrough } from 'node:stream';
import { read, utils, write } from 'xlsx';

const normalize=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const aliases={
  code:['codigo','cod','id','codigo do produto','item','numero do item'],
  name:['produto','nome','material','nome do produto','descricao do item','descricao resumida','denominacao'],
  description:['descricao','descricao completa','especificacao','detalhamento'],
  unit:['unidade','unid','unidade de fornecimento','und','medida'],
};

export async function parseWorkbook(buffer){
  let workbook;try{workbook=read(buffer,{type:'buffer',dense:true,cellFormula:false,cellHTML:false});}catch{throw Object.assign(new Error('Não foi possível ler a planilha Excel.'),{status:400});}
  const sheet=workbook.Sheets[workbook.SheetNames[0]];if(!sheet)throw Object.assign(new Error('A planilha não possui abas.'),{status:400});
  const rows=utils.sheet_to_json(sheet,{header:1,defval:'',raw:true});
  let best={row:0,score:0,map:{},headers:[]};
  for(let rowNumber=1;rowNumber<=Math.min(rows.length,20);rowNumber++){
    const headers=(rows[rowNumber-1]||[]).map(value=>String(value??'').trim());
    const map={};headers.forEach((header,index)=>{const clean=normalize(header);for(const [field,names] of Object.entries(aliases))if(!map[field]&&names.some(name=>clean===name||clean.includes(name)))map[field]=index+1;});
    const score=Object.keys(map).length+(map.code?2:0)+(map.name?2:0);if(score>best.score)best={row:rowNumber,score,map,headers};
  }
  if(!best.map.code||!best.map.name)throw Object.assign(new Error('Não foi possível identificar as colunas de código e produto. Use cabeçalhos como Código e Produto/Descrição.'),{status:400});
  const products=[],codes=new Map(),duplicates=[];
  for(let rowNumber=best.row+1;rowNumber<=rows.length;rowNumber++){
    const row=rows[rowNumber-1]||[],code=String(row[best.map.code-1]??'').trim(),name=String(row[best.map.name-1]??'').trim(),unit=best.map.unit?String(row[best.map.unit-1]??'').trim():'';if(!code&&!name)continue;if(!code||!name||!unit)continue;
    if(codes.has(code))duplicates.push(`${code} (linhas ${codes.get(code)} e ${rowNumber})`);else codes.set(code,rowNumber);
    const metadata={};best.headers.forEach((header,index)=>{if(!header||Object.values(best.map).includes(index+1))return;const value=String(row[index]??'').trim();if(value)metadata[header]=value;});
    products.push({code,name,description:best.map.description&&best.map.description!==best.map.name?String(row[best.map.description-1]??'').trim():'',unit,metadata,rowNumber});
  }
  if(!products.length)throw Object.assign(new Error('Nenhum produto válido foi encontrado.'),{status:400});
  return {sheetName:workbook.SheetNames[0],title:rows.slice(0,best.row-1).flat().map(value=>String(value??'').trim()).find(value=>/CCN.*MATERIAL/i.test(value))||'',headerRow:best.row,fieldMap:best.map,headers:best.headers,products,duplicates};
}

const whole=value=>String(Math.round(Number(value)||0));
export async function generatePdf(context,items){
  return new Promise((resolve,reject)=>{
    const doc=new PDFDocument({size:'A4',margin:42,bufferPages:true,info:{Title:`Solicitação ${context.protocol||context.requestId}`,Author:'CCN/UFPI'}}),stream=new PassThrough(),chunks=[];doc.pipe(stream);stream.on('data',chunk=>chunks.push(chunk));stream.on('error',reject);doc.on('error',reject);
    const left=42,right=553,width=511;
    doc.rect(left,38,width,5).fill('#123e62');
    doc.fillColor('#587085').font('Helvetica-Bold').fontSize(8).text('UNIVERSIDADE FEDERAL DO PIAUÍ  /  CENTRO DE CIÊNCIAS DA NATUREZA',left,57,{width});
    doc.fillColor('#17344d').font('Helvetica-Bold').fontSize(20).text('Solicitação de materiais',left,80,{width});
    doc.fillColor('#41617b').font('Helvetica').fontSize(10).text(context.typeName,left,108,{width});
    doc.roundedRect(left,135,width,55,6).fill('#eef4f8');
    for(const [index,[label,value]] of [['PROTOCOLO',context.protocol],['COMPETÊNCIA',context.competency],['ENVIADO EM',context.submittedAt]].entries()){const x=left+14+index*170;doc.fillColor('#6a8091').font('Helvetica-Bold').fontSize(8).text(label,x,146,{width:160});doc.fillColor('#18374f').font('Helvetica-Bold').fontSize(11).text(String(value||'—'),x,160,{width:160});}
    const contact=[context.email,context.phone].filter(Boolean).join('  ·  ');
    const rows=[['Setor',context.sectorName],['Bloco',context.block],['Responsável',context.responsibleName],...(context.siape?[['SIAPE',context.siape]]:[]),...(contact?[['Contato',contact]]:[]),...(context.submittedBy?[['Enviado por',context.submittedBy]]:[])].filter(([,value])=>value);
    let y=206;for(const [label,value] of rows){doc.fillColor('#60758b').font('Helvetica').fontSize(9.5).text(label,left,y,{width:90});doc.fillColor('#182b3e').font('Helvetica-Bold').text(String(value),left+95,y,{width:width-95});y+=17;}
    const header=top=>{doc.rect(left,top,width,27).fill('#123e62');doc.fillColor('#fff').font('Helvetica-Bold').fontSize(8).text('CÓDIGO',left+9,top+9,{width:92}).text('DESCRIÇÃO DO MATERIAL',left+104,top+9,{width:244}).text('UN.',left+353,top+9,{width:48}).text('SALDO',left+403,top+9,{width:48,align:'right'}).text('PEDIDO',left+456,top+9,{width:48,align:'right'});return top+27;};
    y=header(y+12);
    for(const [index,item] of items.entries()){
      doc.font('Helvetica').fontSize(8.5);const height=Math.max(30,doc.heightOfString(String(item.name),{width:238})+14);
      if(y+height>744){doc.addPage();doc.fillColor('#587085').font('Helvetica-Bold').fontSize(8).text(`${context.protocol}  ·  ${context.sectorName}`,left,45,{width});y=header(66);}
      if(index%2===0)doc.rect(left,y,width,height).fill('#f6f9fb');
      doc.fillColor('#23394b').font('Helvetica').fontSize(8.5).text(String(item.code),left+9,y+8,{width:92}).text(String(item.name),left+104,y+8,{width:238}).text(String(item.unit||''),left+353,y+8,{width:48}).text(whole(item.previousBalance),left+403,y+8,{width:48,align:'right'});
      doc.font('Helvetica-Bold').text(whole(item.quantity),left+456,y+8,{width:48,align:'right'});
      doc.strokeColor('#e2eaf0').lineWidth(.5).moveTo(left,y+height).lineTo(right,y+height).stroke();y+=height;
    }
    const pages=doc.bufferedPageRange();for(let index=0;index<pages.count;index++){doc.switchToPage(index);doc.strokeColor('#dce6ed').lineWidth(.7).moveTo(left,766).lineTo(right,766).stroke();doc.fillColor('#60798d').font('Helvetica').fontSize(8).text(`Protocolo ${context.protocol}  ·  Sistema de Solicitação de Materiais do CCN`,left,776,{width:360,lineBreak:false}).text(`Página ${index+1} de ${pages.count}`,right-120,776,{width:120,align:'right',lineBreak:false});}
    doc.end();stream.on('end',()=>resolve(Buffer.concat(chunks)));
  });
}

export async function generateExcel(title,headers,rows){
  const workbook=new ExcelJS.Workbook(),sheet=workbook.addWorksheet(title.slice(0,31));
  sheet.addRow(headers);
  for(const row of rows)sheet.addRow(row);
  sheet.getRow(1).font={bold:true,color:{argb:'FFFFFFFF'}};
  sheet.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF073D73'}};
  sheet.views=[{state:'frozen',ySplit:1}];
  sheet.autoFilter={from:'A1',to:sheet.getRow(1).getCell(headers.length).address};
  for(let col=1;col<=headers.length;col++)sheet.getColumn(col).width=Math.min(48,Math.max(14,...rows.map(row=>String(row[col-1]??'').length+2),String(headers[col-1]).length+2));
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

export function generateCatalogExcel(context,items,format='xlsx'){
  const rows=[
    [`CCN - PEDIDO DE MATERIAL ${context.typeName.toUpperCase()}`],
    [`UNIDADE ADMINISTRATIVA SOLICITANTE: ${context.sectorName||''}`],
    [`PESSOA RESPONSÁVEL PELA DEMANDA: ${context.responsibleName||''}`,`MATRÍCULA/SIAPE: ${context.siape||''}`],
    [`E-MAIL/TELEFONE: ${context.contact||''}`,`MÊS: ${context.monthName.toUpperCase()}/${context.year}`],
    ['ITEM','DESCRIÇÃO DO ITEM','UND.','SALDO ANT.','PEDIDO ATUAL'],
    ...items.map(item=>[item.code,item.name,item.unit,item.previous_balance??'',item.quantity||''])
  ];
  const workbook=utils.book_new(),sheet=utils.aoa_to_sheet(rows);
  sheet['!cols']=[{wch:20},{wch:70},{wch:17},{wch:17},{wch:20}];
  utils.book_append_sheet(workbook,sheet,'Pedido de material');
  return Buffer.from(write(workbook,{type:'buffer',bookType:format}));
}

export async function generateCatalogPdf(context,items){
  return new Promise((resolve,reject)=>{
    const doc=new PDFDocument({size:'A4',margin:42,bufferPages:true,info:{Title:`Materiais ${context.typeName} ${context.monthName}/${context.year}`,Author:'CCN/UFPI'}}),stream=new PassThrough(),chunks=[];
    doc.pipe(stream);stream.on('data',chunk=>chunks.push(chunk));stream.on('error',reject);doc.on('error',reject);
    const left=42,right=553,width=511;
    const heading=()=>{
      doc.rect(left,38,width,5).fill('#123e62');
      doc.fillColor('#587085').font('Helvetica-Bold').fontSize(8).text('UNIVERSIDADE FEDERAL DO PIAUÍ  /  CENTRO DE CIÊNCIAS DA NATUREZA',left,57,{width});
      doc.fillColor('#17344d').font('Helvetica-Bold').fontSize(20).text('Lista de materiais',left,80,{width});
      doc.fillColor('#41617b').font('Helvetica').fontSize(10).text(context.typeName,left,108,{width});
      doc.roundedRect(left,135,width,55,6).fill('#eef4f8');
      doc.fillColor('#6a8091').font('Helvetica-Bold').fontSize(8).text('COMPETÊNCIA',left+14,146).text('PRAZO DE SOLICITAÇÃO',left+262,146);
      doc.fillColor('#18374f').font('Helvetica-Bold').fontSize(12).text(`${context.monthName}/${context.year}`,left+14,160).text(context.deadline||'A definir',left+262,160);
      if(context.sectorName){doc.fillColor('#587085').font('Helvetica').fontSize(9).text(`Setor: ${context.sectorName}`,left,202,{width}).text(`Responsável: ${context.responsibleName||'Não informado'}  ·  SIAPE: ${context.siape||'Não informado'}`,left,218,{width}).text(`Contato: ${context.contact||'Não informado'}`,left,234,{width});return 258;}
      doc.fillColor('#587085').font('Helvetica').fontSize(9).text('Relação de itens disponibilizada pela Direção do CCN aos setores cadastrados.',left,207,{width});return 232;
    };
    const tableHeader=y=>{doc.rect(left,y,width,27).fill('#123e62');doc.fillColor('#fff').font('Helvetica-Bold').fontSize(8).text('CÓDIGO',left+9,y+9,{width:92}).text('DESCRIÇÃO DO MATERIAL',left+104,y+9,{width:244}).text('UN.',left+353,y+9,{width:48}).text('SALDO',left+403,y+9,{width:48,align:'right'}).text('PEDIDO',left+456,y+9,{width:48,align:'right'});return y+27;};
    let y=tableHeader(heading());
    for(const [index,item] of items.entries()){
      doc.font('Helvetica').fontSize(8.5);const height=Math.max(30,doc.heightOfString(String(item.name),{width:238})+14);
      if(y+height>744){doc.addPage();doc.fillColor('#587085').font('Helvetica-Bold').fontSize(8).text(`${context.typeName}  ·  ${context.monthName}/${context.year}`,left,45,{width});y=tableHeader(66);}
      if(index%2===0)doc.rect(left,y,width,height).fill('#f6f9fb');
      doc.fillColor('#23394b').font('Helvetica').fontSize(8.5).text(String(item.code),left+9,y+8,{width:92}).text(String(item.name),left+104,y+8,{width:238}).text(String(item.unit||''),left+353,y+8,{width:48}).text(item.previous_balance==null?'':String(item.previous_balance),left+403,y+8,{width:48,align:'right'}).text(item.quantity?String(item.quantity):'',left+456,y+8,{width:48,align:'right'});
      doc.strokeColor('#e2eaf0').lineWidth(.5).moveTo(left,y+height).lineTo(right,y+height).stroke();y+=height;
    }
    const pages=doc.bufferedPageRange();for(let index=0;index<pages.count;index++){doc.switchToPage(index);doc.strokeColor('#dce6ed').lineWidth(.7).moveTo(left,766).lineTo(right,766).stroke();doc.fillColor('#60798d').font('Helvetica').fontSize(8).text('CCN / UFPI  ·  Materiais',left,776,{width:260}).text(`Página ${index+1} de ${pages.count}`,right-120,776,{width:120,align:'right'});}
    doc.end();stream.on('end',()=>resolve(Buffer.concat(chunks)));
  });
}

// Comprovante de entrega para impressão: o setor assina ao retirar o material.
export async function generateDeliveryPdf(context,items){
  return new Promise((resolve,reject)=>{
    const doc=new PDFDocument({size:'A4',margin:42,info:{Title:`Comprovante de entrega ${context.protocol}`,Author:'CCN/UFPI'}}),stream=new PassThrough(),chunks=[];doc.pipe(stream);stream.on('data',chunk=>chunks.push(chunk));
    doc.fillColor('#073d73').font('Helvetica-Bold').fontSize(18).text('CCN / UFPI');doc.fontSize(13).text('COMPROVANTE DE ENTREGA DE MATERIAIS');doc.strokeColor('#d5e2ed').moveTo(42,105).lineTo(553,105).stroke();
    let y=120;doc.fontSize(10);for(const [label,value] of [['Protocolo',context.protocol],['Lista',context.typeName],['Competência',context.competency],['Setor',context.sectorName],['Bloco',context.block],['Responsável',context.responsibleName],['Telefone',context.phone||'—'],['Emitido em',context.issuedAt]]){doc.fillColor('#60758b').font('Helvetica').text(`${label}:`,42,y,{width:90});doc.fillColor('#182b3e').font('Helvetica-Bold').text(String(value||'—'),132,y,{width:400});y+=18;}
    const header=top=>{doc.save().rect(42,top,511,22).fill('#073d73').fillColor('#fff').fontSize(8).font('Helvetica-Bold');doc.text('CÓDIGO',48,top+7,{width:80});doc.text('MATERIAL',132,top+7,{width:220});doc.text('UN.',356,top+7,{width:44});doc.text('PEDIDO',402,top+7,{width:44,align:'right'});doc.text('APROVADO',448,top+7,{width:50,align:'right'});doc.text('ENTREGUE',500,top+7,{width:48,align:'right'});doc.restore();return top+22;};
    y=header(y+10);doc.fontSize(8.5);
    items.forEach((item,index)=>{const height=Math.max(26,doc.heightOfString(String(item.name),{width:220})+12);if(y+height>690){doc.addPage();y=header(48);}doc.save().rect(42,y,511,height).fill(index%2?'#f4f7fa':'#ffffff');doc.fillColor('#1b3146').font('Helvetica').text(String(item.code),48,y+7,{width:80});doc.text(String(item.name),132,y+7,{width:220});doc.text(String(item.unit||''),356,y+7,{width:44});doc.text(whole(item.requested),402,y+7,{width:44,align:'right'});doc.font('Helvetica-Bold').text(whole(item.approved),448,y+7,{width:50,align:'right'});doc.font('Helvetica').text(item.delivered?whole(item.delivered):'______',500,y+7,{width:48,align:'right'});doc.restore();y+=height;});
    if(y>640){doc.addPage();y=60;}y+=48;doc.strokeColor('#182b3e');
    for(const [x,label] of [[42,'Entregue por (Direção do CCN)'],[310,'Recebido por (setor)']]){doc.moveTo(x,y).lineTo(x+243,y).stroke();doc.fillColor('#60758b').font('Helvetica').fontSize(8.5).text(label,x,y+6,{width:243,align:'center'});doc.text('Data: ____/____/________',x,y+22,{width:243,align:'center'});}
    doc.fillColor('#60758b').fontSize(8).text(`Protocolo ${context.protocol} · Sistema de Solicitação de Materiais do CCN`,42,780,{width:511,align:'center'});doc.end();stream.on('end',()=>resolve(Buffer.concat(chunks)));stream.on('error',reject);doc.on('error',reject);
  });
}
