# Build the discussion DOCX and engineering diagrams with python-docx and Pillow.
# Set COURSE_DIAGRAM_FONT to an installed CJK font on other platforms.
from pathlib import Path
import os
import re, math
from PIL import Image, ImageDraw, ImageFont
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
root=Path(__file__).resolve().parents[1]
assets=root/'doc/discussion-assets'
fontpath=os.environ.get('COURSE_DIAGRAM_FONT', '/System/Library/Fonts/STHeiti Medium.ttc')
def font(n):return ImageFont.truetype(fontpath,n)
ink='#203540';border='#87979d';blue='#f1f5f7';white='#ffffff'
def img(w,h):
 im=Image.new('RGB',(w,h),white);return im,ImageDraw.Draw(im)
def box(d,b,title,lines=(),fill=blue):
 x,y,w,h=b;d.rounded_rectangle((x,y,x+w,y+h),radius=12,fill=fill,outline=border,width=2)
 d.text((x+22,y+18),title,font=font(31),fill=ink)
 for i,line in enumerate(lines):d.text((x+22,y+64+i*38),line,font=font(25),fill=ink)
def arrow(d,points,label=None,xy=None):
 d.line(points,fill=ink,width=3)
 (x1,y1),(x2,y2)=points[-2:];ang=math.atan2(y2-y1,x2-x1);l=15
 d.polygon([(x2,y2),(x2-l*math.cos(ang-.45),y2-l*math.sin(ang-.45)),(x2-l*math.cos(ang+.45),y2-l*math.sin(ang+.45))],fill=ink)
 if label:d.text(xy,label,font=font(24),fill=ink)
im,d=img(1800,850)
box(d,(60,30,1680,115),'Host  顶层装配 Runtime 和 PluginLoader',['选择插件和配置，组合实现；内核不导入具体可选插件。'])
box(d,(60,245,440,140),'CLI',['解析输入，构造并分发命令'])
box(d,(680,245,470,140),'Application',['会话、命令历史、扩展契约'])
box(d,(1320,245,420,140),'Domain',['图形树、几何、不变量'])
arrow(d,[(500,315),(680,315)],'调用',(540,270));arrow(d,[(1150,315),(1320,315)],'依赖',(1190,270))
box(d,(60,535,440,145),'可选插件',['box / stats / dir / tree-star'])
box(d,(680,535,470,145),'Public API',['向插件暴露受控协议'])
box(d,(1320,535,420,145),'Infrastructure',['SvgCodec / SvgFileStore'])
arrow(d,[(500,607),(680,607)],'依赖',(540,560));arrow(d,[(910,535),(910,385)],'契约',(930,445))
arrow(d,[(1530,535),(1530,385)],'图形模型',(1560,445));arrow(d,[(1320,558),(1198,558),(1198,418),(1080,385)],'实现 DocumentStore',(1165,720))
d.text((60,760),'主调用链与边界依赖分开；XML 与文件访问留在基础设施，装配变化留在 Host。',font=font(27),fill=ink)
im.save(assets/'svg-modules.png')
im,d=img(1800,990)
box(d,(500,25,800,110),'一次 set 命令',['CommandExecutor 发起，EditReceiver 接收'])
box(d,(500,205,800,130),'查询 AttributeHandler',['0 个命中回原白名单；多命中直接拒绝'])
box(d,(500,410,800,130),'唯一命中后执行受控写入',['AttributeEdit 先记录补偿，再修改当前节点及后代'])
arrow(d,[(900,135),(900,205)]);arrow(d,[(900,335),(900,410)])
box(d,(60,700,720,150),'失败路径',['逆序补偿已写内容，关闭 edit','不进入历史；不回退默认处理器'])
box(d,(1020,700,720,150),'成功路径',['关闭 edit，保留整体撤销状态','命令进入 History，形成一个 undo 单元'])
arrow(d,[(650,540),(650,620),(420,620),(420,700)],'抛错 / 非法结果',(70,590))
arrow(d,[(1150,540),(1150,620),(1380,620),(1380,700)],'结果与反馈校验通过',(1330,590))
d.text((60,915),'保证范围是受控文档修改；不承诺回滚插件任意外部副作用。',font=font(28),fill=ink)
im.save(assets/'attribute-flow.png')
im,d=img(1800,870)
box(d,(50,50,400,180),'伙伴',['名字'])
box(d,(700,50,400,180),'当前共伴安排',['接续便笺'])
box(d,(1350,50,400,220),'共伴轮次',['开始时刻、状态','结束时刻、暂停余量'])
arrow(d,[(450,135),(700,135)],'拥有',(525,87));d.text((475,153),'1',font=font(26),fill=ink);d.text((650,153),'1',font=font(26),fill=ink)
arrow(d,[(1100,135),(1350,135)],'记录当前轮次',(1120,87));d.text((1120,153),'1',font=font(26),fill=ink);d.text((1260,153),'0..1',font=font(26),fill=ink)
box(d,(50,455,400,180),'房间',['布局、照明'])
box(d,(700,455,400,180),'家具实例',['位置、方向'])
box(d,(1350,455,400,180),'家具规格',['名称、尺寸、是否阻挡'])
arrow(d,[(450,545),(700,545)],'容纳',(535,495));d.text((475,565),'1',font=font(26),fill=ink);d.text((600,565),'0..24',font=font(26),fill=ink)
arrow(d,[(1100,545),(1350,545)],'由规格描述',(1160,495));d.text((1115,565),'0..*',font=font(26),fill=ink);d.text((1300,565),'1',font=font(26),fill=ink)
d.text((50,755),'概念模型只包含概念、属性与关联，不包含 UI、JSON 文件、服务方法或外键。',font=font(28),fill=ink)
im.save(assets/'whale-domain.png')
source=root/'doc/course-discussion-report.md';s=source.read_text().replace('`004-plugin-registration.md`','`004-atomic-plugin-registration.md`').replace('准确文件名以 `doc/adr/` 为准。','')
source.write_text(s)
doc=Document();sec=doc.sections[0];sec.page_width=Inches(8.5);sec.page_height=Inches(11);sec.top_margin=Inches(.72);sec.bottom_margin=Inches(.7);sec.left_margin=Inches(.8);sec.right_margin=Inches(.8)
for name in ['Normal','Title','Subtitle','Heading 1','Heading 2','Heading 3','Caption']:
 st=doc.styles[name];st.font.name='Arial';st._element.get_or_add_rPr().rFonts.set(qn('w:eastAsia'),'Songti SC' if name in ['Normal','Caption'] else 'Heiti SC');st.font.color.rgb=RGBColor(0,0,0)
 st.paragraph_format.widow_control=True
