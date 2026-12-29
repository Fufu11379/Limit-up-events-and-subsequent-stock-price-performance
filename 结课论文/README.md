# 涨停事件与股价后续表现：短期动量与中期反转

基于中国 A 股涨停事件的实证研究论文（课程论文）。研究涨停后股价的短期动量与中期反转现象，并从「注意力效应」与「套利限制」两个维度考察其形成机制。

## 研究结论

- **短期动量**：涨停后 5 日累计超额收益 CAR(1,5) = +0.73%（t=11.87）
- **中期反转**：CAR(1,20) = −0.71%、CAR(1,60) = −3.12%
- **注意力效应**：一字板涨停的短期动量更强（+6.77% vs 非一字板 +0.49%）
- **套利限制**：非融资融券标的股的反转更强（−2.38% vs 标的 +0.29%）
- **异质性**：反转在大市值、高波动率股票中更显著

## 数据来源

数据来自 CSMAR（国泰安）数据库，需学校授权：

| 数据   | CSMAR 数据库       | 表        |
| ---- | --------------- | -------- |
| 日度行情 | 股票市场系列 → 股票市场交易 | 日个股回报率文件 |
| 证券信息 | 股票市场系列 → 基本信息   | 证券标识     |
| 融资融券 | 股票市场系列 → 融资融券   | 融资融券标的   |

原始数据置于 `data/` 目录，已加入 `.gitignore`，**不上传**。

参考文献五

[5]Ma,C.K.,Rao,R.P.,Sears,R.S.Volatility,priceresolution,andtheeffectivenessofpricelimits[J].JournalofFinancialServicesResearch,1989,3(2-3):165-199.

由于购买权限限制无法下载提供原稿。

## 文件结构

```
├── process.js          # 主数据处理脚本（Node.js）：涨停识别 + 事件研究
├── build_docx.js       # 生成 Word 论文
├── fig_fix.js          # 生成图表（SVG/PNG）
├── compute_extra.js    # 计算 R²、F 值、异质性
├── compute_twoway_month.js   # 双向聚类（股票×月份）标准误
├── export_results.js   # 导出回归结果 CSV
├── processed/          # 处理结果（CSV + 图）
├── 论文初稿_涨停事件与股价后续表现.md   # 论文 Markdown 源
├── 论文_涨停事件与股价后续表现.docx     # 论文 Word 版
└── data/               # 原始 CSMAR 数据（不上传）
```

## 复现步骤

1. 从 CSMAR 导出原始数据到 `data/` 目录；
2. `node process.js` —— 识别涨停事件、计算 CAR；
3. `node compute_extra.js` —— 计算 R²、F 值、异质性分组；
4. `node compute_twoway_month.js` —— 双向聚类稳健性；
5. `node fig_fix.js` —— 生成图表；
6. `node build_docx.js` —— 生成 Word 论文。

## 依赖

- Node.js ≥ 14
- sharp（图片转换）：`npm install sharp`
