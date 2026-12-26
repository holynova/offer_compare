# Offer 比较神器的需求记录

## 原始材料

2026 年 12 月 26 日核对了 [holynova/offer_compare](https://github.com/holynova/offer_compare) 的 master 和 codex/umami-analytics-legacy-20260811 两个分支及其全部可达提交。首个提交 [b63b4a7](https://github.com/holynova/offer_compare/tree/b63b4a70e171392a31988145bb543cd14f5a8a11) 包含 README、截图、HTML、JavaScript、CSS 和 package.json。后续提交只改动了首页统计脚本。未在这些提交中发现单独的 PRD、设计稿文档或其他 Markdown。

仓库内的[原始 README](README.original.md) 和[原始截图](screenshot.png) 直接取自首个提交。也可查看 [GitHub 上的原文](https://github.com/holynova/offer_compare/blob/b63b4a70e171392a31988145bb543cd14f5a8a11/README.md)。

同一账号的 [offer_helper](https://github.com/holynova/offer_helper) 和 [offer_calculator](https://github.com/holynova/offer_calculator) 是另外两个项目。核对默认分支的目录与说明后，未发现可替代本项目原始需求的文档。本次未修改这两个仓库。

## 旧版行为

从[原始程序](https://github.com/holynova/offer_compare/blob/b63b4a70e171392a31988145bb543cd14f5a8a11/app.js) 可还原出七个问题，涉及决策目标、奖金确定性、股权类型、工作强度、成长方向、风险和税前税后口径。程序还包含多份 Offer、工时、归属、五年走势图和评分。以上是代码行为的归纳。

旧程序的税后数值用含权益总包减现金个税。单独增加股票会提高该值。个人公积金用于抵税却没有从实发中扣除。场景只切换图表，推荐仍使用预期值。首版没有持久保存方案。

## 本轮重做需求

以下内容按本轮目标和旧程序重新整理，写于 2026 年 12 月 26 日。

| 要解决的问题 | 验收方式 |
| --- | --- |
| 哪份工作真正能多存钱 | 并排查看个人缴费、个税、净现金和扣除支出后的结余。加股票不改变现金到手。 |
| 纸面总包有哪些条件 | 固定薪数与浮动奖金分开，签字费只在第一年出现。保底情景不含浮动奖金和股权。 |
| 股票和期权能值多少 | 支持总值、股数、外币、行权成本、兑现概率、非均匀归属和股价涨跌。归属期结束后的原授予价值为零。 |
| 是否愿意为涨薪多花时间 | 工作制、工时、年假、往返通勤共同决定实际时薪。 |
| 哪份更适合自己 | 切换现金、生活、成长偏好或逐项调权。分数与差额随年份和情景一起更新。同分并列。 |
| 如何复核选择 | 点开金额查看现金明细，按年查看五年收益，下载选定年份或完整五年 CSV。 |
| 如何保护隐私 | 计算不依赖网络接口，本地不加载第三方脚本。正式 GitHub Pages 域名保留原有 Umami 访问统计。示例与个人记录分开，可取消编辑，删除需确认。 |

## 范围

按完整工作年试算，默认每份 Offer 持续任职。未推演中途入离职、续授、股权税、限售解禁、公司退出日期、签字费追索或跨境税务。用实际合同确认这些条件。评分反映当前候选和个人权重，不能推断公司真实水平。