normal=doc.styles['Normal'];normal.font.size=Pt(11);normal.paragraph_format.line_spacing=1.33;normal.paragraph_format.space_after=Pt(7)
for name,size in [('Title',23),('Heading 1',17),('Heading 2',13),('Heading 3',12)]:
 st=doc.styles[name];st.font.size=Pt(size);st.font.bold=True;st.paragraph_format.space_before=Pt(15 if name!='Title' else 0);st.paragraph_format.space_after=Pt(8);st.paragraph_format.keep_with_next=True;st.paragraph_format.line_spacing=1.2
cap=doc.styles['Caption'];cap.font.size=Pt(10);cap.font.bold=False;cap.paragraph_format.keep_together=True;cap.paragraph_format.line_spacing=1.2;cap.paragraph_format.space_after=Pt(10)
header=sec.header.paragraphs[0];header.text='软件设计课程项目　架构与智能体协作分析';header.style=doc.styles['Caption'];header.runs[0].font.size=Pt(9)
footer=sec.footer.paragraphs[0];footer.alignment=WD_ALIGN_PARAGRAPH.RIGHT
r=footer.add_run('第 ');r.font.size=Pt(9)
fld=OxmlElement('w:fldSimple');fld.set(qn('w:instr'),'PAGE');footer._p.append(fld);footer.add_run(' 页').font.size=Pt(9)
def inline(p,text):
 text=re.sub(r'\[([^\]]+)\]\(([^)]+)\)',r'\1',text)
 for i,part in enumerate(re.split(r'(`[^`]+`|\*\*[^*]+\*\*)',text)):
  if not part:continue
  r=p.add_run(part[1:-1] if part.startswith('`') else part[2:-2] if part.startswith('**') else part)
  if part.startswith('`'):r.font.name='Arial';r.font.size=Pt(10)
  if part.startswith('**'):r.bold=True
