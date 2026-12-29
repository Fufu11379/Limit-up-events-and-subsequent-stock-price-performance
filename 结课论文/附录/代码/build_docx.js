// 生成论文 .docx：SVG->PNG + 三线表 + 图嵌入
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, ImageRun,
        AlignmentType, BorderStyle, WidthType, VerticalAlign } = require('docx');

const ROOT = 'C:\\Users\\Admin（无密码）\\Documents\\Trae-CN\\temp_20261219_01';
const PROC = path.join(ROOT, 'processed');
const OUT = path.join(ROOT, '论文_涨停事件与股价后续表现.docx');

const FONT_BODY = { ascii: "Times New Roman", hAnsi: "Times New Roman", eastAsia: "SimSun" };
const FONT_HEAD = { ascii: "Times New Roman", hAnsi: "Times New Roman", eastAsia: "SimHei" };

// ---------- SVG -> PNG ----------
async function convertImages() {
  const jobs = [['图1_CAR走势.svg','图1_CAR走势.png'],['图2_注意力_CAR5.svg','图2_注意力_CAR5.png'],['图3_套利限制_CAR20.svg','图3_套利限制_CAR20.png']];
  for (const [src,dst] of jobs) {
    const buf = fs.readFileSync(path.join(PROC, src));
    await sharp(buf, { density: 144 }).png().toFile(path.join(PROC, dst));
    console.log('converted', dst);
  }
}

