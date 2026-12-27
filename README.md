# OfferLens · Offer 比较神器

[打开 Offer 比较神器](https://offer-compare.xiaosang.cc/) · [GitHub](https://github.com/holynova/offer_compare) · [English](./README.en.md)

拿到几份中国大陆的工作 Offer 后，比较税前总包、税后现金、房租和日常开销后的结余，以及算上通勤的时薪。最多同时比较六份，支持查看五年趋势。

![三份虚构 Offer 的总包、现金、时薪和综合评分](./screenshot.png)

## 用自己的 Offer 试算

1. 点击 **添加 Offer** 就会进入「我的方案」。页面最初展示三份虚构示例，示例单独保存。
2. 只需填写税前月薪。可以粘贴 `30k × 12 + 3`，会识别为每月 30,000 元、固定 12 薪和 3 个月浮动年终奖。合同保证的第 13 薪填入固定薪数。名称留空会自动编号。
3. 展开 **五险一金与个税**，按实际缴费基数、个人比例和可抵扣金额修改。城市只作标记，默认值仅供试算。
4. 展开 **股票与期权**，填写一次授予的股票总值，或填股数和参考股价。期权另填行权价和兑现概率，免费行权请明确填 0。两者共用汇率和归属比例。人民币自动按 1 折算，外币填写实际汇率。自定义归属的第五年自动补足剩余比例。未上市股票可在股权明细中查看权益归零后的总包。
5. 在 **工作与生活** 里填通勤、工时、年假和日常支出，按个人判断给成长、团队和稳定性打分。
6. 保存后添加下一份。点击金额查看计算明细。切换情景、年份或偏好，查看哪些条件会改变推荐。五年趋势页的导出包含每年金额与累计值。

## 换浏览器或从旧站迁移

1. 用原浏览器打开[旧站](https://holynova.github.io/offer_compare/)，点击「我的方案」或「示例数据」，在 **备份与迁移** 中下载 JSON 文件。
2. 打开[正式站](https://offer-compare.xiaosang.cc/)，在同一菜单点击 **导入备份**。导入会保留已有方案，跳过重复项。如果合计超过六份，原有内容保持不变。导入后可以撤销。

备份只包含已保存的个人 Offer。示例、草稿和评分偏好留在原浏览器。**备份文件含薪酬和备注，未经加密**，请妥善保管。CSV 适合查看明细，迁移请用 JSON。

## 草稿与撤销

在编辑框按 Esc、关闭或取消不会改动已保存的金额。重开同一份 Offer 可继续填写，新增的草稿也可以从 **继续填写** 恢复。草稿仅在当前标签页暂存。要从头填写，请在恢复提示旁点击 **放弃草稿** 并确认。

误删或改错后，在页面顶部点击 **撤销**。支持重做，最多保留最近 30 次修改。刷新页面、关闭页面或同步其他标签页写入的内容会清空撤销记录。不同标签页各自保留示例或个人方案视图、年份和情景。两页同时修改一份 Offer 时，后提交的修改可另存为新方案。

本工具在浏览器本地计算。当前浏览器的站点数据保存示例和个人方案，不同地址或浏览器之间不自动同步。清理站点数据会删除记录。CSV 包含薪酬信息，请妥善保管。

## 在手机上打开

[![扫码打开 Offer 比较神器](./assets/qr.png)](https://offer-compare.xiaosang.cc/)

## 文档

- [最初的 README 和截图](./docs/README.original.md)
- [原始材料核对记录与本轮需求](./docs/requirements.md)
- [计算规则、假设与来源](./docs/calculation.md)

## 本地运行和验证

运行页面需要 Python 3，页面无需构建。本地不加载外部脚本，正式站和 GitHub Pages 旧站启用 Umami 访问统计。安装测试工具需要 Node.js 22 或更高版本和 pnpm。

```sh
pnpm start
```

打开 [本地预览](http://localhost:4826/)。另开终端运行下面的命令。已有对应浏览器时可跳过安装浏览器的步骤。

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium webkit
pnpm test
pnpm run qa
pnpm run build
```

构建命令将公开页面和资源复制到 `dist/`。浏览器测试使用隔离的临时上下文，截图写入 `.artifacts/`。可通过 `BASE_URL` 指向其他预览地址，末尾保留斜杠。

公司标志取自 [Lobe Icons](https://github.com/lobehub/lobe-icons/tree/master/packages/static-svg)，附 [MIT 许可](./assets/lobe-LICENSE.txt)。界面图标取自 [Lucide](https://lucide.dev)，附 [许可](./assets/lucide-LICENSE.txt)。品牌归各权利人所有。