lines=s.splitlines();i=0
while i<len(lines):
 line=lines[i].strip()
 if not line:i+=1;continue
 if line.startswith('|'):
  rows=[]
  while i<len(lines) and lines[i].strip().startswith('|'):
   row=[v.strip() for v in lines[i].strip().strip('|').split('|')]
   if not all(re.fullmatch(r':?-+:?',v or '-') for v in row):rows.append(row)
   i+=1
  table=doc.add_table(rows=1,cols=len(rows[0]));table.alignment=WD_TABLE_ALIGNMENT.CENTER;table.autofit=False
  widths=[1.80,2.60,2.50] if len(rows[0])==3 else [1.5]*(len(rows[0]))
  widths=[v/sum(widths)*6.9 for v in widths]
  for j,w in enumerate(widths):table.columns[j].width=Inches(w)
  for row_index,row in enumerate(rows):
   cells=table.rows[0].cells if row_index==0 else table.add_row().cells
   trPr=cells[0]._tc.getparent().get_or_add_trPr();no=OxmlElement('w:cantSplit');trPr.append(no)
   if row_index==0:rep=OxmlElement('w:tblHeader');trPr.append(rep)
   for j,value in enumerate(row):
    c=cells[j];c.width=Inches(widths[j]);c.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER
    tcPr=c._tc.get_or_add_tcPr();marg=OxmlElement('w:tcMar')
    for side in ['top','bottom','left','right']:
     e=OxmlElement('w:'+side);e.set(qn('w:w'),'100');e.set(qn('w:type'),'dxa');marg.append(e)
    tcPr.append(marg);b=OxmlElement('w:tcBorders')
    for side in ['top','bottom','left','right']:
     e=OxmlElement('w:'+side);e.set(qn('w:val'),'single');e.set(qn('w:sz'),'4');e.set(qn('w:color'),'D9D9D9');b.append(e)
    tcPr.append(b);shade=OxmlElement('w:shd');shade.set(qn('w:fill'),'344550' if row_index==0 else 'F3F5F6' if row_index%2==0 else 'FFFFFF');tcPr.append(shade)
    p=c.paragraphs[0];p.paragraph_format.space_after=Pt(2);p.paragraph_format.line_spacing=1.22;inline(p,value)
    for r in p.runs:
     r.font.size=Pt(10.5)
     if row_index==0:r.bold=True;r.font.color.rgb=RGBColor(255,255,255)
  doc.add_paragraph().paragraph_format.space_after=Pt(0)
  continue
 if line.startswith('!['):
  m=re.match(r'!\[([^\]]*)\]\(([^)]+)\)',line);path=source.parent/m.group(2)
  p=doc.add_paragraph();p.alignment=WD_ALIGN_PARAGRAPH.CENTER;p.paragraph_format.keep_with_next=True;p.add_run().add_picture(str(path),width=Inches(6.85));i+=1;continue
 if line.startswith('# '):p=doc.add_paragraph(line[2:],'Title')
 elif line.startswith('## '):p=doc.add_paragraph(line[3:],'Heading 1')
 elif line.startswith('### '):p=doc.add_paragraph(line[4:],'Heading 2')
 elif line.startswith('图 '):p=doc.add_paragraph(style='Caption');inline(p,line)
 else:p=doc.add_paragraph();inline(p,line)
 i+=1

for st in doc.styles:
 for elem in list(st.element.xpath('.//w:pBdr')):
  elem.getparent().remove(elem)
for elem in list(doc.element.xpath('.//w:pBdr')):
 elem.getparent().remove(elem)
out=root/'doc/软件设计课程讨论报告.docx';doc.core_properties.title='软件设计课程项目 架构与智能体协作分析';doc.core_properties.subject='SVG 编辑器设计决策 模块依赖 插件模式 与智能体协作';doc.core_properties.author='软件设计课程小组';doc.save(out)
print(out);print('paragraphs',len(doc.paragraphs),'tables',len(doc.tables),'characters',len(s))