// ---------- 文档元素辅助 ----------
function run(text, opts={}) {
  return new TextRun({ text, bold: !!opts.bold, size: opts.size||24, font: opts.font||FONT_BODY, italics: !!opts.italics });
}
function body(runs, opts={}) {
  const arr = Array.isArray(runs) ? runs : [{text:runs}];
  return new Paragraph({
    alignment: opts.center ? AlignmentType.CENTER : AlignmentType.JUSTIFIED,
    spacing: { after: 120, line: 360 },
    indent: opts.indent===false ? undefined : { firstLine: 480 },
    children: arr.map(r => run(r.text, r)),
  });
}
function heading(text, level) {
  const size = level===1 ? 28 : 24;
  return new Paragraph({
    spacing: { before: level===1?240:160, after: 120 },
    children: [run(text, { bold:true, size, font:FONT_HEAD })],
  });
}
// 三线表
function line(size){ return { style: BorderStyle.SINGLE, size, color:"000000" }; }
function noLine(){ return { style: BorderStyle.NONE, size:0, color:"FFFFFF" }; }
function cell(text, borders, width, bold) {
  return new TableCell({
    borders, width: { size: width, type: WidthType.DXA },
    margins: { top:40, bottom:40, left:80, right:80 },
    verticalAlign: VerticalAlign.CENTER,
    children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [run(text,{bold,size:21})] })],
  });
}
function threeLineTable(headers, rows, colWidths) {
  const thick=line(12), thin=line(6);
  const trs = [];
  const hd = headers.map((h,i)=>cell(h,{top:thick,bottom:thin,left:noLine(),right:noLine()},colWidths[i],true));
  trs.push(new TableRow({ cantSplit:true, children: hd }));
  rows.forEach((r,ri)=>{
    const isLast = ri===rows.length-1;
    const cs = r.map((c,i)=>cell(c,{top:noLine(),bottom:isLast?thick:noLine(),left:noLine(),right:noLine()},colWidths[i],false));
    trs.push(new TableRow({ cantSplit:true, children: cs }));
  });
  return new Table({ width:{size:100,type:WidthType.PERCENTAGE}, columnWidths:colWidths, rows: trs });
}
// 图片 + 图题
function figure(pngFile, caption, w, ratio) {
  const data = fs.readFileSync(path.join(PROC, pngFile));
  return [
    new Paragraph({ alignment: AlignmentType.CENTER, spacing:{before:120,after:60},
      children:[new ImageRun({ type:"png", data, transformation:{width:w,height:Math.round(w*ratio)}, altText:{title:caption,description:caption,name:caption} })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing:{after:140},
      children:[run(caption,{bold:true,size:21})] }),
  ];
}
function tableTitle(t){ return new Paragraph({ alignment:AlignmentType.CENTER, spacing:{before:120,after:60}, children:[run(t,{bold:true,size:21})]}); }

// ---------- 正文内容 ----------
async function main() {
  await convertImages();

  const children = [];

  // 标题
  children.push(new Paragraph({ alignment:AlignmentType.CENTER, spacing:{after:200},
    children:[run("涨停板事件与股价后续表现：注意力效应还是套利限制？",{bold:true,size:32,font:FONT_HEAD})] }));

  // 摘要
  children.push(body([{text:"摘要：",bold:true},
    {text:"涨跌停制度是中国 A 股市场的基础性交易制度安排，其在抑制单日过度波动的同时，也可能阻碍价格发现、加剧股价的后续漂移。基于 2021 年 12 月 20 日至 2026 年 12 月 18 日沪深 A 股上市公司的日度交易数据，本文实证检验了涨停事件发生后股价的后续表现及其作用机制。研究发现，涨停事件发生后，股价呈现「短期动量、中期反转」的特征：涨停后 5 个交易日内累计超额收益平均为 0.73%（t=11.87），显著为正；而 20 个交易日后转为显著为负，60 个交易日内累计超额收益平均为 −3.12%（t=−25.38）。机制分析表明，短期动量与投资者关注及信息渐进传播有关，一字板涨停（开盘即封板）的后续短期动量更强；中期反转与套利限制有关，非融资融券标的股（卖空受限）的涨停后反转显著强于融资融券标的股。本文从注意力效应与套利限制的双重视角揭示了涨停板制度的市场影响，对完善资本市场价格发现功能、优化融资融券制度具有参考价值。"}], {indent:false}));

  children.push(body([{text:"关键词：",bold:true},{text:"涨停板；动量与反转；注意力效应；套利限制；融资融券"}], {indent:false}));
  children.push(body([{text:"中图分类号：",bold:true},{text:"F830.91"}, {text:"　文献标识码：",bold:true},{text:"A"}], {indent:false}));

  // 一、引言
  children.push(heading("一、引言", 1));
  children.push(body("涨跌停制度是中国资本市场的一项基础性交易制度安排。自 1996 年 12 月正式实施以来，该制度以 ±10% 的日价格波动上限为核心，旨在通过抑制单日过度波动、为投资者提供「冷静期」来保护中小投资者、维护市场稳定。然而，涨跌停制度在发挥「稳定器」作用的同时，也可能产生「磁吸效应」与「价格发现延迟」——当股价触及涨停板时，交易的暂时中断阻碍了信息的及时充分反映，可能导致股价在后续交易日出现系统性漂移。准确刻画涨停事件后股价的后续表现并识别其内在机制，对于客观评估涨跌停制度、完善资本市场定价效率具有重要现实意义。"));
  children.push(body("从市场实践看，涨停现象在中国 A 股市场极为普遍。据本文样本统计，2021 年 12 月 20 日至 2026 年 12 月 18 日间 A 股累计发生涨停事件 46 812 次。涨停股票往往位于涨幅榜前列，并伴随媒体关注与社交讨论，是研究投资者行为与市场定价效率的典型场景。"));
  children.push(body("已有研究对涨跌停制度的经济后果进行了较多探讨，但结论存在分歧。一方面，价格限制的「冷却效应」（cooling-off）假说认为，价格限制通过为投资者提供冷静期、缓解过度反应，有助于稳定股价；另一方面，「波动溢出」假说（volatility spillover）认为，价格限制仅延迟而非消除价格波动，甚至会在次日放大波动，且存在「延迟价格发现」与「交易干扰」效应（Kim 和 Rhee，1997）[1]。国内学者围绕涨跌停制度对定价效率、磁吸效应与波动性溢出等进行了考察[2][3]。然而，现有研究多聚焦于涨跌停对当日交易行为与波动的影响，较少系统考察涨停事件后股价在中长期窗口的动量/反转动态，对其背后的注意力效应与套利限制机制亦缺乏充分的截面证据。基于此，本文将涨停事件纳入分析框架，将涨跌停制度研究从「当日效应」拓展至「后续表现」，以期为评估与优化涨跌停制度提供参考。"));
  children.push(body("具体而言，本文的边际贡献主要体现在三个方面。第一，系统刻画了涨停后股价「短期动量、中期反转」的动态特征。既有研究多关注涨跌停当日的波动与流动性，本文将其拓展至涨停后 1—60 个交易日的累计超额收益，补充了涨跌停制度中长期经济后果的证据。第二，从注意力效应与套利限制的双重视角识别了涨停后股价漂移的作用机制。既有研究对涨跌停后股价表现的形成机制缺乏深入检验，本文以「一字板 vs 非一字板」度量注意力与信息冲击强度、以「是否融资融券标的」度量套利限制，为理解涨停后股价漂移的成因提供了新证据。第三，拓展了动量与反转文献在涨跌停制度情境下的适用边界。既有动量与反转研究多基于无价格限制的市场，本文在涨跌停约束下检验了短期动量与中期反转的并存，为「价格限制如何影响套利力量、进而改变价格形成」提供了来自中国 A 股的经验证据。"));

  // 二、理论分析
  children.push(heading("二、理论分析与假说提出", 1));
  children.push(heading("（一）注意力效应与涨停后的短期动量", 2));
  children.push(body("涨停是一个高度显眼的股价信号，容易吸引投资者的注意力。注意力驱动交易理论认为，个人投资者因时间与精力有限，倾向于买入能够吸引其注意力的股票（Barber 和 Odean，2008）[4]。涨停股票由于出现在涨幅榜前列、获得媒体报道与社交讨论，往往获得超额关注，推动资金涌入，形成短期动量（Jegadeesh 和 Titman，1993）[7]。同时，涨停往往是利好信息的体现，信息的渐进传播亦可能导致股价在涨停后延续上涨。据此，本文提出："));
  children.push(body([{text:"假说 1a：",bold:true},{text:"涨停事件发生后，股价短期（1—5 个交易日）呈现显著为正的累计超额收益。"}], {indent:false}));
  children.push(heading("（二）套利限制、过度反应与涨停后的反转", 2));
  children.push(body("涨跌停制度通过限制单日价格波动，暂时中断了交易，阻碍了负面信息的及时融入；与此同时，涨停往往伴随乐观情绪与过度反应，导致股价在涨停当日被推升至偏离基本面的高位。当涨停限制解除、信息逐步释放后，前期被高估的股价发生修正，呈现反转（Ma、Rao 和 Sears，1989；Lehmann，1990）[5][6]。据此，本文提出："));
  children.push(body([{text:"假说 1b：",bold:true},{text:"涨停事件发生后，股价中期（20—60 个交易日）呈现显著为负的累计超额收益。"}], {indent:false}));
  children.push(heading("（三）卖空约束与反转强度", 2));
  children.push(body("若中期反转主要由套利限制驱动，那么卖空约束越强、套利力量越难以介入的股票，其涨停后的反转应当越强。融资融券制度的实施为部分标的股提供了卖空渠道，缓解了套利限制。据此，本文提出："));
  children.push(body([{text:"假说 2：",bold:true},{text:"涨停后的反转效应在非融资融券标的股（卖空受限）中更为显著。"}], {indent:false}));

  // 三、研究设计
  children.push(heading("三、研究设计", 1));
  children.push(heading("（一）样本选择与数据来源", 2));
  children.push(body("本文选择 2021 年 12 月 20 日至 2026 年 12 月 18 日沪深 A 股上市公司日度交易数据作为研究样本，剔除金融类企业样本、ST 或 *ST 企业样本、上市时间不满 60 日的样本、停牌日样本以及关键变量缺失的样本后，得到 46 812 个涨停事件观测值。本文所使用的日度交易数据、融资融券交易数据与证券基本信息均来自 CSMAR 数据库（国泰安）。所有连续型变量均进行上下 1% 的缩尾处理。需要说明的是，由于动量（Mom）与波动率（Vol）变量存在部分缺失，后续加入控制变量的截面回归样本由 46 812 个事件缩减至 36 310 个。"));
  children.push(heading("（二）变量选取与定义", 2));
  children.push(body("1. 被解释变量。本文的被解释变量为涨停后股价的累计超额收益。借鉴事件研究法的一般做法，以涨停日为事件日（t=0），采用市场调整模型（以当日全部 A 股等权平均收益率作为市场收益率）计算日超额收益 AR，并累加得到涨停后 5、10、20、60 个交易日的累计超额收益 CAR(1,5)、CAR(1,10)、CAR(1,20)、CAR(1,60)。CAR 取值越大，说明涨停后股价漂移越强。"));
  children.push(body("2. 核心解释变量。本文的核心解释变量为涨停事件类型。当股票当日收盘涨幅达到涨停幅度（主板 10%、创业板与科创板 20%）且前一日未涨停时，定义为一次涨停事件（首板）。进一步区分「一字板」（开盘价等于收盘价等于涨停价）与「非一字板」，其中一字板通常由隔夜强信号驱动、受到更强关注。"));
  children.push(body("3. 控制变量。参考动量与反转相关研究，本文选取企业规模（Size）、动量（Mom，过去 12—2 个月收益）、波动率（Vol，过去 60 日收益率标准差）以及是否融资融券标的（Margin）作为控制变量，主要变量的具体定义方式如表 1 所示。"));
  children.push(tableTitle("表 1　主要变量定义"));
  children.push(threeLineTable(
    ["变量","定义","计算方式"],
    [["CAR(1,5)","涨停后 5 日累计超额收益","ΣAR，事件窗口 t+1 至 t+5"],
     ["CAR(1,20)","涨停后 20 日累计超额收益","ΣAR，事件窗口 t+1 至 t+20"],
     ["CAR(1,60)","涨停后 60 日累计超额收益","ΣAR，事件窗口 t+1 至 t+60"],
     ["OneBoard","一字板","开盘价=收盘价=涨停价取 1，否则 0"],
     ["Size","企业规模","Ln（期末总市值）"],
     ["Mom","动量","过去 12—2 个月累计收益"],
     ["Vol","波动率","过去 60 日日收益率标准差"],
     ["Margin","融资融券标的","融资融券标的股取 1，否则 0"]],
    [1800, 3000, 4226]
  ));
  children.push(heading("（三）模型建立", 2));
  children.push(body("本文采用「事件研究 + 截面回归」的两层次设计。"));
  children.push(body("1. 事件研究法。为刻画涨停后股价的后续表现，本文以涨停日为事件日，采用市场调整模型计算日超额收益 AR，并分别对事件窗口（1,5）、（1,10）、（1,20）、（1,60）累加得到累计超额收益 CAR。本文报告各窗口 CAR 的均值并进行 t 检验（原假设为 CAR 均值为零），以检验涨停后股价是否存在系统性漂移。"));
  children.push(body("2. 截面回归模型。为检验涨停后表现的影响因素及其机制，本文以每次涨停事件为观测单位，构建截面回归模型："));
  children.push(body("CAR(1,H)i = β0 + β1·OneBoardi + β2·Controlsi + Σλyear + εi", {center:true, indent:false}));
  children.push(body("其中，下标 i 表示一次涨停事件，H 为事件窗口长度；被解释变量 CAR(1,H)i 表示事件 i 之后 H 个交易日的累计超额收益；核心解释变量 OneBoardi 表示该次涨停是否为一字板；Controls 为表 1 所列控制变量（含融资融券标的 Margin）；λyear 为年份固定效应。回归标准误按个股层面聚类调整，以处理同一股票多次涨停事件之间的相关性。此外，由于同一股票在样本期内可能多次涨停、不同事件的超额收益窗口存在重叠，本文未剔除重叠事件，而是通过聚类调整处理事件间的相关性。除个股聚类外，本文进一步采用「股票×月份」双向聚类进行稳健性检验（系数与基准回归一致，仅标准误按股票×月份双向聚类调整），核心解释变量 OneBoard 与 Margin 仍然显著（CAR(1,5) 中 OneBoard 的 t 值为 8.21、Margin 为 3.58；CAR(1,20) 中 OneBoard 为 5.93、Margin 为 3.10）。"));

  // 四、实证结果
  children.push(heading("四、实证结果分析", 1));
  children.push(heading("（一）描述性统计", 2));
  children.push(body("表 2 为主要变量的描述性统计结果。其中，涨停后 5 日累计超额收益 CAR(1,5) 的均值为 0.0073，中位数为 −0.0122；涨停后 20 日累计超额收益 CAR(1,20) 的均值为 −0.0071；涨停后 60 日累计超额收益 CAR(1,60) 的均值为 −0.0312。统计特征表明，涨停后股价短期存在正漂移、中期转为负漂移，初步印证了「短期动量、中期反转」的推断。一字板占比为 3.86%，融资融券标的占比为 62.68%，其余变量的统计特征均处于合理范围。"));
  children.push(tableTitle("表 2　描述性统计"));
  children.push(threeLineTable(
    ["变量","样本量","平均值","标准差","最小值","中位数","最大值"],
    [["CAR(1,5)","46812","0.0073","0.1332","−0.7531","−0.0122","1.4583"],
     ["CAR(1,20)","46812","−0.0071","0.2031","−1.1986","−0.0392","2.4233"],
     ["CAR(1,60)","46812","−0.0312","0.2662","−2.3288","−0.0719","2.5698"],
     ["OneBoard","46812","0.0386","0.1926","0","0","1"],
     ["Size","46812","15.6398","1.0182","9.7442","15.5089","21.3834"],
     ["Mom","36310","0.2650","0.7266","−0.7742","0.0917","17.0531"],
     ["Vol","43887","0.0402","0.0146","0.0146","0.0378","0.6416"],
     ["Margin","46812","0.6268","0.4837","0","1","1"]],
    [1300, 1100, 1200, 1200, 1300, 1300, 1626]
  ));
  children.push(heading("（二）事件研究：涨停后的累计超额收益", 2));
  children.push(body("表 3 报告了涨停后各窗口累计超额收益的事件研究结果。结果显示，涨停后 5 个交易日的累计超额收益 CAR(1,5) 均值为 0.0073，t 值为 11.87，在 1% 水平上显著为正，表明涨停后短期存在显著的正向漂移，支持假说 1a；涨停后 20 个交易日的累计超额收益 CAR(1,20) 均值为 −0.0071，t 值为 −7.54，在 1% 水平上显著为负，表明涨停后中期发生显著反转，支持假说 1b；涨停后 60 个交易日的累计超额收益 CAR(1,60) 均值进一步下降至 −0.0312（t=−25.38），反转持续加深。从经济意义来看，涨停事件发生后，股价在 60 个交易日内累计超额收益平均下降 3.12 个百分点，具有显著的经济意义。"));
  children.push(tableTitle("表 3　事件研究：涨停后累计超额收益"));
  children.push(threeLineTable(
    ["窗口","样本量","均值","标准差","t 值"],
    [["CAR(1,5)","46812","0.0073","0.1332","11.87"],
     ["CAR(1,10)","46812","0.0014","0.1648","1.83"],
     ["CAR(1,20)","46812","−0.0071","0.2031","−7.54"],
     ["CAR(1,60)","46812","−0.0312","0.2662","−25.38"]],
    [2000, 1700, 1700, 1700, 1926]
  ));
  children.push(body("图 1 直观展示了涨停后各窗口累计超额收益的走势：涨停后 5 日内累计超额收益为正，此后逐步转为负并持续加深，呈现清晰的「短期动量、中期反转」形态。"));
  children.push(...figure('图1_CAR走势.png','图 1　涨停后累计超额收益（CAR）走势', 560, 0.613));
  children.push(heading("（三）截面回归：涨停后表现的影响因素与机制", 2));
  children.push(body("表 4 报告了涨停后累计超额收益影响因素的截面回归结果。其中，列（1）与列（3）为不含控制变量的基准回归，列（2）与列（4）为加入全部控制变量的回归。列（1）与列（2）以 CAR(1,5) 为被解释变量，结果显示核心解释变量 OneBoard 的系数在加入控制变量前后分别为 0.0631（t=10.68）与 0.0638（t=10.80），均在 1% 水平上显著为正，表明一字板涨停后的短期动量显著更强，且该结果不依赖于控制变量的加入；列（3）与列（4）以 CAR(1,20) 为被解释变量，OneBoard 的系数亦分别为 0.0514（t=5.91）与 0.0541（t=6.22），均显著为正。"));
  children.push(body("就套利限制机制而言，控制变量 Margin（融资融券标的）的系数在 CAR(1,5) 与 CAR(1,20) 中分别为 0.0124（t=7.51）与 0.0442（t=13.09），均显著为正。这意味着融资融券标的股（可卖空）的涨停后反转显著更弱，而非融资融券标的股（卖空受限）的涨停后反转更强，支持假说 2，即套利限制加剧了涨停后的反转。此外，Size 的系数显著为负，表明大市值股票的涨停后反转更强，与大市值股票流动性更高、机构参与度更高相一致。"));
  children.push(tableTitle("表 4　截面回归结果"));
  children.push(threeLineTable(
    ["变量","(1) CAR(1,5)","(2) CAR(1,5)","(3) CAR(1,20)","(4) CAR(1,20)"],
    [["OneBoard","0.0631***（10.68）","0.0638***（10.80）","0.0514***（5.91）","0.0541***（6.22）"],
     ["Size","","−0.0019**（−2.28）","","−0.0217***（−12.11）"],
     ["Mom","","0.0034***（2.59）","","0.0133***（5.11）"],
     ["Vol","","−0.1784***（−2.82）","","−0.7928***（−7.22）"],
     ["Margin","","0.0124***（7.51）","","0.0442***（13.09）"],
     ["常数项","0.0017（0.38）","0.0310**（2.22）","−0.0415***（−6.30）","0.3025***（10.31）"],
     ["年份固定效应","控制","控制","控制","控制"],
     ["样本量","36310","36310","36310","36310"],
     ["R²","0.0083","0.0102","0.0042","0.0178"],
     ["F 值","61.12","41.75","30.71","73.20"]],
    [2000, 1752, 1752, 1752, 1752]
  ));
  children.push(body("注：标准误经个股层面聚类调整（共 4 780 只股票）；括号内为 t 值；***、** 和 * 分别表示在 1%、5% 和 10% 的水平上显著。列（1）（3）为不含控制变量的基准回归，列（2）（4）为加入全部控制变量的回归；列（1）（3）为与列（2）（4）保持样本可比，亦限定在控制变量非缺失的 36 310 个事件。", {indent:false}));
  children.push(heading("（四）稳健性检验", 2));
  children.push(body("1. 替换事件窗口。本文同时报告了（1,5）、（1,10）、（1,20）、（1,60）四个窗口的累计超额收益，短期动量与中期反转在不同窗口下结论一致（见表 3），结果不依赖于特定窗口长度。"));
  children.push(body("2. 剔除一字板样本。由于一字板股票在涨停次日往往无法买入，其收益属于「纸面收益」。剔除一字板样本后（剩余 45 005 个事件），CAR(1,5) 均值为 0.49%（t=8.01）、CAR(1,20) 均值为 −0.91%（t=−9.65）、CAR(1,60) 均值为 −3.29%（t=−26.46），短期动量与中期反转的结论不变。"));
  children.push(body("3. 排除极端区间。删除 2024 年 9 月至 10 月市场极端波动区间后的样本重新估计（剩余 43 901 个事件），CAR(1,5) 均值为 0.52%（t=8.27）、CAR(1,20) 均值为 −1.31%（t=−13.99）、CAR(1,60) 均值为 −3.51%（t=−27.83），结论保持稳健且更为显著。"));
  children.push(body("4. 加入个股固定效应。为缓解遗漏不随时间变化的企业特征所导致的内生性问题，本文进一步在截面回归中加入个股固定效应（消除同一股票多次涨停事件间不随时间变化的企业差异）。结果显示，CAR(1,5) 与 CAR(1,20) 回归中 OneBoard 的系数分别为 0.0604（t=10.50）与 0.0587（t=7.59），仍在 1% 水平上显著为正，表明注意力效应在控制企业固定特征后依然稳健。需要说明的是，融资融券标的（Margin）在样本期内不随时间变化，其效应被个股固定效应吸收，无法在固定效应模型中识别。"));
  children.push(heading("（五）机制分析", 2));
  children.push(body("1. 注意力与信息冲击机制。本文以涨停是否为一字板（OneBoard）度量涨停事件的信号强度与受关注程度。表 4 的回归结果显示，在控制企业规模、动量、波动率、卖空约束及年份固定效应后，OneBoard 对 CAR(1,5) 的系数为 0.0638（t=10.80），在 1% 水平上显著为正，表明一字板涨停后的短期动量在控制其他因素后依然显著更强，支持注意力与信息冲击渠道。作为补充，分组描述亦显示一字板涨停后 5 日累计超额收益均值高达 6.77%，显著高于非一字板的 0.49%（t=13.29）（见图 2）。"));
  children.push(...figure('图2_注意力_CAR5.png','图 2　注意力机制：一字板与非一字板涨停后的 CAR(1,5)', 480, 0.692));
  children.push(body("2. 套利限制机制。本文以是否融资融券标的（Margin）度量卖空约束。表 4 的回归结果显示，在控制其他变量后，Margin 对 CAR(1,20) 的系数为 0.0442（t=13.09），在 1% 水平上显著为正，表明融资融券标的股（可卖空）的涨停后反转显著弱于非标的股，支持卖空约束加剧反转的机制。作为补充，分组描述亦显示非融资融券标的股涨停后 20 日累计超额收益均值为 −2.38%，显著低于融资融券标的股的 0.29%（t=−14.37）（见图 3）。此外，本文进一步加入 OneBoard 与 Margin 的交互项，其系数为 0.0124（t=0.71）且不显著，未发现注意力效应与卖空约束渠道之间存在显著的交互效应。"));
  children.push(...figure('图3_套利限制_CAR20.png','图 3　套利限制机制：融资融券标的与非标的涨停后的 CAR(1,20)', 480, 0.692));
  children.push(heading("（六）异质性分析", 2));
  children.push(body("本文进一步考察涨停后反转在不同特征股票中的异质性表现。表 5 报告了按企业规模与波动率分组的涨停后 20 日累计超额收益。结果显示，大市值股票的涨停后反转显著强于小市值股票（CAR(1,20) 均值分别为 −1.14% 与 −0.01%，组间差异为 −1.13 个百分点，t=−5.27）；高波动率股票的反转亦强于低波动率股票（−0.85% 与 −0.30%，差异为 −0.55 个百分点，t=−2.55）。这一结果与表 4 中 Size、Vol 系数显著为负相一致。需要指出的是，本文的「套利限制」机制（Margin）与「企业规模」机制（Size）刻画的是价格修正过程的不同环节，二者并不矛盾：Margin 度量卖空渠道约束，非融资融券标的股无法卖空，涨停当日的过度反应缺乏对冲，导致后续修正（反转）更强；Size 度量流动性与机构参与，大市值股票流动性更好、机构参与度更高，涨停后的过度反应更容易被套利资金充分修正，故反转更强。前者强调过度反应缺乏对冲，后者强调修正力量更充分；高波动率股票则因信息不确定性更高而更易发生价格修正。"));
  children.push(tableTitle("表 5　异质性分析：分组的涨停后 CAR(1,20)"));
  children.push(threeLineTable(
    ["分组","样本量","CAR(1,20) 均值","组间差异","t 值"],
    [["小市值","18156","−0.01%","",""],
     ["大市值","18154","−1.14%","−1.13%","−5.27"],
     ["低波动率","18156","−0.30%","",""],
     ["高波动率","18154","−0.85%","−0.55%","−2.55"]],
    [2000, 1756, 1756, 1756, 1756]
  ));
  children.push(body("注：按 Size、Vol 的中位数分组；组间差异与 t 值分别为「大市值−小市值」「高波动率−低波动率」；此处样本为加入控制变量的 36 310 个事件（因动量 Mom、波动率 Vol 缺失，较事件研究的 46 812 个事件有所缩减）。", {indent:false}));
  children.push(heading("（七）内生性讨论", 2));
  children.push(body("本文的证据主要基于事件研究与截面回归，可能存在三方面的内生性担忧。其一，遗漏变量：某些随企业特征变化、且同时影响涨停概率与后续收益的因素（如不可观测的信息环境、流动性冲击）可能导致估计偏误。其二，样本选择：并非所有股票都以相同概率发生涨停，涨停事件本身可能携带内生信息。其三，度量误差：以「一字板」作为注意力的代理较为间接。"));
  children.push(body("针对上述问题，本文在截面回归中控制了企业规模、动量、波动率等特征，并加入年份固定效应与个股固定效应（见稳健性检验 4）。个股固定效应能够消除不随时间变化的企业遗漏变量，结果显示注意力效应（OneBoard）依然稳健，增强了结论的可信度。然而，融资融券标的身份在样本期内不随时间变化，其卖空约束效应无法通过固定效应识别，仅能依赖截面差异，因此套利限制渠道的证据属于条件相关而非严格因果。要更干净地识别卖空约束的因果效应，未来研究可利用融资融券标的扩容、转融券改革等外生冲击构造准自然实验。综上，本文的核心发现——涨停后的短期动量与中期反转——在控制企业固定特征后依然稳健，但机制部分的解释应理解为条件相关证据。"));

  // 五、结论
  children.push(heading("五、结论与政策建议", 1));
  children.push(body("本文基于 2021 年 12 月 20 日至 2026 年 12 月 18 日沪深 A 股上市公司的日度交易数据，系统考察了涨停事件发生后股价的后续表现及其作用机制。研究发现：第一，涨停事件发生后，股价呈现「短期动量、中期反转」的特征，涨停后 5 日累计超额收益显著为正，而 20—60 日累计超额收益显著为负；第二，短期动量与投资者关注及信息渐进传播有关，一字板涨停的后续动量更强；第三，中期反转与套利限制有关，非融资融券标的股（卖空受限）的涨停后反转显著强于融资融券标的股；第四，涨停后反转在大市值、高波动率的股票中更为显著。"));
  children.push(body("本文的研究具有如下政策含义。第一，涨跌停制度在发挥稳定功能的同时，也通过套利限制加剧了股价的后续漂移，监管层应审慎权衡价格限制的稳定效应与价格发现损失。第二，完善卖空机制、扩大融资融券标的范围，有助于缓解套利限制、促进信息及时融入价格。第三，加强投资者教育、引导理性投资，有助于降低涨停后由注意力驱动的非理性追涨行为。"));
  children.push(body("本文尚存在以下局限。其一，样本期较短（2021 年 12 月 20 日至 2026 年 12 月 18 日），且未包含创业板涨跌停幅度改革之前的数据，无法利用该政策冲击进行因果识别，套利限制渠道的检验主要依赖融资融券标的的截面差异。其二，以「一字板」作为注意力与信号强度的代理较为间接，更精确的注意力度量（如换手率、成交量、龙虎榜关注度）受数据可得性所限未能采用。其三，截面回归未控制行业固定效应，且融资融券标的的识别以「是否出现融资融券交易」为据，未区分标的名单的时变特征。"));

  // 参考文献
  children.push(heading("参考文献", 1));
  const refs = [
    "[1] Kim, K.A., Rhee, S.G. Price limit performance: evidence from the Tokyo Stock Exchange[J]. Journal of Finance, 1997, 52(2): 885-901.",
    "[2] 顾明, 曾力, 陈海强, 等. 交易限制与股票市场定价效率——基于创业板涨跌幅限制放宽的准自然实验研究[J]. 金融研究, 2022(11): 189-206.",
    "[3] 刘杰, 陈佳, 刘力. 投资者关注与市场反应——来自中国证券交易所交易公开信息的自然实验[J]. 金融研究, 2019(11): 189-206.",
    "[4] Barber, B.M., Odean, T. All that glitters: the effect of attention and news on the buying behavior of individual and institutional investors[J]. Review of Financial Studies, 2008, 21(2): 785-818.",
    "[5] Ma, C.K., Rao, R.P., Sears, R.S. Volatility, price resolution, and the effectiveness of price limits[J]. Journal of Financial Services Research, 1989, 3(2-3): 165-199.",
    "[6] Lehmann, B.N. Fads, martingales, and market efficiency[J]. Quarterly Journal of Economics, 1990, 105(1): 1-28.",
    "[7] Jegadeesh, N., Titman, S. Returns to buying winners and selling losers: implications for stock market efficiency[J]. Journal of Finance, 1993, 48(1): 65-91.",
  ];
  refs.forEach(r => children.push(body(r, { indent:false })));

  // 构建文档
  const doc = new Document({
    styles: {
      default: { document: { run: { font: FONT_BODY, size: 24 } } },
    },
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } } },
      children,
    }],
  });

  const buf = await Packer.toBuffer(doc);
  fs.writeFileSync(OUT, buf);
  console.log('\n>>> 已生成:', OUT, `(${(buf.length/1024).toFixed(0)} KB)`);
}

main().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
